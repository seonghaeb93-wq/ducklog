// 크레파스: 손으로 칠한 크레파스처럼, 가늘게 끊기는 왁스 결 여러 가닥을 획 방향으로 겹쳐 긋는다.
// 가닥의 자리와 끊기는 곳은 획마다 달라서, 덧칠하거나 이어 그려도 같은 무늬가 되풀이되지 않는다.
import type { Point } from '../tools/types';
import { noise } from './grain';

const STRANDS = 13;

/** 몇 걸음에 걸쳐 부드럽게 바뀌는 0~1 값 */
function drift(seed: number, lane: number, at: number): number {
  const i = Math.floor(at);
  const t = at - i;
  return noise(seed + i, lane) * (1 - t) + noise(seed + i + 1, lane) * t;
}

/** 획을 따라 같은 간격으로 놓은 [x, y, 진행 방향 x, y]. 앞부분은 점이 늘어도 바뀌지 않는다. */
function walk(points: Point[], gap: number): [number, number, number, number][] {
  const spots: [number, number, number, number][] = [];
  let walked = 0;
  for (let i = 1; i < points.length; i++) {
    const [from, to] = [points[i - 1], points[i]];
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    if (!length) continue;
    const [dx, dy] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
    for (let at = gap - walked; at <= length; at += gap) spots.push([from[0] + dx * at, from[1] + dy * at, dx, dy]);
    walked = (walked + length) % gap;
  }
  // 점 하나를 콕 찍은 것
  if (!spots.length) return [[points[0][0], points[0][1], 1, 0], [points[0][0] + 0.1, points[0][1], 1, 0]];
  return [[points[0][0], points[0][1], spots[0][2], spots[0][3]], ...spots];
}

export interface Strand {
  /** 굵기에 대한 비율이 아닌 실제 선 굵기 */
  width: number;
  /** 끊긴 곳에서 나뉜 선 조각들 */
  runs: [number, number][][];
}

export function crayonStrands(points: Point[], width: number, seed: number): Strand[] {
  const spots = walk(points, Math.max(1, width * 0.16));
  return Array.from({ length: STRANDS }, (_, lane) => {
    const random = (n: number) => noise(seed + n * 31, lane * 17 + n);
    // 가운데는 촘촘하고 바깥 가닥은 조금 벗어난다.
    const home = (lane + random(1)) / STRANDS - 0.5;
    const edge = Math.abs(home) * 2;
    const runs: Strand['runs'] = [];
    let run: [number, number][] = [];
    spots.forEach(([x, y, dx, dy], k) => {
      // 종이에 왁스가 덜 묻은 자리에서 끊긴다. 바깥 가닥일수록 자주.
      if (drift(seed + lane * 101, 5, k * 0.45) < 0.2 + edge * 0.18) {
        if (run.length > 1) runs.push(run);
        run = [];
        return;
      }
      const off = width * (home * 0.86 + (drift(seed + lane * 53, 9, k * 0.3) - 0.5) * 0.2);
      run.push([x - dy * off, y + dx * off]);
    });
    if (run.length > 1) runs.push(run);
    return { width: width * (0.07 + random(2) * 0.08), runs };
  });
}
