// 만년필 획: 둥근 펜촉이라 굵기는 대체로 고르고 끝이 동그랗다. 내려긋는 획만 조금 굵고,
// 누를수록 펜촉이 벌어져 굵어진다.
import type { Point } from '../tools/types';

/** 펜촉 날의 기울기. 화면 좌표(아래가 +)에서 오른쪽 위로 35도 */
const NIB = (-35 * Math.PI) / 180;
/** 방향을 읽을 때 앞뒤로 보는 거리. 짧으면 손떨림에 굵기가 출렁인다. */
const REACH = 6;

/** 방향(라디안)에 따른 굵기 배수. 날을 따라 그으면 조금 가늘고, 날을 가로지르면 조금 굵다. */
export const nibWidth = (direction: number) => 0.75 + 0.4 * Math.abs(Math.sin(direction - NIB));

export type NibLevel = 'soft' | 'medium' | 'brush';

/**
 * 중·강은 평소 힘에서는 약과 똑같이 가늘고, start보다 세게 누른 부분만 부푼다.
 * full에서 가장 넓어진다.
 */
export const NIB_LEVELS: Record<NibLevel, { swell: number; start: number; full: number }> = {
  soft: { swell: 0, start: 1, full: 1 },
  medium: { swell: 2.8, start: 0.45, full: 0.85 },
  brush: { swell: 6, start: 0.45, full: 0.85 },
};

/** 평소 굵기 배수. 부푸는 지점부터는 더 늘지 않는다. */
export const pressWidth = (pressure: number, level: NibLevel = 'soft') =>
  0.2 + 1.1 * Math.pow(Math.max(0, Math.min(NIB_LEVELS[level].start, pressure)), 0.8);

/** 꾹 누른 만큼 더해지는 굵기 배수. 펜촉 방향과 상관없다. */
export function swellWidth(pressure: number, level: NibLevel = 'soft'): number {
  const { swell, start, full } = NIB_LEVELS[level];
  if (!swell) return 0;
  const t = Math.max(0, Math.min(1, (pressure - start) / (full - start)));
  return swell * t * t * (3 - 2 * t);
}

/** nibPoints의 굵기 배수 1이 획의 반 굵기에서 차지하는 비율(획 크기 기준) */
export const NIB_SCALE = 0.7;

/** 각 점의 필압 자리에 굵기를 담아 돌려준다. */
export function nibPoints(points: Point[], level: NibLevel = 'soft'): Point[] {
  let width = 0;
  return points.map(([x, y, pressure], i): Point => {
    let back = i;
    while (back > 0 && Math.hypot(x - points[back][0], y - points[back][1]) < REACH) back--;
    let next = i;
    while (next < points.length - 1 && Math.hypot(points[next][0] - x, points[next][1] - y) < REACH) next++;
    const dx = points[next][0] - points[back][0];
    const dy = points[next][1] - points[back][1];
    // 점 하나만 찍은 곳은 방향이 없다.
    const nib = Math.hypot(dx, dy) < 1 ? 1 : nibWidth(Math.atan2(dy, dx));
    const wanted = pressWidth(pressure, level) * nib + swellWidth(pressure, level);
    width = i ? width * 0.6 + wanted * 0.4 : wanted;
    return [x, y, width * NIB_SCALE];
  });
}
