import { describe, expect, it } from 'vitest';
import { fromDisc, toDisc } from './color';

describe('색 고리 가운데 원', () => {
  it('위는 흰색, 오른쪽은 원색, 왼쪽과 아래는 검정', () => {
    expect(fromDisc(0, -1)).toEqual({ s: expect.closeTo(0, 3), v: expect.closeTo(1, 3) });
    expect(fromDisc(1, 0)).toEqual({ s: expect.closeTo(1, 3), v: expect.closeTo(1, 3) });
    expect(fromDisc(-1, 0).v).toBeCloseTo(0, 3);
    expect(fromDisc(0, 1).v).toBeCloseTo(0, 3);
  });
  it('놓은 자리에서 다시 같은 색이 나온다', () => {
    for (const s of [0.05, 0.3, 0.5, 0.8, 1]) {
      for (const v of [0.05, 0.4, 0.7, 1]) {
        const back = fromDisc(...toDisc(s, v));
        expect(back.s).toBeCloseTo(s, 4);
        expect(back.v).toBeCloseTo(v, 4);
      }
    }
  });
});
