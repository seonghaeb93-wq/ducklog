// 왼쪽(또는 오른쪽)의 판: 위에는 작은 노트를 두는 칸, 아래에는 마스킹 테이프. 사이의 선을 끌어 나눈다.
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Spot } from '../store/backupFormat';
import { ColorPicker, type Slots } from './ColorPicker';
import { BLANK, COLUMNS } from '../store/stand';
import { Floating } from './Floating';
import { isPhone } from './usePhone';

/** 노트 한 칸의 폭과 한 줄의 높이, 판 안에서 첫 칸이 놓이는 자리 */
const SLOT = 60;
const ROW = 80;
const INSET = { x: 2, y: 8 };
const WIDTH = 128;
/** 작은 노트의 표지는 칸의 왼쪽에서 이만큼 들어와 있다 */
const COVER = 5;
/** 색을 고르지 않았을 때의 나무색과, 판 색 창의 기본색들 */
const WOOD = '#d8974a';
const BOARD_BASICS = [WOOD, '#8a5f38', '#f1e2c6', '#9bd0f0', '#f7c3d1', '#b9d8b4', '#c9b8e8', '#4a4a52'];
/** 판의 위쪽 끝. 휴대폰에서는 위의 두 줄(월 인덱스·단추) 아래에서 시작한다. */
const top = () => (isPhone() ? 100 : 56);

export type Side = 'left' | 'right';
export const sideOf = (spot: Spot | null): Side => (spot && spot.x * window.innerWidth + WIDTH / 2 > window.innerWidth / 2 ? 'right' : 'left');
const spotOf = (side: Side): Spot => ({ x: side === 'right' ? 1 : 0.003, y: top() / window.innerHeight });

/** 노트 칸들을 작은 노트의 자리(화면 비율)로 */
export function useSlots(side: Side, count: number): Spot[] {
  const read = () => ({ width: window.innerWidth, height: window.innerHeight });
  const [screen, setScreen] = useState(read);
  useEffect(() => {
    const update = () => setScreen(read());
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  // Floating이 화면 안에 남기는 것과 같은 셈
  const left = Math.min(spotOf(side).x * screen.width, screen.width - WIDTH - 4);
  return Array.from({ length: count }, (_, i) => ({
    x: (left + INSET.x + (i % COLUMNS) * SLOT) / screen.width,
    y: (top() + INSET.y + Math.floor(i / COLUMNS) * ROW) / screen.height,
  }));
}

const board = () => document.querySelector('.stand:not(.folded) .stand-board')?.getBoundingClientRect();

/** 끌던 것을 놓은 곳이 노트 두는 곳인지 */
export function onStand({ x, y }: { x: number; y: number }): boolean {
  const rect = board();
  return !!rect && x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}

/** 그곳이 몇 번째 칸인지 */
export function standCellAt({ x, y }: { x: number; y: number }): number | null {
  const rect = board();
  if (!rect || !onStand({ x, y })) return null;
  const within = (value: number, count: number) => Math.max(0, Math.min(count - 1, Math.floor(value)));
  const rows = Math.round((rect.height - INSET.y) / ROW);
  return within((y - rect.top - INSET.y) / ROW, rows) * COLUMNS + within((x - rect.left - INSET.x) / SLOT, COLUMNS);
}

interface Props {
  side: Side;
  onSide(side: Side): void;
  folded: boolean;
  onFold(folded: boolean): void;
  /** 칸마다 놓인 노트. 빈 칸은 BLANK */
  cells: string[];
  /** 보이는 줄 수와 끌어서 늘릴 수 있는 줄 수 */
  rows: number;
  mostRows: number;
  onRows(rows: number): void;
  /** 추가하기 칸의 자리. 더 만들 수 없으면 null. 선을 내려 그 줄이 보일 때 나타난다 */
  addAt: number | null;
  onAdd(): void;
  /** 선 아래의 것 */
  children: ReactNode;
  /** 판의 색. 빈 값이면 기본 나무색 */
  color: string;
  onColor(color: string): void;
  kept: Slots;
}

const cellPosition = (i: number) => ({ left: INSET.x + (i % COLUMNS) * SLOT + COVER, top: INSET.y + Math.floor(i / COLUMNS) * ROW });

export function BookStand({ side, onSide, folded, onFold, cells, rows, mostRows, onRows, addAt, onAdd, children, color, onColor, kept }: Props) {
  const right = side === 'right';
  const Close = right ? ChevronRight : ChevronLeft;
  const Open = right ? ChevronLeft : ChevronRight;
  const area = useRef<HTMLDivElement>(null);
  /** 선을 끌면 그 높이까지의 줄을 보인다. 한 줄은 늘 남긴다 */
  const drag = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const next = Math.max(1, Math.min(mostRows, Math.round((event.clientY - area.current!.getBoundingClientRect().top - INSET.y) / ROW)));
    if (next !== rows) onRows(next);
  };
  return (
    <Floating
      // 접으면 가까운 쪽 화면 끝에 손잡이만 남는다.
      spot={folded ? { x: right ? 1 : 0, y: spotOf(side).y } : spotOf(side)}
      fallback={spotOf(side)}
      // 끌어다 놓으면 가까운 쪽에 붙는다.
      onMove={(next) => onSide(sideOf(next))}
      className={['stand', folded && 'folded', right && 'right'].filter(Boolean).join(' ')}
      label="노트와 테이프"
      // 손잡이는 누르면 접고, 끌면 판을 옮긴다.
      canDrag={(element) => !!element.closest('.stand-fold') || !element.closest('button, .shelves')}
    >
      {!folded && (
        <>
          <div className="stand-board" ref={area} style={{ height: INSET.y + rows * ROW }}>
            {cells.slice(0, rows * COLUMNS).map((id, i) => id !== BLANK && <div key={id} className="stand-shadow" style={cellPosition(i)} aria-hidden />)}
            {addAt !== null && addAt < rows * COLUMNS && (
              <button className="stand-add" style={cellPosition(addAt)} onClick={onAdd}>
                <Plus size={20} aria-hidden />
                교환일기
                <br />
                추가하기
              </button>
            )}
          </div>
          <button
            className="stand-divider"
            title="끌어서 노트 줄 늘리고 줄이기"
            aria-label="노트 줄 늘리고 줄이기"
            onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
            onPointerMove={drag}
          />
          {children}
          {/* 아래 오른쪽: 판 색. 여기와 색 창에서 끄는 것은 판을 옮기지 않는다 */}
          <div className="stand-paint" onPointerDown={(event) => event.stopPropagation()}>
            <ColorPicker palette color={color || WOOD} custom={!!color} onColor={onColor} basics={BOARD_BASICS} kept={kept} reset={{ color: WOOD, run: () => onColor('') }} />
          </div>
        </>
      )}
      {/* 판 옆에 달린 손잡이: 누르면 판을 접고 펴고, 끌면 좌우로 옮긴다 */}
      <button className="stand-fold" title={folded ? '받침대 펼치기' : '받침대 접기'} aria-label={folded ? '받침대 펼치기' : '받침대 접기'} onClick={() => onFold(!folded)}>
        {folded ? <Open size={16} aria-hidden /> : <Close size={16} aria-hidden />}
      </button>
    </Floating>
  );
}
