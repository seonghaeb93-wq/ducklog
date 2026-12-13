// 교환일기: 둘이서 번갈아 한 장씩 쓰는 6공 다이어리. 파일로 주고받는다.
import { pickFile } from '../store/files';
import { createPortal } from 'react-dom';
import { Bookmark, CalendarDays, Ellipsis, FileDown, ImagePlus, Pencil, PenLine, Save, Send, Trash2 } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { config } from '../../diary.config';
import { calendarCells } from '../calendar/grid';
import { COVERS, CoverFill } from '../covers';
import { deliver } from '../exchange/deliver';
import { canEdit, hasUnsent, isMine, myTurn, surfaceOf, type Notebook, type Page } from '../exchange/model';
import { dayPicture, decoratedDays } from '../exchange/picture';
import { exchangeAt } from '../exchange/store';
import { saveDiary } from '../store/backup';
import type { Bookmark as Mark, Prefs, Spot } from '../store/backupFormat';
import { assets } from '../store/assets';
import { store } from '../store/surfaces';
import type { Theme } from '../themes';
import { InkSurface, type Brush } from './InkSurface';
import { BookShell } from './book/BookShell';
import { MARK_COLORS, freeSpot } from './book/Tabs';
import { usePinch } from './usePinch';
import type { Dock } from './book/BookShell';
import { useBook } from './book/useBook';

/** 한 장의 필기 칸(논리 좌표) */
const SHEET = { width: 800, height: 880 };
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

/** 어느 장의 필기 칸에나 같은 것 */
export interface InkSettings {
  brush: Brush;
  lassoWith: { text: boolean; decor: boolean };
  tapUndo: boolean;
  shapeFix: boolean;
  finger: boolean;
  /** 마우스 모드: 누르고 넘기기만 하고 쓰지 않는다 */
  pointing: boolean;
  night: boolean;
  onUndo(): void;
  onPlaced?(): void;
  onLassoDone?(): void;
}

interface Props {
  /** 이 권을 내용째 지운다 */
  onRemove(): void;
  /** 몇 번째 교환일기인지와 그 이름 */
  slot: number;
  name: string;
  spot: Spot | null;
  onMove(spot: Spot): void;
  cover: string;
  onCover(cover: string): void;
  marks: Prefs['bookmarks'];
  onMarks(marks: Prefs['bookmarks']): void;
  ink: InkSettings;
  dock: Dock;
  /** 속지 색 */
  paper: string;
  /** 가져오는 그림에 즉석사진 틀을 씌운다 */
  photoFrame: boolean;
  /** 달력의 색과 음력 표시. 가져오는 날짜 칸을 화면과 같게 그린다 */
  calendarTheme: Theme;
  lunar: boolean;
  onNotice(message: string): void;
  /** 지금 펼쳐 보이는 필기 칸들(되돌리기 대상) */
  onVisible(ids: string[]): void;
}

/** 필기 칸을 비율을 지키면서 자리에 가득 차게 맞춘다 */
function Fit({ ratio, children }: { ratio: number; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const measure = () => {
      const { clientWidth, clientHeight } = box.current!;
      const width = Math.max(0, Math.min(clientWidth, clientHeight * ratio));
      setSize({ width, height: width / ratio });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, [ratio]);
  return (
    <div className="xfit" ref={box}>
      <div className="xsheet" style={{ width: size.width, height: size.height }}>
        {size.width > 0 && children}
      </div>
    </div>
  );
}

/** 날짜 칸과 줄. 날짜는 손으로 적는다. */
function Lines({ line }: { line: string }) {
  const label = { fontSize: 30, fill: '#6b6056', textAnchor: 'start' as const };
  return (
    <g>
      <g stroke={line} strokeWidth={2}>
        {[120, 220, 300, 380, 460, 540, 620, 700, 780].map((y) => (
          <line key={y} x1={50} x2={SHEET.width - 50} y1={y + 12} y2={y + 12} />
        ))}
      </g>
      {/* 년 월 일 요일 */}
      <g stroke="#b9ab94" strokeWidth={2}>
        {[
          [60, 190],
          [250, 330],
          [380, 460],
          [510, 620],
        ].map(([x1, x2]) => (
          <line key={x1} x1={x1} x2={x2} y1={96} y2={96} />
        ))}
      </g>
      <text x={196} y={92} {...label}>
        년
      </text>
      <text x={336} y={92} {...label}>
        월
      </text>
      <text x={466} y={92} {...label}>
        일
      </text>
      <text x={626} y={92} {...label}>
        요일
      </text>
    </g>
  );
}

function CoverChoices({ cover, onCover, onAdd }: { cover: string; onCover(id: string): void; onAdd(): void }) {
  const ids = [...COVERS.map((c) => c.id), ...assets.list('cover').map((a) => a.id)];
  return (
    <div className="xcovers">
      {ids.map((id) => (
        <button key={id} className="swatch" aria-label="표지" aria-pressed={id === cover} onClick={() => onCover(id)}>
          <svg viewBox="0 0 200 260" aria-hidden>
            <CoverFill cover={id} width={200} height={260} />
          </svg>
        </button>
      ))}
      <button className="swatch add" onClick={onAdd}>
        <ImagePlus size={22} aria-hidden />
        내 사진
      </button>
    </div>
  );
}

/** 내 다이어리에서 날짜를 골라 그날 칸을 가져온다 */
function DayPicker({ onPick, onClose }: { onPick(date: string): void; onClose(): void }) {
  const [month, setMonth] = useState(new Date().getFullYear() === config.year ? new Date().getMonth() + 1 : 1);
  const [marked, setMarked] = useState<Set<string>>(new Set());
  useEffect(() => {
    let alive = true;
    decoratedDays(config.year, month).then((days) => alive && setMarked(days));
    return () => {
      alive = false;
    };
  }, [month]);
  const cells = calendarCells(config.year, month);
  const lead = cells[0]?.weekday ?? 0;
  // 책 밖에 띄운다. 책 안에 두면 책을 확대할 때 창도 커지고 자리가 밀린다.
  return createPortal(
    <div className="xmodal" role="dialog" aria-label="내 다이어리에서 가져오기">
      <div className="xmodal-box">
        <div className="xmodal-head">
          <strong>내 다이어리에서 가져오기</strong>
          <button className="chip" onClick={onClose}>
            닫기
          </button>
        </div>
        <div className="xmonths">
          {Array.from({ length: 12 }, (_, i) => (
            <button key={i} aria-pressed={month === i + 1} onClick={() => setMonth(i + 1)}>
              {i + 1}월
            </button>
          ))}
        </div>
        <p className="hint">꾸민 날(●)을 누르면 그날 칸에 쓰고 붙인 것이 그대로 붙어요.</p>
        <div className="xdays">
          {WEEKDAYS.map((day) => (
            <span key={day} className="xday-head">
              {day}
            </span>
          ))}
          {Array.from({ length: lead }, (_, i) => (
            <span key={`e${i}`} />
          ))}
          {cells.map((cell) => (
            <button key={cell.date} disabled={!marked.has(cell.date)} aria-label={cell.date} onClick={() => onPick(cell.date)}>
              {cell.day}
              {marked.has(cell.date) && <i aria-hidden>●</i>}
            </button>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  );
}

const today = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

export function ExchangeBook({ onRemove, slot, name: title, spot, onMove, cover, onCover, marks, onMarks, dock, ink, paper, photoFrame, calendarTheme, lunar, onNotice, onVisible }: Props) {
  const exchange = exchangeAt(slot);
  const book = useSyncExternalStore(exchange.subscribe, exchange.get);
  useSyncExternalStore(assets.subscribe, assets.version);
  const held = useRef(false);
  const picking = useRef<HTMLInputElement | null>(null);
  /** 열려 있는 ⋯ 메뉴가 있는 장 */
  const [menu, setMenu] = useState<string | null>(null);
  // 메뉴와 ⋯ 단추 밖을 누르면 닫는다.
  useEffect(() => {
    if (!menu) return;
    const cancel = (event: PointerEvent) => {
      if ((event.target as Element).closest('.xfoot')) return;
      setMenu(null);
      setSure(null);
    };
    document.addEventListener('pointerdown', cancel, true);
    return () => document.removeEventListener('pointerdown', cancel, true);
  }, [menu]);
  /** 한 번 더 눌러야 하는 확인 단계 */
  const [sure, setSure] = useState<'send' | 'remove' | null>(null);
  /** 새 장에 적을 날짜. 처음에는 오늘 */
  const [date, setDate] = useState(today);
  const [name, setName] = useState('나');
  const [days, setDays] = useState(false);
  const [busy, setBusy] = useState(false);
  /** 삭제를 한 번 누른 상태. 다른 곳을 누르면 풀린다 */
  const [dropping, setDropping] = useState(false);
  const sureBox = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!dropping) return;
    const cancel = (event: PointerEvent) => {
      if (!sureBox.current?.contains(event.target as Node)) setDropping(false);
    };
    document.addEventListener('pointerdown', cancel, true);
    return () => document.removeEventListener('pointerdown', cancel, true);
  }, [dropping]);

  // 이 장 지우기를 한 번 누른 상태도 다른 곳을 누르면 풀린다.
  const erasing = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (sure !== 'remove') return;
    const cancel = (event: PointerEvent) => {
      if (!erasing.current?.contains(event.target as Node)) setSure(null);
    };
    document.addEventListener('pointerdown', cancel, true);
    return () => document.removeEventListener('pointerdown', cancel, true);
  }, [sure]);

  const turn = !!book && myTurn(book);
  const nameOf = (nb: Notebook, page: Page) => (isMine(nb, page) ? nb.me.name : nb.friend?.name ?? '친구');
  const labelOf = (nb: Notebook, page: Page) => {
    const made = new Date(page.made);
    const [month, day] = page.date ? page.date.split('-').slice(1).map(Number) : [made.getMonth() + 1, made.getDate()];
    return `${month}/${day} ${nameOf(nb, page)}`;
  };
  // 첫 펼침은 늘 첫 화면과 '일기 만들기'이고, 일기는 그다음 장부터다.
  const front = { key: 'start', name: '시작', label: '첫 화면' };
  const leaves = book
    ? [front, { key: 'new', name: '새 장', label: '일기 만들기' }, ...book.pages.map((page) => ({ key: page.id, name: nameOf(book, page), label: labelOf(book, page) }))]
    : [front];

  const shell = useBook({
    storageKey: slot === 1 ? 'diary.exchange.book' : `diary.exchange.book.${slot}`,
    count: leaves.length,
    held,
    grab: '.none',
    onLeave: () => {
      setMenu(null);
      setSure(null);
      setDropping(false);
    },
    // 펜(또는 쓰기로 켠 손가락·마우스)으로 필기 칸을 누르면 쓰는 것이다. 책장은 단추와 장 고르기로 넘긴다.
    noSwipe: (event) => !!(event.target as Element).closest('.xsheet') && !ink.pointing && (event.pointerType === 'pen' || ink.finger),
  });

  const pinch = usePinch(shell.view === 'open');
  const visibleIds = shell.open && book ? [shell.shown * 2 - 2, shell.shown * 2 - 1].flatMap((i) => (book.pages[i] ? [surfaceOf(book.pages[i].id)] : [])) : [];
  const visibleKey = visibleIds.join();
  useEffect(() => {
    onVisible(visibleIds);
    return () => onVisible([]);
  }, [visibleKey]);

  /** index번째 일기가 있는 펼침. 앞의 두 장은 첫 화면과 일기 만들기다 */
  const spreadOf = (index: number) => Math.floor((index + 2) / 2);
  /** 새 장을 만든 뒤 넘길 펼침. 책의 장이 늘어난 다음에 넘긴다 */
  const [turnAfter, setTurnAfter] = useState<number | null>(null);
  useLayoutEffect(() => {
    if (turnAfter === null || turnAfter >= shell.spreads) return;
    setTurnAfter(null);
    shell.turnTo(turnAfter);
  }, [turnAfter, shell.spreads]);

  const writeNew = () => {
    try {
      const page = exchange.newPage(date);
      setTurnAfter(spreadOf(exchange.get()!.pages.length - 1));
      return page;
    } catch (cause) {
      onNotice(cause instanceof Error ? cause.message : '새 장을 만들지 못했어요.');
    }
  };

  const pick = (done: (text: string) => Promise<string>) => {
    picking.current = pickFile('.json,application/json', (file) => {
      file
        .text()
        .then(done)
        .then(onNotice, (cause: unknown) => {
          console.error('교환일기 파일을 가져오지 못했습니다.', cause);
          onNotice(cause instanceof Error ? cause.message : '파일을 가져오지 못했습니다.');
        });
    });
  };
  /** 내 사진을 골라 표지로 넣고 바로 쓴다 */
  const addCover = () => {
    picking.current = pickFile('image/*', (file) => {
      assets.add(file, 'cover').then(onCover, (cause: unknown) => onNotice(cause instanceof Error ? cause.message : '이미지를 넣지 못했습니다.'));
    });
  };
  const take = (text: string) =>
    exchange.receive(text, name).then((added) => {
      const count = exchange.get()?.pages.length ?? 0;
      if (added) shell.setSpread(spreadOf(count - 1));
      return added ? `${exchange.get()?.friend?.name ?? '친구'}의 새 장 ${added}장을 받았어요.${exchange.get() && myTurn(exchange.get()!) ? ' 이제 내 차례예요.' : ''}` : '새로 받을 장이 없어요. 이미 모두 있어요.';
    });

  const save = () =>
    saveDiary(slot).then(onNotice, (cause: unknown) => {
      console.error('교환일기를 파일로 저장하지 못했습니다.', cause);
      onNotice(cause instanceof Error ? cause.message : '저장하지 못했어요.');
    });

  /** 노트를 파일로 저장하거나 삭제하는 단추들 */
  const keeping = () => (
    <div className="xkeep">
      {book && (
        <button className="chip" onClick={save}>
          <Save size={16} aria-hidden /> 이 노트를 파일로 저장
        </button>
      )}
      {dropping ? (
        <button ref={sureBox} className="xsure" onClick={onRemove}>
          <strong>
            <Trash2 size={16} aria-hidden /> 삭제하시겠습니까?
          </strong>
          <small>한 번 더 누르면 삭제됩니다.</small>
        </button>
      ) : (
        <button className="chip" onClick={() => setDropping(true)}>
          <Trash2 size={16} aria-hidden /> 다이어리 삭제
        </button>
      )}
    </div>
  );

  const send = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const { text, book: next } = await exchange.prepare();
      const message = await deliver(text, slot);
      // 건네는 창까지 열렸으면 이 장들은 보낸 것으로 잠근다.
      exchange.sent(next);
      setMenu(null);
      setSure(null);
      onNotice(message);
    } catch (cause) {
      console.error('교환일기를 보내지 못했습니다.', cause);
      onNotice(cause instanceof Error ? cause.message : '보내지 못했어요.');
    } finally {
      setBusy(false);
    }
  };

  const bring = async (date: string, page: Page) => {
    setDays(false);
    try {
      const picture = await dayPicture(date, { theme: calendarTheme, lunar, framed: photoFrame });
      if (!picture) return onNotice('그날 칸에는 꾸민 것이 없어요.');
      const asset = await assets.addHidden(picture.data);
      // 다이어리에서 보던 크기의 두 배쯤으로 붙인다. 너무 작거나 장을 넘지 않게 한다.
      // 틀에서는 사진이 전체 폭의 74%만 차지한다.
      const size = Math.min(600, Math.max(100, Math.round((Math.max(picture.width, picture.height) * 2) / (photoFrame ? 0.74 : 1))));
      const id = surfaceOf(page.id);
      const items = store.items(id);
      if (!items) return onNotice('장을 아직 읽는 중이에요. 잠깐 뒤에 다시 해 주세요.');
      store.commit(id, [...items, { type: 'sticker', id: `day-${Date.now().toString(36)}`, art: photoFrame ? `frame:${asset}` : asset, x: SHEET.width / 2, y: SHEET.height * 0.55, size, rotation: 0 }]);
      onNotice('그날 칸을 가져왔어요. 끌어서 옮기고 크기를 바꿀 수 있어요.');
    } catch (cause) {
      console.error('다이어리 칸을 가져오지 못했습니다.', cause);
      onNotice('그날 칸을 가져오지 못했어요.');
    }
  };

  const remove = (page: Page) => {
    setMenu(null);
    setSure(null);
    exchange.remove(page.id);
    if (marks[page.id]) setMark(page.id, null);
    onNotice('장을 지웠어요.');
  };
  const toggleMenu = (id: string) => {
    setSure(null);
    setMenu(menu === id ? null : id);
  };

  const setMark = (key: string, mark: Mark | null) => {
    const next = { ...marks };
    if (mark) next[key] = mark;
    else delete next[key];
    onMarks(next);
  };

  const sheetMenu = (nb: Notebook, page: Page) => {
    const editable = page.id !== 'new' && canEdit(nb, page);
    const unsent = hasUnsent(nb);
    const mineSent = nb.pages.some((one) => isMine(nb, one) && one.sent !== null);
    return (
      <div className="xmenu" role="menu">
        {unsent ? (
          sure === 'send' ? (
            <>
              <p className="hint xask">
                <Send size={16} aria-hidden /> 보내면 이 장은 고칠 수 없어요. 보낼까요?
              </p>
              <button role="menuitem" disabled={busy} onClick={send}>
                네, 보내기
              </button>
              <button role="menuitem" onClick={() => setSure(null)}>
                아니요
              </button>
            </>
          ) : (
            <button role="menuitem" onClick={() => setSure('send')}>
              <Send size={16} aria-hidden /> 보내기
            </button>
          )
        ) : (
          mineSent && (
            <button role="menuitem" disabled={busy} onClick={send}>
              <Send size={16} aria-hidden /> 보낸 장 다시 보내기
            </button>
          )
        )}
        <button role="menuitem" onClick={() => pick(take)}>
          <FileDown size={16} aria-hidden /> 친구가 보낸 파일 가져오기
        </button>
        {editable && (
          <button
            role="menuitem"
            onClick={() => {
              setMenu(null);
              setDays(true);
            }}
          >
            <CalendarDays size={16} aria-hidden /> 내 다이어리에서 가져오기
          </button>
        )}
        {editable &&
          (sure === 'remove' ? (
            // 다이어리 삭제와 같은 모양: 한 번 더 누르면 지운다.
            <button ref={erasing} role="menuitem" className="xsure" onClick={() => remove(page)}>
              <strong>
                <Trash2 size={16} aria-hidden /> 삭제하시겠습니까?
              </strong>
              <small>한 번 더 누르면 삭제됩니다.</small>
            </button>
          ) : (
            <button role="menuitem" onClick={() => setSure('remove')}>
              <Trash2 size={16} aria-hidden /> 이 장 지우기
            </button>
          ))}
        <label className="xname">
          내 이름
          <input
            defaultValue={nb.me.name}
            maxLength={12}
            onKeyDown={(event) => {
              event.stopPropagation();
              if (event.key === 'Enter' && !event.nativeEvent.isComposing) event.currentTarget.blur();
            }}
            onBlur={(event) => exchange.rename(event.target.value)}
          />
        </label>
      </div>
    );
  };

  const sheet = (nb: Notebook, page: Page, index: number) => {
    const editable = canEdit(nb, page);
    const mark = marks[page.id];
    const state = !isMine(nb, page) ? '받은 장' : page.sent === null ? '쓰는 중' : '보냄 · 잠김';
    return (
      <section className="binder-page xpage" key={page.id}>
        <header>
          <h3 title={nameOf(nb, page)}>
            {nameOf(nb, page)} <small>{state}</small>
          </h3>
          {mark && (
            <div className="mark-colors">
              {MARK_COLORS.map((color) => (
                <button key={color} aria-label={`인덱스 색 ${color}`} aria-pressed={color === mark.color} onClick={() => setMark(page.id, { ...mark, color })}>
                  <span style={{ background: color }} />
                </button>
              ))}
            </div>
          )}
          <button
            title="인덱스 붙이기"
            aria-label="인덱스 붙이기"
            aria-pressed={!!mark}
            onClick={() => setMark(page.id, mark ? null : { color: MARK_COLORS[index % MARK_COLORS.length], side: 'right', at: freeSpot(marks) })}
          >
            <Bookmark size={18} fill={mark?.color ?? 'none'} aria-hidden />
          </button>
        </header>
        <Fit ratio={SHEET.width / SHEET.height}>
          <InkSurface key={page.id} id={surfaceOf(page.id)} width={SHEET.width} height={SHEET.height} className="xink" readOnly={!editable || ink.pointing} zoom={pinch.settled} {...ink}>
            <rect width={SHEET.width} height={SHEET.height} fill={paper} />
            <Lines line="#e6dccb" />
          </InkSurface>
        </Fit>
        <div className="xfoot">
          <button className="more" aria-label="더 보기" aria-expanded={menu === page.id} onClick={() => toggleMenu(page.id)}>
            <Ellipsis size={20} aria-hidden />
          </button>
          {menu === page.id && sheetMenu(nb, page)}
        </div>
      </section>
    );
  };

  const page = (index: number) => {
    const leaf = leaves[index];
    if (!leaf) return <section className="binder-page blank" key={`empty-${index}`} aria-hidden />;
    if (leaf.key === 'start') {
      return (
        <section className="binder-page xpage xstart" key="start">
          <header>
            <h3>{title}</h3>
          </header>
          <p className="hint">둘이서 번갈아 한 장씩 쓰는 일기예요. 쓴 장은 파일로 보내고, 친구가 보낸 파일을 가져와요.</p>
          <label className="xname">
            내 이름
            {book ? (
              <input
                key={book.me.name}
                defaultValue={book.me.name}
                maxLength={12}
                onKeyDown={(event) => {
                  event.stopPropagation();
                  if (event.key === 'Enter' && !event.nativeEvent.isComposing) event.currentTarget.blur();
                }}
                onBlur={(event) => exchange.rename(event.target.value)}
              />
            ) : (
              <input value={name} maxLength={12} onChange={(event) => setName(event.target.value)} onKeyDown={(event) => event.stopPropagation()} />
            )}
          </label>
          {!book && (
            <button
              className="chip"
              onClick={() => {
                exchange.start(name);
                shell.setSpread(0);
              }}
            >
              <PenLine size={16} aria-hidden /> 내가 먼저 시작하기
            </button>
          )}
          <button className="chip" onClick={() => pick(take)}>
            <FileDown size={16} aria-hidden /> {book ? '친구가 보낸 파일 가져오기' : '친구가 보낸 파일로 시작하기'}
          </button>
          <p className="hint">표지 고르기</p>
          <CoverChoices cover={cover} onCover={onCover} onAdd={addCover} />
          {/* 시작하기 전에는 '일기 만들기' 장이 없어서 여기에 둔다 */}
          {!book && keeping()}
        </section>
      );
    }
    if (!book) return <section className="binder-page blank" key={`none-${index}`} aria-hidden />;
    if (leaf.key === 'new') {
      const arrived = turn && book.friend && book.pages.length > 0;
      return (
        <section className="binder-page xpage xstart" key="new">
          <header>
            <h3>일기 만들기</h3>
          </header>
          {turn ? (
            <>
              <p className="hint">{arrived ? `${book.friend!.name}의 장이 도착했어요. ` : ''}이제 내 차례예요.</p>
              <label className="xname">
                날짜
                <input type="date" value={date} onChange={(event) => setDate(event.target.value)} onKeyDown={(event) => event.stopPropagation()} />
              </label>
              <button className="chip" disabled={!date} onClick={writeNew}>
                <Pencil size={16} aria-hidden /> 새 장 쓰기
              </button>
            </>
          ) : (
            <p className="hint">{book.friend?.name ?? '친구'}의 장이 도착하면 새 장을 쓸 수 있어요.</p>
          )}
          {keeping()}
          <div className="xfoot">
            <button className="more" aria-label="더 보기" aria-expanded={menu === 'new'} onClick={() => toggleMenu('new')}>
              <Ellipsis size={20} aria-hidden />
            </button>
            {menu === 'new' && sheetMenu(book, { id: 'new', by: book.me.id, made: 0, sent: null })}
          </div>
        </section>
      );
    }
    const found = book.pages.find((one) => one.id === leaf.key);
    return found ? sheet(book, found, index) : <section className="binder-page blank" key={`gone-${index}`} aria-hidden />;
  };

  // 차례가 아닌데 장이 없을 때(친구 장만 기다리는 중)의 안내는 마지막 장 옆의 빈 자리로 둔다.
  const editing = book?.pages.find((one) => canEdit(book, one));

  return (
    <BookShell name={title} word="EXCHANGE" sub="DIARY" rings={6} cover={cover} spot={spot} onMove={onMove} marks={marks} onMarks={onMarks} book={leaves} shell={shell} dock={dock} pinch={pinch} extra="exchange" fallback={{ x: 0.075, y: 0.095 }} page={page}>
      {days && editing && <DayPicker onPick={(date) => bring(date, editing)} onClose={() => setDays(false)} />}
    </BookShell>
  );
}

