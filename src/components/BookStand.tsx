// 작은 노트를 세워 두는 독서대. 대나무 판에 받침 턱이 있고, 옆으로 접으면 꽂아 둔 노트도 함께 들어간다.
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Spot } from '../store/backupFormat';
import { Floating } from './Floating';
import { isPhone } from './usePhone';

const HEIGHT = 94;
/** 노트 한 칸의 폭과, 받침대 안에서 노트가 놓이는 자리. 노트 아래 끝(70px)이 받침의 윗면에 닿는다 */
const SLOT = 64;
const INSET = { x: 3, y: 13 };
/** 칸 수에 맞춘 받침대의 폭. 노트가 늘면 옆으로 길어진다 */
const widthOf = (count: number) => count * SLOT + 4;
/** 칸의 왼쪽에서 노트 표지 가운데까지. 점이 놓이는 곳 */
const PEG = 32;
/** 처음 자리. 화면이 커도 작아도 위에서 같은 높이(56px)라, 바로 밑의 테이프 걸이와 간격이 같다 */
// 휴대폰에서는 위의 두 줄(월 인덱스·단추) 아래에서 시작한다.
const fallback = (): Spot => ({ x: 0.003, y: (isPhone() ? 100 : 56) / window.innerHeight });

/** 받침대의 칸들을 작은 노트의 자리(화면 비율)로. 노트는 최대 5권까지라 한 줄로 늘어놓는다 */
export function useSlots(spot: Spot | null, count: number): Spot[] {
  const read = () => ({ width: window.innerWidth, height: window.innerHeight });
  const [screen, setScreen] = useState(read);
  useEffect(() => {
    const update = () => setScreen(read());
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  const at = spot ?? fallback();
  // Floating이 화면 안에 남기는 것과 같은 셈
  const left = Math.min(at.x * screen.width, Math.max(0, screen.width - widthOf(count) - 4));
  const top = Math.min(at.y * screen.height, Math.max(0, screen.height - HEIGHT - 4));
  return Array.from({ length: count }, (_, index) => ({ x: (left + INSET.x + index * SLOT) / screen.width, y: (top + INSET.y) / screen.height }));
}

/** 끌던 것을 놓은 곳이 펼쳐진 받침대 위인지 */
export function onStand({ x, y }: { x: number; y: number }): boolean {
  const rect = document.querySelector('.stand:not(.folded)')?.getBoundingClientRect();
  return !!rect && x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}

interface Props {
  spot: Spot | null;
  onMove(spot: Spot): void;
  folded: boolean;
  onFold(folded: boolean): void;
  /** 끌어서 옮길 수 있는 상태 */
  movable: boolean;
  /** 칸에 꽂히는 노트들, 왼쪽부터 */
  notes: { id: string; name: string }[];
  /** 점을 끌어 노트의 자리를 바꿨을 때 */
  onOrder(ids: string[]): void;
  /** 노트를 더 만들 수 있는지(5권까지) */
  canAdd: boolean;
  /** 추가하기 칸을 연 상태 */
  wide: boolean;
  onWide(wide: boolean): void;
  onAdd(): void;
}

export function BookStand({ spot, onMove, folded, onFold, notes, onOrder, movable, canAdd, wide, onWide, onAdd }: Props) {
  const adding = wide && canAdd;
  /** 칸의 수: 노트들과, 열었으면 추가하기 칸 */
  const count = notes.length + (adding ? 1 : 0);
  const at = spot ?? fallback();
  /** 화면 오른쪽에 두면 손잡이가 왼쪽에 붙고 오른쪽으로 접힌다 */
  const right = at.x * window.innerWidth + widthOf(notes.length) / 2 > window.innerWidth / 2;
  const Close = right ? ChevronRight : ChevronLeft;
  const Open = right ? ChevronLeft : ChevronRight;
  /** 점을 끌어 다른 칸 위로 가면 두 노트가 자리를 바꾼다 */
  const slide = (id: string, event: React.PointerEvent<HTMLButtonElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const left = event.currentTarget.parentElement!.getBoundingClientRect().left;
    const to = Math.max(0, Math.min(notes.length - 1, Math.floor((event.clientX - left - INSET.x) / SLOT)));
    const ids = notes.map((note) => note.id);
    const from = ids.indexOf(id);
    if (from === to) return;
    [ids[from], ids[to]] = [ids[to], ids[from]];
    onOrder(ids);
  };
  return (
    <Floating
      // 접으면 가까운 쪽 화면 끝에 손잡이만 남는다.
      spot={folded ? { x: right ? 1 : 0, y: at.y } : at}
      fallback={at}
      onMove={(next) => onMove(folded ? { x: at.x, y: next.y } : next)}
      className={['stand', folded && 'folded', right && 'right', movable && 'movable'].filter(Boolean).join(' ')}
      label="노트 받침대"
      canDrag={(element) => movable && !element.closest('button')}
    >
      {!folded && (
        <div className="stand-board" style={{ width: widthOf(count) }}>
          <div className="stand-ledge" aria-hidden />
          {adding && (
            <button className="stand-add" style={{ left: INSET.x + notes.length * SLOT + 5, top: INSET.y }} onClick={onAdd}>
              <Plus size={20} aria-hidden />
              교환일기
              <br />
              추가하기
            </button>
          )}
          {/* 순서가 바뀌어도 끌던 점이 그대로 남도록 이름 순으로 그린다 */}
          {[...notes]
            .sort((a, b) => a.id.localeCompare(b.id))
            .map((note) => (
              <button
                key={note.id}
                className="stand-peg"
                style={{ left: INSET.x + notes.indexOf(note) * SLOT + PEG }}
                title={`${note.name} 자리 옮기기`}
                aria-label={`${note.name} 자리 옮기기`}
                onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
                onPointerMove={(event) => slide(note.id, event)}
              />
            ))}
        </div>
      )}
      {/* 위: 추가하기 칸 열기. 아래: 한 단계씩 접기 */}
      {!folded && !adding && canAdd && (
        <button className="stand-fold stand-grow" title="추가 칸 열기" aria-label="추가 칸 열기" onClick={() => onWide(true)}>
          <Open size={16} aria-hidden />
        </button>
      )}
      <button
        className={!folded && !adding && canAdd ? 'stand-fold stand-shrink' : 'stand-fold'}
        title={folded ? '받침대 펼치기' : adding ? '추가 칸 닫기' : '받침대 접기'}
        aria-label={folded ? '받침대 펼치기' : adding ? '추가 칸 닫기' : '받침대 접기'}
        onClick={() => (adding ? onWide(false) : onFold(!folded))}
      >
        {folded ? <Open size={16} aria-hidden /> : <Close size={16} aria-hidden />}
      </button>
    </Floating>
  );
}
