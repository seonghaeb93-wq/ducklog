// 도구 모음의 색: 옆으로 밀면 기본색과 저장한 색이 바뀐다. 아래 점이 지금 어느 쪽인지 알려 준다.
import { Plus } from 'lucide-react';
import { useRef, useState, useSyncExternalStore, type PointerEvent } from 'react';
import { inkFor, isDarkSheet } from '../ink/night';
import { MOST_COLORS, penColors } from '../store/penColors';
import { prefs } from '../store/prefs';

export function Palette({ palette, color, onColor }: { palette: string[]; color: string; onColor(color: string): void }) {
  useSyncExternalStore(penColors.subscribe, penColors.raw);
  const saved = penColors.load();
  /** '내 색' 한 쪽에 보이는 칸 수 */
  const per = Math.max(palette.length, 4);
  /** 저장한 순서대로 놓고, 마지막에 지금 색 저장 칸 */
  const mine: (string | null)[] = saved.length < MOST_COLORS ? [...saved, null] : saved;
  const pages = 1 + Math.ceil(mine.length / per);
  const [at, setPage] = useState(0);
  const page = Math.min(at, pages - 1);
  /** 민 뒤에 따라오는 누름은 색 고르기가 아니다 */
  const swiped = useRef(false);

  function down(event: PointerEvent) {
    const { pointerId, clientX } = event;
    swiped.current = false;
    const move = (next: globalThis.PointerEvent) => {
      if (next.pointerId !== pointerId || swiped.current || Math.abs(next.clientX - clientX) < 24) return;
      swiped.current = true;
      setPage(Math.max(0, Math.min(pages - 1, page + (next.clientX < clientX ? 1 : -1))));
    };
    const end = (next: globalThis.PointerEvent) => {
      if (next.pointerId !== pointerId) return;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }

  const swatch = (option: string, key: string | number, name = `색 ${option}`) => (
    <button key={key} aria-label={name} aria-pressed={option === color} onClick={() => onColor(option)}>
      <span className="dot" style={{ width: 18, height: 18, background: inkFor(option, isDarkSheet(prefs.get().sheet)) }} />
    </button>
  );

  return (
    <div className="palette" style={{ width: per * 38 - 2 }} onPointerDown={down} onClickCapture={(event) => swiped.current && event.detail > 0 && event.stopPropagation()}>
      <div className="palette-window">
        <div className="palette-pages" style={{ transform: `translateX(${-page * 100}%)` }}>
          <div inert={page !== 0}>{palette.map((option) => swatch(option, option))}</div>
          {Array.from({ length: pages - 1 }, (_, n) => (
            <div key={n} inert={page !== n + 1}>
              {mine.slice(n * per, (n + 1) * per).map((slot) =>
                slot ? (
                  swatch(slot, slot, `저장한 색 ${slot}`)
                ) : (
                  <button key="add" aria-label="지금 색 저장" className="empty" onClick={() => saved.includes(color) || penColors.save([...saved, color])}>
                    <Plus size={14} aria-hidden />
                  </button>
                ),
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="palette-dots">
        {Array.from({ length: pages }, (_, i) => (
          <button key={i} aria-label={i ? `내 색 ${i}` : '기본색'} aria-pressed={page === i} onClick={() => setPage(i)} />
        ))}
      </div>
    </div>
  );
}
