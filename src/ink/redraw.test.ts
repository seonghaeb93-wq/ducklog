import { describe, expect, it } from 'vitest';
import type { Item, StrokeItem } from '../tools/types';
import { appended, sameStrokes } from './redraw';

const stroke = (id: string, tool: StrokeItem['tool'] = 'pencil'): Item => ({ type: 'stroke', id, tool, color: '#000', size: 3, simulatePressure: false, points: [[0, 0, 0.5]] });
const [a, b, c] = [stroke('a'), stroke('b'), stroke('c')];

describe('덧그리기', () => {
  it('테이프만 붙으면 필기는 그대로다', () => {
    const tape: Item = { type: 'tape', id: 't', pattern: 'sky', x1: 0, y1: 0, x2: 9, y2: 0, width: 34 };
    expect(sameStrokes([a, b], [a, b, tape])).toBe(true);
    expect(sameStrokes([a, b], [a, c])).toBe(false);
    expect(sameStrokes([a, b], [a])).toBe(false);
  });
  it('뒤에 붙은 획만 돌려준다', () => {
    expect(appended([a], [a, b, c])).toEqual([b, c]);
  });
  it('지우거나 바뀌었으면 처음부터 그린다', () => {
    expect(appended([a, b], [a])).toBeNull();
    expect(appended([a, b], [a, c, b])).toBeNull();
    expect(appended([a], [a])).toBeNull();
  });
  it('형광펜이 붙으면 처음부터 그린다', () => {
    expect(appended([a], [a, stroke('h', 'highlighter')])).toBeNull();
  });
});
