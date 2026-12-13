// 필기를 파일 하나로 내보내고 다시 가져온다.
// 가져오기는 합치기만 한다. 지금 있는 필기는 지우거나 덮어쓰지 않는다.
import { download, pickFile } from './files';
import { isColor, makeBackup, mergeColors, mergeItems, parseBackup } from './backupFormat';
import { penColors } from './penColors';
import { assets } from './assets';
import { prefs } from './prefs';
import { store } from './surfaces';
import { isNative } from './standalone';
import { SLOTS, exchangeAt } from '../exchange/store';
import { assetIdsOf, surfaceOf } from '../exchange/model';

/** 안드로이드 앱이 문서/DUCKLOG 폴더에 백업을 쓰고 읽는 길 */
interface Files {
  /** 직전 백업을 따로 남기고 새 백업으로 덮어쓴다. 잘 됐으면 빈 글, 아니면 까닭 */
  save(text: string): string;
  /** 이름을 정해 파일 하나를 저장한다. 잘 됐으면 빈 글, 아니면 까닭 */
  keep(name: string, text: string): string;
  /** 'latest' 또는 'previous'. 없으면 빈 글 */
  read(which: string): string;
}
const files = (): Files | undefined => (isNative ? (window as unknown as { DuckFiles?: Files }).DuckFiles : undefined);

/** 앱이 폴더에 저장하는 백업이 있는지 알아볼 수 있는 길이 있는지 */
export const hasBackupFolder = () => !!files();

const COLORS = 'diary.customColors';

function savedColors(): (string | null)[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(COLORS) ?? '[]');
    return Array.isArray(saved) ? saved.map((c) => (isColor(c) ? c : null)) : [];
  } catch {
    return [];
  }
}

const two = (n: number) => String(n).padStart(2, '0');

/** 내려받기를 시작하고 사용자에게 알릴 말을 돌려준다. */
export async function exportBackup(): Promise<string> {
  const now = new Date();
  const backup = makeBackup(await store.all(), savedColors(), now, assets.all(), prefs.get(), exchangeAt(1).get(), SLOTS.slice(1).flatMap((slot) => {
    const book = exchangeAt(slot).get();
    return book ? [{ slot, book }] : [];
  }));
  const folder = files();
  if (folder) {
    const problem = folder.save(JSON.stringify(backup));
    if (problem) throw new Error(problem);
    return `백업했습니다. 문서/DUCKLOG 폴더의 DUCKLOG-backup.json입니다. 바로 앞 백업은 DUCKLOG-backup-prev.json으로 남았어요. (필기·꾸미기가 있는 곳 ${backup.surfaces.length}곳)`;
  }
  download(`diary-backup-${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}-${two(now.getHours())}${two(now.getMinutes())}.json`, new Blob([JSON.stringify(backup)], { type: 'application/json' }));
  // 앱 안의 브라우저는 파일 저장을 막는 경우가 있다.
  if (/KAKAOTALK/i.test(navigator.userAgent)) return '카카오톡 안에서는 파일이 저장되지 않을 수 있어요. 크롬이나 설치한 앱에서 열어 주세요.';
  return `백업 파일을 내려받습니다. 다운로드 폴더를 확인해 주세요. (필기·꾸미기가 있는 곳 ${backup.surfaces.length}곳)`;
}

/** 교환일기 한 권만 백업 파일로 저장한다. 설정의 저장 · 백업에서 불러와 되살린다 */
export async function saveDiary(slot: number): Promise<string> {
  const book = exchangeAt(slot).get();
  if (!book) return '저장할 노트가 아직 없어요.';
  const ids = new Set(book.pages.map((page) => surfaceOf(page.id)));
  const surfaces = (await store.all()).filter((surface) => ids.has(surface.id));
  const used = new Set(surfaces.flatMap((surface) => assetIdsOf(surface.items)));
  const now = new Date();
  const text = JSON.stringify(makeBackup(surfaces, [], now, assets.all().filter((asset) => used.has(asset.id)), prefs.get(), slot === 1 ? book : null, slot === 1 ? [] : [{ slot, book }]));
  const name = `DUCKLOG-교환일기${slot > 1 ? slot : ''}-${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}-${two(now.getHours())}${two(now.getMinutes())}${two(now.getSeconds())}.json`;
  const folder = files();
  if (folder) {
    const problem = folder.keep(name, text);
    if (problem) throw new Error(problem);
    return `문서/DUCKLOG 폴더에 ${name}으로 저장했어요.`;
  }
  download(name, new Blob([text], { type: 'application/json' }));
  return `${name} 파일을 내려받습니다.`;
}

/** 폴더에 저장해 둔 백업(최신 또는 바로 앞 것)을 합친다. */
export async function importSaved(which: 'latest' | 'previous'): Promise<string> {
  const text = files()?.read(which);
  if (!text) return which === 'latest' ? '문서/DUCKLOG 폴더에 백업이 없습니다.' : '바로 앞 백업이 없습니다.';
  return importText(text);
}

export async function importBackup(file: File): Promise<string> {
  return importText(await file.text());
}

async function importText(text: string): Promise<string> {
  const backup = parseBackup(text);
  // 아직 아무것도 안 쓴 새 앱이면 표지·테마 같은 설정까지 옮긴다. 쓰던 곳이면 없는 인덱스만 더한다.
  const fresh = !(await store.all()).some((surface) => surface.items.length);
  await assets.restore(backup.assets);
  const added = await store.merge(backup.surfaces, mergeItems);
  const has = (id: string) => SLOTS.some((slot) => exchangeAt(slot).get()?.id === id);
  /** 되살린 권의 자리 → 파일에서의 자리. 설정에도 있어야 받침대에 보인다 */
  const revived = new Map<number, number>();
  let blocked = false;
  const saved = [...(backup.exchange ? [{ slot: 1, book: backup.exchange }] : []), ...(backup.exchanges ?? [])];
  for (const { slot, book } of saved) {
    if (has(book.id)) continue;
    const free = [slot, ...SLOTS].find((one) => !exchangeAt(one).get());
    if (!free) {
      blocked = true;
      continue;
    }
    exchangeAt(free).restore(book);
    revived.set(free, slot);
  }
  prefs.set(fresh ? backup.prefs : { bookmarks: { ...backup.prefs.bookmarks, ...prefs.get().bookmarks } });
  // 노트가 들어 있는 권은 받침대에 보여야 한다. 표지와 인덱스는 파일에서의 자리 것을 가져온다.
  for (const slot of SLOTS) {
    if (!exchangeAt(slot).get()) continue;
    const from = revived.get(slot) ?? slot;
    const kept = backup.prefs.extraDiaries.find((one) => one.slot === from);
    const look = from === 1 ? { cover: backup.prefs.exchangeCover, marks: backup.prefs.exchangeMarks } : { cover: kept?.cover ?? 'sky', marks: kept?.marks ?? {} };
    const now = prefs.get();
    if (slot === 1) {
      if (revived.has(1)) prefs.set({ exchangeRemoved: false, exchangeCover: look.cover, exchangeMarks: look.marks });
      else if (now.exchangeRemoved) prefs.set({ exchangeRemoved: false });
    } else if (revived.has(slot) || !now.extraDiaries.some((one) => one.slot === slot)) {
      const extra = { slot, spot: null, docked: true, ...look };
      prefs.set({ extraDiaries: [...now.extraDiaries.filter((one) => one.slot !== slot), extra].sort((a, b) => a.slot - b.slot) });
    }
  }
  penColors.save(mergeColors(savedColors(), backup.customColors));
  if (blocked) return '교환일기 자리가 모두 차 있어 노트를 되살리지 못했어요. 한 권을 없애고 다시 가져와 주세요.';
  if (revived.size && !added) return '교환일기를 되살렸어요.';
  return added ? `백업에서 획·꾸미기·글 ${added}개를 가져왔습니다.` : '새로 가져올 필기가 없습니다. 이미 모두 있어요.';
}

/** 파일 고르기 창을 연다. 버튼을 누른 순간에 불러야 열린다. */
export function chooseBackup(done: (message: string) => void): HTMLInputElement {
  return pickFile('', (file) => {
    importBackup(file).then(done, (cause: unknown) => {
      console.error('백업을 가져오지 못했습니다.', cause);
      done(cause instanceof Error ? cause.message : '백업을 가져오지 못했습니다.');
    });
  });
}
