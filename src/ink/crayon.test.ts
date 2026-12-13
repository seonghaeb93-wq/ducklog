import { describe, expect, it } from 'vitest';
import type { Point } from '../tools/types';
import { crayonStrands } from './crayon';
import { seedOf } from './grain';

const line = Array.from({ length: 20 }, (_, i): Point => [i * 5, 0, 0.5]);

describe('크레파스', () => {
  it('긋는 동안 점이 늘어도 앞에 그은 결은 그대로다', () => {
    const early = crayonStrands(line.slice(0, 10), 16, 7).flatMap((strand) => strand.runs.flat());
    const full = crayonStrands(line, 16, 7).flatMap((strand) => strand.runs.flat());
    for (const spot of early) expect(full).toContainEqual(spot);
  });
  it('같은 자리에 그어도 획마다 다른 모양이다', () => {
    expect(crayonStrands(line, 16, seedOf('a'))).not.toEqual(crayonStrands(line, 16, seedOf('b')));
  });
});
