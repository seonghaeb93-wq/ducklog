// 글상자 층. 텍스트 도구일 때만 눌리고, 다른 도구일 때는 필기가 그대로 지나간다.
import { Move, MoveHorizontal, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { flushSync } from 'react-dom';
import { tapOnlyCloses } from '../ink/dismiss';
import { isBlank, sanitize } from '../text/html';
import { newId } from '../tools/decor';
import type { Item, Point, TextItem } from '../tools/types';
import { TextBar } from './TextBar';

const WIDTH = 360;
/** 알아서 늘어나는 상자가 가장 좁을 때의 폭 */
const NARROW = 60;
/** 상자를 이만큼(화면 px) 끌면 옮기는 것으로 본다 */
const DRAG = 8;
/** 이보다 오래 누른 뒤에 끄는 것은 글자를 고르는 것이다 */
const HELD = 400;

interface Props {
  items: Item[] | undefined;
  editable: boolean;
  /** 페이지 좌표 1이 화면에서 몇 px인지 */
  scale: number;
  /** 확대 배율. 손잡이 단추는 확대해도 화면에서 같은 크기로 둔다 */
  zoom: number;
  width: number;
  height: number;
  pad: number;
  /** 지금 저장된 목록에 변화를 줘서 저장한다 */
  onChange(change: (items: Item[]) => Item[]): void;
  /** 빈 곳을 꾹 눌렀다(붙여넣기) */
  onHold(point: Point): void;
}

export function TextLayer({ items, editable, scale, zoom, width, height, pad, onChange, onHold }: Props) {
  const layer = useRef<HTMLDivElement>(null);
  /** 아직 저장하지 않은 새 상자. 글을 쓰면 저장한다. */
  const [fresh, setFresh] = useState<TextItem | null>(null);
  /** 지금 고치는 상자 */
  const [active, setActive] = useState<string | null>(null);
  const tap = useRef<{ x: number; y: number; closes: boolean } | null>(null);
  const hold = useRef(0);
  const release = () => clearTimeout(hold.current);
  useEffect(() => release, []);

  const saved = (items ?? []).filter((item): item is TextItem => item.type === 'text');
  const boxes = fresh && !saved.some((box) => box.id === fresh.id) ? [...saved, fresh] : saved;

  useEffect(() => {
    if (editable) return;
    setFresh(null);
    setActive(null);
  }, [editable]);

  const save = (box: TextItem) =>
    onChange((current) => {
      const old = current.find((item) => item.id === box.id);
      if (old?.type === 'text' && old.html === box.html && old.x === box.x && old.y === box.y && old.w === box.w && old.line === box.line && old.fixed === box.fixed) return current;
      return old ? current.map((item) => (item.id === box.id ? box : item)) : [...current, box];
    });
  const remove = (id: string) => {
    onChange((current) => (current.some((item) => item.id === id) ? current.filter((item) => item.id !== id) : current));
    setFresh((box) => (box?.id === id ? null : box));
    setActive(null);
  };

  /** (x, y)에 새 상자를 만들고 바로 자판이 뜨게 한다. 같은 누름 안에서 초점을 줘야 한다. */
  function add(x: number, y: number) {
    const left = Math.max(-pad, Math.min(x, width + pad - 120));
    const box: TextItem = { type: 'text', id: newId(), x: left, y: Math.max(0, Math.min(y, height - 40)), w: Math.min(WIDTH, width + pad - left), html: '' };
    flushSync(() => {
      setFresh(box);
      setActive(box.id);
    });
    focus(box.id);
  }

  function focus(id: string) {
    const content = layer.current!.querySelector<HTMLElement>(`[data-box="${id}"] .text-content`);
    if (content && document.activeElement !== content) content.focus();
  }

  /** 쓰는 상자의 줄 간격을 바꾼다 */
  function setLine(line: number) {
    const box = boxes.find((item) => item.id === active);
    const content = layer.current!.querySelector(`[data-box="${active}"] .text-content`);
    if (!box || !content) return;
    const next = { ...box, line, html: sanitize(content.innerHTML) };
    if (fresh?.id === box.id) setFresh(next);
    if (!isBlank(next.html)) save(next);
  }

  const point = (event: { clientX: number; clientY: number }) => {
    const bounds = layer.current!.getBoundingClientRect();
    return { x: ((event.clientX - bounds.left) / bounds.width) * (width + pad * 2) - pad, y: ((event.clientY - bounds.top) / bounds.height) * height };
  };

  if (!boxes.length && !editable) return null;

  return (
    <div
      ref={layer}
      className={editable ? 'text-layer editable' : 'text-layer'}
      style={{ width: width + pad * 2, height, transform: `scale(${scale})`, '--k': 1 / (scale * zoom) } as CSSProperties}
      // 텍스트 도구일 때의 누름은 필기로 넘기지 않는다.
      {...(editable && {
        onPointerDown: (event: React.PointerEvent) => {
          event.stopPropagation();
          tap.current = event.target === layer.current ? { x: event.clientX, y: event.clientY, closes: tapOnlyCloses() } : null;
          // 손가락·펜은 뗀 뒤에 마우스 신호가 따라와 방금 준 초점을 뺏는다. 그 신호를 막는다.
          if (tap.current) event.preventDefault();
          release();
          if (!tap.current) return;
          const at = point(event);
          hold.current = window.setTimeout(() => {
            // 꾹 누른 손을 떼는 것으로는 글상자를 만들지 않는다.
            tap.current = null;
            onHold([at.x, at.y, 0.5]);
          }, 550);
        },
        // 글 바깥(빈 곳·테두리)을 누른 것이 글의 초점을 가져가지 않게 한다.
        onMouseDown: (event: React.MouseEvent) => {
          if (!(event.target as Element).closest('.text-content')) event.preventDefault();
        },
        // 자판이 안 올라온 기기를 위해 누름이 끝난 뒤 한 번 더 초점을 준다.
        onClick: () => {
          if (active) focus(active);
        },
        onPointerMove: (event: React.PointerEvent) => {
          event.stopPropagation();
          const from = tap.current;
          if (from && Math.hypot(event.clientX - from.x, event.clientY - from.y) > 10) release();
        },
        onPointerCancel: release,
        onPointerUp: (event: React.PointerEvent) => {
          event.stopPropagation();
          release();
          const from = tap.current;
          tap.current = null;
          if (!from || Math.hypot(event.clientX - from.x, event.clientY - from.y) > 10) return;
          // 글을 쓰던 중이거나 스티커를 고른 채 빈 곳을 누르면 마치기만 한다. 빈 상자였다면 누른 곳에 새로 만든다.
          const focused = document.activeElement as HTMLElement | null;
          if (focused?.closest('.text-content')) focused.blur();
          if (from.closes) return;
          const at = point(event);
          // 누른 자리가 글 안쪽이 되게 왼쪽·위로 조금 당긴다.
          add(at.x - 12 / scale, at.y - 12 / scale);
        },
        onContextMenu: (event: React.MouseEvent) => event.stopPropagation(),
      })}
    >
      {boxes.map((box) => (
        <TextBox
          key={box.id}
          box={box}
          pad={pad}
          limit={width + pad - box.x}
          editable={editable}
          active={editable && active === box.id}
          point={point}
          onFocus={() => setActive(box.id)}
          onSave={save}
          onLeave={(next) => {
            setActive((id) => (id === box.id ? null : id));
            if (isBlank(next.html)) return remove(box.id);
            save(next);
            setFresh((current) => (current?.id === box.id ? null : current));
          }}
          onRemove={() => remove(box.id)}
        />
      ))}
      {editable && active && <TextBar line={boxes.find((box) => box.id === active)?.line} onLine={setLine} onNewBox={() => add(width / 2 - WIDTH / 2, height / 3)} />}
    </div>
  );
}

interface BoxProps {
  box: TextItem;
  pad: number;
  /** 상자 왼쪽에서 장 오른쪽 끝까지의 폭. 글이 길어지면 여기까지 늘고 줄을 바꾼다 */
  limit: number;
  editable: boolean;
  active: boolean;
  point(event: { clientX: number; clientY: number }): { x: number; y: number };
  onFocus(): void;
  onSave(box: TextItem): void;
  onLeave(box: TextItem): void;
  onRemove(): void;
}

function TextBox({ box, pad, limit, editable, active, point, onFocus, onSave, onLeave, onRemove }: BoxProps) {
  const content = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [shift, setShift] = useState<{ x: number; y: number; w: number } | null>(null);
  const drag = useRef<{ mode: 'move' | 'width'; x: number; y: number } | null>(null);
  const wide = useRef(0);
  const [resizing, setResizing] = useState(false);
  const latest = useRef({ box, onSave });
  latest.current = { box, onSave };
  const timer = useRef(0);

  /** 알아서 늘어난 상자는 지금 폭을 재서 함께 저장한다 */
  const sized = (next: TextItem): TextItem => (next.fixed || !frame.current?.offsetWidth ? next : { ...next, w: frame.current.offsetWidth });
  const read = (): TextItem => sized({ ...latest.current.box, html: sanitize(content.current!.innerHTML) });

  // 고치는 중이 아닐 때만 저장된 글로 바꾼다(커서가 튀지 않게).
  useEffect(() => {
    const element = content.current!;
    if (document.activeElement === element) return;
    const html = sanitize(box.html);
    if (element.innerHTML !== html) element.innerHTML = html;
  }, [box.html]);

  // 쓰는 도중에 장이 넘어가거나 앱이 닫혀도 글을 잃지 않는다.
  useEffect(() => {
    const element = content.current!;
    const flush = () => {
      if (!timer.current) return;
      clearTimeout(timer.current);
      timer.current = 0;
      const html = sanitize(element.innerHTML);
      if (!isBlank(html)) latest.current.onSave(sized({ ...latest.current.box, html }));
    };
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, []);

  const shown = shift ? { ...box, ...shift } : box;
  /** 상자 몸통을 누른 자리. 여기서 끌면 상자를 옮긴다 */
  const press = useRef<{ id: number; x: number; y: number; time: number } | null>(null);
  const [moving, setMoving] = useState(false);
  const drop = () => {
    press.current = null;
    if (!moving) return;
    drag.current = null;
    setMoving(false);
    const next = read();
    if (shift && !isBlank(next.html)) onSave({ ...next, x: shift.x, y: shift.y });
    setShift(null);
  };
  const body = editable && {
    onPointerDown: (event: React.PointerEvent) => {
      if ((event.target as Element).closest('button')) return;
      press.current = { id: event.pointerId, x: event.clientX, y: event.clientY, time: performance.now() };
      drag.current = { mode: 'move' as const, ...point(event) };
    },
    onPointerMove: (event: React.PointerEvent) => {
      const from = press.current;
      if (from?.id !== event.pointerId || !drag.current) return;
      // 떠 있는 펜·마우스의 움직임
      if (!event.buttons) return drop();
      if (!moving) {
        if (Math.hypot(event.clientX - from.x, event.clientY - from.y) < DRAG) return;
        if (performance.now() - from.time > HELD) {
          press.current = null;
          drag.current = null;
          return;
        }
        event.currentTarget.setPointerCapture(event.pointerId);
        getSelection()?.removeAllRanges();
        setMoving(true);
      }
      const at = point(event);
      setShift({ x: box.x + at.x - drag.current.x, y: box.y + at.y - drag.current.y, w: box.w });
    },
    onPointerUp: drop,
    onPointerCancel: drop,
  };
  const grab = (mode: 'move' | 'width') => ({
    onPointerDown: (event: React.PointerEvent) => {
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = { mode, ...point(event) };
      // 폭을 직접 바꿀 때는 지금 보이는 폭에서 시작한다.
      if (mode === 'width') wide.current = frame.current!.offsetWidth;
    },
    onPointerMove: (event: React.PointerEvent) => {
      if (!drag.current) return;
      const at = point(event);
      const dx = at.x - drag.current.x;
      const dy = at.y - drag.current.y;
      if (drag.current.mode === 'width') setResizing(true);
      setShift(drag.current.mode === 'move' ? { x: box.x + dx, y: box.y + dy, w: box.w } : { x: box.x, y: box.y, w: Math.max(80, wide.current + dx) });
    },
    onPointerUp: () => {
      const mode = drag.current?.mode;
      drag.current = null;
      if (shift) onSave(mode === 'width' ? { ...read(), ...shift, fixed: true } : { ...read(), x: shift.x, y: shift.y });
      setShift(null);
      setResizing(false);
    },
    // 단추를 눌러도 글의 초점이 남게
    onMouseDown: (event: React.MouseEvent) => event.preventDefault(),
  });

  return (
    <div
      ref={frame}
      className={`text-box${active ? ' active' : ''}${moving ? ' moving' : ''}`}
      data-box={box.id}
      {...body}
      style={{ left: shown.x + pad, top: shown.y, ...(box.fixed || resizing ? { width: shown.w } : { width: 'max-content', minWidth: NARROW, maxWidth: Math.max(NARROW, limit) }) }}
    >
      <div
        ref={content}
        className="text-content"
        style={{ lineHeight: box.line }}
        contentEditable={editable}
        suppressContentEditableWarning
        onFocus={onFocus}
        onInput={() => {
          clearTimeout(timer.current);
          timer.current = window.setTimeout(() => {
            timer.current = 0;
            const next = read();
            if (!isBlank(next.html)) onSave(next);
          }, 1200);
        }}
        onBlur={() => {
          clearTimeout(timer.current);
          timer.current = 0;
          onLeave(read());
        }}
        // 붙여넣기는 글자만 받는다.
        onPaste={(event) => {
          event.preventDefault();
          document.execCommand('insertText', false, event.clipboardData.getData('text/plain'));
        }}
        onPointerUp={(event) => {
          const item = (event.target as Element).closest('ul.check > li');
          // 네모(글 왼쪽 바깥)를 누르면 체크를 바꾼다.
          if (!editable || !item || event.clientX > item.getBoundingClientRect().left) return;
          item.classList.toggle('done');
          onSave(read());
        }}
      />
      {active && (
        <>
          <button className="text-grip move" aria-label="글상자 옮기기" {...grab('move')}>
            <Move aria-hidden />
          </button>
          <button
            className="text-grip trash"
            aria-label="글상자 삭제"
            onPointerDown={(event) => event.preventDefault()}
            onMouseDown={(event) => event.preventDefault()}
            onClick={onRemove}
          >
            <Trash2 aria-hidden />
          </button>
          <button className="text-grip width" aria-label="글상자 폭" {...grab('width')}>
            <MoveHorizontal aria-hidden />
          </button>
        </>
      )}
    </div>
  );
}
