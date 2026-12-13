// 손떨림 보정: 펜을 바로 따라가지 않고 조금씩 다가가게 해서 잔떨림을 줄인다. 셀수록 선이 늦게 따라온다.
import type { Point } from '../tools/types';

/** 0: 끄기, 1: 약, 2: 중, 3: 강 */
export type Stabilize = 0 | 1 | 2 | 3;

/** 새 점 쪽으로 한 번에 다가가는 비율 */
const PULL = [1, 0.5, 0.3, 0.18];

let level: Stabilize = 0;
export const setStabilize = (next: Stabilize) => {
  level = next;
};
export const stabilizing = () => level > 0;

/** from(마지막으로 그은 점)에서 새 점들을 따라간 점들 */
export function follow(from: Point, points: Point[], pull = PULL[level]): Point[] {
  if (pull >= 1) return points;
  let [x, y] = from;
  return points.map(([toX, toY, pressure]): Point => {
    x += (toX - x) * pull;
    y += (toY - y) * pull;
    return [Math.round(x * 10) / 10, Math.round(y * 10) / 10, pressure];
  });
}
