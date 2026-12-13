import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import { tapOnlyCloses } from '../ink/dismiss';
import { isDoubleTap, isTap, type Stroke } from '../ink/doubletap';
import { gestureRecent, hasBarrel, isApple, markPen, penRecent, setGrabbing } from '../ink/input';
import { isNative } from '../store/standalone';
import { render } from '../ink/render';
import { DecorLayer } from '../decor/DecorShapes';
import { extentOf, pickInside } from '../ink/lasso';
import { clipboard } from '../store/clipboard';
import { decorAt, handles, inside, isDecor, moved, reorder, resized } from '../decor/geometry';
import { assets } from '../store/assets';
import { store } from '../store/surfaces';
import { lasso } from '../tools/lasso';
import { text } from '../tools/text';
import { writtenRect } from '../text/extent';
import { TextLayer } from './TextLayer';
import { useLasso, type Outlet } from './useLasso';
import { eraser } from '../tools';
import { tape, tapeWidth } from '../tools/decor';
import type { DecorItem, Item, LineStyle, Point, PointerTool, ToolSession } from '../tools/types';
import { follow, gridText, selectionPoints, type Trail } from './barrel';
import { DecorMenu } from './DecorMenu';

export interface Brush {
  tool: PointerTool;
  color: string;
  size: number;
  variant?: string;
  line?: LineStyle;
  eraserSize: number;
  eraserVariant?: string;
}

interface Props {
  id: string;
  width: number;
  height: number;
  /** 왼쪽·오른쪽에 더 쓸 수 있는 여백(페이지 좌표). 좌표 0은 그만큼 안쪽이다. */
  pad?: number;
  brush: Brush;
  /** 확대 배율. 글씨가 흐려지지 않게 해상도를 맞춘다. */
  zoom?: number;
  /** 스티커처럼 한 번 붙이면 끝나는 것을 붙였을 때 */
  onPlaced?(): void;
  /** 올가미의 선택지를 누른 뒤 */
  onLassoDone?(): void;
  /** 펜으로 톡톡 쳤을 때 */
  onUndo(): void;
  /** 펜으로 같은 자리를 두 번 톡 치면 되돌리는 기능을 쓰는지 */
  tapUndo?: boolean;
  /** 긋고 멈추면 반듯한 도형으로 보정하는지 */
  shapeFix?: boolean;
  /** 손가락으로도 쓰기 */
  finger?: boolean;
  /** 어두운 속지 */
  night?: boolean;
  /** 잠근 장: 누르기(날짜 고르기)만 받고 아무것도 바꾸지 않는다 */
  readOnly?: boolean;
  /** 올가미로 끌어내 넘길 수 있는 바깥 장 */
  outlet?: Outlet;
  /** 올가미가 필기 말고 글·스티커도 고르는지 */
  lassoWith?: { text: boolean; decor: boolean };
  /** 손가락(또는 마우스 클릭)으로 누른 위치 */
  onTap?(x: number, y: number): void;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}

/** 캔버스 하나의 최대 픽셀 수. 태블릿 메모리를 넘기지 않는다. */
const MAX_PIXELS = 9_000_000;

/** 선을 긋고 이만큼(ms) 멈춰 있으면 도형으로 보정한다 */
const HOLD = 800;
/** 멈춘 것을 못 알아챘어도, 이만큼 멈췄다가 펜을 떼면 보정한다 */
const HOLD_ON_LIFT = 600;
/** 이 거리(px) 안의 움직임은 손 떨림으로 보고 멈춘 것으로 친다 */
const STILL = 12;
/** 붙인 것 위에서 이만큼(ms) 누르고 있으면 수정할 수 있게 고른다 */
const LONG_PRESS = 550;

/** 직전의 펜 톡. added는 그 톡이 남긴 저장 상태(점)이다. */
let lastTap: (Stroke & { id: string; added: Item[] | null }) | null = null;

interface Writing {
  pointerId: number;
  session: ToolSession;
  stroke: Stroke;
  pen: boolean;
  /** 톡 치고 끝나면 남기지 않는다(고른 것이나 쓰던 글을 마치는 누름) */
  closes: boolean;
  before: Item[];
  /** 멈춤을 재는 기준 위치 */
  rest: { x: number; y: number; time: number; timer: number };
}

export function InkSurface({ id, width, height, pad = 0, brush, zoom = 1, finger = false, onUndo, tapUndo = true, shapeFix = true, onPlaced, onLassoDone, onTap, night = false, readOnly = false, lassoWith = { text: false, decor: false }, outlet, className, style, children }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const inkCanvas = useRef<HTMLCanvasElement>(null);
  const liveCanvas = useRef<HTMLCanvasElement>(null);
  const [pixels, setPixels] = useState({ width: 0, height: 0 });
  const [draft, setDraft] = useState<Item[] | null>(null);
  const writing = useRef<Writing | null>(null);
  const tap = useRef<{ pointerId: number; x: number; y: number; time: number } | null>(null);
  /** 글자 선택으로 지우는 중인 작업 */
  const selecting = useRef<{ session: ToolSession; timer: number } | null>(null);
  const trail = useRef<Trail | null>(null);

  /** 고른 꾸미기 */
  const [chosen, setChosen] = useState<string | null>(null);
  /** 확대하지 않았을 때 화면 1px이 페이지 좌표로 얼마인지 */
  const [pixel, setUnit] = useState(1);
  // 확대해도 단추와 손떨림 허용 범위는 화면 크기 그대로 둔다.
  const unit = pixel / zoom;
  const total = width + pad * 2;
  const [menu, setMenu] = useState(false);
  /** 길게 눌러 골라서, 펜으로도 옮길 수 있는 상태 */
  const armed = useRef(false);
  const press = useRef<{ pointerId: number; x: number; y: number; timer: number } | null>(null);
  const endPress = () => {
    clearTimeout(press.current?.timer);
    press.current = null;
  };
  /** 꾸미기를 옮기거나 키우는 중 */
  const editing = useRef<{ pointerId: number; mode: 'move' | 'resize' | 'remove' | 'edit' | 'flip'; item: DecorItem; x: number; y: number; next: DecorItem | null } | null>(null);

  useSyncExternalStore(store.subscribe, store.version);
  useSyncExternalStore(assets.subscribe, assets.version);
  const items = store.items(id);

  useEffect(() => store.load(id), [id]);

  // 애플펜슬: 사파리의 손글씨 입력(Scribble)·글자 선택·돋보기가 획을 가로채지 않게 한다.
  // 손가락 터치는 그대로 둔다.
  useEffect(() => {
    const element = box.current!;
    const hold = (event: TouchEvent) => {
      const stylus = [...event.changedTouches].some((touch) => (touch as Touch & { touchType?: string }).touchType === 'stylus');
      // 글상자를 누를 때는 막지 않는다. 막으면 자판이 뜨지 않는다.
      if (stylus && event.cancelable && !(event.target as Element).closest('.text-layer.editable')) event.preventDefault();
    };
    element.addEventListener('touchstart', hold, { passive: false });
    element.addEventListener('touchmove', hold, { passive: false });
    return () => {
      element.removeEventListener('touchstart', hold);
      element.removeEventListener('touchmove', hold);
    };
  }, []);

  // 쓰는 도중에 영역이 바뀌거나 닫혀도 획을 잃지 않는다.
  useEffect(
    () => () => {
      clearTimeout(writing.current?.rest.timer);
      clearTimeout(press.current?.timer);
      writing.current?.session.end();
      writing.current = null;
    },
    [id],
  );

  useLayoutEffect(() => {
    const element = box.current!;
    const measure = () => {
      const density = window.devicePixelRatio || 1;
      const area = element.clientWidth * element.clientHeight || 1;
      const ratio = Math.min(density * zoom, Math.max(density, Math.sqrt(MAX_PIXELS / area)));
      setPixels({ width: Math.round(element.clientWidth * ratio), height: Math.round(element.clientHeight * ratio) });
      setUnit(total / (element.clientWidth || total));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [zoom, total]);

  // 다른 곳을 누르면 고른 것을 놓는다.
  useEffect(() => {
    if (!chosen) return;
    const drop = (event: PointerEvent) => {
      const target = event.target as Element;
      if (!box.current!.contains(target) && !target.closest?.('.decor-menu')) setChosen(null);
    };
    document.addEventListener('pointerdown', drop, true);
    return () => document.removeEventListener('pointerdown', drop, true);
  }, [chosen]);

  useEffect(() => () => setGrabbing(false), []);
  useEffect(() => setMenu(false), [chosen]);

  useLayoutEffect(() => {
    render(inkCanvas.current!, draft ?? items ?? [], width, pad, night);
  }, [draft, items, pixels, width, pad, night]);

  function toPoint(event: { clientX: number; clientY: number; pressure?: number }): Point {
    const bounds = box.current!.getBoundingClientRect();
    const round = (n: number) => Math.round(n * 10) / 10;
    return [
      round(((event.clientX - bounds.left) / bounds.width) * total - pad),
      round(((event.clientY - bounds.top) / bounds.height) * height),
      Math.round((event.pressure ?? 0.5) * 1000) / 1000,
    ];
  }

  function startSession(tool: PointerTool, point: Point, simulatePressure: boolean, current: Item[]): ToolSession {
    return tool.start(
      {
        items: current,
        color: brush.color,
        size: tool === eraser ? brush.eraserSize : brush.size,
        variant: tool === eraser ? brush.eraserVariant : brush.variant,
        line: brush.line,
        simulatePressure,
        preview: (item) => render(liveCanvas.current!, item ? [item] : [], width, pad, night),
        draft: setDraft,
        commit: (next) => store.commit(id, next),
        width,
        height,
        pad,
        select: (itemId) => {
          armed.current = false;
          setChosen(itemId);
          onPlaced?.();
        },
      },
      point,
    );
  }

  // 아래의 선택 처리는 화면이 다시 그려져도 이어져야 하므로 최신 함수를 ref로 읽는다.
  const latest = useRef({ startSession, toPoint });
  latest.current = { startSession, toPoint };

  function endSelectingSession() {
    const active = selecting.current;
    if (!active) return;
    selecting.current = null;
    clearTimeout(active.timer);
    active.session.end();
  }

  function finishSelecting() {
    const used = selecting.current || trail.current;
    trail.current = null;
    if (!used) return;
    endSelectingSession();
    // 선택을 풀어야 안드로이드의 복사 메뉴와 손잡이가 사라진다.
    getSelection()?.removeAllRanges();
  }

  useEffect(() => {
    // S펜 버튼 지우개는 글자 선택을 읽는다. 아이패드에서는 쓰다가 생긴 선택까지 지우기가 되므로 끈다.
    // 안드로이드 앱은 버튼 신호를 안드로이드 쪽 코드(MainActivity)가 지우개 필기로 바꿔 주므로 글자판이 필요 없다.
    if (isApple() || isNative) return;
    const onSelection = () => {
      // 평범한 펜·손가락·마우스가 닿아 있을 때의 선택은 지우개가 아니다.
      if (writing.current || tap.current) return;
      const found = grid.current && selectionPoints(grid.current);
      if (!found) {
        trail.current = null;
        return;
      }
      markPen();
      const step = follow(trail.current, found);
      trail.current = step.trail;
      if (!step.erase) return;
      const { startSession, toPoint } = latest.current;
      // 이어지지 않는 곳은 따로 지우기 시작한다.
      if (!step.joined) endSelectingSession();
      if (!selecting.current) {
        const current = store.items(id);
        if (!current) return;
        selecting.current = { session: startSession(eraser, toPoint(step.erase.from), false, current), timer: 0 };
      }
      selecting.current.session.move([toPoint(step.erase.to)]);
      // 펜을 멀리 떼어 아무 신호가 없을 때를 위한 마무리. 긋다가 잠깐 멈춘 것과 헷갈리지 않게 넉넉히 둔다.
      clearTimeout(selecting.current.timer);
      selecting.current.timer = window.setTimeout(finishSelecting, 2500);
    };
    document.addEventListener('selectionchange', onSelection);
    // 다른 일(쓰기, 되돌리기)을 시작하기 전에 지우던 것을 먼저 저장한다. 늦게 저장하면 새 작업을 덮어쓴다.
    document.addEventListener('pointerdown', finishSelecting, true);
    return () => {
      document.removeEventListener('selectionchange', onSelection);
      document.removeEventListener('pointerdown', finishSelecting, true);
      finishSelecting();
    };
  }, [id]);

  /** 필기·누르기 신호가 정상으로 온 동안에는 글자가 선택되지 않게 한다(길게 누르기 방지). */
  function lockGrid(locked: boolean) {
    if (grid.current) grid.current.style.userSelect = locked ? 'none' : 'text';
  }

  /** 꾸미기를 누른 것이면 옮기기·크기 바꾸기를 시작하고 true */
  function grabDecor(event: React.PointerEvent, point: Point, current: Item[], canPick: boolean): boolean {
    const [x, y] = point;
    const selected = current.filter(isDecor).find((item) => item.id === chosen);
    let mode: 'move' | 'resize' | 'remove' | 'edit' | 'flip' = 'move';
    let item: DecorItem | undefined;
    if (selected) {
      const knobs = handles(selected, unit);
      const near = (at: { x: number; y: number }) => Math.hypot(x - at.x, y - at.y) <= 15 * unit;
      if (near(knobs.remove)) [mode, item] = ['remove', selected];
      else if (near(knobs.edit)) [mode, item] = ['edit', selected];
      else if (near(knobs.resize)) [mode, item] = ['resize', selected];
      else if (knobs.flip && near(knobs.flip)) [mode, item] = ['flip', selected];
      // 펜과 손가락은 길게 눌러 고른 것만 끌어 옮긴다.
      else if (event.pointerType !== 'mouse' && armed.current && decorAt([selected], x, y)) item = selected;
    }
    // 손가락은 바로 잡지 않는다. 꾹 눌러야 고른다.
    if (!item && canPick && event.pointerType !== 'touch') {
      item = decorAt(current, x, y);
      if (item && item.id !== chosen) armed.current = false;
    }
    if (!item) {
      if (chosen) setChosen(null);
      return false;
    }
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    if (event.pointerType !== 'mouse' && mode === 'edit') armed.current = true;
    setChosen(item.id);
    setGrabbing(true);
    editing.current = { pointerId: event.pointerId, mode, item, x, y, next: null };
    return true;
  }

  /** 꾹 눌러 고른 것. 손을 떼지 않고 바로 끌 수 있고, 펜으로도 옮긴다. */
  function chooseByPress(item: DecorItem, pointerId: number, x: number, y: number) {
    lastTap = null;
    armed.current = true;
    setChosen(item.id);
    setGrabbing(true);
    editing.current = { pointerId, mode: 'move', item, x, y, next: null };
  }

  /** 올가미가 아닌 도구로 빈 곳을 꾹 눌러 붙여넣을 수 있는지. 붙여넣을 것이 있고 누른 자리에 아무것도 없을 때 */
  function canPaste(point: Point, current: Item[]): boolean {
    if (brush.tool === lasso || !clipboard.list().length) return false;
    const [x, y] = point;
    const reach = 10 * unit;
    const around: Point[] = [[x - reach, y - reach, 0], [x + reach, y - reach, 0], [x + reach, y + reach, 0], [x - reach, y + reach, 0]];
    if (decorAt(current, x, y) || pickInside(current, around).length) return false;
    return !current.some((item) => {
      const area = item.type === 'text' ? extentOf(item) : null;
      return !!area && x >= area.left && x <= area.right && y >= area.top && y <= area.bottom;
    });
  }

  /** 손가락으로 붙인 것을 그대로 누르고 있으면 그것을 고른다(쓰지 않는 손가락) */
  function holdDecor(event: React.PointerEvent, point: Point, current: Item[]) {
    endPress();
    const [x, y] = point;
    const item = decorAt(current, x, y);
    if (!item && !canPaste(point, current)) return;
    const { pointerId, clientX, clientY } = event;
    const timer = window.setTimeout(() => {
      press.current = null;
      tap.current = null;
      if (item) chooseByPress(item, pointerId, x, y);
      else lassoed.pasteAt(point);
    }, LONG_PRESS);
    press.current = { pointerId, x: clientX, y: clientY, timer };
  }

  /** 붙인 것 위에서 그대로 누르고 있으면, 쓰던 것을 버리고 그것을 고른다 */
  function startPress(event: React.PointerEvent, point: Point, current: Item[]) {
    const [x, y] = point;
    const item = decorAt(current, x, y);
    if (!item && !canPaste(point, current)) return;
    const { pointerId, clientX, clientY } = event;
    const timer = window.setTimeout(() => {
      press.current = null;
      const active = writing.current;
      if (active?.pointerId !== pointerId) return;
      // 붙여넣기는 가만히 누른 때만. 작은 글씨를 천천히 쓰는 것과 헷갈리지 않게 한다.
      if (!item && active.stroke.travel > 6) return;
      writing.current = null;
      clearTimeout(active.rest.timer);
      active.session.cancel();
      if (item) return chooseByPress(item, pointerId, x, y);
      lastTap = null;
      setGrabbing(false);
      lassoed.pasteAt(point);
    }, LONG_PRESS);
    press.current = { pointerId, x: clientX, y: clientY, timer };
  }

  function dragDecor(point: Point) {
    const edit = editing.current!;
    const [x, y] = point;
    // 손이 조금 떨린 것은 옮긴 것으로 치지 않는다.
    if (edit.mode === 'remove' || edit.mode === 'edit' || edit.mode === 'flip' || (!edit.next && Math.hypot(x - edit.x, y - edit.y) < 5 * unit)) return;
    edit.next = inside(edit.mode === 'move' ? moved(edit.item, x - edit.x, y - edit.y) : resized(edit.item, x, y, width), width, height, pad);
    setDraft((store.items(id) ?? []).map((item) => (item.id === edit.item.id ? edit.next! : item)));
  }

  /** 순서는 그대로 두고 바꾼 것만 갈아 끼운다 */
  function change(next: DecorItem) {
    const current = store.items(id);
    if (current) store.commit(id, current.map((item) => (item.id === next.id ? next : item)));
  }

  function remove(itemId: string) {
    const current = store.items(id);
    if (current) store.commit(id, current.filter((item) => item.id !== itemId));
    setChosen(null);
  }

  function dropDecor(done: boolean) {
    const edit = editing.current!;
    editing.current = null;
    setGrabbing(false);
    setDraft(null);
    if (!done) return;
    if (edit.mode === 'remove') remove(edit.item.id);
    else if (edit.mode === 'edit') setMenu((open) => !open);
    else if (edit.mode === 'flip' && edit.item.type === 'sticker') change({ ...edit.item, flip: !edit.item.flip });
    else if (edit.next) change(edit.next);
  }

  function onPointerDown(event: React.PointerEvent) {
    const point = toPoint(event);
    const { pointerType } = event;
    if (pointerType === 'pen') markPen();
    lockGrid(true);

    if (readOnly) {
      tap.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, time: performance.now() };
      return;
    }

    // 손바닥이 닿은 것은 꾸미기를 붙이거나 옮기지 않는다.
    const palm = pointerType === 'touch' && penRecent();
    const placing = !!brush.tool.anyPointer && !palm && (pointerType !== 'mouse' || event.button === 0);
    const fingerWrites = finger && pointerType === 'touch' && !palm;
    const writes = placing || ((pointerType === 'pen' || fingerWrites) && !brush.tool.anyPointer);
    // 손바닥이 먼저 닿아 그리던 것이 있어도 펜이 먼저다.
    if (pointerType === 'pen' && writing.current && !writing.current.pen) {
      endPress();
      clearTimeout(writing.current.rest.timer);
      writing.current.session.cancel();
      writing.current = null;
      setGrabbing(false);
    }

    // 두 번째 손가락이 닿으면 두 손가락 확대다. 하던 붙이기·옮기기는 없던 일로 한다.
    if (pointerType === 'touch' && !palm) {
      if (lassoed.pinched(event.pointerId)) return;
      if (editing.current && editing.current.pointerId !== event.pointerId) {
        dropDecor(false);
        return;
      }
      const placingNow = writing.current;
      if ((brush.tool.anyPointer || finger) && placingNow && !placingNow.pen && placingNow.pointerId !== event.pointerId) {
        endPress();
        writing.current = null;
        clearTimeout(placingNow.rest.timer);
        placingNow.session.cancel();
        setGrabbing(false);
        return;
      }
    }

    // 고른 것의 단추는 펜으로도 누른다. 꾸미기 자체는 손가락·마우스로 옮긴다(펜은 그 위에 쓴다).
    if (items && !palm && !writing.current && grabDecor(event, point, items, !writes && pointerType !== 'pen')) return;

    if (!palm && !writing.current && !hasBarrel(event) && lassoed.down(event, point)) return;

    if (!writes) {
      tap.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, time: performance.now() };
      // 올가미 도구에서는 올가미가 꾹 누름을 맡는다. 두 손가락(확대)이면 그만둔다.
      if ((pointerType === 'touch' || (pointerType === 'mouse' && event.button === 0)) && !palm && items && brush.tool !== lasso && event.isPrimary) holdDecor(event, point, items);
      else if (!event.isPrimary) endPress();
      return;
    }
    if (writing.current || !items) return;

    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    tap.current = null;

    // 버튼(또는 지우개 끝)을 접촉 신호로 알려 주는 기기에서는 바로 지우개
    const penButton = hasBarrel(event);
    if (brush.tool.anyPointer || fingerWrites) setGrabbing(true);
    const session = startSession(penButton ? eraser : brush.tool, point, pointerType !== 'pen', items);
    writing.current = {
      pointerId: event.pointerId,
      session,
      pen: pointerType === 'pen',
      // 테이프도 고른 것을 놓는 첫 톡에는 새로 붙이지 않는다.
      closes: (brush.tool === tape || !brush.tool.anyPointer) && tapOnlyCloses(),
      before: items,
      stroke: { x: event.clientX, y: event.clientY, time: performance.now(), duration: 0, travel: 0 },
      rest: { x: event.clientX, y: event.clientY, time: performance.now(), timer: 0 },
    };
    if (!penButton) startPress(event, point, items);
  }

  function onPointerMove(event: React.PointerEvent) {
    if (event.pointerType === 'pen') {
      markPen();
      if (!writing.current) {
        // 떠 있는 신호: 선택으로 지우던 것은 끝났고, 다음 접촉을 위해 글자판을 풀어 둔다.
        if (event.pressure === 0) {
          finishSelecting();
          tap.current = null;
          lockGrid(false);
        }
        // 버튼을 누른 채 대면 pointerdown 없이 움직임만 오는 기기가 있다.
        if (event.pressure > 0 && hasBarrel(event)) onPointerDown(event);
      }
    }
    const held = press.current;
    if (held?.pointerId === event.pointerId && Math.hypot(event.clientX - held.x, event.clientY - held.y) > STILL) endPress();
    if (editing.current?.pointerId === event.pointerId) {
      dragDecor(toPoint(event));
      return;
    }
    if (lassoed.move(event)) return;
    const active = writing.current;
    if (active?.pointerId !== event.pointerId) return;
    const { stroke, rest, session } = active;
    stroke.travel = Math.max(stroke.travel, Math.hypot(event.clientX - stroke.x, event.clientY - stroke.y));
    const native = event.nativeEvent;
    const coalesced = native.getCoalescedEvents?.() ?? [];
    // 펜이 곧 갈 자리를 조금 앞서 그려, 선이 뒤따라오는 느낌을 줄인다.
    const ahead = event.pointerType === 'pen' ? (native.getPredictedEvents?.() ?? []).slice(0, 2) : [];
    session.move((coalesced.length ? coalesced : [native]).map(toPoint), ahead.map(toPoint));

    if (shapeFix && session.snap && Math.hypot(event.clientX - rest.x, event.clientY - rest.y) > STILL) {
      clearTimeout(rest.timer);
      const timer = window.setTimeout(() => session.snap?.(), HOLD);
      active.rest = { x: event.clientX, y: event.clientY, time: performance.now(), timer };
    }
  }

  function finishStroke(lifted: boolean) {
    const { session, stroke, pen, closes, before, rest } = writing.current!;
    writing.current = null;
    clearTimeout(rest.timer);
    stroke.duration = performance.now() - stroke.time;

    setGrabbing(false);
    if (closes && lifted && isTap(stroke)) {
      session.cancel();
      lastTap = null;
      return;
    }
    // 손가락으로 쓸 때도 날짜를 톡 누르면 고른다.
    if (!pen && finger && lifted && onTap && !brush.tool.anyPointer && isTap(stroke)) {
      session.cancel();
      const [tx, ty] = toPoint({ clientX: stroke.x, clientY: stroke.y });
      onTap(tx, ty);
      return;
    }
    if (tapUndo && pen && lifted && !brush.tool.anyPointer && lastTap?.id === id && isDoubleTap(lastTap, stroke)) {
      session.cancel();
      // 첫 번째 톡이 남긴 점은 흔적 없이 없애고, 그 전 작업을 되돌린다.
      if (lastTap.added) store.discard(id, lastTap.added);
      lastTap = null;
      onUndo();
      return;
    }
    if (shapeFix && performance.now() - rest.time >= HOLD_ON_LIFT) session.snap?.();
    session.end();
    const after = store.items(id)!;
    lastTap = pen && lifted && isTap(stroke) ? { ...stroke, id, added: after === before ? null : after } : null;
  }

  function onPointerEnd(event: React.PointerEvent) {
    lockGrid(false);
    if (press.current?.pointerId === event.pointerId) endPress();
    if (editing.current?.pointerId === event.pointerId) {
      dropDecor(event.type === 'pointerup');
      return;
    }
    if (lassoed.up(event)) return;
    if (writing.current?.pointerId === event.pointerId) {
      finishStroke(event.type === 'pointerup');
      return;
    }
    const start = tap.current;
    if (start?.pointerId !== event.pointerId) return;
    tap.current = null;

    // 손바닥이 닿은 것을 누르기로 보지 않는다.
    const palm = event.pointerType === 'touch' && penRecent();
    const moved = Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10;
    if (event.type !== 'pointerup' || palm || gestureRecent() || moved || performance.now() - start.time > 500) return;
    const [x, y] = toPoint(event);
    onTap?.(x, y);
  }

  const lassoed = useLasso({
    outlet,
    id,
    width,
    height,
    pad,
    unit,
    active: brush.tool === lasso,
    finger,
    tool: brush.tool,
    box,
    items,
    draft,
    setDraft,
    toPoint,
    scope: lassoWith,
    // 글상자의 높이와 글씨가 있는 곳은 화면에 그려진 것에서 읽는다.
    measure: (boxId) => {
      const element = box.current?.querySelector<HTMLElement>(`[data-box="${boxId}"]`);
      if (!element) return undefined;
      const bounds = element.getBoundingClientRect();
      // 화면 px을 페이지 좌표로
      const k = element.offsetWidth / (bounds.width || 1);
      const written = writtenRect(element.querySelector('.text-content')!);
      return {
        left: written ? (written.left - bounds.left) * k : 0,
        width: written ? (written.right - written.left) * k : element.offsetWidth,
        height: element.offsetHeight,
      };
    },
    onDone: onLassoDone,
    onHoldDecor(pointerId, [x, y]) {
      const item = decorAt(store.items(id) ?? [], x, y);
      if (item) chooseByPress(item, pointerId, x, y);
      return !!item;
    },
  });
  const picked = draft ? undefined : items?.filter(isDecor).find((item) => item.id === chosen);

  return (
    <div
      ref={box}
      className={`surface ${className ?? ''}`}
      style={style}
      data-w={width}
      data-h={height}
      data-pad={pad}
      data-locked={readOnly || undefined}
      data-surface={id}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onContextMenu={(event) => event.preventDefault()}
    >
      <svg viewBox={`${-pad} 0 ${total} ${height}`}>{children}</svg>
      <DecorLayer items={draft ?? items ?? []} width={width} height={height} pad={pad} selected={chosen} unit={unit} />
      {menu && picked && (
        <DecorMenu
          item={picked}
          surface={box}
          width={width}
          height={height}
          pad={pad}
          base={tapeWidth(width)}
          onChange={(next) => change(inside(next, width, height, pad))}
          onOrder={(how) => {
            const current = store.items(id);
            if (!current) return;
            const next = reorder(current, picked.id, how);
            if (next !== current) store.commit(id, next);
          }}
          onRemove={() => remove(picked.id)}
        />
      )}
      <canvas ref={inkCanvas} width={pixels.width} height={pixels.height} />
      <canvas ref={liveCanvas} width={pixels.width} height={pixels.height} />
      {lassoed.overlay}
      <TextLayer
        items={draft ?? items}
        editable={!readOnly && brush.tool === text && !!items && !chosen}
        scale={1 / pixel}
        zoom={zoom}
        width={width}
        height={height}
        pad={pad}
        onHold={(at) => {
          if (items && canPaste(at, items)) lassoed.pasteAt(at);
        }}
        onChange={(change) => {
          const current = store.items(id);
          if (!current) return;
          const next = change(current);
          if (next !== current) store.commit(id, next);
        }}
      />
      {/* S펜 버튼을 누른 채 대면 안드로이드가 이 글자를 선택한다 */}
      {!isApple() && !isNative && (
        <div ref={grid} className="barrel-grid" aria-hidden>
          {gridText(pixels.width, pixels.height)}
        </div>
      )}
    </div>
  );
}
