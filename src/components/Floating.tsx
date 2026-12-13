// 화면의 남는 곳에 놓고 끌어서 옮길 수 있는 도구함.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { gestureRecent } from '../ink/input';
import type { Spot } from '../store/backupFormat';
import type { Pinch } from './usePinch';

interface Props {
  /** 화면 비율 좌표. 없으면 fallback */
  spot: Spot | null;
  fallback: Spot;
  /** point는 손(펜)을 뗀 곳 */
  onMove(spot: Spot, point: { x: number; y: number }): void;
  className: string;
  label: string;
  /** 여기를 누르고 끌면 옮겨진다. 없으면 어디든. */
  canDrag?(element: Element): boolean;
  /** 두 손가락으로 확대하는 도구함 */
  pinch?: Pinch;
  /** 위에 이만큼은 비운다(px). 위에 붙은 단추가 도구 모음에 가리지 않게 */
  minTop?: number;
  children: ReactNode;
}

/** 끌어 올릴 수 있는 끝. 책 위 30px의 ✕·작게 단추는 화면 안에 남는다 */
const LIFT = 34;

export function Floating({ spot, fallback, onMove, className, label, canDrag, pinch, minTop = 0, children }: Props) {
  const [dragged, setDragged] = useState<Spot | null>(null);
  /** 끌어서 옮긴 뒤에는 minTop보다 위에도 둔다. 처음 뜨는 자리는 그대로다 */
  const [lifted, setLifted] = useState(false);
  useEffect(() => {
    if (!minTop) setLifted(false);
  }, [minTop]);
  const lowest = dragged || lifted ? Math.min(minTop, LIFT) : minTop;
  /** 마지막 누름이 끌기였는지 */
  const moved = useRef(false);
  const at = dragged ?? spot ?? fallback;
  // 아래쪽에 두어도 잘리지 않게, 높이만큼은 화면 안에 남긴다.
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 60, height: 60 });
  useEffect(() => {
    const observer = new ResizeObserver(() => setSize({ width: box.current!.offsetWidth, height: box.current!.offsetHeight }));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  function startDrag(event: React.PointerEvent<HTMLDivElement>) {
    moved.current = false;
    // 두 번째 손가락은 확대하는 것이다. 확대한 동안에는 한 손가락으로 옮기지 않는다.
    if (!event.isPrimary || (pinch && pinch.view.scale > 1)) return;
    if (canDrag && !canDrag(event.target as Element)) return;
    const element = event.currentTarget;
    const bounds = element.getBoundingClientRect();
    const { pointerId, clientX, clientY } = event;
    let last: Spot | null = null;

    // 빠르게 끌면 첫 움직임부터 도구함 밖이라, 창 전체에서 따라간다.
    const move = (next: PointerEvent) => {
      if (next.pointerId !== pointerId) return;
      const [dx, dy] = [next.clientX - clientX, next.clientY - clientY];
      if (!moved.current && Math.hypot(dx, dy) < 8) return;
      // 두 손가락 확대가 시작되면 옮기던 것은 없던 일로
      if (pinch && gestureRecent()) {
        last = null;
        setDragged(null);
        return;
      }
      moved.current = true;
      last = {
        x: Math.max(0, Math.min(window.innerWidth - element.offsetWidth, bounds.left + dx)) / window.innerWidth,
        y: Math.max(0, Math.min(window.innerHeight - element.offsetHeight, bounds.top + dy)) / window.innerHeight,
      };
      setDragged(last);
    };
    const end = (next: PointerEvent) => {
      if (next.pointerId !== pointerId) return;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      if (next.type === 'pointerup' && last) {
        setLifted(true);
        onMove(last, { x: next.clientX, y: next.clientY });
      }
      setDragged(null);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }

  return (
    <div
      ref={box}
      className={`floating ${className}${dragged ? ' dragging' : ''}${minTop && (dragged || lifted) ? ' lifted' : ''}`}
      aria-label={label}
      // 화면 밖으로 나가지 않게 남은 폭 안에서 놓는다.
      style={{ left: `min(${at.x * 100}vw, max(0px, calc(100vw - ${size.width + 4}px)))`, top: `max(${lowest}px, min(${at.y * 100}dvh, calc(100dvh - ${size.height + 4}px)))`, ...(pinch && pinch.view.scale > 1 && ({ transform: `translate(${pinch.view.x}px, ${pinch.view.y}px) scale(${pinch.view.scale})`, '--pinch': pinch.view.scale } as CSSProperties)) }}
      onPointerDownCapture={pinch?.down}
      onPointerDown={startDrag}
      // 끌어 옮긴 뒤의 클릭은 무시한다.
      onClickCapture={(event) => {
        if (moved.current) event.stopPropagation();
        moved.current = false;
      }}
    >
      {children}
    </div>
  );
}
