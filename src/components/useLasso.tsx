// 올가미: 둘러서 고르고, 끌어 옮기고, 손잡이로 키우고 돌린다. 빈 곳을 꾹 누르면 붙여넣기(다른 도구에서도).
import { useEffect, useRef, useState, type RefObject } from 'react';
import { boundsOf, extentOf, frameOf, gripsOf, itemsOf, pickInside, pull, reshapeItems, shiftItems, type Grip, type Measure, type Scope } from '../ink/lasso';
import { pictureOf } from '../ink/stickerImage';
import { assets } from '../store/assets';
import { clipboard } from '../store/clipboard';
import { store } from '../store/surfaces';
import { setGrabbing } from '../ink/input';
import type { Item, Point } from '../tools/types';
import { SelectionMenu } from './SelectionMenu';

const LONG_PRESS = 550;
/** 이만큼(화면 px) 움직이면 누르고 있는 것이 아니다 */
const STILL = 12;

/** 고른 것을 끌어내 넘길 수 있는 바깥 장. x, y는 그 장에서 이 칸이 놓인 자리 */
export interface Outlet {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Options {
  outlet?: Outlet;
  id: string;
  width: number;
  height: number;
  pad: number;
  /** 화면 1px이 페이지 좌표로 얼마인지 */
  unit: number;
  active: boolean;
  /** 손가락도 펜처럼 두를지 */
  finger: boolean;
  /** 도구가 바뀌면 고른 것을 놓는다 */
  tool: unknown;
  box: RefObject<HTMLDivElement | null>;
  items: Item[] | undefined;
  draft: Item[] | null;
  setDraft(items: Item[] | null): void;
  toPoint(event: { clientX: number; clientY: number }): Point;
  /** 필기 말고 글·스티커도 둘러서 고르는지 */
  scope: Scope;
  /** 글상자의 높이 */
  measure: Measure;
  /** 고른 것의 선택지(잘라내기·복사·삭제·스티커)를 누른 뒤 */
  onDone?(): void;
  /** 꾹 누른 곳에 붙인 것이 있으면 그것을 고르고 true */
  onHoldDecor(pointerId: number, point: Point): boolean;
}

interface Dragging {
  pointerId: number;
  mode: 'loop' | 'move' | Grip;
  from: Point;
  points: Point[];
  items: Item[];
  ids: string[];
  next: Item[] | null;
  /** 칸 밖으로 끌고 나간 상태 */
  out?: boolean;
  /** 손가락으로 만지는 중인지 */
  touch: boolean;
}

export function useLasso({ id, width, height, pad, unit, active, finger, tool, box, items, draft, setDraft, toPoint, scope, measure, onHoldDecor, outlet, onDone }: Options) {
  /** 칸 밖으로 끌고 나간 동안 따로 그려 보이는 것. 칸의 그림은 칸 밖이 잘린다 */
  const [away, setAway] = useState<Item[] | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [loop, setLoop] = useState<Point[] | null>(null);
  /** 돌리는 동안의 각과, 돌리기 전의 네모 */
  const [turn, setTurn] = useState(0);
  const [dragging, setDragging] = useState(false);
  /** 붙여넣기 창을 띄운 자리. list는 클립보드를 펼친 상태 */
  const [paste, setPaste] = useState<{ at: Point; list: boolean } | null>(null);
  const drag = useRef<Dragging | null>(null);
  const hold = useRef<{ pointerId: number; x: number; y: number; timer: number } | null>(null);

  const release = () => {
    clearTimeout(hold.current?.timer);
    hold.current = null;
  };
  const clear = () => {
    setPicked([]);
    setPaste(null);
  };

  useEffect(clear, [tool, id]);
  useEffect(() => release, [id]);

  // 다른 곳을 누르면 고른 것을 놓는다.
  const open = picked.length > 0 || paste !== null;
  useEffect(() => {
    if (!open) return;
    const drop = (event: PointerEvent) => {
      const target = event.target as Element;
      if (!box.current!.contains(target) && !target.closest?.('.selection-menu')) clear();
    };
    document.addEventListener('pointerdown', drop, true);
    return () => document.removeEventListener('pointerdown', drop, true);
  }, [open]);

  /** 누르고 있으면 쓰던 선을 버리고, 붙인 것을 고르거나 붙여넣기 창을 띄운다 */
  function startHold(event: React.PointerEvent, point: Point) {
    const { pointerId, clientX, clientY } = event;
    const timer = window.setTimeout(() => {
      hold.current = null;
      drag.current = null;
      setLoop(null);
      if (!onHoldDecor(pointerId, point)) setPaste({ at: point, list: false });
    }, LONG_PRESS);
    hold.current = { pointerId, x: clientX, y: clientY, timer };
  }

  /**
   * 두 번째 손가락이 닿았다(두 손가락 확대). 첫 손가락으로 두르거나 끌던 것은 없던 일로 하고 true.
   * 펜으로 하던 것은 건드리지 않는다.
   */
  function pinched(pointerId: number): boolean {
    if (hold.current && hold.current.pointerId !== pointerId) release();
    const current = drag.current;
    if (!current?.touch || current.pointerId === pointerId) return false;
    drag.current = null;
    setGrabbing(false);
    setDragging(false);
    setTurn(0);
    setLoop(null);
    setDraft(null);
    setAway(null);
    setPicked(current.ids);
    return true;
  }

  /** 올가미의 누름이면 true. 펜은 두르고, 고른 것은 펜이나 손가락으로 만진다. */
  function down(event: React.PointerEvent, point: Point): boolean {
    release();
    setPaste(null);
    // 다른 도구에서 붙여넣은 것은 골라진 동안 그대로 끌고 키울 수 있다.
    if ((!active && !picked.length) || !items) return false;
    const [x, y] = point;
    const area = boundsOf(items, picked, measure);
    const frame = area && frameOf(area, unit);
    const grip = frame && gripsOf(frame, unit).find(([, gx, gy]) => Math.hypot(x - gx, y - gy) <= 13 * unit)?.[0];
    const inFrame = !!frame && x >= frame.left && x <= frame.right && y >= frame.top && y <= frame.bottom;
    const mode = grip ?? (inFrame ? 'move' : 'loop');
    if (!active && mode === 'loop') {
      setPicked([]);
      return false;
    }

    if (mode === 'loop' && event.pointerType !== 'pen' && !finger) {
      setPicked([]);
      startHold(event, point);
      return false;
    }
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    // 손가락으로 두를 때 화면이 같이 밀리지 않게
    if (finger) setGrabbing(true);
    drag.current = { pointerId: event.pointerId, mode, from: point, points: [point], items, ids: picked, next: null, touch: event.pointerType === 'touch' };
    if (mode === 'loop') {
      setPicked([]);
      startHold(event, point);
    } else {
      setGrabbing(true);
      setDragging(true);
    }
    return true;
  }

  function move(event: React.PointerEvent): boolean {
    const held = hold.current;
    if (held?.pointerId === event.pointerId && Math.hypot(event.clientX - held.x, event.clientY - held.y) > STILL) release();
    const current = drag.current;
    if (current?.pointerId !== event.pointerId) return false;
    const coalesced = event.nativeEvent.getCoalescedEvents?.() ?? [];
    const points = (coalesced.length ? coalesced : [event.nativeEvent]).map(toPoint);
    if (current.mode === 'loop') {
      current.points.push(...points);
      setLoop([...current.points]);
      return true;
    }
    const to = points[points.length - 1];
    if (!current.next && Math.hypot(to[0] - current.from[0], to[1] - current.from[1]) < 3 * unit) return true;
    const area = boundsOf(current.items, current.ids, measure)!;
    if (current.mode === 'move') {
      // 고른 것이 장 밖으로 나가 잃어버리지 않게 가운데는 안에 남긴다.
      const middle = { x: (area.left + area.right) / 2, y: (area.top + area.bottom) / 2 };
      // 바깥 장이 있으면 그 장 끝까지 갈 수 있다.
      const room = outlet ? { left: -outlet.x, top: -outlet.y, right: outlet.width - outlet.x, bottom: outlet.height - outlet.y } : { left: -pad, top: 0, right: width + pad, bottom: height };
      const dx = Math.max(room.left - middle.x, Math.min(room.right - middle.x, to[0] - current.from[0]));
      const dy = Math.max(room.top - middle.y, Math.min(room.bottom - middle.y, to[1] - current.from[1]));
      current.next = shiftItems(current.items, current.ids, dx, dy);
      current.out = !!outlet && (middle.x + dx < 0 || middle.x + dx > width || middle.y + dy < 0 || middle.y + dy > height);
      if (current.out) {
        setAway(itemsOf(current.next, current.ids));
        setDraft(current.items.filter((item) => !current.ids.includes(item.id)));
        return true;
      }
      setAway(null);
    } else {
      const change = pull(area, current.mode, current.from, to);
      current.next = reshapeItems(current.items, current.ids, change);
      setTurn(change.turn);
    }
    setDraft(current.next);
    return true;
  }

  function up(event: React.PointerEvent): boolean {
    if (hold.current?.pointerId === event.pointerId) release();
    const current = drag.current;
    if (current?.pointerId !== event.pointerId) return false;
    drag.current = null;
    setGrabbing(false);
    setDragging(false);
    setTurn(0);
    setLoop(null);
    setDraft(null);
    setAway(null);
    if (event.type !== 'pointerup') return true;
    if (current.mode === 'loop') setPicked(pickInside(current.items, current.points, scope, measure));
    else if (current.next && current.out && outlet) {
      // 칸 밖에 놓으면 바깥 장의 것이 된다.
      const moved = shiftItems(itemsOf(current.next, current.ids), current.ids, outlet.x, outlet.y);
      const there = store.items(outlet.id);
      if (there && store.transfer(id, current.items.filter((item) => !current.ids.includes(item.id)), outlet.id, [...there, ...moved])) clear();
    }
    else if (current.next) store.commit(id, current.next);
    return true;
  }

  function remove() {
    const current = store.items(id);
    if (current) store.commit(id, current.filter((item) => !picked.includes(item.id)));
    clear();
  }
  const copy = () => clipboard.copy(itemsOf(items ?? [], picked));
  /** 고른 필기를 스티커북의 '내 스티커' 장에 넣는다. 글·스티커·테이프는 담기지 않는다. */
  const making = useRef(false);
  const toSticker = async () => {
    // 만드는 동안 또 눌러도 같은 스티커가 두 번 들어가지 않게 한다.
    if (making.current) return;
    making.current = true;
    const tell = (message: string) => document.dispatchEvent(new CustomEvent('diary:notice', { detail: message }));
    try {
      const picture = pictureOf(items ?? [], picked);
      if (!picture) return tell('필기를 골라야 스티커로 만들 수 있어요.');
      await assets.addPicture(picture);
      tell("스티커북의 '내 스티커'에 넣었어요.");
    } catch (cause) {
      tell(cause instanceof Error ? cause.message : '스티커로 만들지 못했어요.');
    } finally {
      making.current = false;
    }
  };

  function put(copied: Item[], [x, y]: Point) {
    const current = store.items(id);
    if (!current) return;
    const added = clipboard.paste(copied, x, y);
    store.commit(id, [...current, ...added]);
    setPaste(null);
    setPicked(added.map((item) => item.id));
  }

  /** 페이지 좌표를 화면 좌표로 */
  const screen = (x: number, y: number) => {
    const bounds = box.current!.getBoundingClientRect();
    return { x: bounds.left + ((x + pad) / (width + pad * 2)) * bounds.width, y: bounds.top + (y / height) * bounds.height };
  };

  const shown = boundsOf(away ?? draft ?? items ?? [], picked, measure);
  // 돌리는 동안에는 처음 네모를 같은 각만큼 돌려 보인다.
  const frame = shown && frameOf(turn && drag.current ? boundsOf(drag.current.items, picked, measure)! : shown, unit);
  const dots = (points: Point[]) => points.map(([x, y]) => `${x},${y}`).join(' ');

  const overlay = (
    <>
      {(loop || frame) && (
        <svg className="lasso-layer" viewBox={`${-pad} 0 ${width + pad * 2} ${height}`} strokeWidth={1.2 * unit}>
          {away?.map((item) => {
            if (item.type === 'stroke') return <polyline key={item.id} points={dots(item.points)} stroke={item.color} strokeWidth={item.size} strokeLinejoin="round" />;
            const one = extentOf(item);
            return one && <rect key={item.id} x={one.left} y={one.top} width={one.right - one.left} height={one.bottom - one.top} />;
          })}
          {loop && <polyline points={dots(loop)} strokeDasharray={`${5 * unit} ${4 * unit}`} />}
          {frame && (
            <g transform={`rotate(${turn} ${(frame.left + frame.right) / 2} ${(frame.top + frame.bottom) / 2})`}>
              <rect x={frame.left} y={frame.top} width={frame.right - frame.left} height={frame.bottom - frame.top} />
              <line x1={(frame.left + frame.right) / 2} x2={(frame.left + frame.right) / 2} y1={frame.top} y2={frame.top - 24 * unit} />
              {gripsOf(frame, unit).map(([grip, x, y]) => (
                <g key={grip} data-grip={grip} transform={`translate(${x} ${y}) scale(${unit})`} strokeWidth={1.2}>
                  <circle r={grip === 'rotate' ? 8 : 4.5} />
                  {grip === 'rotate' && <path d="M-3.5 -1A3.7 3.7 0 0 1 3 -2.2M3.2 -4.6v2.6h-2.6M3.5 1A3.7 3.7 0 0 1 -3 2.2M-3.2 4.6v-2.6h2.6" />}
                </g>
              ))}
            </g>
          )}
        </svg>
      )}
      {frame && !dragging && (
        <SelectionMenu
          place={() => {
            const top = screen((frame.left + frame.right) / 2, frame.top);
            return { x: top.x, above: top.y - 40, below: screen(0, frame.bottom).y + 12 };
          }}
        >
          {(
            [
              ['잘라내기', () => (copy(), remove())],
              ['복사', copy],
              ['삭제', remove],
              ['스티커로 만들기', () => void toSticker()],
            ] as const
          ).map(([label, run]) => (
            <button
              key={label}
              onClick={() => {
                run();
                clear();
                // 올가미를 고르기 전의 도구로 돌아간다.
                if (active) onDone?.();
              }}
            >
              {label}
            </button>
          ))}
        </SelectionMenu>
      )}
      {paste && (
        <SelectionMenu
          place={() => {
            const at = screen(paste.at[0], paste.at[1]);
            return { x: at.x, above: at.y - 16, below: at.y + 16 };
          }}
        >
          {paste.list ? (
            clipboard.list().map((copied, i) => {
              const area = boundsOf(copied, copied.map((item) => item.id))!;
              return (
                <button key={i} className="clip" aria-label={`클립보드 ${i + 1}`} onClick={() => put(copied, paste.at)}>
                  <svg viewBox={`${area.left} ${area.top} ${area.right - area.left} ${area.bottom - area.top}`}>
                    {copied.map((item) => {
                      if (item.type === 'stroke') return <polyline key={item.id} points={dots(item.points)} stroke={item.color} strokeWidth={item.size} />;
                      // 글·스티커·테이프는 자리만 보여 준다.
                      const one = extentOf(item)!;
                      return <rect key={item.id} x={one.left} y={one.top} width={one.right - one.left} height={one.bottom - one.top} fill="#8883" stroke="none" />;
                    })}
                  </svg>
                </button>
              );
            })
          ) : (
            <>
              <button disabled={!clipboard.list().length} onClick={() => put(clipboard.list()[0], paste.at)}>
                붙여넣기
              </button>
              <button disabled={!clipboard.list().length} onClick={() => setPaste({ ...paste, list: true })}>
                클립보드
              </button>
            </>
          )}
        </SelectionMenu>
      )}
    </>
  );

  /** 올가미가 아닌 도구에서 빈 곳을 꾹 눌렀을 때 */
  function pasteAt(at: Point) {
    setPicked([]);
    setPaste({ at, list: false });
  }

  return { down, move, up, pinched, pasteAt, overlay };
}
