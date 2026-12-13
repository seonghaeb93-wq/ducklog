import { setStabilize } from './ink/stabilize';
import type { ExtraDiary } from './store/backupFormat';
import { pickFile } from './store/files';
import { COVERS } from './covers';
import { exchangeAt } from './exchange/store';
import { tapOnlyCloses } from './ink/dismiss';
import { BookOpen, ImagePlus, Maximize2, Minimize2, RotateCcw, X } from 'lucide-react';
import { Suspense, lazy, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, useMemo } from 'react';
import { config } from '../diary.config';
import { MEMOS, MONTH_END, isMonthLeaf, lastLeaf, leafFromHash, leafHash, leafName, leafOfMonth, memoOf, monthOf } from './book';
import { MemoBackground } from './components/MemoBackground';
import { PAGE, PANEL, calendarCells, cellAt, dateKey, miniCells, monthKey } from './calendar/grid';
import { CoverBackground } from './components/CoverBackground';
import { BookBody, RIM } from './components/BookBody';
import { saveImage } from './components/exportImage';
import { KRAFT, paperTile, type Grainy } from './paper';
import { LockSwitch } from './components/LockSwitch';
import { clonePage, coverWith, finishFlip, flip } from './components/flip';
import { InkSurface, type Brush } from './components/InkSurface';
import { UpdateButton } from './components/UpdateButton';
import { isPhone, usePhone } from './components/usePhone';
import { MonthBackground } from './components/MonthBackground';
import { PanelBackground } from './components/PanelBackground';
import { Settings, slotsOf } from './components/Settings';
import { ExchangeBook } from './components/ExchangeBook';
import { StickerBinder } from './components/StickerBinder';
import { BookStand, standCellAt, sideOf, useSlots } from './components/BookStand';
import { BLANK, COLUMNS, MOST_ROWS, arrange, moveTo } from './store/stand';
import { TapeRack } from './components/TapeRack';
import { Toolbar } from './components/Toolbar';
import { useZoom } from './components/useZoom';
import { knobPicture } from './decor/knob';
import { YearBackground } from './components/YearBackground';
import { holidaysFor } from './holidays';
import { assets } from './store/assets';
import { prefs } from './store/prefs';
import { isApp, isNative } from './store/standalone';
import { store } from './store/surfaces';
import { isDarkSheet, sheetColor } from './ink/night';
import { sheetTheme, themeFor } from './themes';
import { eraser, pencil, pointerTools, sticker, tape } from './tools';
import { lasso } from './tools/lasso';
import { brush as brushTool } from './tools/brush';
import type { AppActions, LineStyle, PointerTool } from './tools/types';

const PenDebug = lazy(() => import('./components/PenDebug').then((module) => ({ default: module.PenDebug })));
const holidays = holidaysFor(config.country, config.year);
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const YEAR_ID = `year:${config.year}`;
const COVER_ID = `cover:${config.year}`;
/** 크게 보기에서 하루 칸 양옆에 더 쓰는 여백 */
const MARGIN = 280;

interface ToolSetting {
  color: string;
  size: number;
  variant?: string;
  /** 펜 종류마다 따로 고른 굵기 */
  sizes?: Record<string, number>;
  /** 펜 종류마다 따로 고른 선 모양 */
  lines?: Record<string, LineStyle | undefined>;
}

const toolDefaults: Record<string, ToolSetting> = Object.fromEntries(
  [...pointerTools, tape, sticker].map((tool) => [
    tool.id,
    { color: tool.palette ? themeFor(prefs.get().theme)[tool.palette][0] : '', size: tool.defaultSize, variant: tool.defaultVariant ?? tool.variants?.[0].id },
  ]),
);

const todayKey = () => {
  const now = new Date();
  return dateKey(now.getFullYear(), now.getMonth() + 1, now.getDate());
};

/** 처음부터 있는 노트들. 더 만든 것까지 최대 6권 */
const NOTEBOOKS = [
  { id: 'binder', name: '스티커 다이어리' },
  { id: 'exchange', name: '교환일기' },
];
/** 받침대에서 쓰는 교환일기의 이름표 */
const diaryId = (slot: number) => (slot === 1 ? 'exchange' : `exchange${slot}`);
type DiaryChange = Partial<Omit<ExtraDiary, 'slot'>>;
type Diary = ExtraDiary & { name: string; change(change: DiaryChange): void };
/** 받침대에 둘 수 있는 노트의 수 */
const MOST_NOTES = 6;

/** 휴대폰에서 한 번에 보는 부분들: 장마다 쪽 좌표의 왼쪽·오른쪽 끝과 이름 */
const PARTS: [number, number, string][][] = [
  [[800, 1600, '표지']],
  [[0, 800, '목표'], [800, 1600, '연간']],
  [[40, 1190, '달력'], [1196, 1574, '계획·체크']],
];
const MEMO_PARTS: [number, number, string][] = [[0, 800, '왼쪽'], [800, 1600, '오른쪽']];

export function App() {
  const [openLeaf, setLeaf] = useState(() => leafFromHash(location.hash));
  const look = useSyncExternalStore(prefs.subscribe, prefs.get);
  // 메모를 끄면 메모 장에 있던 것은 12월을 보여 준다.
  const last = lastLeaf(look.memo);
  const leaf = Math.min(openLeaf, last);
  const memo = memoOf(leaf);
  const onMonth = isMonthLeaf(leaf);
  const [selected, setSelected] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const phone = usePhone();
  /** 휴대폰에서 보고 있는 부분 */
  const [part, setPart] = useState(0);
  /** 휴대폰에서 받침대와 테이프 걸이를 꺼내 놓았는지 */
  const [shelf, setShelf] = useState(false);
  const parts = memo ? MEMO_PARTS : PARTS[Math.min(leaf, 2)];
  const shownPart = Math.min(part, parts.length - 1);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tool, setTool] = useState<PointerTool>(pencil);
  const [settings, setSettings] = useState(toolDefaults);
  /** 꾸미기를 고르기 전에 쓰던 도구. 붙이고 나면 돌아간다. */
  const lastWritingTool = useRef<PointerTool>(pencil);
  /** 올가미를 고르기 직전의 도구 */
  const beforeLasso = useRef<PointerTool>(pencil);
  /** 사진 고르기 창이 닫힐 때까지 입력 요소를 붙잡아 둔다 */
  const photoInput = useRef<HTMLInputElement | null>(null);
  /** 잠깐 보여 주는 안내 */
  const [notice, setNotice] = useState('');
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 6000);
    return () => window.clearTimeout(timer);
  }, [notice]);
  // 다른 곳(올가미의 '스티커로 만들기' 등)에서 보내는 안내
  useEffect(() => {
    const show = (event: Event) => setNotice(String((event as CustomEvent).detail));
    document.addEventListener('diary:notice', show);
    return () => document.removeEventListener('diary:notice', show);
  }, []);
  useSyncExternalStore(store.subscribe, store.version);
  // 크라프트지는 그 종이 색이 곧 속지 색이다.
  const kraft = look.skin === 'kraft';
  const sheet = kraft ? KRAFT : look.sheet;
  const sheeted = sheetTheme(themeFor(look.theme), sheet);
  // 갈색 종이에서는 옅은 줄과 글씨가 묻혀 진하게 한다.
  const theme = kraft ? { ...sheeted, line: '#b4946a', text: '#46362a', subtext: '#6a563f' } : sheeted;
  const night = isDarkSheet(sheet);
  const textured = look.skin !== 'basic';
  const grain: Grainy = kraft ? 'kraft' : night ? 'night' : 'day';
  const grainImage = useMemo(() => (textured ? `url(${paperTile(grain).toDataURL()})` : 'none'), [textured, grain]);
  useEffect(() => void store.loadAll(), []);
  const extras = look.extraDiaries;
  const notebooks = [...NOTEBOOKS.filter((note) => !(note.id === 'exchange' && look.exchangeRemoved)), ...extras.map(({ slot }) => ({ id: `exchange${slot}`, name: `교환일기 ${slot}` }))];
  const canAdd = notebooks.length < MOST_NOTES;
  const standCells = arrange(look.standOrder, notebooks.map((note) => note.id));
  /** 추가하기 칸: 첫 빈 칸, 없으면 다음 줄 */
  const addAt = canAdd ? (standCells.includes(BLANK) ? standCells.indexOf(BLANK) : standCells.length) : null;
  const mostRows = Math.max(standCells.length / COLUMNS, addAt === null ? 0 : Math.floor(addAt / COLUMNS) + 1);
  const rows = Math.min(look.standRows, mostRows);
  const side = sideOf(look.stand);
  const slots = useSlots(side, standCells.length);
  /** 그 노트의 작은 자리. 판을 접었거나 선 아래로 숨은 줄이면 folded */
  const dockOf = (id: string) => {
    const at = standCells.indexOf(id);
    return { slot: slots[at], folded: look.standFolded || at >= rows * COLUMNS };
  };
  /** 노트 두는 곳에 놓은 노트를 그 칸으로 */
  const place = (id: string, point?: { x: number; y: number }) => {
    const to = point ? standCellAt(point) : null;
    if (to !== null) prefs.set({ standOrder: moveTo(standCells, id, to) });
  };
  const addDiary = () => {
    const slot = look.exchangeRemoved ? 1 : [2, 3, 4, 5].find((one) => !extras.some((extra) => extra.slot === one));
    if (!slot) return;
    const used = ['gingham', ...(look.exchangeRemoved ? [] : [look.exchangeCover]), ...extras.map((extra) => extra.cover)];
    const cover = COVERS.find((one) => !used.includes(one.id))?.id ?? 'sky';
    if (slot === 1) prefs.set({ exchangeRemoved: false, exchangeCover: cover });
    else prefs.set({ extraDiaries: [...extras, { slot, cover, spot: null, docked: true, marks: {} }] });
  };
  /** 교환일기 한 권을 내용째 삭제한다 */
  const removeDiary = (slot: number) => {
    const id = diaryId(slot);
    exchangeAt(slot).clear();
    localStorage.removeItem(slot === 1 ? 'diary.exchange.book' : `diary.exchange.book.${slot}`);
    const now = prefs.get();
    // 다른 노트가 있던 칸은 그대로 둔다.
    prefs.set({ standOrder: standCells.map((one) => (one === id ? BLANK : one)) });
    if (slot === 1) prefs.set({ exchangeRemoved: true, exchange: null, exchangeDocked: true, exchangeMarks: {} });
    else prefs.set({ extraDiaries: now.extraDiaries.filter((extra) => extra.slot !== slot) });
    setNotice(`${slot === 1 ? '교환일기' : `교환일기 ${slot}`}를 삭제했어요.`);
  };
  const changeExtra = (slot: number, change: Partial<(typeof extras)[number]>) =>
    prefs.set({ extraDiaries: prefs.get().extraDiaries.map((extra) => (extra.slot === slot ? { ...extra, ...change } : extra)) });
  /** 펼 수 있는 교환일기들. 첫 권만 설정의 다른 칸에 저장돼 있어 여기서 모양을 맞춘다 */
  const diaries: Diary[] = [
    ...(look.exchangeRemoved
      ? []
      : [
          {
            slot: 1,
            name: '교환일기',
            docked: look.exchangeDocked,
            spot: look.exchange,
            cover: look.exchangeCover,
            marks: look.exchangeMarks,
            change: ({ docked, spot, cover, marks }: DiaryChange) =>
              prefs.set({ ...(docked !== undefined && { exchangeDocked: docked }), ...(spot && { exchange: spot }), ...(cover && { exchangeCover: cover }), ...(marks && { exchangeMarks: marks }) }),
          },
        ]),
    ...extras.map((extra) => ({ ...extra, name: `교환일기 ${extra.slot}`, change: (change: DiaryChange) => changeExtra(extra.slot, change) })),
  ];

  const zoom = useZoom({
    canNext: leaf < last || (phone && shownPart < parts.length - 1),
    canPrevious: leaf > 0 || (phone && shownPart > 0),
    onSwipe: (step) => {
      if (phone) {
        const next = shownPart + step;
        if (next >= 0 && next < parts.length) return setPart(next);
        // 앞 장으로 가면 그 장의 끝 부분부터
        setPart(step > 0 ? 0 : 1);
      }
      location.hash = leafHash(config.year, leaf + step);
    },
  });
  const { reset } = zoom;
  useEffect(() => reset(), [leaf, reset]);

  /** 넘기는 효과에 쓸 지난 장의 복사본 */
  const leaving = useRef<{ copy: HTMLElement; direction: number } | null>(null);
  const shownLeaf = useRef(leaf);
  const { page } = zoom;

  useEffect(() => {
    const onHashChange = () => {
      const next = leafFromHash(location.hash);
      if (next === shownLeaf.current) return;
      finishFlip();
      // 휴대폰은 장의 일부만 보여 넘기는 효과를 쓰지 않는다.
      if (!isPhone()) {
        const copy = clonePage(page.current!);
        coverWith(copy, page.current!);
        leaving.current = { copy, direction: Math.sign(next - shownLeaf.current) };
      }
      shownLeaf.current = next;
      setLeaf(next);
      setSelected(null);
      setExpanded(false);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [page]);

  useLayoutEffect(() => {
    const turning = leaving.current;
    if (!turning) return;
    leaving.current = null;
    // 새 장의 필기가 캔버스에 그려진 뒤에 복사해야 뒷면이 비지 않는다.
    requestAnimationFrame(() => flip(turning.copy, page.current!, turning.direction));
  }, [leaf, page]);

  // PC: 화살표로 책장 넘기기, Esc로 창 닫기
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.target instanceof HTMLInputElement || (event.target as HTMLElement).isContentEditable) return;
      if (event.key === 'Escape') {
        setSettingsOpen(false);
        setExpanded(false);
        return;
      }
      const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
      const next = leaf + step;
      if (step && !expanded && !settingsOpen && next >= 0 && next <= last) location.hash = leafHash(config.year, next);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [leaf, last, expanded, settingsOpen]);

  const month = onMonth ? monthOf(leaf) : 1;
  const key = monthKey(config.year, month);
  const monthId = `month:${key}`;
  const panelId = selected ? `day:${selected}` : `check:${key}`;
  const memoId = `memo:${config.year}-${memo}`;
  const pageIds = leaf === 0 ? [COVER_ID] : leaf === 1 ? [YEAR_ID] : memo ? [memoId] : [monthId, panelId];
  // 크게 보기 중에는 뒤에 가려진 달력의 필기를 되돌리지 않는다.
  /** 잠근 달은 쓰거나 만질 수 없다 */
  const locked = onMonth && look.lockOn && look.locked.includes(key);
  const diaryVisible = locked ? [] : expanded ? [panelId] : pageIds;
  /** 펼쳐 놓은 교환일기 장. 되돌리기는 이 장들에도 먹는다 */
  const [openIds, setOpenIds] = useState<Record<number, string[]>>({});
  const exchangeIds = Object.values(openIds).flat();
  const visible = [...diaryVisible, ...exchangeIds];

  // 연필 종류와 붓 종류는 저마다 굵기를 따로 갖는다. 만년필의 종류는 필압이라 굵기와 상관없다.
  const sizeKey = tool === pencil || tool === brushTool ? (settings[tool.id].variant ?? '') : '';

  const brush: Brush = {
    tool,
    ...settings[tool.id],
    size: settings[tool.id].sizes?.[sizeKey] ?? settings[tool.id].size,
    line: settings[tool.id].lines?.[sizeKey],
    eraserSize: settings[eraser.id].size,
    eraserVariant: settings[eraser.id].variant,
  };

  const set = ({ size, ...change }: Partial<{ color: string; size: number; variant: string }>) =>
    setSettings((all) => ({ ...all, [tool.id]: { ...all[tool.id], ...change, ...(size !== undefined && { sizes: { ...all[tool.id].sizes, [sizeKey]: size } }) } }));
  const setLine = (line?: LineStyle) => setSettings((all) => ({ ...all, [tool.id]: { ...all[tool.id], lines: { ...all[tool.id].lines, [sizeKey]: line } } }));
  const choose = (next: PointerTool) => {
    if (!next.anyPointer) lastWritingTool.current = next;
    if (next === lasso && tool !== lasso) beforeLasso.current = tool.anyPointer ? lastWritingTool.current : tool;
    setTool(next);
  };
  const pickWriter = (next: PointerTool, variant: string) => {
    setSettings((all) => ({ ...all, [next.id]: { ...all[next.id], variant } }));
    choose(next);
  };
  const decorate = (decor: PointerTool, variant: string) => {
    setSettings((all) => ({ ...all, [decor.id]: { ...all[decor.id], variant } }));
    setTool(decor);
  };
  const stopDecorating = () => setTool(lastWritingTool.current);

  // 따로 띄우는 창(메뉴)도 같이 어두워지게 문서 맨 위에 표시한다.
  useEffect(() => setStabilize(look.stabilize), [look.stabilize]);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', look.dark);
    // 앱에서는 날짜 고르기 같은 안드로이드 창이 태블릿 설정 대신 이 설정을 따른다.
    if (isNative) (window as unknown as { DuckFiles?: { night?(dark: boolean): void } }).DuckFiles?.night?.(look.dark);
  }, [look.dark]);

  const actions: AppActions = {
    undo: () => store.undo(visible),
    redo: () => store.redo(visible),
    canUndo: store.canUndo(visible),
    canRedo: store.canRedo(visible),
    openSettings: () => setSettingsOpen(true),
    finger: look.finger,
    toggleFinger: () => prefs.set({ finger: !look.finger }),
    // 설치한 앱은 브라우저와 저장 공간을 함께 써도 마우스 모드를 켜지 않는다.
    mouse: look.mouse && !isApp,
    toggleMouse: () => prefs.set({ mouse: !look.mouse }),
  };

  const saveCurrent = () => {
    setSettingsOpen(false);
    saveImage(page.current!, theme.paper, `diary-${config.year}-${leafName(leaf)}`, textured ? paperTile(grain) : undefined).then(
      () => setNotice('그림 파일을 내려받습니다. 다운로드 폴더를 확인해 주세요.'),
      (cause: unknown) => {
        console.error('그림으로 저장하지 못했습니다.', cause);
        setNotice('그림으로 저장하지 못했습니다.');
      },
    );
  };

  const today = todayKey();
  /** 그날의 글이나 꾸미기가 있는 날 */
  const written = new Set(
    Array.from({ length: 12 }, (_, i) => calendarCells(config.year, i + 1))
      .flat()
      .map((cell) => cell.date)
      .filter((date) => store.items(`day:${date}`)?.length),
  );

  const calendar = calendarCells(config.year, month);
  const cells = [...calendar, ...miniCells(config.year, month)];
  const select = (date: string) => {
    // 휴대폰에서는 고른 날의 글이 있는 쪽으로 간다.
    if (phone && selected !== date) setPart(1);
    setSelected((current) => (current === date ? null : date));
  };

  let panelTitle = 'MONTHLY CHECK POINT';
  if (selected) {
    const [, m, d] = selected.split('-').map(Number);
    const weekday = WEEKDAYS[new Date(config.year, m - 1, d).getDay()];
    panelTitle = `하루일기 ${m}월 ${d}일 (${weekday}) ${holidays?.[selected] ?? ''}`;
  }

  const toolbar = (
    <Toolbar
      app={actions}
      current={tool}
      color={brush.color}
      size={brush.size}
      palette={tool.palette ? theme[tool.palette] : []}
      variant={brush.variant}
      onVariant={(variant) => set({ variant })}
      onPick={pickWriter}
      onTool={choose}
      onColor={(color) => set({ color })}
      onSize={(size) => set({ size })}
      line={brush.line}
      onLine={setLine}
      knob={knobPicture(look.knob)}
    />
  );

  /** 책 옆의 월 인덱스. 휴대폰에서는 위의 가로 줄 */
  const monthTabs = (
    <nav className="month-tabs" aria-label="월 인덱스" style={{ marginLeft: leaf === 0 ? 13 : RIM }} onClick={() => setPart(0)}>
      {/* 0번은 맨 앞의 연간 달력 */}
      <a href={leafHash(config.year, 1)} aria-label="연간 달력" aria-current={leaf === 1 ? 'page' : undefined}>
        0
      </a>
      {Array.from({ length: 12 }, (_, i) => (
        <a key={i} href={leafHash(config.year, leafOfMonth(i + 1))} aria-current={leaf === leafOfMonth(i + 1) ? 'page' : undefined}>
          {i + 1}
        </a>
      ))}
      {/* 맨 뒤의 메모 장들 */}
      {look.memo &&
        Array.from({ length: MEMOS }, (_, i) => (
          <a key={`memo${i}`} href={leafHash(config.year, MONTH_END + 1 + i)} aria-label={`메모 ${i + 1}`} aria-current={memo === i + 1 ? 'page' : undefined}>
            M{i + 1}
          </a>
        ))}
    </nav>
  );

  const percent = (value: number, total: number) => `${(value / total) * 100}%`;
  const panelStyle: CSSProperties = {
    left: percent(PANEL.x, PAGE.width),
    top: percent(PANEL.y, PAGE.height),
    width: percent(PANEL.width, PAGE.width),
    height: percent(PANEL.height, PAGE.height),
  };

  /** 어느 장의 표면에나 같은 것 */
  /** 마우스 모드에서는 누르고 넘기기만 한다 */
  const pointing = look.mouse && !isApp;
  const common = { brush, readOnly: locked || pointing, lassoWith: { text: look.lassoText, decor: look.lassoDecor }, tapUndo: look.tapUndo, shapeFix: look.shapeFix, finger: look.finger, night, onUndo: actions.undo, onPlaced: tool === sticker ? stopDecorating : undefined, onLassoDone: () => setTool(beforeLasso.current) };

  const panel = (className: string, style?: CSSProperties) => {
    const large = className === 'large';
    return (
      <InkSurface key={panelId} outlet={large ? undefined : { id: monthId, x: PANEL.x, y: PANEL.y, width: PAGE.width, height: PAGE.height }} id={panelId} width={PANEL.width} height={PANEL.height} pad={large ? MARGIN : 0} zoom={large ? 1 : zoom.settled} className={className} style={style} {...common}>
        {large && <PanelBackground title={panelTitle} theme={theme} paper={look.paper} />}
        {/* 작게 보기에 보이는 범위 */}
        {large && [0, PANEL.width].map((x) => <line key={x} x1={x} x2={x} y1={0} y2={PANEL.height} stroke={theme.line} strokeDasharray="3 5" />)}
      </InkSurface>
    );
  };

  /** 사진을 골라 크게 보기의 왼쪽 여백에 붙인다 */
  const addPhoto = () => {
    photoInput.current = pickFile('image/*', (file) => {
      assets.add(file, 'sticker').then(
        (asset) => {
          const current = store.items(panelId);
          if (!current) return;
          const id = `photo-${Date.now().toString(36)}`;
          store.commit(panelId, [...current, { type: 'sticker', id, art: look.photoFrame ? `frame:${asset}` : asset, x: -MARGIN / 2, y: PANEL.height / 2, size: 150, rotation: -3 }]);
        },
        (cause: unknown) => setNotice(cause instanceof Error ? cause.message : '사진을 넣지 못했습니다.'),
      );
    });
  };

  return (
    <main
      className={[`rack-${side}`, textured ? 'textured' : '', night ? 'night' : '', sheetColor(sheet) ? 'tinted' : '', pointing ? 'pointing' : '', phone ? 'phone' : '', shelf ? 'shelf-open' : '', look.standColor && isDarkSheet(look.standColor) ? 'board-dark' : ''].join(' ').trim() || undefined}
      style={{ background: look.dark ? '#47474d' : theme.desk, '--paper': theme.paper, '--accent': theme.accent, '--grain': grainImage, ...(look.standColor && { '--board-a': `color-mix(in srgb, ${look.standColor} 86%, #fff)`, '--board-b': look.standColor }) } as CSSProperties}
    >
      <header>
        {toolbar}
        <UpdateButton />
      </header>

      {store.error() && <p role="alert">{store.error()}</p>}
      {!holidays && <p role="alert">{config.year}년 {config.country} 공휴일 파일이 없어 공휴일을 표시하지 않습니다.</p>}

      {phone && (
        <>
          {monthTabs}
          {/* 손가락 필기 중에는 밀어서 넘길 수 없어 단추로도 고른다 */}
          <div className="phone-bar">
            {parts.length > 1 &&
              parts.map(([, , name], i) => (
                <button key={name} aria-pressed={i === shownPart} onClick={() => setPart(i)}>
                  {name}
                </button>
              ))}
            <button className="shelf-button" title="노트와 테이프" aria-label="노트와 테이프" aria-pressed={shelf} onClick={() => setShelf(!shelf)}>
              <BookOpen size={18} aria-hidden />
            </button>
          </div>
        </>
      )}

      <div className="stage" ref={zoom.stage}>
        <div
          className={leaf === 0 ? 'page closed' : locked ? 'page locked' : 'page'}
          ref={zoom.page}
          style={
            {
              ...(zoom.view.scale > 1 && { transform: `translate(${zoom.view.x}px, ${zoom.view.y}px) scale(${zoom.view.scale})` }),
              // 가장자리의 표지가 보이게 조금 넉넉히
              ...(phone && { '--mid': (parts[shownPart][0] + parts[shownPart][1]) / 2, '--span': parts[shownPart][1] - parts[shownPart][0] + 24 }),
              // 오른쪽 부분을 볼 때 옆의 달력 조각이 비치지 않게
              ...(phone && onMonth && shownPart === 1 && { clipPath: 'inset(-12px -40px -12px calc(1184 * var(--u)))' }),
            } as CSSProperties
          }
        >
          <BookBody cover={look.cover} closed={leaf === 0} before={leaf > 0 ? 2 + leaf * 1.3 : 0} after={leaf < last ? 2 + (last - leaf) * 1.3 : 0} />

          {leaf === 0 && (
            <InkSurface
              key={COVER_ID}
              id={COVER_ID}
              width={800}
              height={1000}
              zoom={zoom.settled}
              className="front-cover"
              onTap={() => {
                // 붙인 것을 고른 채 처음 누른 톡은 마치기만 하고 책장을 넘기지 않는다.
                if (tapOnlyCloses()) return;
                location.hash = leafHash(config.year, 1);
              }}
              {...common}
            >
              <CoverBackground cover={look.cover} year={config.year} />
            </InkSurface>
          )}

          {leaf === 1 && (
            <InkSurface
              key={YEAR_ID}
              id={YEAR_ID}
              width={PAGE.width}
              height={PAGE.height}
              zoom={zoom.settled}
              {...common}
            >
              <YearBackground year={config.year} holidays={holidays ?? {}} theme={theme} today={today} written={written} />
            </InkSurface>
          )}

          {!!memo && (
            <InkSurface key={memoId} id={memoId} width={PAGE.width} height={PAGE.height} zoom={zoom.settled} {...common}>
              <MemoBackground theme={theme} paper={look.memoPaper} number={memo} />
            </InkSurface>
          )}

          {onMonth && (
            <>
              <InkSurface
                key={monthId}
                id={monthId}
                width={PAGE.width}
                height={PAGE.height}
                zoom={zoom.settled}
                onTap={(x, y) => {
                  const cell = cellAt(cells, x, y);
                  if (cell) select(cell.date);
                }}
                {...common}
              >
                <MonthBackground year={config.year} month={month} selected={selected} holidays={holidays ?? {}} theme={theme} today={today} written={written} lunar={look.lunar} />
                {/* 오른쪽 칸의 줄도 여기에 그려야, 붙인 스티커가 줄 위에 온다 */}
                <g transform={`translate(${PANEL.x} ${PANEL.y})`}>
                  <PanelBackground title={panelTitle} theme={theme} paper={look.paper} />
                  {/* 여기서 긋기 시작하면 이 칸의 필기가 된다. 그 테두리 */}
                  <rect x={-6} width={PANEL.width + 12} height={PANEL.height} rx={6} fill="none" stroke={theme.accent} strokeWidth={1.5} strokeDasharray="4 5" opacity={0.8} />
                </g>
              </InkSurface>

              {!expanded && panel('panel', panelStyle)}
              {look.lockOn && <LockSwitch locked={locked} onChange={(on) => prefs.set({ locked: on ? [...look.locked, key] : look.locked.filter((month) => month !== key) })} />}
              <div className="panel-buttons" style={{ top: panelStyle.top, right: percent(PAGE.width - PANEL.x - PANEL.width, PAGE.width) }}>
                <button title="크게 보기" aria-label="크게 보기" onClick={() => setExpanded(true)}>
                  <Maximize2 size={15} aria-hidden />
                </button>
                {selected && (
                  <button title="닫기" aria-label="닫기" onClick={() => setSelected(null)}>
                    <X size={16} aria-hidden />
                  </button>
                )}
              </div>
            </>
          )}

          {look.gutter && leaf > 0 && <div className="gutter" />}

          {!phone && monthTabs}
        </div>
        <div className="corner-tools">
          {zoom.view.scale > 1 && (
            <button className="zoom-reset" onClick={reset}>
              <RotateCcw size={15} aria-hidden />
              {Math.round(zoom.view.scale * 100)}% · 원래 크기
            </button>
          )}
        </div>
      </div>

      {expanded && onMonth && (
        <div className="overlay">
          <div className="sheet">
            {/* 단추는 모두 윗줄에 두어, 그 아래는 끝까지 쓰는 칸이다. */}
            <div className="sheet-head">
              {/* 잠근 달은 보기만 한다. */}
              {locked ? (
                <span />
              ) : (
                <button className="add-photo" title="사진 넣기" aria-label="사진 넣기" onClick={addPhoto}>
                  <ImagePlus size={18} aria-hidden />
                </button>
              )}
              {locked ? <span className="sheet-note">잠긴 달 · 보기만 할 수 있어요</span> : <div className="sheet-tools">{toolbar}</div>}
              <button className="shrink" title="작게 보기" aria-label="작게 보기" onClick={() => setExpanded(false)}>
                <Minimize2 size={18} aria-hidden />
              </button>
            </div>
            {panel('large')}
          </div>
        </div>
      )}

      <BookStand
        side={side}
        folded={look.standFolded}
        onFold={(standFolded) => prefs.set({ standFolded })}
        cells={standCells}
        rows={rows}
        mostRows={mostRows}
        // 끝까지 내리면 노트가 늘어도 모두 보이게 둔다.
        onRows={(next) => prefs.set({ standRows: next >= mostRows ? MOST_ROWS : next })}
        addAt={addAt}
        onAdd={addDiary}
        color={look.standColor}
        onColor={(standColor) => prefs.set({ standColor })}
        kept={slotsOf(look.standColors, (standColors) => prefs.set({ standColors }))}
      >
        <TapeRack
          active={tool === tape ? (brush.variant ?? null) : null}
          onPick={(pattern) => (pattern ? decorate(tape, pattern) : stopDecorating())}
          favorites={look.favorites}
          onFavorites={(favorites) => prefs.set({ favorites })}
          onError={setNotice}
        />
      </BookStand>
      {diaries.map((diary) => (
        <ExchangeBook
          key={diary.slot}
          slot={diary.slot}
          name={diary.name}
          onRemove={() => removeDiary(diary.slot)}
          dock={{
            on: diary.docked,
            ...dockOf(diaryId(diary.slot)),
            set: (docked, point) => {
              diary.change({ docked });
              place(diaryId(diary.slot), point);
            },
          }}
          photoFrame={look.photoFrame}
          calendarTheme={themeFor(look.theme)}
          lunar={look.lunar}
          spot={diary.spot}
          onMove={(spot) => diary.change({ spot })}
          cover={diary.cover}
          onCover={(cover) => diary.change({ cover })}
          marks={diary.marks}
          onMarks={(marks) => diary.change({ marks })}
          // 교환일기 속지는 늘 흰 종이라 어두운 속지용 색 바꿈을 쓰지 않는다.
          ink={{ brush, lassoWith: common.lassoWith, tapUndo: look.tapUndo, shapeFix: look.shapeFix, finger: look.finger, pointing, night: false, onUndo: actions.undo, onPlaced: common.onPlaced, onLassoDone: common.onLassoDone }}
          paper="#fffdf8"
          onNotice={setNotice}
          onVisible={(ids) => setOpenIds((all) => ({ ...all, [diary.slot]: ids }))}
        />
      ))}
      <StickerBinder
        dock={{
          on: look.binderDocked,
          ...dockOf('binder'),
          set: (binderDocked, point) => {
            prefs.set({ binderDocked });
            place('binder', point);
          },
        }}
        spot={look.binder}
        onMove={(binder) => prefs.set({ binder })}
        cover={look.binderCover}
        onCover={(binderCover) => prefs.set({ binderCover })}
        marks={look.bookmarks}
        onMarks={(bookmarks) => prefs.set({ bookmarks })}
        order={look.order}
        onOrder={(order) => prefs.set({ order })}
        onPick={(art) => decorate(sticker, art)}
        onError={setNotice}
      />

      {settingsOpen && (
        <Settings prefs={look} onChange={(change) => prefs.set(change)} onSaveImage={saveCurrent} onError={setNotice} onClose={() => setSettingsOpen(false)} />
      )}

      {!!tool.anyPointer && (
        <div className="decor-hint">
          {tool === tape ? '테이프: 붙일 곳을 대고 그으세요' : '스티커: 붙일 곳을 누르세요'}
          <button onClick={stopDecorating}>끝내기</button>
        </div>
      )}
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}
      {(import.meta.env.VITE_PEN_DEBUG || new URLSearchParams(location.search).has('pen')) && (
        <Suspense fallback={null}>
          <PenDebug />
        </Suspense>
      )}
    </main>
  );
}
