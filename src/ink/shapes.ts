// 손으로 그린 획이 직선·물결선·원·원호·꺾은선·삼각형·사각형·별이면 반듯한 점 목록으로 바꾼다.
import type { Point } from '../tools/types';

type XY = { x: number; y: number };

const dist = (a: XY, b: XY) => Math.hypot(a.x - b.x, a.y - b.y);

function offLine(p: XY, a: XY, b: XY): number {
  const length = dist(a, b);
  if (!length) return dist(p, a);
  return Math.abs((b.x - a.x) * (a.y - p.y) - (a.x - p.x) * (b.y - a.y)) / length;
}

/** 꺾이는 점만 남긴다 (Ramer–Douglas–Peucker) */
function simplify(points: XY[], tolerance: number): XY[] {
  if (points.length < 3) return points;
  const [first, last] = [points[0], points[points.length - 1]];
  let far = 0;
  let index = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const d = offLine(points[i], first, last);
    if (d > far) [far, index] = [d, i];
  }
  if (far <= tolerance) return [first, last];
  return [...simplify(points.slice(0, index + 1), tolerance).slice(0, -1), ...simplify(points.slice(index), tolerance)];
}

/** b에서 방향이 꺾이는 각(라디안, 부호 있음) */
function turn(a: XY, b: XY, c: XY): number {
  const angle = Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(b.y - a.y, b.x - a.x);
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

/** 닫힌 획의 모서리들 */
function corners(points: XY[], center: XY, size: number): XY[] {
  // 변 중간에서 시작하면 가짜 모서리가 생기므로 가장 먼 점에서 시작한다.
  let start = 0;
  points.forEach((p, i) => {
    if (dist(p, center) > dist(points[start], center)) start = i;
  });
  const loop = [...points.slice(start), ...points.slice(0, start), points[start]];
  const found = simplify(loop, size * 0.045).slice(0, -1);

  // 서로 붙은 점과 거의 일직선인 점은 모서리가 아니다.
  const apart = found.filter((p, i) => i === 0 || dist(p, found[i - 1]) > size * 0.08);
  return apart.filter((p, i) => Math.abs(turn(apart[(i + apart.length - 1) % apart.length], p, apart[(i + 1) % apart.length])) > 0.4);
}

/** 테두리를 따라 그린 별 */
function outlineStar(center: XY, radius: number, angle: number, inner: number): XY[] {
  return Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? radius * inner : radius;
    const a = angle + (i * Math.PI) / 5;
    return { x: center.x + r * Math.cos(a), y: center.y + r * Math.sin(a) };
  });
}

/** 한 번에 겹쳐 그리는 별 */
function pentagram(center: XY, radius: number, angle: number): XY[] {
  return Array.from({ length: 5 }, (_, i) => {
    const a = angle + (i * 4 * Math.PI) / 5;
    return { x: center.x + radius * Math.cos(a), y: center.y + radius * Math.sin(a) };
  });
}

/** 네 각이 직각에 가까우면 직사각형, 아니면 그대로 */
function rectangle(quad: XY[]): XY[] {
  const square = quad.every((p, i) => Math.abs(Math.abs(turn(quad[(i + 3) % 4], p, quad[(i + 1) % 4])) - Math.PI / 2) < 0.4);
  if (!square) return quad;

  // 네 변의 방향을 90도 단위로 겹쳐 평균 낸다.
  let sin = 0;
  let cos = 0;
  quad.forEach((p, i) => {
    const next = quad[(i + 1) % 4];
    const a = 4 * Math.atan2(next.y - p.y, next.x - p.x);
    sin += Math.sin(a);
    cos += Math.cos(a);
  });
  let angle = Math.atan2(sin, cos) / 4;
  if (Math.abs(angle) < 0.14) angle = 0;

  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const local = quad.map((p) => ({ u: p.x * c + p.y * s, v: -p.x * s + p.y * c }));
  const us = local.map((p) => p.u).sort((a, b) => a - b);
  const vs = local.map((p) => p.v).sort((a, b) => a - b);
  const [left, right, top, bottom] = [(us[0] + us[1]) / 2, (us[2] + us[3]) / 2, (vs[0] + vs[1]) / 2, (vs[2] + vs[3]) / 2];
  return [
    [left, top],
    [right, top],
    [right, bottom],
    [left, bottom],
  ].map(([u, v]) => ({ x: u * c - v * s, y: u * s + v * c }));
}

/** 선분 ab까지의 거리 */
function offSegment(p: XY, a: XY, b: XY): number {
  const length = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
  const t = length ? Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / length)) : 0;
  return Math.hypot(p.x - a.x - t * (b.x - a.x), p.y - a.y - t * (b.y - a.y));
}

/** 그린 선에 가장 잘 맞는 세 꼭짓점. 잘 맞지 않으면 null */
function fitTriangle(points: XY[], size: number): XY[] | null {
  const loop = [...points, points[0]];
  // 꼭짓점 후보: 조금이라도 꺾인 점들
  let tolerance = size * 0.01;
  let candidates = simplify(loop, tolerance);
  while (candidates.length > 24) candidates = simplify(loop, (tolerance *= 1.3));
  const samples = points.filter((_, i) => i % Math.ceil(points.length / 90) === 0);

  let best: XY[] | null = null;
  let bestError = Infinity;
  for (let i = 0; i < candidates.length; i++) {
    for (let j = i + 1; j < candidates.length; j++) {
      for (let k = j + 1; k < candidates.length; k++) {
        const [a, b, c] = [candidates[i], candidates[j], candidates[k]];
        let sum = 0;
        let worst = 0;
        for (const p of samples) {
          const d = Math.min(offSegment(p, a, b), offSegment(p, b, c), offSegment(p, c, a));
          sum += d;
          if (d > worst) worst = d;
          if (worst > size * 0.11) break;
        }
        if (worst <= size * 0.11 && sum < bestError) [best, bestError] = [[a, b, c], sum];
      }
    }
  }
  if (!best || bestError / samples.length > size * 0.04) return null;

  const [a, b, c] = best;
  const area = Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) / 2;
  // 거의 한 줄로 겹친 것은 삼각형이 아니다.
  return area > size * size * 0.03 ? best : null;
}

/**
 * 별은 중심에서의 거리가 다섯 번 튀어나왔다 깊이 들어간다.
 * 중심을 두 바퀴 돌면 한붓그리기 별, 한 바퀴면 테두리 별이다.
 */
function fitStar(points: XY[]): XY[] | null {
  const n = points.length;
  const center = { x: points.reduce((s, p) => s + p.x, 0) / n, y: points.reduce((s, p) => s + p.y, 0) / n };
  const radii = points.map((p) => dist(p, center));
  const delta = Math.max(...radii) * 0.18;
  const lowest = radii.indexOf(Math.min(...radii));

  const peaks: number[] = [];
  const dips: number[] = [radii[lowest]];
  let rising = true;
  let mark = lowest;
  for (let k = 1; k <= n; k++) {
    const i = (lowest + k) % n;
    if (rising ? radii[i] > radii[mark] : radii[i] < radii[mark]) mark = i;
    else if (Math.abs(radii[i] - radii[mark]) > delta) {
      if (rising) peaks.push(mark);
      else dips.push(radii[mark]);
      rising = !rising;
      mark = i;
    }
  }
  if (peaks.length !== 5) return null;
  const radius = peaks.reduce((s, i) => s + radii[i], 0) / 5;
  if (peaks.some((i) => Math.abs(radii[i] - radius) > radius * 0.3)) return null;
  if (dips.some((r) => r > radius * 0.68)) return null;

  const angle = (p: XY) => Math.atan2(p.y - center.y, p.x - center.x);
  const winding = points.reduce((s, p, i) => {
    const d = angle(points[(i + 1) % n]) - angle(p);
    return s + Math.atan2(Math.sin(d), Math.cos(d));
  }, 0);
  const direction = Math.sign(winding) || 1;
  const twice = Math.abs(winding) > 3 * Math.PI;

  // 다섯 꼭짓점이 고른 간격이 되도록 시작 각도를 평균 낸다.
  const tips = peaks.map((i) => angle(points[i])).sort((a, b) => a - b);
  let sin = 0;
  let cos = 0;
  tips.forEach((a, i) => {
    sin += Math.sin(a - (i * 2 * Math.PI) / 5);
    cos += Math.cos(a - (i * 2 * Math.PI) / 5);
  });
  const start = Math.atan2(sin, cos);

  let shape: XY[];
  if (twice) {
    shape = pentagram(center, radius, start);
    // 그린 방향이 반대면 꼭짓점 순서를 뒤집는다.
    if (direction < 0) shape = [shape[0], ...shape.slice(1).reverse()];
  } else {
    const inner = dips.reduce((s, r) => s + r, 0) / dips.length / radius;
    shape = outlineStar(center, radius, start, inner);
  }
  return [...shape, shape[0]];
}

function closedShape(points: XY[]): XY[] | null {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const box = { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };
  const size = Math.hypot(maxX - minX, maxY - minY);
  const star = fitStar(points);
  if (star) return star;
  const found = corners(points, box, size);
  const n = found.length;
  const close = (shape: XY[]) => [...shape, shape[0]];
  if (n < 3) {
    const flat = fitTriangle(points, size);
    return flat ? close(flat) : ellipse();
  }

  // 모서리가 더 잡혔거나 둔각이 있어도, 세 변으로 설명되면 그 모양 그대로의 삼각형이다.
  const triangle = fitTriangle(points, size);
  if (triangle) return close(triangle);

  // 네 모서리로 잡혀도 점들이 변에서 멀면 사각형이 아니다(찌그러진 원).
  if (n === 4 && points.every((p) => Math.min(...found.map((a, i) => offSegment(p, a, found[(i + 1) % 4]))) <= size * 0.07)) return close(rectangle(found));
  // 별이 아니면서 모서리가 다섯 개 이상인 모양(오각형·육각형 등)은 만들지 않고 그린 대로 둔다.
  return ellipse() ?? (n <= 3 ? close(found) : null);

  function ellipse(): XY[] | null {
    let [rx, ry] = [(maxX - minX) / 2, (maxY - minY) / 2];
    if (!rx || !ry) return null;
    const error = points.reduce((s, p) => s + Math.abs(Math.hypot((p.x - box.x) / rx, (p.y - box.y) / ry) - 1), 0) / points.length;
    if (error > 0.07) return null;
    if (Math.abs(rx - ry) < Math.max(rx, ry) * 0.12) rx = ry = (rx + ry) / 2;
    // 확대해도 각져 보이지 않게 촘촘히 찍는다.
    return Array.from({ length: 181 }, (_, i) => ({
      x: box.x + rx * Math.cos((i * Math.PI) / 90),
      y: box.y + ry * Math.sin((i * Math.PI) / 90),
    }));
  }
}

/**
 * 물결 밑줄(~~~). 한 방향으로 나아가며 위아래로 고르게 세 번 이상 꺾이면
 * 같은 높이와 간격의 물결로 바꾼다. 아니면 null
 */
function fitWave(points: XY[]): XY[] | null {
  const n = points.length;
  const center = { x: points.reduce((s, p) => s + p.x, 0) / n, y: points.reduce((s, p) => s + p.y, 0) / n };
  // 점들이 가장 길게 퍼진 방향을 밑줄의 방향으로 본다.
  let xx = 0;
  let yy = 0;
  let xy = 0;
  for (const p of points) {
    xx += (p.x - center.x) ** 2;
    yy += (p.y - center.y) ** 2;
    xy += (p.x - center.x) * (p.y - center.y);
  }
  let angle = Math.atan2(2 * xy, xx - yy) / 2;
  const [first, last] = [points[0], points[n - 1]];
  if ((last.x - first.x) * Math.cos(angle) + (last.y - first.y) * Math.sin(angle) < 0) angle += Math.PI;
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const local = points.map((p) => ({ u: (p.x - center.x) * c + (p.y - center.y) * s, v: -(p.x - center.x) * s + (p.y - center.y) * c }));

  const from = local[0].u;
  const length = local[n - 1].u - from;
  if (length < 60) return null;
  // 되돌아가며 그린 것(글씨, 고리)은 밑줄이 아니다.
  const back = local.reduce((sum, p, i) => (i ? sum + Math.max(0, local[i - 1].u - p.u) : 0), 0);
  if (back > length * 0.12) return null;

  const vs = local.map((p) => p.v);
  const delta = Math.max(3, (Math.max(...vs) - Math.min(...vs)) * 0.35);
  const turns: { u: number; v: number }[] = [];
  let mark = local[0];
  let direction = 0;
  for (const p of local) {
    if (!direction) {
      if (Math.abs(p.v - mark.v) > delta) [direction, mark] = [Math.sign(p.v - mark.v), p];
    } else if ((p.v - mark.v) * direction > 0) mark = p;
    else if (Math.abs(p.v - mark.v) > delta) {
      turns.push(mark);
      [direction, mark] = [-direction, p];
    }
  }
  if (turns.length < 2) return null;

  const halves = turns.slice(1).map((t, i) => t.u - turns[i].u);
  const heights = turns.slice(1).map((t, i) => Math.abs(t.v - turns[i].v));
  const mean = (list: number[]) => list.reduce((sum, value) => sum + value, 0) / list.length;
  const [half, height] = [mean(halves), mean(heights)];
  const even = (list: number[], average: number) => list.every((value) => value > average * 0.4 && value < average * 1.9);
  // 두 번만 꺾인 것은 높낮이가 뚜렷할 때만. 살짝 휜 직선까지 물결로 만들지 않는다.
  if (turns.length === 2 && height < 16) return null;
  // 손 떨림 정도의 흔들림, 너무 큰 지그재그, 들쭉날쭉한 것은 물결이 아니다.
  if (height < 8 || height > length * 0.25 || height > half * 2.2 || !even(halves, half) || !even(heights, height)) return null;

  const middle = mean(turns.slice(1).map((t, i) => (t.v + turns[i].v) / 2));
  const sign = Math.sign(turns[0].v - middle) || 1;
  const phase = mean(turns.map((t, i) => t.u - i * half));
  // 거의 수평·수직이면 맞춰 준다.
  const square = Math.round(angle / (Math.PI / 2)) * (Math.PI / 2);
  const level = Math.abs(angle - square) < 0.07 ? square : angle;
  const [lc, ls] = [Math.cos(level), Math.sin(level)];
  const middleU = from + length / 2;
  const origin = { x: center.x + middleU * c - middle * s, y: center.y + middleU * s + middle * c };

  const steps = Math.ceil(length / (half / 12));
  return Array.from({ length: steps + 1 }, (_, i) => {
    const u = from + (length * i) / steps;
    const v = sign * (height / 2) * Math.cos((Math.PI * (u - phase)) / half);
    return { x: origin.x + (u - middleU) * lc - v * ls, y: origin.y + (u - middleU) * ls + v * lc };
  });
}

/** 한쪽으로만 휘는 호. 원에 (또는 한 번 휜 곡선에) 맞으면 그 호의 점 목록, 아니면 null */
function fitArc(points: XY[], length: number): XY[] | null {
  const n = points.length;
  const mean = { x: points.reduce((s, p) => s + p.x, 0) / n, y: points.reduce((s, p) => s + p.y, 0) / n };
  const local = points.map((p) => ({ x: p.x - mean.x, y: p.y - mean.y }));

  // 방향이 한쪽으로만 도는지: 굵게 본 방향 변화의 합과 절댓값 합. 손떨림이 쌓이지 않게 열 토막으로 본다.
  const step = Math.max(4, Math.floor(n / 10));
  let signed = 0;
  let absolute = 0;
  let before = Math.atan2(points[step].y - points[0].y, points[step].x - points[0].x);
  for (let i = step; i + step < n; i += step) {
    const heading = Math.atan2(points[i + step].y - points[i].y, points[i + step].x - points[i].x);
    const d = Math.atan2(Math.sin(heading - before), Math.cos(heading - before));
    signed += d;
    absolute += Math.abs(d);
    before = heading;
  }
  // 반대로 꺾이는 곳이 많거나 한 바퀴 가까이 돌면 호가 아니다.
  if (Math.abs(signed) < 0.35 || Math.abs(signed) < absolute * 0.6 || Math.abs(signed) > 5) return null;

  // 원 맞추기(최소제곱): x²+y² + A·x + B·y + C = 0
  let [sxx, sxy, syy, sx, sy, sz, sxz, syz] = [0, 0, 0, 0, 0, 0, 0, 0];
  for (const { x, y } of local) {
    const z = x * x + y * y;
    [sxx, sxy, syy, sx, sy, sz, sxz, syz] = [sxx + x * x, sxy + x * y, syy + y * y, sx + x, sy + y, sz + z, sxz + x * z, syz + y * z];
  }
  const det = (m: number[][]) =>
    m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const matrix = [[sxx, sxy, sx], [sxy, syy, sy], [sx, sy, n]];
  const base = det(matrix);
  if (Math.abs(base) > 1e-9) {
    const rhs = [-sxz, -syz, -sz];
    const solve = (column: number) => det(matrix.map((row, r) => row.map((value, c) => (c === column ? rhs[r] : value)))) / base;
    const [a, b, c] = [solve(0), solve(1), solve(2)];
    const center = { x: -a / 2, y: -b / 2 };
    const radius2 = center.x * center.x + center.y * center.y - c;
    if (radius2 > 0) {
      const radius = Math.sqrt(radius2);
      const errors = local.map((p) => Math.abs(Math.hypot(p.x - center.x, p.y - center.y) - radius));
      const mine = errors.reduce((s, e) => s + e, 0) / n;
      const span = signed;
      // 너무 넓게 퍼진(거의 직선인) 원이나 아주 작은 원호는 제외
      if (mine <= radius * 0.06 && Math.max(...errors) <= radius * 0.16 && radius * Math.abs(span) > length * 0.7 && radius * Math.abs(span) < length * 1.3) {
        const start = Math.atan2(local[0].y - center.y, local[0].x - center.x);
        const count = Math.max(8, Math.ceil(Math.abs(span) / 0.035));
        return Array.from({ length: count + 1 }, (_, i) => ({
          x: mean.x + center.x + radius * Math.cos(start + (span * i) / count),
          y: mean.y + center.y + radius * Math.sin(start + (span * i) / count),
        }));
      }
    }
  }

  // 원은 아니어도 한 번 휜 곡선이면 2차 곡선으로 고른다. 끝점은 그대로 둔다.
  const [p0, p2] = [points[0], points[n - 1]];
  const along = [0];
  for (let i = 1; i < n; i++) along.push(along[i - 1] + dist(points[i - 1], points[i]));
  let [nx, ny, dd] = [0, 0, 0];
  points.forEach((p, i) => {
    const t = along[i] / along[n - 1];
    const w = 2 * t * (1 - t);
    nx += (p.x - (1 - t) ** 2 * p0.x - t * t * p2.x) * w;
    ny += (p.y - (1 - t) ** 2 * p0.y - t * t * p2.y) * w;
    dd += w * w;
  });
  if (!dd) return null;
  const control = { x: nx / dd, y: ny / dd };
  const curve = Array.from({ length: 41 }, (_, i) => {
    const t = i / 40;
    return { x: (1 - t) ** 2 * p0.x + 2 * t * (1 - t) * control.x + t * t * p2.x, y: (1 - t) ** 2 * p0.y + 2 * t * (1 - t) * control.y + t * t * p2.y };
  });
  const gaps = points.map((p) => Math.min(...curve.map((q) => dist(p, q))));
  const average = gaps.reduce((s, g) => s + g, 0) / n;
  // 거의 곧은 것은 호가 아니다. 중간 점이 끝점을 잇는 선에서 충분히 떨어져 있어야 한다.
  const bow = offLine(curve[20], p0, p2);
  if (average > length * 0.025 || Math.max(...gaps) > length * 0.07 || bow < dist(p0, p2) * 0.08) return null;
  return curve;
}

/** 서로 만나는 두 직선(^, V, ✓, 화살촉). 꺾인 곳 하나가 뚜렷하고 두 쪽이 곧으면 세 점, 아니면 null */
function fitCorner(points: XY[]): XY[] | null {
  const [first, last] = [points[0], points[points.length - 1]];
  let index = 0;
  let far = 0;
  points.forEach((p, i) => {
    const d = offLine(p, first, last);
    if (d > far) [far, index] = [d, i];
  });
  const apex = points[index];
  const [one, two] = [dist(first, apex), dist(apex, last)];
  if (Math.min(one, two) < 12 || Math.min(one, two) < Math.max(one, two) * 0.15) return null;

  // 두 쪽 모두 곧아야 한다(휘는 호는 호로 따로 본다).
  const straight = (from: number, to: number, a: XY, b: XY) => points.slice(from, to + 1).every((p) => offSegment(p, a, b) <= dist(a, b) * 0.09);
  if (!straight(0, index, first, apex) || !straight(index, points.length - 1, apex, last)) return null;

  // 꺾인 각이 뚜렷해야 한다. (거의 펴진 것은 직선, 거의 되접은 것은 제외)
  const bend = Math.abs(turn(first, apex, last));
  if (bend < 0.5 || bend > 2.85) return null;
  return [first, apex, last];
}

/** 도형으로 알아보면 꼭짓점 목록, 아니면 null */
export function recognizeShape(raw: Point[]): Point[] | null {
  const points = raw.map(([x, y]) => ({ x, y }));
  if (points.length < 5) return null;

  // 점 간격이 고르도록 다시 찍는다. 천천히 그린 곳에 점이 몰려 있기 때문이다.
  const even: XY[] = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const from = points[i - 1];
    const steps = Math.ceil(dist(from, points[i]) / 4);
    for (let k = 1; k <= steps; k++) {
      const next = { x: from.x + ((points[i].x - from.x) * k) / steps, y: from.y + ((points[i].y - from.y) * k) / steps };
      if (dist(next, even[even.length - 1]) >= 3) even.push(next);
    }
  }

  const length = even.reduce((s, p, i) => (i ? s + dist(p, even[i - 1]) : 0), 0);
  const [first, last] = [even[0], even[even.length - 1]];
  const extent = Math.max(...even.map((p) => dist(p, first)));
  // 글씨의 짧은 획은 건드리지 않는다.
  if (extent < 22) return null;

  const pressure = 0.5;
  const output = (shape: XY[]) => shape.map((p): Point => [Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10, pressure]);

  // 작은 물결은 직선으로도 보이므로 먼저 살핀다.
  const wave = fitWave(even);
  if (wave) return output(wave);

  const chord = dist(first, last);
  if (chord > length * 0.88 && even.every((p) => offLine(p, first, last) < chord * 0.1)) {
    const end = { ...last };
    // 거의 수평·수직인 선은 맞춰 준다.
    if (Math.abs(end.y - first.y) < chord * 0.07) end.y = first.y;
    if (Math.abs(end.x - first.x) < chord * 0.07) end.x = first.x;
    return output([first, end]);
  }

  const loop = closedPart(even, length);
  const shape = loop && closedShape(loop);
  if (shape) return output(shape);
  // 닫히지 않은 획: 호, 꺾은선(^) 순서로 본다. 글씨 같은 획은 건드리지 않는다.
  const open = fitArc(even, length) ?? (extent >= 28 ? fitCorner(even) : null);
  return open && output(open);
}

/**
 * 닫힌 도형이면 시작과 끝이 가장 가까이 만나는 구간만 남긴다.
 * 지나쳐 그린 부분과 끝의 삐침이 모서리로 잡히지 않게 한다.
 */
function closedPart(points: XY[], length: number): XY[] | null {
  const span = Math.floor(points.length * 0.22);
  let best = Infinity;
  let from = 0;
  let to = points.length - 1;
  for (let i = 0; i <= span; i++) {
    for (let j = points.length - 1 - span; j < points.length; j++) {
      const gap = dist(points[i], points[j]);
      if (gap < best) [best, from, to] = [gap, i, j];
    }
  }
  // 덜 닫은 정도가 클수록 획 대부분이 그 도형이어야 한다. (구불구불한 선의 한 토막을 도형으로 보지 않게)
  const kept = (to - from + 1) / points.length;
  // 작은 획은 고정 거리 대신 길이에 견준다. (작은 ^가 삼각형으로 닫히지 않게)
  const floor = Math.min(35, length * 0.12);
  if (best <= Math.max(floor, length * 0.18)) return points.slice(from, to + 1);
  return best <= length * 0.26 && kept >= 0.85 ? points.slice(from, to + 1) : null;
}
