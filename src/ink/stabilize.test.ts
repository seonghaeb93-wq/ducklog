import { describe, expect, it } from 'vitest';
import type { Point } from '../tools/types';
import { follow } from './stabilize';

const shaky: Point[] = [[10, 2, 0.5], [20, -2, 0.5], [30, 2, 0.5]];

describe('손떨림 보정', () => {
  it('끄면 그은 그대로다', () => {
    expect(follow([0, 0, 0.5], shaky, 1)).toEqual(shaky);
  });
  it('켜면 떨림이 작아진다', () => {
    const smooth = follow([0, 0, 0.5], shaky, 0.3);
    smooth.forEach(([, y], i) => expect(Math.abs(y)).toBeLessThan(Math.abs(shaky[i][1])));
  });
});
