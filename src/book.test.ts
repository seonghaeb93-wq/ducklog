import { describe, expect, it } from 'vitest';
import { lastLeaf, leafFromHash, leafHash, leafName, leafOfMonth } from './book';
import { monthAt, yearBlocks, YEAR_AREA } from './calendar/year';
import { decorAt, handles, moved, resized, snapEnd } from './decor/geometry';
import { cleanPrefs, makeBackup, parseBackup } from './store/backupFormat';
import type { Item, StickerItem, TapeItem } from './tools/types';

const sticker: StickerItem = { type: 'sticker', id: 's', art: 'sun', x: 200, y: 200, size: 100, rotation: 0 };
const tape: TapeItem = { type: 'tape', id: 't', pattern: 'sky', x1: 100, y1: 100, x2: 300, y2: 100, width: 34 };

describe('책장', () => {
  it('주소와 장 번호가 서로 맞는다', () => {
    for (let leaf = 0; leaf <= lastLeaf(true); leaf++) expect(leafFromHash(leafHash(2027, leaf))).toBe(leaf);
    expect([lastLeaf(false), lastLeaf(true)].map(leafName)).toEqual(['12월', '메모3']);
    expect(leafFromHash('#memo-4')).toBe(0);
    expect(leafFromHash('')).toBe(0);
    expect(leafFromHash('#2027-13')).toBe(0);
    expect(leafHash(2027, leafOfMonth(1))).toBe('#2027-01');
  });

  it('1년 달력의 칸은 오른쪽 장 안에 있고 누른 달을 찾는다', () => {
    const blocks = yearBlocks(2027);
    expect(blocks.map((b) => b.days.length)).toEqual([31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]);
    for (const { days, rect, month } of blocks) {
      for (const day of days) {
        expect(day.rect.x).toBeGreaterThanOrEqual(800);
        expect(day.rect.x + day.rect.width).toBeLessThanOrEqual(1600);
        expect(day.rect.y + day.rect.height).toBeLessThanOrEqual(rect.y + rect.height);
      }
      expect(monthAt(blocks, rect.x + 5, rect.y + 5)).toBe(month);
    }
    expect(monthAt(blocks, YEAR_AREA.x - 10, 500)).toBeUndefined();
  });
});

describe('꾸미기', () => {
  it('맨 위의 것을 고른다', () => {
    const items: Item[] = [tape, { ...sticker, x: 200, y: 100 }];
    expect(decorAt(items, 200, 100)?.id).toBe('s');
    expect(decorAt(items, 110, 100)?.id).toBe('t');
    expect(decorAt(items, 110, 140)).toBeUndefined();
  });

  it('옮기고 키우고 돌린다', () => {
    expect(moved(tape, 10, 5)).toMatchObject({ x1: 110, y1: 105, x2: 310, y2: 105 });
    const bigger = resized(sticker, 300, 300, 1600) as StickerItem;
    expect(bigger.size).toBeCloseTo(200);
    expect(bigger.rotation).toBe(0);
    expect((resized(sticker, 200, 300, 1600) as StickerItem).rotation).toBeCloseTo(45);
    expect(handles(sticker).remove).toEqual({ x: 150, y: 150 });
  });

  it('테이프는 가로·세로에 가까우면 딱 맞춘다', () => {
    expect(snapEnd(0, 0, 100, 4).y).toBe(0);
    expect(snapEnd(0, 0, 100, 40)).toEqual({ x: 100, y: 40 });
  });
});

describe('백업 2판', () => {
  it('꾸미기, 내 이미지, 설정이 그대로 돌아온다', () => {
    const prefs = cleanPrefs({ theme: 'pink', gutter: false, bookmarks: { '0': { color: '#ff8fa8', side: 'top', at: 0.4 } } });
    const assets = [{ id: 'sticker-1', kind: 'sticker' as const, data: 'data:image/png;base64,AAAA' }];
    const surfaces = [{ id: 'year:2027', items: [tape, sticker] as Item[], updatedAt: 1 }];
    const back = parseBackup(JSON.stringify(makeBackup(surfaces, [], new Date(), assets, prefs)));
    expect(back.surfaces[0].items).toHaveLength(2);
    expect(back.assets).toEqual(assets);
    expect(back.prefs).toEqual(prefs);
  });

  it('위험하거나 모양이 틀린 값은 버린다', () => {
    const dirty = cleanPrefs({ theme: 'url(javascript:1)', paper: 'x', bookmarks: { a: { color: 'red;', side: 'left', at: 9 } } });
    expect(dirty.theme).toBe('');
    expect(cleanPrefs({ theme: '#ffc4d6', themeColors: ['#abcdef', 'red;'] })).toMatchObject({ theme: '#ffc4d6', themeColors: ['#abcdef', null, null, null] });
    expect(dirty.paper).toBe('lined');
    expect(Object.keys(dirty.bookmarks)).toHaveLength(0);
    const back = parseBackup(
      JSON.stringify({ app: 'handwriting-diary', version: 2, surfaces: [], assets: [{ id: 'x', kind: 'sticker', data: 'https://example.com/a.png' }] }),
    );
    expect(back.assets).toHaveLength(0);
  });
});

describe('기본 순서를 새로 정한 장', () => {
  it('옛 순서를 한 번만 버리고, 그 뒤에 옮긴 순서는 지킨다', () => {
    const order = { 'a:12': ['c-bow'], 'a:0': ['w-sun'] };
    const first = cleanPrefs({ layout: 3, order });
    expect(first.order).toEqual({ 'a:0': ['w-sun'] });
    expect(cleanPrefs({ ...first, order }).order).toEqual(order);
  });
});

describe('더 만든 교환일기의 백업', () => {
  it('권마다의 노트와 표지가 백업을 거쳐도 남는다', () => {
    const second = { id: 'n-second', me: { id: 'u-second', name: '나' }, friend: null, pages: [] };
    const prefs = cleanPrefs({ extraDiaries: [{ slot: 2, cover: 'pink', docked: false }, { slot: 9, cover: 'sky' }] });
    const back = parseBackup(JSON.stringify(makeBackup([], [], new Date(), [], prefs, null, [{ slot: 2, book: second }])));
    expect(back.exchanges).toEqual([{ slot: 2, book: second }]);
    expect(back.prefs.extraDiaries).toEqual([{ slot: 2, cover: 'pink', spot: null, docked: false, marks: {} }]);
  });
});

describe('메모 장의 백업', () => {
  it('메모 필기와 설정이 백업을 거쳐도 남는다', () => {
    const surfaces = [{ id: 'memo:2027-3', items: [sticker] as Item[], updatedAt: 1 }];
    const back = parseBackup(JSON.stringify(makeBackup(surfaces, [], new Date(), [], cleanPrefs({ memo: false, memoPaper: 'dot' }))));
    expect(back.surfaces[0].id).toBe('memo:2027-3');
    expect(back.prefs).toMatchObject({ memo: false, memoPaper: 'dot' });
    expect(cleanPrefs({})).toMatchObject({ memo: true, memoPaper: 'lined' });
  });
});
