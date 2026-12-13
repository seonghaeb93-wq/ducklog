import { getStroke } from 'perfect-freehand';
import type { Item, Point, StrokeItem } from '../tools/types';
import { nibPoints } from './fountain';
import { inkFor } from './night';
import { TEXTURES, fineness, grainFill, noise, seedOf, strokeMood } from './grain';
import { LAYER_ALPHA, washLayers } from './wash';
import { crayonDabs, type Dab } from './crayon';

const paths = new WeakMap<StrokeItem, Path2D>();
/** 수채화의 겹겹 */
const washes = new WeakMap<StrokeItem, Path2D[]>();

/** 연필(HB·4B·색연필)은 획을 그을 때마다 굵기·진하기·가장자리가 조금씩 다르게 나온다 */
function moodOf(item: StrokeItem) {
  const grain = item.tool === 'pencil' ? (item.grain ?? 'hb') : null;
  return grain === 'hb' || grain === 'soft' || grain === 'color' ? strokeMood(seedOf(item.id)) : { scale: 1, alpha: 1, rough: 1, width: 1 };
}

/** 붓 자국의 테두리 점들 */
function outlineFor(item: StrokeItem): number[][] {
  const marker = item.tool === 'highlighter';
  const texture = item.tool === 'pencil' ? TEXTURES[item.grain ?? 'hb'] : null;
  const fountain = item.tool === 'pen';
  // 마우스로 쓴 것은 필압이 없어 속도로 흉내 낸다.
  const nib = fountain && !item.simulatePressure;
  const length = item.points.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - item.points[i - 1][0], p[1] - item.points[i - 1][1]) : 0), 0);
  // 점이나 아주 짧은 획까지 뾰족하게 만들면 사라진다.
  const taper = nib && length > item.size * 6;
  const level = item.nib ?? 'soft';
  // 짧은 획은 끝이 가늘어지는 길이도 줄인다.
  const tail = Math.min(item.size * 3, length * 0.35);
  const outline = getStroke(nib ? nibPoints(item.points, level) : item.points, {
    size: item.size * (texture?.width ?? 1) * (texture ? moodOf(item).width : 1),
    thinning: marker ? 0 : texture ? 0.4 : 1,
    // 만년필은 nibPoints가 정한 굵기를 그대로 쓴다.
    ...(nib && { easing: (width: number) => width }),
    ...(taper && { start: { taper: item.size * 1.5, cap: true }, end: { taper: tail, cap: true } }),
    smoothing: 0.5,
    streamline: texture ? 0.25 : 0.35,
    simulatePressure: item.simulatePressure,
    last: true,
  });

  return outline;
}

/** 손으로 쓴 획의 평균 굵기(테두리 넓이 ÷ 길이). 보정하면 이 굵기를 그대로 지킨다. */
export function meanWidth(item: StrokeItem): number {
  const outline = outlineFor(item);
  let area = 0;
  outline.forEach(([x, y], i) => {
    const [nx, ny] = outline[(i + 1) % outline.length];
    area += x * ny - nx * y;
  });
  const length = item.points.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - item.points[i - 1][0], p[1] - item.points[i - 1][1]) : 0), 0);
  return length ? Math.abs(area) / 2 / length : item.size;
}

/** 보정한 획의 굵기 배율. 거의 같으면 없는 것으로 */
export function weightFor(item: StrokeItem): number | undefined {
  const base = item.size * (item.tool === 'pencil' ? TEXTURES[item.grain ?? 'hb'].width : 1);
  const ratio = Math.max(0.35, Math.min(1.4, meanWidth(item) / base));
  return Math.abs(ratio - 1) < 0.08 ? undefined : Math.round(ratio * 100) / 100;
}

function washFor(item: StrokeItem): Path2D[] {
  const cached = washes.get(item);
  if (cached) return cached;
  // 곧게 보정한 도형은 선을 따라, 아니면 붓 자국 테두리를 따라 번진다.
  const width = item.size * TEXTURES.water.width * (item.shape ? (item.weight ?? 1) : 1);
  const outline = item.shape ? getStroke(item.points, { size: width, thinning: 0, last: true }) : outlineFor(item);
  const layers = washLayers(outline, width).map((ring) => {
    const path = new Path2D();
    ring.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
    path.closePath();
    return path;
  });
  washes.set(item, layers);
  return layers;
}

function pathFor(item: StrokeItem): Path2D {
  const cached = paths.get(item);
  if (cached) return cached;
  const texture = item.tool === 'pencil' ? TEXTURES[item.grain ?? 'hb'] : null;
  const fountain = item.tool === 'pen';
  const outline = outlineFor(item);

  // 연필은 가장자리를 조금씩 흔들어 거칠게 만든다.
  const rough = (texture?.rough ?? 0) * fineness(item.size) * (texture ? moodOf(item).rough : 1);
  const seed = rough ? seedOf(item.id) : 0;
  const path = new Path2D();
  outline.forEach(([x, y], i) => {
    // 만년필은 굵은 획의 테두리가 각지지 않게 곡선으로 잇는다.
    if (fountain && i) {
      const [nextX, nextY] = outline[(i + 1) % outline.length];
      path.quadraticCurveTo(x, y, (x + nextX) / 2, (y + nextY) / 2);
      return;
    }
    const px = rough ? x + (noise(x + seed, y) - 0.5) * rough * 2 : x;
    const py = rough ? y + (noise(y + seed, x) - 0.5) * rough * 2 : y;
    if (i) path.lineTo(px, py);
    else path.moveTo(px, py);
  });
  path.closePath();
  paths.set(item, path);
  return path;
}

/** 보정한 도형은 모서리가 뭉개지지 않게 곧은 선으로 긋는다 */
function strokeShape(context: CanvasRenderingContext2D, item: StrokeItem, color: string) {
  const grain = item.tool === 'pencil' ? (item.grain ?? 'hb') : null;
  const mood = moodOf(item);
  context.strokeStyle = grain ? grainFill(context, grain, color, item.size, seedOf(item.id)) : color;
  context.globalAlpha *= mood.alpha;
  context.lineWidth = item.size * (grain ? TEXTURES[grain].width * mood.width : 1) * (item.weight ?? 1);
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.beginPath();
  const points = grain ? roughen(item.points, TEXTURES[grain].rough * fineness(item.size) * mood.rough, seedOf(item.id)) : item.points;
  points.forEach(([x, y], i) => (i ? context.lineTo(x, y) : context.moveTo(x, y)));
  context.stroke();
}

/** 연필 도형은 곧은 선도 손그림처럼 살짝 자글거리게 한다 */
function roughen(points: Point[], rough: number, seed: number): Point[] {
  return points.flatMap((to, i) => {
    if (!i) return [to];
    const from = points[i - 1];
    const steps = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 4));
    return Array.from({ length: steps }, (_, k): Point => {
      const x = from[0] + ((to[0] - from[0]) * (k + 1)) / steps;
      const y = from[1] + ((to[1] - from[1]) * (k + 1)) / steps;
      return [x + (noise(x + seed, y) - 0.5) * rough * 2, y + (noise(y + seed, x) - 0.5) * rough * 2, to[2]];
    });
  });
}

const crayons = new WeakMap<StrokeItem, { cloud: Path2D; clumps: Dab[] }>();
const puffs = new Map<string, HTMLCanvasElement>();

/** 가운데에서 가장자리로 서서히 옅어지는 동그라미 하나 */
function puff(color: string): HTMLCanvasElement {
  let canvas = puffs.get(color);
  if (canvas) return canvas;
  canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d')!;
  context.fillStyle = color;
  context.fillRect(0, 0, 64, 64);
  const fade = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0.2, '#000');
  fade.addColorStop(1, '#0000');
  context.globalCompositeOperation = 'destination-in';
  context.fillStyle = fade;
  context.fillRect(0, 0, 64, 64);
  puffs.set(color, canvas);
  return canvas;
}

/** 크레파스: 덩어리를 합친 모양을 고르게 칠하고, 그 안에 뭉게뭉게한 얼룩을 더한다 */
function crayon(context: CanvasRenderingContext2D, item: StrokeItem, color: string) {
  let shape = crayons.get(item);
  if (!shape) {
    const width = item.size * TEXTURES.crayon.width * (item.shape ? (item.weight ?? 1) : 1);
    const [body, clumps] = crayonDabs(item.points, width, seedOf(item.id));
    const cloud = new Path2D();
    for (const [x, y, r] of body) {
      cloud.moveTo(x + r, y);
      cloud.arc(x, y, r, 0, Math.PI * 2);
    }
    shape = { cloud, clumps };
    crayons.set(item, shape);
  }
  context.save();
  context.fillStyle = color;
  context.globalAlpha = 0.72;
  context.fill(shape.cloud);
  context.clip(shape.cloud);
  context.globalAlpha = 0.5;
  const sprite = puff(color);
  for (const [x, y, r] of shape.clumps) context.drawImage(sprite, x - r, y - r, r * 2, r * 2);
  context.restore();
}

/** 수채화 한 번 칠하기 */
function wash(context: CanvasRenderingContext2D, item: StrokeItem, color: string) {
  context.globalAlpha = LAYER_ALPHA;
  context.fillStyle = grainFill(context, 'water', color, item.size);
  washFor(item).forEach((layer) => context.fill(layer));
}

/** 번짐 계산에 쓰는 작업용 캔버스. 처음 쓸 때 만든다. */
let scratchSet: Record<'stroke' | 'wet' | 'loose' | 'mask', HTMLCanvasElement> | null = null;
const scratchCanvases = () => (scratchSet ??= { stroke: document.createElement('canvas'), wet: document.createElement('canvas'), loose: document.createElement('canvas'), mask: document.createElement('canvas') });

/** 캔버스를 흐리게 만든다. 반씩 줄였다가 다시 키우는 방식이라 canvas filter가 없는 브라우저(사파리)에서도 된다. */
function soften(source: HTMLCanvasElement, into: HTMLCanvasElement, halvings: number) {
  into.width = source.width;
  into.height = source.height;
  const sizes = [[source.width, source.height]];
  for (let i = 0; i < halvings; i++) sizes.push([Math.max(1, Math.ceil(sizes[i][0] / 2)), Math.max(1, Math.ceil(sizes[i][1] / 2))]);
  let current: HTMLCanvasElement = source;
  const chain = sizes.slice(1).map(([w, h]) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d')!;
    g.imageSmoothingQuality = 'high';
    g.drawImage(current, 0, 0, w, h);
    current = c;
    return c;
  });
  // 다시 한 단계씩 키운다.
  for (let i = chain.length - 1; i >= 0; i--) {
    const [w, h] = sizes[i];
    const c = i === 0 ? into : document.createElement('canvas');
    if (i) [c.width, c.height] = [w, h];
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, c.width, c.height);
    g.imageSmoothingQuality = 'high';
    g.drawImage(current, 0, 0, w, h);
    current = c;
  }
  if (!chain.length) into.getContext('2d')!.drawImage(source, 0, 0);
}

/** 수채화 획이 차지하는 네모(페이지 좌표) */
function washBox(item: StrokeItem) {
  const reach = item.size * TEXTURES.water.width * 1.5;
  const xs = item.points.map((p) => p[0]);
  const ys = item.points.map((p) => p[1]);
  return { left: Math.min(...xs) - reach, top: Math.min(...ys) - reach, right: Math.max(...xs) + reach, bottom: Math.max(...ys) + reach };
}

/**
 * 이미 다른 색 물감이 칠해진 곳에 수채화를 올리면, 겹친 곳의 가장자리가 번지게 칠한다.
 * 물감이 없는 종이 위의 가장자리는 그대로 또렷하다.
 */
function washOver(context: CanvasRenderingContext2D, canvas: HTMLCanvasElement, scale: number, pad: number, item: StrokeItem, wet: StrokeItem[], night: boolean) {
  const scratch = scratchCanvases();
  const box = washBox(item);
  const width = item.size * TEXTURES.water.width * scale;
  // 흐림 정도: 붓 굵기에 맞춰 반씩 줄이는 횟수를 정한다.
  const halvings = Math.max(1, Math.min(5, Math.round(Math.log2(Math.max(2, width * 0.9)))));
  const margin = 2 ** halvings * 3;
  const x0 = Math.max(0, Math.floor((box.left + pad) * scale) - margin);
  const y0 = Math.max(0, Math.floor(box.top * scale) - margin);
  const x1 = Math.min(canvas.width, Math.ceil((box.right + pad) * scale) + margin);
  const y1 = Math.min(canvas.height, Math.ceil(box.bottom * scale) + margin);
  if (x1 <= x0 || y1 <= y0) return;
  const [w, h] = [x1 - x0, y1 - y0];

  const draw = (target: HTMLCanvasElement, strokes: StrokeItem[]) => {
    target.width = w;
    target.height = h;
    const g = target.getContext('2d')!;
    g.setTransform(scale, 0, 0, scale, pad * scale - x0, -y0);
    for (const stroke of strokes) wash(g, stroke, inkFor(stroke.color, night));
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    return g;
  };
  draw(scratch.stroke, [item]);
  const wetGraphics = draw(scratch.wet, wet);
  // 옅은 가장자리도 물감이 있는 곳으로 보도록 한 번 더 겹쳐 진하게 한다.
  wetGraphics.drawImage(scratch.wet, 0, 0);
  wetGraphics.drawImage(scratch.wet, 0, 0);
  soften(scratch.wet, scratch.mask, Math.max(1, halvings - 1));

  // 물감이 있는 곳은 번진 것을, 없는 곳은 또렷한 것을 쓴다.
  const sharp = scratch.stroke.getContext('2d')!;
  soften(scratch.stroke, scratch.loose, halvings);
  const loose = scratch.loose.getContext('2d')!;
  loose.globalCompositeOperation = 'destination-in';
  loose.drawImage(scratch.mask, 0, 0);
  loose.globalCompositeOperation = 'source-over';
  sharp.globalCompositeOperation = 'destination-out';
  sharp.drawImage(scratch.mask, 0, 0);
  sharp.globalCompositeOperation = 'source-over';

  context.save();
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.globalAlpha = 1;
  context.drawImage(scratch.stroke, x0, y0);
  context.drawImage(scratch.loose, x0, y0);
  context.restore();
}

/** pad는 왼쪽·오른쪽에 더 있는 여백. 좌표 0은 그만큼 안쪽이다. */
export function render(canvas: HTMLCanvasElement, items: Item[], logicalWidth: number, pad = 0, night = false) {
  const context = canvas.getContext('2d');
  if (!context) return;
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, canvas.width, canvas.height);
  const scale = canvas.width / (logicalWidth + pad * 2);
  context.setTransform(scale, 0, 0, scale, pad * scale, 0);

  /** 지금까지 칠한 수채화 */
  const laid: StrokeItem[] = [];
  // 형광펜을 먼저 칠해 글씨가 위에 오게 한다.
  for (const highlight of [true, false]) {
    context.globalAlpha = highlight ? 0.4 : 1;
    for (const item of items) {
      if (item.type !== 'stroke' || (item.tool === 'highlighter') !== highlight) continue;
      context.globalAlpha = highlight ? 0.4 : 1;
      const color = inkFor(item.color, night);
      if (item.tool === 'pencil' && item.grain === 'water') {
        // 겹친 다른 색 물감이 있으면 그 위에서는 가장자리가 번지게 올린다.
        const box = washBox(item);
        const under = laid.filter((other) => {
          if (other.color === item.color) return false;
          const around = washBox(other);
          return around.left < box.right && around.right > box.left && around.top < box.bottom && around.bottom > box.top;
        });
        laid.push(item);
        if (under.length) {
          washOver(context, canvas, scale, pad, item, under, night);
          context.globalAlpha = 1;
        } else wash(context, item, color);
        continue;
      }
      if (item.tool === 'pencil' && item.grain === 'crayon') {
        crayon(context, item, color);
        continue;
      }
      if (item.shape) {
        strokeShape(context, item, color);
        continue;
      }
      context.fillStyle = item.tool === 'pencil' ? grainFill(context, item.grain ?? 'hb', color, item.size, seedOf(item.id)) : color;
      const { alpha } = moodOf(item);
      context.globalAlpha *= alpha;
      context.fill(pathFor(item));
      // 4B는 테두리에 옅은 번짐을 한 겹 둘러 무른 심처럼 보이게 한다.
      if (item.tool === 'pencil' && item.grain === 'soft') {
        context.globalAlpha = 0.28 * alpha;
        context.strokeStyle = context.fillStyle;
        context.lineWidth = item.size * 0.25;
        context.lineJoin = 'round';
        context.stroke(pathFor(item));
        context.globalAlpha = 1;
      }
    }
  }
  context.globalAlpha = 1;
}
