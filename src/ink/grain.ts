// 연필 질감: 점마다 진하기가 다른 작은 무늬를 만들어 획을 채운다.

/** plain은 자글거림이 없는 펜 */
export type Grain = 'plain' | 'hb' | 'soft' | 'color' | 'water' | 'crayon';

interface Texture {
  /** 칠이 비는 비율 */
  holes: number;
  /** 칠한 점의 진하기 범위 */
  alpha: [number, number];
  /** 무늬 점 하나의 크기(페이지 좌표) */
  dot: number;
  /** 가장자리 거칠기(페이지 좌표) */
  rough: number;
  /** 고른 굵기에 곱하는 값 */
  width: number;
  /** 새로 긋는 획의 굵기 배율. 같은 눈금이면 네 가지 연필이 같은 두께(약 1.3배)로 보이게 맞춘다. 써 둔 획은 바뀌지 않는다 */
  thick?: number;
}

export const TEXTURES: Record<Grain, Texture> = {
  plain: { holes: 0, alpha: [1, 1], dot: 1, rough: 0, width: 1, thick: 1.3 },
  // HB: 단단한 심. 가늘고 연한 회색빛이 고르게 나온다.
  hb: { holes: 0, alpha: [0.34, 0.76], dot: 1.2, rough: 0.1, width: 1, thick: 1.3 },
  // 4B: 무른 심. 굵고 진하며 가장자리가 부드럽게 번진다.
  soft: { holes: 0, alpha: [0.68, 1], dot: 1.3, rough: 0.35, width: 1.1, thick: 0.96 },
  // 색연필: 종이 올록볼록에 걸려 흰 틈이 잘게 남고, 긋는 방향으로 결이 생긴다. holes는 쓰지 않는다(paperAlpha)
  color: { holes: 0, alpha: [0.2, 1], dot: 1.15, rough: 0.9, width: 1.7, thick: 0.9 },
  // 수채화: 넓은 붓에 얼룩진 옅은 물감. 겹칠수록 진해진다.
  water: { holes: 0, alpha: [0.08, 1], dot: 2.5, rough: 2.2, width: 3.6 },
  // 크레파스: 결 무늬를 쓰지 않고 crayon.ts의 무늬로 그린다. 여기서는 굵기만 쓴다.
  crayon: { holes: 0, alpha: [1, 1], dot: 1, rough: 0, width: 3 },
};

/** 자글거림의 크기. 가는 연필일수록 결과 흔들림도 잘다. */
export const fineness = (size: number) => Math.max(0.12, Math.min(0.8, size / 10));

/** 글(획의 id)에서 늘 같은 수 하나 */
export function seedOf(text: string): number {
  let seed = 0;
  for (const letter of text) seed = (Math.imul(seed, 31) + letter.charCodeAt(0)) | 0;
  return Math.abs(seed) % 100000;
}

/** 획마다의 기분: 결의 크기와 가장자리 거칠기에 곱하는 값 */
export function strokeMood(seed: number) {
  const pick = (n: number, low: number, high: number) => low + noise(seed, 20 + n) * (high - low);
  return { scale: pick(1, 0.75, 1.7), rough: pick(3, 0.5, 2) };
}

/** 같은 입력이면 항상 같은 0~1 값. 다시 그려도 질감이 흔들리지 않는다. */
export function noise(x: number, y: number): number {
  let h = (Math.imul(Math.round(x * 4), 374761393) + Math.imul(Math.round(y * 4), 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** 종이 결: 몇 칸에 걸쳐 부드럽게 변하는 0~1 값. side칸마다 이어진다. */
export function tooth(x: number, y: number, cell = 2, side = 128): number {
  const [i, j] = [Math.floor(x / cell), Math.floor(y / cell)];
  const [u, v] = [x / cell - i, y / cell - j];
  const at = (a: number, b: number) => noise((a % (side / cell)) + 900, (b % (side / cell)) + 900);
  const top = at(i, j) * (1 - u) + at(i + 1, j) * u;
  const bottom = at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u;
  return top * (1 - v) + bottom * v;
}

/** 색연필이 종이에 묻는 진하기. 잔 알갱이와 몇 칸짜리 덩어리를 겹쳐, 낮은 자리는 흰 종이가 비친다. */
export function paperAlpha(x: number, y: number): number {
  const paper = noise(x, y) * 0.5 + tooth(x + 13, y + 7, 4) * 0.5;
  return paper < 0.37 ? 0 : Math.min(1, TEXTURES.color.alpha[0] + (paper - 0.37) * 1.7);
}

const tiles = new Map<string, HTMLCanvasElement>();

/** 만년필 잉크의 농담: 넓게 번지는 진하고 옅은 자리. 가장 진한 곳이 고른 색 그대로다 */
export function inkFill(context: CanvasRenderingContext2D, color: string, seed: number): CanvasPattern | string {
  const key = `ink ${color}`;
  let canvas = tiles.get(key);
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const paint = canvas.getContext('2d')!;
    paint.fillStyle = color;
    for (let y = 0; y < 128; y++) {
      for (let x = 0; x < 128; x++) {
        const pool = (tooth(x, y, 32) * 0.85 + tooth(x + 29, y + 53, 8) * 0.15 - 0.5) * 1.8 + 0.5;
        paint.globalAlpha = 0.8 + 0.2 * Math.max(0, Math.min(1, pool));
        paint.fillRect(x, y, 1, 1);
      }
    }
    tiles.set(key, canvas);
  }
  const pattern = context.createPattern(canvas, 'repeat');
  if (!pattern) return color;
  // 획마다 다른 자리의 얼룩을 쓴다.
  pattern.setTransform(new DOMMatrix().translate(noise(seed, 3) * 128, noise(seed, 9) * 128));
  return pattern;
}

function tile(grain: Grain, color: string): HTMLCanvasElement {
  const key = `${grain} ${color}`;
  let canvas = tiles.get(key);
  if (canvas) return canvas;

  const { holes, alpha } = TEXTURES[grain];
  canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d')!;
  context.fillStyle = color;
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) {
      if (noise(x, y) < holes) continue;
      // 수채화의 진하기는 점이 아니라 넓은 얼룩으로 변한다.
      // 큰 얼룩과 작은 얼룩을 겹치고 대비를 높여, 물이 고인 자리와 마른 자리가 나뉘게 한다.
      const blot = (tooth(x, y, 32) * 0.65 + tooth(x + 41, y + 17, 8) * 0.35 - 0.5) * 1.9 + 0.5;
      const shade = grain === 'water' ? Math.max(0, Math.min(1, blot * 0.92 + noise(y + 500, x) * 0.08)) : noise(y + 500, x);
      context.globalAlpha = grain === 'color' ? paperAlpha(x, y) : alpha[0] + (alpha[1] - alpha[0]) * shade;
      context.fillRect(x, y, 1, 1);
    }
  }
  tiles.set(key, canvas);
  return canvas;
}

/** seed는 획마다 다른 수. 무늬를 그만큼 밀고 돌려, 덧쓰거나 이어 그려도 같은 결이 겹치지 않게 한다. */
export function grainFill(context: CanvasRenderingContext2D, grain: Grain, color: string, size: number, seed = 0): CanvasPattern | string {
  if (grain === 'plain' || grain === 'crayon') return color;
  const pattern = context.createPattern(tile(grain, color), 'repeat');
  if (!pattern) return color;
  const dot = TEXTURES[grain].dot * Math.max(0.5, fineness(size)) * (seed && grain !== 'water' ? strokeMood(seed).scale : 1);
  const [dx, dy] = seed ? [noise(seed, 3) * 128 * dot, noise(seed, 9) * 128 * dot] : [0, 0];
  pattern.setTransform(new DOMMatrix().translate(dx, dy).rotate((seed % 4) * 90).scale(dot));
  return pattern;
}
