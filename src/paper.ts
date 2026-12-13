// "종이 질감"·"다크" 속지: 도화지의 고운 결. 고운 높낮이를 만들고 왼쪽 위에서 비춘 그림자를 칠한다.
// 그림 파일 없이 그려서 이어 붙인다.
import { noise, tooth } from './ink/grain';

const SIDE = 256;
/** 크라프트지의 바탕색 */
export const KRAFT = '#dcc29b';
/** 밝은 종이, 어두운 종이, 크라프트지 */
export type Grainy = 'day' | 'night' | 'kraft';
const made = new Map<Grainy, HTMLCanvasElement>();

/** 크라프트지의 섬유: 짧고 가는 진한 올과 옅은 올, 드문 티 */
function fibers(context: CanvasRenderingContext2D) {
  context.lineCap = 'round';
  for (let i = 0; i < 520; i++) {
    const [x, y, turn, long] = [noise(i, 11) * SIDE, noise(i, 23) * SIDE, noise(i, 37) * Math.PI, 2 + noise(i, 41) * 7];
    context.strokeStyle = i % 4 ? 'rgba(92, 62, 30, 0.3)' : 'rgba(255, 240, 212, 0.45)';
    context.lineWidth = i % 37 ? 0.7 : 1.8;
    // 끝에 걸친 올은 반대쪽에도 그려 이어 붙인 자리가 보이지 않게 한다.
    for (const dx of [-SIDE, 0, SIDE]) {
      for (const dy of [-SIDE, 0, SIDE]) {
        context.beginPath();
        context.moveTo(x + dx, y + dy);
        context.lineTo(x + dx + Math.cos(turn) * long, y + dy + Math.sin(turn) * long);
        context.stroke();
      }
    }
  }
}

export function paperTile(kind: Grainy = 'day'): HTMLCanvasElement {
  const kept = made.get(kind);
  if (kept) return kept;
  const night = kind === 'night';
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIDE;
  const context = canvas.getContext('2d')!;
  const image = context.createImageData(SIDE, SIDE);

  // 종이의 높낮이. 큰 결 위에 잔 알갱이를 얹는다.
  const height = new Float32Array(SIDE * SIDE);
  for (let y = 0; y < SIDE; y++) {
    for (let x = 0; x < SIDE; x++) {
      height[y * SIDE + x] = tooth(x, y, 4, SIDE) * 0.2 + tooth(x, y, 2, SIDE) * 0.45 + noise(x, y) * 0.35;
    }
  }
  const at = (x: number, y: number) => height[((y + SIDE) % SIDE) * SIDE + ((x + SIDE) % SIDE)];

  for (let y = 0; y < SIDE; y++) {
    for (let x = 0; x < SIDE; x++) {
      // 빛을 받는 비탈은 밝고 반대쪽은 어둡다.
      const slope = at(x + 1, y + 1) - at(x - 1, y - 1);
      const shade = Math.min(1, Math.abs(slope) * 1.6);
      if (night) {
        // 어두운 종이: 그늘은 검게, 빛 받는 쪽은 아주 옅게.
        image.data.set([...(slope < 0 ? [0, 0, 0] : [255, 255, 255]), Math.round(shade * (slope < 0 ? 0.35 : 0.07) * 255)], (y * SIDE + x) * 4);
        continue;
      }
      const color = slope < 0 ? [110, 92, 64] : [255, 255, 255];
      // 바탕에는 미색을 아주 옅게 깐다. 크라프트지는 결이 매끈하고 올이 보이는 종이라 높낮이는 옅게만 준다.
      const kraft = kind === 'kraft';
      const tint = kraft ? 0 : 0.025;
      const strength = shade * (slope < 0 ? (kraft ? 0.07 : 0.11) : kraft ? 0.1 : 0.6);
      const alpha = tint + strength * (1 - tint);
      const mix = (part: number, i: number) => Math.round((part * strength * (1 - tint) + [232, 214, 172][i] * tint) / alpha);
      image.data.set([...color.map(mix), Math.round(alpha * 255)], (y * SIDE + x) * 4);
    }
  }
  context.putImageData(image, 0, 0);
  if (kind === 'kraft') fibers(context);
  made.set(kind, canvas);
  return canvas;
}
