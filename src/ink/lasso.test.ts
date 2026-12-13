import { describe, expect, it } from 'vitest';
import type { Item, Point } from '../tools/types';
import { boundsOf, pickInside, pull, reshapeItems, shiftItems } from './lasso';

const stroke = (id: string, points: Point[]): Item => ({ type: 'stroke', id, tool: 'pen', color: '#000', size: 4, simulatePressure: false, points });
const items = [stroke('in', [[10, 10, 0.5], [20, 20, 0.5]]), stroke('out', [[200, 200, 0.5], [220, 220, 0.5]]), stroke('half-out', [[40, 40, 0.5], [400, 40, 0.5]])];
const loop: Point[] = [[0, 0, 0], [60, 0, 0], [60, 60, 0], [0, 60, 0]];

describe('올가미', () => {
  it('한 부분이라도 걸린 획을 고른다', () => {
    expect(pickInside(items, loop)).toEqual(['in', 'half-out']);
  });

  it('곧은 선은 끝이나 가운데만 둘러도 고른다', () => {
    const line = [stroke('line', [[100, 100, 0.5], [500, 100, 0.5]])];
    const around = (x: number, y: number): Point[] => [[x - 10, y - 10, 0], [x + 10, y - 10, 0], [x + 10, y + 10, 0], [x - 10, y + 10, 0]];
    expect(pickInside(line, around(500, 100))).toEqual(['line']);
    expect(pickInside(line, around(300, 100))).toEqual(['line']);
    expect(pickInside(line, around(300, 140))).toEqual([]);
  });

  it('고른 획의 네모를 굵기까지 잰다', () => {
    expect(boundsOf(items, ['in'])).toEqual({ left: 8, top: 8, right: 22, bottom: 22 });
    expect(boundsOf(items, ['없음'])).toBeNull();
  });

  it('고른 획만 옮긴다', () => {
    const moved = shiftItems(items, ['in'], 5, -5);
    expect(boundsOf(moved, ['in'])).toEqual({ left: 13, top: 3, right: 27, bottom: 17 });
    expect(moved[1]).toBe(items[1]);
  });

  it('글과 스티커는 허락했을 때만 고르고, 함께 옮기고 키운다', () => {
    const mixed: Item[] = [
      ...items,
      { type: 'text', id: 'words', x: 10, y: 10, w: 40, html: 'a' },
      { type: 'sticker', id: 'star', art: 'x', x: 30, y: 30, size: 20, rotation: 0 },
      { type: 'tape', id: 'tape', pattern: 'p', x1: 5, y1: 50, x2: 55, y2: 50, width: 10 },
      { type: 'sticker', id: 'far', art: 'x', x: 500, y: 500, size: 20, rotation: 0 },
    ];
    expect(pickInside(mixed, loop)).toEqual(['in', 'half-out']);
    expect(pickInside(mixed, loop, { text: true, decor: false }, () => ({ left: 0, width: 40, height: 30 }))).toEqual(['in', 'half-out', 'words']);
    expect(pickInside(mixed, loop, { text: false, decor: true })).toEqual(['in', 'half-out', 'star', 'tape']);
    // 바싹 두른 선(스티커 크기보다 작게)도 한가운데가 안에 있으면 고른다.
    const tight: Point[] = [[22, 22, 0], [38, 22, 0], [38, 38, 0], [22, 38, 0]];
    expect(pickInside(mixed.slice(items.length), tight, { text: false, decor: true })).toEqual(['star']);

    const ids = ['words', 'star', 'tape'];
    const moved = shiftItems(mixed, ids, 5, 7);
    expect(moved.filter((item) => ids.includes(item.id)).map((item) => (item.type === 'text' || item.type === 'sticker' ? [item.x, item.y] : item.type === 'tape' ? [item.x1, item.y2] : []))).toEqual([[15, 17], [35, 37], [10, 57]]);
    const grown = reshapeItems(mixed, ids, pull({ left: 0, top: 0, right: 60, bottom: 60 }, 'se', [60, 60, 0], [120, 120, 0]));
    expect(grown.find((item) => item.id === 'star')).toMatchObject({ x: 60, y: 60, size: 40 });
    expect(grown.find((item) => item.id === 'tape')).toMatchObject({ x1: 10, x2: 110, width: 20 });
    expect(boundsOf(mixed, ['words'], () => ({ left: 0, width: 40, height: 30 }))).toEqual({ left: 10, top: 10, right: 50, bottom: 40 });
  });

  it('넓은 글상자에 짧게 쓴 글은 글씨만 둘러도 고른다', () => {
    const wide: Item[] = [{ type: 'text', id: 'short', x: 10, y: 10, w: 360, html: '안녕' }];
    expect(pickInside(wide, loop, { text: true, decor: false }, () => ({ left: 0, width: 40, height: 30 }))).toEqual(['short']);
  });

  const box = { left: 0, top: 0, right: 100, bottom: 50 };

  it('모서리는 같은 비율로, 옆은 한쪽으로만 키운다', () => {
    const corner = pull(box, 'se', [100, 50, 0], [200, 100, 0]);
    expect(corner.map(100, 50)).toEqual([200, 100]);
    expect(corner.map(0, 0)).toEqual([0, 0]);
    expect(corner.grow).toBe(2);
    const side = pull(box, 'w', [0, 25, 0], [-100, 25, 0]);
    expect(side.map(0, 50)).toEqual([-100, 50]);
  });

  it('돌리면 90도 가까이에서 딱 맞는다', () => {
    const turn = pull(box, 'rotate', [50, 0, 0], [75, 26, 0]);
    expect(turn.turn).toBe(90);
    const [x, y] = reshapeItems([stroke('a', [[50, 0, 0.5], [50, 25, 0.5]])], ['a'], turn).flatMap((item) => (item.type === 'stroke' ? item.points[0] : []));
    expect([Math.round(x), Math.round(y)]).toEqual([75, 25]);
  });
});
