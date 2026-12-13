import { useCallback, useEffect, useRef, useState } from 'react';
import { isGrabbing, markGesture, markPen, penRecent } from '../ink/input';
import { HOME, clampView, zoomAt, type View } from '../ink/view';
import { swipeOffset, swipeStep } from '../ink/swipe';

type Spot = { x: number; y: number };

export interface Gestures {
  canNext: boolean;
  canPrevious: boolean;
  /** 1 = 다음 달, -1 = 이전 달 */
  onSwipe(step: number): void;
}

/**
 * 화면의 손가락 동작: 두 손가락 확대, 확대한 상태의 한 손가락 이동, 좌우로 밀어 달 넘기기.
 * PC의 Ctrl+휠 확대도 처리한다.
 */
export function useZoom(gestures: Gestures) {
  const stage = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>(HOME);
  /** 손을 뗀 뒤의 배율. 필기를 이 해상도로 다시 그린다. */
  const [settled, setSettled] = useState(1);
  const current = useRef(view);
  const latest = useRef(gestures);
  latest.current = gestures;

  const apply = useCallback((next: View) => {
    const box = stage.current!;
    const sheet = page.current!;
    // 확대한 페이지는 책상 위의 노트처럼 어디로든 옮길 수 있다. 가장자리가 화면 한가운데에 올 때까지 끌 수 있어서,
    // 오른쪽 끝을 확대해도 그 부분을 가운데로 가져와 쓸 수 있다. 도구 모음이나 선반은 페이지 위에 떠 있다.
    const bounds = box.getBoundingClientRect();
    // 확대의 중심. 보통은 장의 가운데이고, 휴대폰에서는 보고 있는 부분의 가운데다.
    const [ox, oy] = getComputedStyle(sheet).transformOrigin.split(' ').map(parseFloat);
    const [cx, cy] = [bounds.left + box.clientLeft + sheet.offsetLeft + ox, bounds.top + box.clientTop + sheet.offsetTop + oy];
    current.current = clampView(
      next,
      { width: sheet.offsetWidth, height: sheet.offsetHeight },
      { width: box.clientWidth, height: box.clientHeight },
      { left: window.innerWidth / 2 - cx, right: window.innerWidth / 2 - cx, top: window.innerHeight / 2 - cy, bottom: window.innerHeight / 2 - cy },
    );
    setView(current.current);
  }, []);

  const reset = useCallback(() => {
    current.current = HOME;
    setView(HOME);
    setSettled(1);
  }, []);

  useEffect(() => {
    const box = stage.current!;
    const fingers = new Map<number, { now: Spot; origin: Spot }>();
    let start: { view: View; middle: Spot; spread: number } | null = null;
    /** 첫 손가락이 닿고 모두 뗄 때까지 */
    let session = { count: 0, travel: 0, mode: 'idle' as 'idle' | 'zoom' | 'swipe' };
    let pulled = 0;
    let timer = 0;

    const spot = (event: { clientX: number; clientY: number }): Spot => {
      const bounds = box.getBoundingClientRect();
      return { x: event.clientX - bounds.left - bounds.width / 2, y: event.clientY - bounds.top - bounds.height / 2 };
    };
    const measure = () => {
      const [a, b = a] = [...fingers.values()].map((finger) => finger.now);
      return { middle: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, spread: Math.hypot(a.x - b.x, a.y - b.y) };
    };
    // 손가락 수가 바뀔 때마다 기준점을 다시 잡아 화면이 튀지 않게 한다.
    const rebase = () => {
      start = fingers.size ? { view: current.current, ...measure() } : null;
    };
    // 책장은 끌리지 않고, 손을 뗄 때 넘길지만 정한다.
    const setPulled = (value: number) => {
      pulled = value;
    };
    const abort = () => {
      fingers.clear();
      start = null;
      session.mode = 'idle';
      session.count = 0;
      if (pulled) setPulled(0);
    };

    const down = (event: PointerEvent) => {
      if (event.pointerType !== 'touch' || penRecent()) return;
      // 잠금 밀대를 미는 것은 달 넘기기가 아니다.
      if ((event.target as Element).closest('.lock-switch, .text-box')) return;
      if (!fingers.size) session = { count: 0, travel: 0, mode: 'idle' };
      const at = spot(event);
      fingers.set(event.pointerId, { now: at, origin: at });
      session.count = Math.max(session.count, fingers.size);
      if (fingers.size > 1) {
        markGesture();
        if (session.mode === 'swipe') {
          session.mode = 'idle';
          setPulled(0);
        }
      }
      rebase();
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType === 'pen') {
        // 펜이 가까이 오면 손바닥일 수 있는 접촉은 모두 버린다.
        markPen();
        abort();
        return;
      }
      const finger = fingers.get(event.pointerId);
      if (!finger || !start) return;
      finger.now = spot(event);
      // 쓰거나 옮기는 중에는 화면을 움직이지 않는다. 손가락 위치는 계속 따라가야 두 손가락 확대가 된다.
      if (isGrabbing()) return;
      const dx = finger.now.x - finger.origin.x;
      const dy = finger.now.y - finger.origin.y;
      session.travel = Math.max(session.travel, Math.hypot(dx, dy));
      const now = measure();

      if (session.mode === 'idle') {
        if (fingers.size > 1) {
          // 두 손가락을 대기만 했을 때의 작은 떨림은 확대로 보지 않는다.
          const shifted = Math.hypot(now.middle.x - start.middle.x, now.middle.y - start.middle.y);
          if (Math.abs(now.spread - start.spread) > 14 || shifted > 14) session.mode = 'zoom';
        } else if (session.travel > 10) {
          if (current.current.scale > 1) session.mode = 'zoom';
          else if (session.count === 1 && Math.abs(dx) > Math.abs(dy) * 1.5) session.mode = 'swipe';
        }
        if (session.mode === 'idle') return;
      }

      markGesture();
      if (session.mode === 'swipe') {
        setPulled(swipeOffset(dx, latest.current.canNext, latest.current.canPrevious));
        return;
      }
      const factor = fingers.size > 1 && start.spread > 0 ? now.spread / start.spread : 1;
      apply(zoomAt(start.view, factor, start.middle, now.middle));
    };
    const up = (event: PointerEvent) => {
      if (!fingers.delete(event.pointerId)) return;
      const cancelled = event.type === 'pointercancel';
      if (session.mode !== 'idle' || session.count > 1) markGesture();
      if (fingers.size) {
        rebase();
        return;
      }
      start = null;
      if (session.mode === 'zoom') setSettled(current.current.scale);
      if (session.mode === 'swipe') {
        const step = cancelled ? 0 : swipeStep(pulled, page.current!.offsetWidth);
        setPulled(0);
        if (step) latest.current.onSwipe(step);
      }
    };
    const penDown = (event: PointerEvent) => {
      if (event.pointerType !== 'pen') return;
      markPen();
      abort();
    };
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey) return;
      event.preventDefault();
      const at = spot(event);
      apply(zoomAt(current.current, Math.exp(-event.deltaY / 300), at, at));
      clearTimeout(timer);
      timer = window.setTimeout(() => setSettled(current.current.scale), 200);
    };
    const resize = () => apply(current.current);

    box.addEventListener('pointerdown', down);
    box.addEventListener('wheel', wheel, { passive: false });
    window.addEventListener('pointerdown', penDown, true);
    // 글상자 층이 움직임 신호를 중간에서 끊어도 받도록 캡처 단계에서 듣는다.
    window.addEventListener('pointermove', move, true);
    // 캡처 단계에서 받아야 날짜 누르기 판정보다 먼저 제스처로 표시된다.
    window.addEventListener('pointerup', up, true);
    window.addEventListener('pointercancel', up, true);
    window.addEventListener('resize', resize);
    return () => {
      clearTimeout(timer);
      box.removeEventListener('pointerdown', down);
      box.removeEventListener('wheel', wheel);
      window.removeEventListener('pointerdown', penDown, true);
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointerup', up, true);
      window.removeEventListener('pointercancel', up, true);
      window.removeEventListener('resize', resize);
    };
  }, [apply]);

  return { stage, page, view, settled, reset };
}
