// 백업 파일의 형식과 합치는 규칙. 저장소를 건드리지 않아 따로 검사할 수 있다.
import { MOST_COLORS } from './penColors';
import type { Stabilize } from '../ink/stabilize';
import { toSixRows } from '../calendar/migrate';
import { isCap } from '../decor/caps';
import type { Item } from '../tools/types';
import { cleanNotebook, type Notebook } from '../exchange/model';
import type { SurfaceRecord } from './surfaces';

const APP = 'handwriting-diary';
/** 1: 필기만, 2: 꾸미기·내 이미지·설정 포함, 3: 6주 달이 6줄 */
const VERSION = 3;
const SURFACE_ID = /^((month|check):\d{4}-\d{2}|day:\d{4}-\d{2}-\d{2}|(year|cover):\d{4}|memo:\d{4}-[1-3]|xj:[a-z0-9-]{4,60})$/;

export interface Asset {
  id: string;
  kind: 'sticker' | 'cover' | 'tape';
  data: string;
  /** 목록에서 뺀 것. 이미 붙인 곳에는 계속 보인다. */
  hidden?: boolean;
  /** 내가 만든 스티커 장의 이름 */
  page?: string;
}

export interface Bookmark {
  color: string;
  side: 'top' | 'right' | 'bottom';
  /** 그 변에서의 위치 0~1 */
  at: number;
}

export interface Spot {
  x: number;
  y: number;
}

export interface Prefs {
  theme: string;
  /** 테마 색 휠에서 저장한 색. 펜의 저장한 색과는 따로 */
  themeColors: (string | null)[];
  paper: 'lined' | 'grid' | 'dot' | 'plain';
  /** 맨 뒤에 메모 장을 둘지 */
  memo: boolean;
  memoPaper: 'lined' | 'grid' | 'dot' | 'plain';
  /** 다이어리 질감: 기본, 종이, 크라프트지 */
  skin: 'basic' | 'paper' | 'kraft';
  /** 속지 색: ''(기본 흰색), 'dark', 'gray', 또는 색 휠에서 고른 '#rrggbb' */
  sheet: string;
  /** 속지 색 휠에서 저장한 색 */
  sheetColors: (string | null)[];
  /** 손가락으로도 쓰기. 기본은 끔 */
  finger: boolean;
  /** 마우스 모드: 누르고 넘기기만 한다(웹에서만) */
  mouse: boolean;
  /** 다크 모드. 속지는 그대로 두고 바깥과 창만 어둡게 */
  dark: boolean;
  gutter: boolean;
  /** 올가미가 글·스티커도 고르는지 */
  lassoText: boolean;
  /** 펜으로 같은 자리를 빠르게 두 번 톡 치면 되돌리기 */
  tapUndo: boolean;
  /** 긋고 멈추면 반듯한 도형으로 보정하기 */
  shapeFix: boolean;
  /** 손떨림 보정 세기 */
  stabilize: Stabilize;
  /** 사진·그림을 가져올 때 즉석사진 틀을 씌운다 */
  photoFrame: boolean;
  lassoDecor: boolean;
  /** 달력에 음력 초하루·보름 적기 */
  lunar: boolean;
  cover: string;
  binderCover: string;
  /** 스티커 다이어리의 장 이름표(cover, mine, a:번호, c:내 장) → 인덱스 */
  bookmarks: Record<string, Bookmark>;
  /** 스티커 다이어리의 장 구성 */
  layout: 3;
  /** 기본 순서를 새로 정한 횟수. 낮게 저장된 기기는 그 장들의 옛 순서를 한 번 버린다. */
  arranged: 1;
  /** 달마다 잠그는 단추를 쓸지 */
  lockOn: boolean;
  /** 잠근 달("2027-01") */
  locked: string[];
  /** 굵기 밀대의 손잡이 그림. 빈 값이면 오리, 'circle'이면 동그라미 */
  knob: string;
  /** 스티커북에서 사용자가 옮긴 순서. 장 묶음 이름표 → 스티커 id */
  order: Record<string, string[]>;
  /** 걸이 맨 위에 고정한 테이프 */
  favorites: string[];
  binder: Spot | null;
  /** 교환일기 책의 자리·표지·인덱스(장 id → 인덱스) */
  exchange: Spot | null;
  /** 왼쪽 판의 색. 빈 값이면 기본 나무색 */
  standColor: string;
  /** 판 색 창에서 저장한 색 */
  standColors: (string | null)[];
  /** 노트 받침대의 자리와 접힘, 작은 노트가 꽂혀 있는지 */
  stand: Spot | null;
  standFolded: boolean;
  /** 노트 칸 가운데 보이는 줄 수 */
  standRows: number;
  /** 노트 칸에 놓인 순서(윗줄 왼쪽부터). 빈 칸은 '-' */
  standOrder: string[];
  binderDocked: boolean;
  exchangeDocked: boolean;
  exchangeCover: string;
  exchangeMarks: Record<string, Bookmark>;
  /** 첫 번째 교환일기를 삭제했는지 */
  exchangeRemoved: boolean;
  /** 받침대에서 더 만든 교환일기(2~5번째)의 표지·자리·인덱스 */
  extraDiaries: ExtraDiary[];
}

export interface ExtraDiary {
  slot: number;
  cover: string;
  spot: Spot | null;
  docked: boolean;
  marks: Record<string, Bookmark>;
}

export interface Backup {
  app: typeof APP;
  version: number;
  exportedAt: string;
  surfaces: SurfaceRecord[];
  customColors: (string | null)[];
  assets: Asset[];
  prefs: Prefs;
  /** 교환일기 노트. 필기는 surfaces에 함께 있다. 없으면 null */
  exchange?: Notebook | null;
  /** 더 만든 교환일기들. 몇 번째 권인지와 함께 */
  exchanges?: { slot: number; book: Notebook }[];
}

export const isColor = (value: unknown): value is string => typeof value === 'string' && /^#[0-9a-f]{3,8}$/i.test(value);
/** 그림 파일만 받는다. SVG는 스크립트를 담을 수 있어 뺀다. */
export const isImageData = (value: unknown): value is string =>
  typeof value === 'string' && value.length < 4_000_000 && /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(value);

const isPageName = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= 20;
const isName = (value: unknown): value is string => typeof value === 'string' && /^[\w:.-]{1,80}$/.test(value);
const numbers = (...values: unknown[]) => values.every(Number.isFinite);

export function isItem(value: unknown): value is Item {
  const item = value as Item;
  if (!item || typeof item.id !== 'string' || item.id.length > 80) return false;
  if (item.type === 'tape') {
    const caps = [item.cap1, item.cap2].every((cap) => cap === undefined || isCap(cap));
    return caps && isName(item.pattern) && numbers(item.x1, item.y1, item.x2, item.y2, item.width);
  }
  if (item.type === 'text') return typeof item.html === 'string' && item.html.length < 50_000 && numbers(item.x, item.y, item.w) && (item.line === undefined || (numbers(item.line) && Number(item.line) >= 1 && Number(item.line) <= 4));
  if (item.type === 'sticker') return isName(item.art) && numbers(item.x, item.y, item.size, item.rotation);
  return (
    item.type === 'stroke' &&
    ['pen', 'pencil', 'highlighter'].includes(item.tool) &&
    typeof item.color === 'string' &&
    item.color.length <= 40 &&
    Number.isFinite(item.size) &&
    Array.isArray(item.points) &&
    item.points.length > 0 &&
    item.points.every((p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite))
  );
}

const spot = (value: unknown): Spot | null => {
  const s = value as Spot;
  return s && numbers(s.x, s.y) ? { x: s.x, y: s.y } : null;
};

const PAGE_KEY = /^((cover|mine)(#\d{1,2})?|a:\d{1,2}|c:[\s\S]{1,24})$/;

/**
 * 장 번호로 저장하던 예전 인덱스의 새 이름표.
 * 처음에는 묶음마다 한 장(0~17, 내 이미지 18, 표지 19), 2는 세 묶음씩(0~5, 6, 7)이었다.
 */
function renamed(page: number, layout: number | undefined): string {
  const [sheets, per] = layout === 2 ? [6, 3] : [18, 1];
  if (page < sheets) return `a:${page * per}`;
  return page === sheets ? 'mine' : page === sheets + 1 ? 'cover' : '';
}

/** 사용자가 보내 준 순서를 기본으로 삼은 장: 메모, 메모지, 도장, 클립·리본, 계획 */
const REARRANGED = ['a:5', 'a:8', 'a:9', 'a:12', 'a:17'];

/** 교환일기 장의 인덱스 */
function pageMarks(value: unknown): Record<string, Bookmark> {
  const marks: Record<string, Bookmark> = {};
  for (const [page, mark] of Object.entries((value ?? {}) as Record<string, Bookmark>)) {
    if (/^p-[a-z0-9-]{4,60}$/.test(page) && isColor(mark?.color) && ['top', 'right', 'bottom'].includes(mark.side) && Number.isFinite(mark.at)) {
      marks[page] = { color: mark.color, side: mark.side, at: Math.max(0, Math.min(1, mark.at)) };
    }
  }
  return marks;
}

/** 모르는 값이나 이상한 값은 기본값으로 바꾼다. */
export function cleanPrefs(value: unknown): Prefs {
  const p = (value && typeof value === 'object' ? value : {}) as Partial<Prefs>;
  const bookmarks: Prefs['bookmarks'] = {};
  const layout = (p as { layout?: number }).layout;
  for (const [saved, mark] of Object.entries(p.bookmarks ?? {})) {
    const page = layout === 3 ? saved : renamed(Number(saved), layout);
    if (page && PAGE_KEY.test(page) && isColor(mark?.color) && ['top', 'right', 'bottom'].includes(mark.side) && Number.isFinite(mark.at)) {
      bookmarks[page] ??= { color: mark.color, side: mark.side, at: Math.max(0, Math.min(1, mark.at)) };
    }
  }
  const exchangeMarks = pageMarks(p.exchangeMarks);
  const extraDiaries: ExtraDiary[] = [];
  for (const extra of Array.isArray(p.extraDiaries) ? p.extraDiaries : []) {
    if (![2, 3, 4, 5].includes(extra?.slot) || extraDiaries.some((one) => one.slot === extra.slot)) continue;
    extraDiaries.push({ slot: extra.slot, cover: isName(extra.cover) ? extra.cover : 'sky', spot: spot(extra.spot), docked: extra.docked !== false, marks: pageMarks(extra.marks) });
  }
  extraDiaries.sort((x, y) => x.slot - y.slot);
  const order: Prefs['order'] = {};
  const stale = (p as { arranged?: number }).arranged !== 1;
  for (const [group, ids] of Object.entries(p.order ?? {})) {
    if (stale && REARRANGED.includes(group)) continue;
    if (PAGE_KEY.test(group) && Array.isArray(ids)) order[group] = ids.filter(isName).slice(0, 500);
  }
  return {
    theme: isName(p.theme) || isColor(p.theme) ? p.theme! : '',
    themeColors: Array.from({ length: 4 }, (_, i) => (isColor(p.themeColors?.[i]) ? p.themeColors![i] : null)),
    paper: ['lined', 'grid', 'dot', 'plain'].includes(p.paper!) ? p.paper! : 'lined',
    memo: p.memo !== false,
    memoPaper: ['lined', 'grid', 'dot', 'plain'].includes(p.memoPaper!) ? p.memoPaper! : 'lined',
    // 전의 '다크 질감'은 다크 속지에 종이 질감으로 옮긴다.
    skin: p.skin === 'kraft' ? 'kraft' : p.skin === 'paper' || (p.skin as string) === 'dark' ? 'paper' : 'basic',
    sheet: p.sheet === 'dark' || p.sheet === 'gray' || isColor(p.sheet) ? p.sheet! : (p.skin as string) === 'dark' ? 'dark' : '',
    sheetColors: Array.from({ length: 4 }, (_, i) => (isColor(p.sheetColors?.[i]) ? p.sheetColors![i] : null)),
    dark: p.dark === true,
    finger: p.finger === true,
    mouse: p.mouse === true,
    gutter: p.gutter !== false,
    lassoText: p.lassoText !== false,
    tapUndo: p.tapUndo !== false,
    shapeFix: p.shapeFix !== false,
    stabilize: p.stabilize === 1 || p.stabilize === 2 || p.stabilize === 3 ? p.stabilize : 0,
    photoFrame: p.photoFrame === true,
    lassoDecor: p.lassoDecor === true,
    lunar: p.lunar === true,
    cover: isName(p.cover) ? p.cover : 'sky',
    binderCover: isName(p.binderCover) ? p.binderCover : 'gingham',
    bookmarks,
    layout: 3,
    arranged: 1,
    lockOn: p.lockOn !== false,
    locked: Array.isArray(p.locked) ? [...new Set(p.locked.filter((month) => typeof month === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(month)))] : [],
    knob: p.knob === 'circle' || (isImageData(p.knob) && p.knob.length < 200_000) ? p.knob : '',
    order,
    favorites: Array.isArray(p.favorites) ? p.favorites.filter(isName).slice(0, 100) : [],
    binder: spot(p.binder),
    exchange: spot(p.exchange),
    stand: spot(p.stand),
    standColor: isColor(p.standColor) ? p.standColor : '',
    standColors: Array.from({ length: 4 }, (_, i) => (isColor(p.standColors?.[i]) ? p.standColors![i] : null)),
    standFolded: p.standFolded === true,
    standRows: p.standRows === 1 || p.standRows === 2 ? p.standRows : 3,
    standOrder: Array.isArray(p.standOrder) ? p.standOrder.filter(isName) : [],
    binderDocked: p.binderDocked !== false,
    exchangeDocked: p.exchangeDocked !== false,
    exchangeCover: isName(p.exchangeCover) ? p.exchangeCover : 'sky',
    exchangeMarks,
    exchangeRemoved: p.exchangeRemoved === true,
    extraDiaries,
  };
}

export function makeBackup(
  surfaces: SurfaceRecord[],
  customColors: (string | null)[],
  now: Date,
  assets: Asset[] = [],
  prefs: Prefs = cleanPrefs({}),
  exchange: Notebook | null = null,
  exchanges: NonNullable<Backup['exchanges']> = [],
): Backup {
  return { app: APP, version: VERSION, exportedAt: now.toISOString(), surfaces: surfaces.filter((s) => s.items.length), customColors, assets, prefs, exchange, exchanges };
}

/** 백업 파일이 아니거나 망가졌으면 사용자에게 보여 줄 말을 담아 던진다. */
export function parseBackup(text: string): Backup {
  let data: Backup;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('다이어리 백업 파일이 아닙니다.');
  }
  if (data?.app !== APP || !Array.isArray(data.surfaces)) throw new Error('다이어리 백업 파일이 아닙니다.');
  if (![1, 2, VERSION].includes(data.version)) throw new Error('이 앱보다 새로운 버전의 백업입니다. 앱을 새로 열어 주세요.');
  if (!data.surfaces.every((s) => SURFACE_ID.test(s?.id) && Array.isArray(s.items) && s.items.every(isItem))) {
    throw new Error('백업 파일의 일부가 망가져 있어 가져오지 않았습니다.');
  }
  const colors = Array.isArray(data.customColors) ? data.customColors : [];
  const assets = (Array.isArray(data.assets) ? data.assets : []).filter(
    (a) => isName(a?.id) && ['sticker', 'cover', 'tape'].includes(a.kind) && isImageData(a.data) && (a.page === undefined || isPageName(a.page)),
  );
  // 전 버전의 백업은 5줄 달력에 쓴 것이라 새 칸 자리로 옮긴다.
  const surfaces = data.version < 3 ? data.surfaces.map((s) => ({ ...s, items: toSixRows(s.id, s.items) })) : data.surfaces;
  return { ...data, surfaces, customColors: colors.map((c) => (isColor(c) ? c : null)), assets, prefs: cleanPrefs(data.prefs), exchange: cleanNotebook(data.exchange), exchanges: (Array.isArray(data.exchanges) ? data.exchanges : []).flatMap((one) => {
      const book = [2, 3, 4].includes(one?.slot) ? cleanNotebook(one.book) : null;
      return book ? [{ slot: one.slot, book }] : [];
    }) };
}

const DAY = 86_400_000;
export const REMIND_DAYS = 14;

/**
 * 백업하지 않은 필기가 REMIND_DAYS일 넘게 쌓였으면 며칠째인지, 아니면 null.
 * 한 번도 백업하지 않았으면 가장 오래된 필기부터 센다.
 */
export function backupAge(lastBackup: number, records: SurfaceRecord[], now: number): number | null {
  const written = records.filter((r) => r.items.length);
  if (!written.some((r) => r.updatedAt > lastBackup)) return null;
  const since = lastBackup || Math.min(...written.map((r) => r.updatedAt));
  const days = Math.floor((now - since) / DAY);
  return days >= REMIND_DAYS ? days : null;
}

/** 지금 필기에 없는 것만 뒤에 더한다. 더할 것이 없으면 지금 목록을 그대로 돌려준다. */
export function mergeItems(current: Item[], incoming: Item[]): Item[] {
  const known = new Set(current.map((item) => item.id));
  const added = incoming.filter((item) => !known.has(item.id));
  return added.length ? [...current, ...added] : current;
}

/** 저장해 둔 사용자 색 뒤에, 없는 색을 더한다. */
export function mergeColors(current: (string | null)[], incoming: (string | null)[]): string[] {
  return [...new Set([...current, ...incoming].filter((color): color is string => !!color))].slice(0, MOST_COLORS);
}
