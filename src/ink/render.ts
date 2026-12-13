import { getStroke } from 'perfect-freehand';
import type { Item, Point, StrokeItem } from '../tools/types';
import { nibPoints } from './fountain';
import { inkFor } from './night';
import { appended, sameStrokes } from './redraw';
import { TEXTURES, fineness, grainFill, inkFill, noise, seedOf, strokeMood } from './grain';
import { LAYER_ALPHA, washLayers } from './wash';
import { CRAYON_DOT, crayonTile } from './crayon';

const paths = new WeakMap<StrokeItem, Path2D>();
/** 수채화의 겹겹 */
const washes = new WeakMap<StrokeItem, Path2D[]>();

/** 연필(HB·4B·색연필)은 획을 그을 때마다 결의 크기와 가장자리가 다르게 나온다. 색은 바꾸지 않는다 */
function moodOf(item: StrokeItem) {
  const grain = item.tool === 'pencil' ? (item.grain ?? 'hb') : null;
  return grain === 'hb' || grain === 'soft' || grain === 'color' ? strokeMood(seedOf(item.id)) : { scale: 1, rough: 1 };
}

const lengthOf = (item: StrokeItem) => item.points.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - item.points[i - 1][0], p[1] - item.points[i - 1][1]) : 0), 0);

/** 붓 자국의 테두리 점들 */
function outlineFor(item: StrokeItem): number[][] {
  const marker = item.tool === 'highlighter';
  const texture = item.tool === 'pencil' ? TEXTURES[item.grain ?? 'hb'] : null;
  const fountain = item.tool === 'pen';
  // 마우스로 쓴 것은 필압이 없어 속도로 흉내 낸다.
  const nib = fountain && !item.simulatePressure;
  const length = lengthOf(item);
  const level = item.nib ?? 'soft';
  // 끝이 가늘어지는 선: 처음은 둥글고 끝으로 갈수록 뾰족해진다.
  const fading = item.line === 'taper' && length > item.size * 3;
  const outline = getStroke(nib ? nibPoints(item.points, level) : item.points, {
    size: item.size * (texture?.width ?? 1),
    thinning: marker ? 0 : texture ? 0.4 : 1,
    // 만년필은 nibPoints가 정한 굵기를 그대로 쓴다.
    ...(nib && { easing: (width: number) => width }),
    ...(fading && { start: { cap: true }, end: { taper: length * 0.85, cap: true } }),
    smoothing: 0.5,
    // 클수록 선이 펜 끝에서 뒤처진다. 잔떨림은 설정의 손떨림 보정으로 잡는다.
    streamline: 0.1,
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
  const length = lengthOf(item);
  return length ? Math.abs(area) / 2 / length : item.size;
}

/** 보정한 획의 굵기 배율. 거의 같으면 없는 것으로 */
export function weightFor(item: StrokeItem): number | undefined {
  const base = item.size * (item.tool === 'pencil' ? TEXTURES[item.grain ?? 'hb'].width : 1);
  const ratio = Math.max(0.35, Math.min(1.4, meanWidth({ ...item, line: undefined }) / base));
  return Math.abs(ratio - 1) < 0.08 ? undefined : Math.round(ratio * 100) / 100;
}

function washFor(item: StrokeItem): Path2D[] {
  const cached = washes.get(item);
  if (cached) return cached;
  // 곧게 보정한 도형은 선을 따라, 아니면 붓 자국 테두리를 따라 번진다.
  const width = item.size * TEXTURES.water.width * (item.shape ? (item.weight ?? 1) : 1);
  const outline = !item.shape ? outlineFor(item) : item.line === 'taper' ? taperOutline(item, width) : getStroke(item.points, { size: width, thinning: 0, last: true });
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
  const edge = rough ? outline.map(([x, y]) => [x + (noise(x + seed, y) - 0.5) * rough * 2, y + (noise(y + seed, x) - 0.5) * rough * 2]) : outline;
  // 테두리를 직선으로 이으면 확대했을 때 각져 보이므로 곡선으로 잇는다. 거칠게 그리는 결만 직선이다.
  const smooth = fountain || rough < 0.5;
  const path = new Path2D();
  edge.forEach(([x, y], i) => {
    if (!i) path.moveTo(x, y);
    else if (smooth) {
      const [nextX, nextY] = edge[(i + 1) % edge.length];
      path.quadraticCurveTo(x, y, (x + nextX) / 2, (y + nextY) / 2);
    } else path.lineTo(x, y);
  });
  path.closePath();
  paths.set(item, path);
  return path;
}

/** 끝이 가는 선의 테두리. 보정한 도형은 꼭짓점뿐이라 사이를 채워야 모서리가 남는다 */
function taperOutline(item: StrokeItem, width: number) {
  const points = item.shape ? roughen(item.points, 0, 0) : item.points;
  return getStroke(points, { size: width, thinning: 0, streamline: 0.1, start: { cap: true }, end: { taper: lengthOf(item) * 0.85, cap: true }, last: true });
}

/** 굵기가 변하는 선은 테두리를 만들어 그 안을 칠한다 */
function fillTaper(context: CanvasRenderingContext2D, item: StrokeItem, width: number) {
  context.beginPath();
  taperOutline(item, width).forEach(([x, y], i) => (i ? context.lineTo(x, y) : context.moveTo(x, y)));
  context.fill();
}

/** 보정한 도형은 모서리가 뭉개지지 않게 곧은 선으로 긋는다 */
function strokeShape(context: CanvasRenderingContext2D, item: StrokeItem, color: string) {
  const grain = item.tool === 'pencil' ? (item.grain ?? 'hb') : null;
  const mood = moodOf(item);
  context.strokeStyle = grain ? grainFill(context, grain, color, item.size, seedOf(item.id)) : color;
  context.lineWidth = item.size * (grain ? TEXTURES[grain].width : 1) * (item.weight ?? 1);
  context.lineCap = 'round';
  context.lineJoin = 'round';
  if (item.line === 'taper') {
    context.fillStyle = context.strokeStyle;
    fillTaper(context, item, context.lineWidth);
    return;
  }
  context.beginPath();
  const points = grain ? roughen(item.points, TEXTURES[grain].rough * fineness(item.size) * mood.rough, seedOf(item.id)) : item.points;
  points.forEach(([x, y], i) => (i ? context.lineTo(x, y) : context.moveTo(x, y)));
  context.stroke();
}

/** 파선과 점선: 지나간 자리를 따라 고른 굵기로 끊어 긋는다. 필압은 쓰지 않는다 */
function broken(context: CanvasRenderingContext2D, item: StrokeItem, color: string) {
  const grain = item.tool === 'pencil' ? (item.grain ?? 'hb') : null;
  const width = item.size * (grain ? TEXTURES[grain].width : 1);
  // 아주 가는 펜도 끊긴 것이 보이게 한다.
  const unit = Math.max(width, 2.5);
  context.save();
  context.setLineDash(item.line === 'dash' ? [unit * 2.4, unit * 1.6 + width] : [0.01, unit + width]);
  if (grain === 'crayon') crayon(context, item, color);
  else {
    context.strokeStyle = grain ? grainFill(context, grain, color, item.size, seedOf(item.id)) : color;
    if (grain === 'water') context.globalAlpha = 0.6;
    context.lineWidth = width;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.beginPath();
    const [first] = item.points;
    // 톡 찍기만 해도 점이 남게 한다.
    const points: Point[] = item.points.length > 1 ? item.points : [first, [first[0] + 0.1, first[1], first[2]]];
    points.forEach(([x, y], i) => (i ? context.lineTo(x, y) : context.moveTo(x, y)));
    context.stroke();
  }
  context.restore();
}

const isBroken = (item: StrokeItem) => item.line === 'dash' || item.line === 'dot';

/** 잉크가 고이는 자리: 처음과 끝, 그리고 펜이 머뭇거리거나 꺾인 곳 */
function pooling(points: Point[]): { at: Point; wet: number }[] {
  const [first] = points;
  const last = points[points.length - 1];
  const pools = [{ at: first, wet: 0.6 }];
  const reach = 4;
  let since = 0;
  for (let i = reach; i < points.length - reach; i++) {
    since += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    const [a, p, b] = [points[i - reach], points[i], points[i + reach]];
    const [ux, uy, vx, vy] = [p[0] - a[0], p[1] - a[1], b[0] - p[0], b[1] - p[1]];
    const long = Math.hypot(ux, uy) * Math.hypot(vx, vy);
    // 70도 넘게 꺾이면 고인다. 한 자리에 거듭 쌓이지 않게 간격을 둔다.
    if (long && (ux * vx + uy * vy) / long < 0.35 && since > 8) {
      pools.push({ at: p, wet: 0.4 });
      since = 0;
    }
  }
  if (points.length > 1) pools.push({ at: last, wet: 1 });
  return pools;
}

/** 만년필: 농담이 있는 잉크로 칠하고, 고인 자리를 더 진하게 올린다 */
function fountainInk(context: CanvasRenderingContext2D, item: StrokeItem, color: string) {
  const path = pathFor(item);
  context.save();
  context.fillStyle = inkFill(context, color, seedOf(item.id));
  context.fill(path);
  context.clip(path);
  context.fillStyle = color;
  for (const { at, wet } of pooling(item.points)) {
    // 겹쳐 칠해 가운데가 진하고 둘레는 옅게
    for (const reach of [1.5, 1, 0.6]) {
      context.globalAlpha = 0.42 * wet;
      context.beginPath();
      context.arc(at[0], at[1], item.size * reach, 0, Math.PI * 2);
      context.fill();
    }
  }
  context.restore();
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

/** 색연필의 결: 획 안쪽에 긋는 방향으로 가는 줄 몇 가닥을 한 번 더 칠한다. 색은 같은 결 무늬 그대로다. */
function fibers(context: CanvasRenderingContext2D, item: StrokeItem) {
  if (item.points.length < 2) return;
  const width = item.size * TEXTURES.color.width;
  const seed = seedOf(item.id);
  context.save();
  context.clip(pathFor(item));
  context.strokeStyle = context.fillStyle;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.lineWidth = width * 0.1;
  context.globalAlpha = 0.75;
  // 가닥은 짧게 끊어, 줄이 아니라 종이에 긁힌 결처럼 보이게 한다.
  [-0.34, -0.17, 0, 0.15, 0.31].forEach((offset, line) => {
    context.setLineDash([width * (0.9 + noise(seed, line) * 1.4), width * (0.5 + noise(line, seed) * 1.2)]);
    context.lineDashOffset = noise(seed + 7, line) * width * 5;
    context.beginPath();
    item.points.forEach(([x, y], i) => {
      const [ax, ay] = item.points[Math.max(0, i - 1)];
      const [bx, by] = item.points[Math.min(item.points.length - 1, i + 1)];
      const long = Math.hypot(bx - ax, by - ay) || 1;
      // 진행 방향에 직각으로 비켜 놓고, 가닥이 조금씩 흔들리게 한다.
      const shift = width * (offset + (noise(seed + line, Math.floor(i / 5)) - 0.5) * 0.14);
      const [px, py] = [x - ((by - ay) / long) * shift, y + ((bx - ax) / long) * shift];
      if (i) context.lineTo(px, py);
      else context.moveTo(px, py);
    });
    context.stroke();
  });
  context.restore();
}

const crayons = new WeakMap<StrokeItem, Path2D>();

/** 크레파스: 가장자리에 알갱이를 흩뿌리고, 그 안을 결 있는 진한 색으로 채운다 */
function crayon(context: CanvasRenderingContext2D, item: StrokeItem, color: string) {
  const width = item.size * TEXTURES.crayon.width * (item.shape && !isBroken(item) ? (item.weight ?? 1) : 1);
  const seed = seedOf(item.id);
  let path = crayons.get(item);
  if (!path) {
    // 테두리가 자로 그은 듯하지 않게 선을 잘게 흔든다.
    const points = roughen(item.points.length > 1 ? item.points : [item.points[0], [item.points[0][0] + 0.1, item.points[0][1], item.points[0][2]]], width * 0.06, seed);
    path = new Path2D();
    points.forEach(([x, y], i) => (i ? path!.lineTo(x, y) : path!.moveTo(x, y)));
    crayons.set(item, path);
  }
  context.save();
  context.lineCap = 'round';
  context.lineJoin = 'round';
  for (const edge of [true, false]) {
    const pattern = context.createPattern(crayonTile(color, edge), 'repeat');
    // 획마다, 겹마다 다른 자리의 결을 쓴다.
    pattern?.setTransform(new DOMMatrix().translate(noise(seed, edge ? 3 : 5) * 128, noise(seed, edge ? 7 : 9) * 128).rotate((seed % 4) * 90).scale(CRAYON_DOT));
    const thickness = width * (edge ? 1.18 : 0.92);
    if (item.line === 'taper') {
      context.fillStyle = pattern ?? color;
      fillTaper(context, item, thickness);
      continue;
    }
    context.strokeStyle = pattern ?? color;
    context.lineWidth = thickness;
    context.stroke(path);
  }
  context.restore();
}

/** 마른 수채화처럼 가장자리에 몰린 물감의 진하기 */
const RIM_ALPHA = 0.38;
let rimSet: Record<'mask' | 'inner', HTMLCanvasElement> | null = null;

/** 칠한 모양의 바깥 테두리만 한 번 더 진하게 올린다. 획이 스스로 겹친 안쪽에는 테두리가 생기지 않는다. */
function rim(context: CanvasRenderingContext2D, item: StrokeItem, color: string, shape: Path2D) {
  const matrix = context.getTransform();
  const box = washBox(item);
  const x0 = Math.max(0, Math.floor(box.left * matrix.a + matrix.e));
  const y0 = Math.max(0, Math.floor(box.top * matrix.d + matrix.f));
  const w = Math.min(context.canvas.width, Math.ceil(box.right * matrix.a + matrix.e)) - x0;
  const h = Math.min(context.canvas.height, Math.ceil(box.bottom * matrix.d + matrix.f)) - y0;
  if (w <= 0 || h <= 0) return;
  const { mask, inner } = (rimSet ??= { mask: document.createElement('canvas'), inner: document.createElement('canvas') });
  for (const canvas of [mask, inner]) [canvas.width, canvas.height] = [w, h];
  const paint = mask.getContext('2d')!;
  paint.setTransform(matrix.a, 0, 0, matrix.d, matrix.e - x0, matrix.f - y0);
  paint.fillStyle = color;
  paint.fill(shape);
  // 사방으로 조금 민 것과 겹치는 부분이 속이다. 속을 덜어 내면 테두리만 남는다.
  const depth = Math.max(1, Math.min(2.4, item.size * 0.3) * matrix.a);
  const core = inner.getContext('2d')!;
  core.drawImage(mask, 0, 0);
  core.globalCompositeOperation = 'destination-in';
  for (const [dx, dy] of [[depth, 0], [-depth, 0], [0, depth], [0, -depth]]) core.drawImage(mask, dx, dy);
  paint.setTransform(1, 0, 0, 1, 0, 0);
  paint.globalCompositeOperation = 'destination-out';
  paint.drawImage(inner, 0, 0);
  context.save();
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.globalAlpha = RIM_ALPHA;
  context.drawImage(mask, x0, y0);
  context.restore();
}

/** 수채화 한 번 칠하기: 옅게 겹겹이 칠하고, 마르면서 생기는 진한 테두리를 두른다 */
function wash(context: CanvasRenderingContext2D, item: StrokeItem, color: string) {
  const layers = washFor(item);
  context.globalAlpha = LAYER_ALPHA;
  // 얼룩은 획마다 다른 자리에서 시작한다.
  context.fillStyle = grainFill(context, 'water', color, item.size, seedOf(item.id));
  layers.forEach((layer) => context.fill(layer));
  if (layers.length) rim(context, item, color, layers[0]);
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

/** 캔버스마다 마지막으로 그린 것 */
const drawn = new WeakMap<HTMLCanvasElement, { key: string; items: Item[] }>();
/** 화면에서 벗어났다 오면 캔버스가 비어 있을 수 있어 처음부터 다시 그린다 */
let shown = 0;
globalThis.document?.addEventListener('visibilitychange', () => shown++);

/** pad는 왼쪽·오른쪽에 더 있는 여백. 좌표 0은 그만큼 안쪽이다. */
export function render(canvas: HTMLCanvasElement, items: Item[], logicalWidth: number, pad = 0, night = false) {
  const context = canvas.getContext('2d');
  if (!context) return;
  const key = `${canvas.width} ${canvas.height} ${logicalWidth} ${pad} ${night} ${shown}`;
  const last = drawn.get(canvas);
  // 테이프나 스티커를 긋고 끄는 동안에는 움직일 때마다 불리므로, 필기가 그대로면 손대지 않는다.
  if (last?.key === key && sameStrokes(last.items, items)) {
    drawn.set(canvas, { key, items });
    return;
  }
  // 획이 더해지기만 했으면 있는 그림 위에 새 획만 그린다.
  const added = last?.key === key ? appended(last.items, items) : null;
  drawn.set(canvas, { key, items });
  context.setTransform(1, 0, 0, 1, 0, 0);
  if (!added) context.clearRect(0, 0, canvas.width, canvas.height);
  const scale = canvas.width / (logicalWidth + pad * 2);
  context.setTransform(scale, 0, 0, scale, pad * scale, 0);

  /** 지금까지 칠한 수채화 */
  const laid: StrokeItem[] = added ? last!.items.filter((item): item is StrokeItem => item.type === 'stroke' && item.tool === 'pencil' && item.grain === 'water' && !isBroken(item)) : [];
  // 형광펜을 먼저 칠해 글씨가 위에 오게 한다.
  for (const highlight of [true, false]) {
    context.globalAlpha = highlight ? 0.4 : 1;
    for (const item of added ?? items) {
      if (item.type !== 'stroke' || (item.tool === 'highlighter') !== highlight) continue;
      context.globalAlpha = highlight ? 0.4 : 1;
      const color = inkFor(item.color, night);
      if (isBroken(item)) {
        broken(context, item, color);
        continue;
      }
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
      if (item.tool === 'pen') {
        fountainInk(context, item, color);
        continue;
      }
      context.fillStyle = item.tool === 'pencil' ? grainFill(context, item.grain ?? 'hb', color, item.size, seedOf(item.id)) : color;
      context.fill(pathFor(item));
      if (item.tool === 'pencil' && item.grain === 'color') fibers(context, item);
      // 4B는 테두리에 옅은 번짐을 한 겹 둘러 무른 심처럼 보이게 한다.
      if (item.tool === 'pencil' && item.grain === 'soft') {
        context.globalAlpha = 0.28;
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
