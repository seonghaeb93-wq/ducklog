// 크레파스: 둥근 왁스 덩어리를 획을 따라 뭉쳐 놓아 몽글몽글하게 그린다.
// 덩어리의 크기와 자리는 획마다 달라서, 덧칠하거나 이어 그려도 같은 무늬가 되풀이되지 않는다.
import type { Point } from '../tools/types';
import { noise } from './grain';

/** 옅은 것부터 겹쳐 칠하는 덩어리들. [진하기, 간격, 작은 반지름, 큰 반지름, 가운데에서 벗어나는 폭] (굵기에 대한 비율) */
const LAYERS: [number, number, number, number, number][] = [
  // 몸통: 큼직하고 옅게
  [0.42, 0.16, 0.24, 0.36, 0.22],
  // 가장자리의 동글동글한 뭉치
  [0.4, 0.12, 0.11, 0.2, 0.4],
  // 진하게 뭉친 알
  [0.55, 0.11, 0.045, 0.11, 0.42],
];

export interface Dabs {
  alpha: number;
  /** [x, y, 반지름] */
  dots: [number, number, number][];
}

/** 획을 따라 같은 간격으로 가면서 덩어리를 놓는다. 앞부분은 점이 늘어도 바뀌지 않는다. */
export function crayonDabs(points: Point[], width: number, seed: number): Dabs[] {
  return LAYERS.map(([alpha, step, small, big, spread], layer) => {
    const dots: Dabs['dots'] = [];
    const gap = Math.max(0.6, width * step);
    let k = 0;
    const put = (x: number, y: number, pressure: number) => {
      const random = (n: number) => noise(seed + k * 7 + n, layer * 131 + seed * 0.5 + n * 17);
      const turn = random(1) * Math.PI * 2;
      const off = Math.sqrt(random(2)) * width * spread;
      const press = 0.75 + pressure * 0.5;
      dots.push([x + Math.cos(turn) * off, y + Math.sin(turn) * off, width * (small + (big - small) * random(3)) * press]);
      k++;
    };
    put(...points[0]);
    let walked = 0;
    for (let i = 1; i < points.length; i++) {
      const [from, to] = [points[i - 1], points[i]];
      const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
      for (let at = gap - walked; at <= length; at += gap) {
        const t = at / length;
        put(from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t);
      }
      walked = (walked + length) % gap;
    }
    return { alpha, dots };
  });
}
