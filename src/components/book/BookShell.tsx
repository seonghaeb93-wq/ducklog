// 고리 책의 겉틀: 작은 아이콘, 닫힌 책, 펼친 책, 넘기는 단추, 인덱스. 안쪽 장은 page()가 그린다.
import { ChevronLeft, ChevronRight, Maximize2, Minimize2, X } from 'lucide-react';
import { Fragment, type ReactNode } from 'react';
import { CoverFill } from '../../covers';
import type { Prefs, Spot } from '../../store/backupFormat';
import { Floating } from '../Floating';
import { onStand } from '../BookStand';
import { PageMenu } from '../PageMenu';
import type { Pinch } from '../usePinch';
import { RoundWord } from '../RoundWord';
import { Tabs } from './Tabs';
import { FLICK, type BookState } from './useBook';

/** 6공은 세 개씩 두 묶음, 8공은 고르게 */
export const Rings = ({ count = 8 }: { count?: 6 | 8 }) => (
  <div className="rings" aria-hidden>
    {Array.from({ length: count }, (_, i) => (
      <Fragment key={i}>
        {count === 6 && i === 3 && <i />}
        <span />
      </Fragment>
    ))}
  </div>
);

export interface Dock {
  on: boolean;
  /** 받침대를 접었으면 꽂힌 노트는 보이지 않는다 */
  folded: boolean;
  slot: Spot;
  /** point는 노트 두는 곳에 놓은 자리 */
  set(on: boolean, point?: { x: number; y: number }): void;
}

interface Props {
  /** 사람에게 보이는 이름. 단추 이름에도 쓴다 */
  name: string;
  /** 표지에 적는 영문 */
  word: string;
  /** 그 밑에 작게 적는 영문 */
  sub?: string;
  /** 고리 수 */
  rings?: 6 | 8;
  cover: string;
  spot: Spot | null;
  onMove(spot: Spot): void;
  marks: Prefs['bookmarks'];
  onMarks(marks: Prefs['bookmarks']): void;
  /** 책의 모든 장. label은 장 고르기 목록에 적는다 */
  book: { key: string; name: string; label: string }[];
  shell: BookState;
  /** 책마다 따로 꾸미는 클래스 */
  extra?: string;
  /** 처음 놓이는 자리 */
  fallback?: Spot;
  /** 장 고르기 목록에 한 번에 보이는 줄 수. 없으면 화면이 허락하는 만큼 */
  menuRows?: number;
  /** 두 손가락으로 확대하는 책이면 */
  pinch?: Pinch;
  /** 받침대에 꽂는 방법. on이면 작을 때 spot 대신 꽂힌 칸에 있다 */
  dock: Dock;
  /** index번째 장의 내용 */
  page(index: number): ReactNode;
  children?: ReactNode;
}

/** 도구 모음 아래로 책의 ✕·작게 단추(책 위 30px)가 다 보이는 높이 */
const BUTTONS = 90;

export function BookShell({ name, word, sub, rings, cover, spot, onMove, marks, onMarks, book, shell, extra, fallback = { x: 0.003, y: 0.095 }, page, menuRows, pinch, dock, children }: Props) {
  const { view, setView, open, shown, spreads, body, paper, shutCover, pressed, flicked, openBook, turnTo, swipe, openAt, goTo } = shell;
  const front = (
    <>
      <svg viewBox="0 0 200 260" aria-hidden>
        <CoverFill cover={cover} width={200} height={260} />
        <rect x={56} y={38} width={104} height={sub ? 42 : 36} rx={14} fill="#fffdf8" />
        <RoundWord text={word} x={108} y={sub ? 46 : 49} height={sub ? 13 : 14} color="#6b6056" />
        {sub && <RoundWord text={sub} x={108} y={66} height={8} color="#6b6056" />}
      </svg>
      <Rings count={rings} />
    </>
  );
  const close = (
    <button className="shut" aria-label={`${name} 닫기`} onClick={() => setView('icon')}>
      <X size={18} aria-hidden />
    </button>
  );
  // 펼쳤을 때는 표지 테두리와 링을 잡아 옮긴다. 작아졌거나 닫혀 있으면 어디를 잡아도 된다.
  const grips = view === 'open' ? '.binder-page, .turn, .shut, .binder-small, .tab, .jump, .jump-list' : view === 'shut' ? '.tab, .shut' : '.tab, .shut, .binder-small';

  if (dock.on && dock.folded && view === 'icon') return null;

  return (
    <Floating
      spot={dock.on ? dock.slot : spot}
      fallback={fallback}
      onMove={(next, point) => {
        if (!flicked.current) {
          // 받침대에 가져다 놓으면 작게 접혀 칸에 꽂히고, 다른 곳에 두면 빠진다.
          if (onStand(point)) {
            dock.set(true, point);
            setView('icon');
          } else {
            dock.set(false);
            onMove(next);
          }
        }
        flicked.current = false;
      }} pinch={pinch} minTop={view === 'icon' ? 0 : BUTTONS} className={`binder-${view === 'icon' ? 'closed' : view}${extra ? ` ${extra}` : ''}${dock.on ? ' docked' : ''}`} label={name} canDrag={(element) => !element.closest(grips)}>
      {view === 'icon' && (
        <button className="binder-cover" aria-label={`${name} 열기`} onClick={() => setView('shut')}>
          {front}
        </button>
      )}
      {view === 'shut' && (
        <>
          <button
            ref={shutCover}
            className="binder-cover big"
            aria-label={`${name} 펼치기`}
            onClick={(event) => openBook(event.currentTarget)}
            // 책장처럼 왼쪽으로 튕겨도 열린다.
            onPointerDown={(event) => {
              flicked.current = false;
              pressed.current = { x: event.clientX, y: event.clientY, time: event.timeStamp };
            }}
            onPointerUp={(event) => {
              const from = pressed.current;
              pressed.current = null;
              if (!from || event.timeStamp - from.time > FLICK) return;
              const [dx, dy] = [event.clientX - from.x, event.clientY - from.y];
              if (dx > -30 || -dx < Math.abs(dy) * 1.3) return;
              flicked.current = true;
              openBook(event.currentTarget);
            }}
          >
            {front}
          </button>
          {close}
        </>
      )}
      {open && (
        <>
          <div className="binder-body" ref={body}>
            <svg className="binder-skin" viewBox="0 0 200 130" preserveAspectRatio="none" aria-hidden>
              <CoverFill cover={cover} width={200} height={130} />
            </svg>
            <div className="binder-paper" ref={paper} onPointerDown={swipe}>
              {page(shown * 2)}
              <Rings count={rings} />
              {page(shown * 2 + 1)}
            </div>
            <button className="turn prev" aria-label="이전 장" disabled={shown === 0} onClick={() => turnTo(shown - 1)}>
              <ChevronLeft aria-hidden />
            </button>
            <button className="turn next" aria-label="다음 장" disabled={shown === spreads - 1} onClick={() => turnTo(shown + 1)}>
              <ChevronRight aria-hidden />
            </button>
            <PageMenu
              value={shown}
              labels={Array.from({ length: spreads }, (_, i) => book.slice(i * 2, i * 2 + 2).map((leaf) => leaf.label).join(' / '))}
              onChange={goTo}
              rows={menuRows}
            />
          </div>
          {view === 'mini' && <button className="binder-restore" aria-label={`${name} 다시 키우기`} onClick={() => setView('open')} />}
          <button className="binder-small" aria-label={`${name} ${view === 'mini' ? '키우기' : '작게'}`} onClick={() => setView(view === 'mini' ? 'open' : 'mini')}>
            {view === 'mini' ? <Maximize2 size={16} aria-hidden /> : <Minimize2 size={16} aria-hidden />}
          </button>
          {close}
        </>
      )}
      <Tabs book={book} marks={marks} closed={!open} small={view === 'icon'} onChange={onMarks} onOpen={openAt} />
      {children}
    </Floating>
  );
}
