import type { Item, Point } from '../tools/types';

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** 점이 둘러친 선 안에 있는지(홀짝 규칙) */
function within([x, y]: Point, loop: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const [ax, ay] = loop[i];
    const [bx, by] = loop[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}

/** 선분 ab와 cd가 서로 가로지르는지 */
function crosses(a: Point, b: Point, c: Point, d: Point): boolean {
  const side = (p: Point, q: Point, r: Point) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}

/** 점과 선분 ab 사이의 거리 */
function near([x, y]: Point, [ax, ay]: Point, [bx, by]: Point): number {
  const long = (bx - ax) ** 2 + (by - ay) ** 2;
  const t = long ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / long)) : 0;
  return Math.hypot(x - ax - (bx - ax) * t, y - ay - (by - ay) * t);
}

/** 획의 어느 한 부분이라도 둘러친 곳에 들었거나 둘러친 선에 닿았는지 */
function touched(points: Point[], half: number, loop: Point[]): boolean {
  if (points.some((point) => within(point, loop))) return true;
  return points.some((from, i) => {
    const to = points[i + 1] ?? from;
    return loop.some((a, j) => near(a, from, to) <= half || crosses(from, to, a, loop[(j + 1) % loop.length]));
  });
}

/** 글상자에서 글씨가 있는 곳(상자 왼쪽에서 left만큼, 너비 width)과 상자 높이. 화면에서 재서 알려 준다. 모르면 undefined */
export type Measure = (id: string) => { left: number; width: number; height: number } | undefined;

/** 필기 말고 무엇까지 같이 고를지 */
export interface Scope {
  text: boolean;
  decor: boolean;
}

const WRITING_ONLY: Scope = { text: false, decor: false };
/** 높이를 잴 수 없을 때 글상자로 치는 높이 */
const TEXT_HEIGHT = 40;

/** 항목이 차지하는 네모. 획은 굵기까지 잰다. 점이 없는 획은 null */
export function extentOf(item: Item, measure?: Measure): Box | null {
  switch (item.type) {
    case 'stroke': {
      const half = item.size / 2;
      const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
      for (const [x, y] of item.points) {
        box.left = Math.min(box.left, x - half);
        box.top = Math.min(box.top, y - half);
        box.right = Math.max(box.right, x + half);
        box.bottom = Math.max(box.bottom, y + half);
      }
      return box.left <= box.right ? box : null;
    }
    case 'sticker': {
      // 돌린 네모를 감싸는 네모
      const angle = (item.rotation * Math.PI) / 180;
      const half = (item.size / 2) * (Math.abs(Math.cos(angle)) + Math.abs(Math.sin(angle)));
      return { left: item.x - half, top: item.y - half, right: item.x + half, bottom: item.y + half };
    }
    case 'tape': {
      const half = item.width / 2;
      return { left: Math.min(item.x1, item.x2) - half, top: Math.min(item.y1, item.y2) - half, right: Math.max(item.x1, item.x2) + half, bottom: Math.max(item.y1, item.y2) + half };
    }
    case 'text': {
      const written = measure?.(item.id) ?? { left: 0, width: item.w, height: TEXT_HEIGHT };
      return { left: item.x + written.left, top: item.y, right: item.x + written.left + written.width, bottom: item.y + written.height };
    }
  }
}

/** 네모 위의 아홉 곳(모서리·변 가운데·한가운데) */
const samples = (box: Box): Point[] =>
  [0, 0.5, 1].flatMap((fy) => [0, 0.5, 1].map((fx): Point => [box.left + (box.right - box.left) * fx, box.top + (box.bottom - box.top) * fy, 0]));

/** 고르는 항목의 id. 획은 한 부분만 걸려도, 글·스티커·테이프는 scope가 허락할 때 절반 넘게 들면 고른다 */
export function pickInside(items: Item[], loop: Point[], scope: Scope = WRITING_ONLY, measure?: Measure): string[] {
  if (loop.length < 3) return [];
  return items.flatMap((item) => {
    if (item.type === 'stroke') return touched(item.points, item.size / 2, loop) ? [item.id] : [];
    if (!(item.type === 'text' ? scope.text : scope.decor)) return [];
    const box = extentOf(item, measure);
    if (!box) return [];
    // 스티커는 한가운데가 안에 들면 고른다. (둥근 스티커를 바싹 두르면 네모의 모서리는 밖에 남는다)
    if (item.type === 'sticker') return within([(box.left + box.right) / 2, (box.top + box.bottom) / 2, 0], loop) ? [item.id] : [];
    return samples(box).filter((point) => within(point, loop)).length * 2 > 9 ? [item.id] : [];
  });
}

/** id가 같은 항목들 */
export const itemsOf = (items: Item[], ids: string[]) => items.filter((item) => ids.includes(item.id));

/** 고른 것을 감싸는 네모. 고른 것이 남아 있지 않으면 null */
export function boundsOf(items: Item[], ids: string[], measure?: Measure): Box | null {
  const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
  for (const item of itemsOf(items, ids)) {
    const one = extentOf(item, measure);
    if (!one) continue;
    box.left = Math.min(box.left, one.left);
    box.top = Math.min(box.top, one.top);
    box.right = Math.max(box.right, one.right);
    box.bottom = Math.max(box.bottom, one.bottom);
  }
  return box.left <= box.right ? box : null;
}

/** 고른 것만 옮긴 목록 */
export function shiftItems(items: Item[], ids: string[], dx: number, dy: number): Item[] {
  return items.map((item) => {
    if (!ids.includes(item.id)) return item;
    switch (item.type) {
      case 'stroke':
        return { ...item, points: item.points.map(([x, y, p]): Point => [x + dx, y + dy, p]) };
      case 'tape':
        return { ...item, x1: item.x1 + dx, y1: item.y1 + dy, x2: item.x2 + dx, y2: item.y2 + dy };
      default:
        return { ...item, x: item.x + dx, y: item.y + dy };
    }
  });
}

export type Grip = 'rotate' | 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

/** 잡는 쪽이 네모의 어느 편인지. 왼·위 -1, 가운데 0, 오른·아래 1 */
const SIDES: Record<Exclude<Grip, 'rotate'>, [number, number]> = { nw: [-1, -1], n: [0, -1], ne: [1, -1], e: [1, 0], se: [1, 1], s: [0, 1], sw: [-1, 1], w: [-1, 0] };

/** 고른 표시의 네모. 손잡이가 겹치지 않게 아주 작은 것은 넓힌다. unit은 화면 1px의 페이지 좌표 */
export function frameOf(box: Box, unit: number): Box {
  const x = Math.max(8 * unit, (44 * unit - (box.right - box.left)) / 2);
  const y = Math.max(8 * unit, (44 * unit - (box.bottom - box.top)) / 2);
  return { left: box.left - x, top: box.top - y, right: box.right + x, bottom: box.bottom + y };
}

export function gripsOf(frame: Box, unit: number): [Grip, number, number][] {
  const [cx, cy] = [(frame.left + frame.right) / 2, (frame.top + frame.bottom) / 2];
  const [rx, ry] = [(frame.right - frame.left) / 2, (frame.bottom - frame.top) / 2];
  return [['rotate', cx, frame.top - 24 * unit], ...Object.entries(SIDES).map(([grip, [sx, sy]]): [Grip, number, number] => [grip as Grip, cx + sx * rx, cy + sy * ry])];
}

export interface Change {
  map(x: number, y: number): [number, number];
  /** 획 굵기에 곱한다 */
  grow: number;
  /** 돌린 각(도). 표시를 함께 돌린다. */
  turn: number;
}

/** 손잡이를 from에서 to로 끌었을 때의 변형 */
export function pull(box: Box, grip: Grip, from: Point, to: Point): Change {
  if (grip === 'rotate') {
    const [cx, cy] = [(box.left + box.right) / 2, (box.top + box.bottom) / 2];
    let turn = ((Math.atan2(to[1] - cy, to[0] - cx) - Math.atan2(from[1] - cy, from[0] - cx)) * 180) / Math.PI;
    turn = ((turn + 540) % 360) - 180;
    const square = Math.round(turn / 90) * 90;
    if (Math.abs(turn - square) < 4) turn = square;
    const [cos, sin] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
    return { grow: 1, turn, map: (x, y) => [cx + (x - cx) * cos - (y - cy) * sin, cy + (x - cx) * sin + (y - cy) * cos] };
  }
  const [gx, gy] = SIDES[grip];
  const [w, h] = [Math.max(1, box.right - box.left), Math.max(1, box.bottom - box.top)];
  // 잡은 곳의 반대편은 제자리에 둔다.
  const [ax, ay] = [gx > 0 ? box.left : box.right, gy > 0 ? box.top : box.bottom];
  const [dx, dy] = [(to[0] - from[0]) * gx, (to[1] - from[1]) * gy];
  let sx = gx ? (w + dx) / w : 1;
  let sy = gy ? (h + dy) / h : 1;
  // 모서리는 가로세로를 같은 비율로
  if (gx && gy) sx = sy = ((w + dx) * w + (h + dy) * h) / (w * w + h * h);
  [sx, sy] = [Math.max(0.1, sx), Math.max(0.1, sy)];
  return { grow: Math.sqrt(sx * sy), turn: 0, map: (x, y) => [ax + (x - ax) * sx, ay + (y - ay) * sy] };
}

/** 고른 것만 변형한 목록. 글상자는 글자를 키우거나 돌리지 않고 자리만 옮긴다. */
export function reshapeItems(items: Item[], ids: string[], { map, grow, turn }: Change): Item[] {
  return items.map((item) => {
    if (!ids.includes(item.id)) return item;
    switch (item.type) {
      case 'stroke':
        return { ...item, size: item.size * grow, points: item.points.map(([x, y, p]): Point => [...map(x, y), p]) };
      case 'sticker': {
        const [x, y] = map(item.x, item.y);
        return { ...item, x, y, size: item.size * grow, rotation: item.rotation + turn };
      }
      case 'tape': {
        const [x1, y1] = map(item.x1, item.y1);
        const [x2, y2] = map(item.x2, item.y2);
        return { ...item, x1, y1, x2, y2, width: item.width * grow };
      }
      case 'text': {
        const [x, y] = map(item.x, item.y);
        return { ...item, x, y };
      }
    }
  });
}
