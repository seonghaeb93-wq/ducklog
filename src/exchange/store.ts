// 교환일기 노트의 저장. 장의 필기는 surfaces 저장소(xj:장id)에 있고, 여기는 누가 어떤 장을 썼는지만 담는다.
import type { Asset } from '../store/backupFormat';
import { assets } from '../store/assets';
import { store } from '../store/surfaces';
import { addPage, assetIdsOf, canEdit, cleanNotebook, makePackage, markSent, parsePackage, receive, removePage, startNotebook, surfaceOf, type Notebook, type Package, type Page } from './model';
import type { Item } from '../tools/types';

/** 교환일기는 네 권까지. 첫 권은 전부터 쓰던 저장 자리를 그대로 쓴다 */
export const SLOTS = [1, 2, 3, 4, 5];

/** 장의 필기. 아직 못 읽었으면 저장소에서 읽는다 */
async function itemsOf(page: string): Promise<Item[]> {
  const id = surfaceOf(page);
  const cached = store.items(id);
  if (cached) return cached;
  return (await store.all()).find((record) => record.id === id)?.items ?? [];
}

function create(slot: number) {
  const key = slot === 1 ? 'diary.exchange' : `diary.exchange.${slot}`;
  const listeners = new Set<() => void>();
  let current: Notebook | null = null;
  try {
    current = cleanNotebook(JSON.parse(localStorage.getItem(key) ?? 'null'));
  } catch {
    current = null;
  }
  const set = (next: Notebook | null) => {
    current = next;
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch (cause) {
      console.warn('교환일기 노트를 저장하지 못했습니다.', cause);
    }
    listeners.forEach((listener) => listener());
  };

  const diary = {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    get: () => current,

    /** 내가 먼저 시작한다 */
    start(name: string) {
      set(startNotebook(name));
    },

    /** 새 장을 쓰기 시작한다. 만든 장의 id */
    newPage(date: string): Page {
      if (!current) throw new Error('먼저 교환일기를 시작해 주세요.');
      const { book, page } = addPage(current, Date.now(), date);
      set(book);
      return page;
    },

    /** 보내기 전의 내 장을 필기와 함께 지운다 */
    remove(page: string) {
      if (!current) return;
      set(removePage(current, page));
      const id = surfaceOf(page);
      if (store.items(id)?.length) store.commit(id, []);
    },

    /** 내 이름을 바꾼다 */
    rename(name: string) {
      if (current && name.trim()) set({ ...current, me: { ...current.me, name: name.trim().slice(0, 12) } });
    },

    /** 보낼 파일 내용을 만든다. 보낸 것으로 기록하는 일은 전달이 끝난 뒤 sent()가 한다. */
    async prepare(): Promise<{ text: string; book: Notebook }> {
      if (!current) throw new Error('보낼 교환일기가 없어요.');
      const book = markSent(current, Date.now());
      const mine = book.pages.filter((page) => page.by === book.me.id && page.sent !== null);
      const items = new Map<string, Item[]>();
      for (const page of mine) items.set(page.id, await itemsOf(page.id));
      if (!mine.length) throw new Error('보낼 장이 없어요. 먼저 한 장을 써 주세요.');
      const wanted = new Set([...items.values()].flatMap(assetIdsOf));
      const known = new Map<string, Asset>([...wanted].flatMap((id) => (assets.get(id) ? [[id, assets.get(id)!] as const] : [])));
      const pkg: Package = makePackage(book, (page) => items.get(page) ?? [], (id) => known.get(id));
      return { text: JSON.stringify(pkg), book };
    },

    /** 전달이 끝난 뒤: 이번에 보낸 장을 잠근다 */
    sent(book: Notebook) {
      set(book);
    },

    /** 받은 파일을 합친다. 받은 장 수를 돌려준다 */
    async receive(text: string, myName: string): Promise<number> {
      const pkg = parsePackage(text);
      // 같은 노트가 두 권에 들어가면 장의 필기를 함께 쓰게 되므로 막는다.
      if (SLOTS.some((other) => other !== slot && exchangeAt(other).get()?.id === pkg.notebook)) throw new Error('이미 다른 교환일기에 들어 있는 노트예요.');
      const result = receive(current, pkg, myName);
      await assets.restore(pkg.assets);
      await store.merge(
        result.incoming.map(({ page, items }) => ({ id: surfaceOf(page), items, updatedAt: Date.now() })),
        // 보낸 사람의 장은 보낸 쪽 것이 맞다.
        (_, incoming) => incoming,
      );
      set(result.book);
      return result.added;
    },

    /** 노트를 필기와 함께 통째로 없앤다 */
    clear() {
      for (const page of current?.pages ?? []) store.erase(surfaceOf(page.id));
      set(null);
    },

    /** 백업에서 되살린다. 지금 노트가 있으면 건드리지 않는다. */
    restore(book: Notebook | null) {
      if (book && !current) set(book);
    },

    canEdit: (page: Page) => !!current && canEdit(current, page),
  };
  return diary;
}

const opened = new Map<number, ReturnType<typeof create>>();

/** slot번째 교환일기 */
export function exchangeAt(slot: number): ReturnType<typeof create> {
  let found = opened.get(slot);
  if (!found) opened.set(slot, (found = create(slot)));
  return found;
}
