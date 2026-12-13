// 크레파스: 가장자리가 부드러운 둥근 덩어리를 획을 따라 뭉쳐 놓아 몽글몽글하게 그린다.
// 덩어리의 크기와 자리는 획마다 달라서, 덧칠하거나 이어 그려도 같은 무늬가 되풀이되지 않는다.
import type { Point } from '../tools/types';
import { noise } from './grain';

/** 첫 층은 구름 같은 테두리를 이루는 덩어리, 둘째 층은 속의 뭉게뭉게한 얼룩. [간격, 작은 반지름, 큰 반지름, 가운데에서 벗어나는 폭] (굵기에 대한 비율) */
const LAYERS: [number, number, number, number][] = [
  // 서로 넉넉히 겹쳐 한 덩어리로 이어지고, 바깥만 동글동글하게 남는다
  [0.2, 0.3, 0.5, 0.16],
  // 큼직하고 드문 얼룩
  [0.45, 0.22, 0.42, 0.24],
];

/** [x, y, 반지름] */
export type Dab = [number, number, number];

/** 획을 따라 같은 간격으로 가면서 덩어리를 놓는다. 앞부분은 점이 늘어도 바뀌지 않는다. */
export function crayonDabs(points: Point[], width: number, seed: number): Dab[][] {
  return LAYERS.map(([step, small, big, spread], layer) => {
    const dots: Dab[] = [];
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
    return dots;
  });
}
