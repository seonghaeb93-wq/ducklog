import { describe, expect, it } from 'vitest';
import type { Point } from '../tools/types';
import { crayonDabs } from './crayon';
import { seedOf } from './grain';

const line = Array.from({ length: 20 }, (_, i): Point => [i * 5, 0, 0.5]);

describe('크레파스', () => {
  it('긋는 동안 점이 늘어도 앞에 놓은 덩어리는 그대로다', () => {
    const early = crayonDabs(line.slice(0, 10), 16, 7);
    const full = crayonDabs(line, 16, 7);
    early.forEach((layer, i) => expect(full[i].dots.slice(0, layer.dots.length)).toEqual(layer.dots));
  });
  it('같은 자리에 그어도 획마다 다른 모양이다', () => {
    expect(crayonDabs(line, 16, seedOf('a'))).not.toEqual(crayonDabs(line, 16, seedOf('b')));
  });
});
