import { describe, expect, it } from 'vitest';
import { crayonInk } from './crayon';

const share = (edge: boolean, painted: (ink: number) => boolean) => {
  let count = 0;
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) if (painted(crayonInk(x, y, edge))) count++;
  return count / (128 * 128);
};

describe('크레파스 결', () => {
  it('속은 거의 꽉 차고 잔 틈만 있다', () => {
    const holes = share(false, (ink) => ink === 0);
    expect(holes).toBeGreaterThan(0.03);
    expect(holes).toBeLessThan(0.15);
  });
  it('가장자리는 알갱이만 흩어진다', () => {
    expect(share(true, (ink) => ink > 0)).toBeLessThan(0.4);
  });
});
