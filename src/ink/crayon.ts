// 크레파스: 실제 크레파스 그림처럼, 진하게 꽉 찬 색에 종이 결의 잔 흰 틈이 있고 가장자리는 알갱이가 흩어진다.
// 결 무늬는 획마다 다른 자리에서 시작해서, 덧칠하면 틈이 메워지고 이어 그려도 같은 무늬가 되풀이되지 않는다.
import { noise, tooth } from './grain';

/** 결 무늬의 점 하나가 칠해지는 진하기. edge는 가장자리에 흩어지는 알갱이 */
export function crayonInk(x: number, y: number, edge: boolean): number {
  // 종이의 오목한 자리(몇 점 크기의 얼룩)에는 왁스가 묻지 않는다.
  const paper = tooth(x, y, 2) * 0.62 + noise(x + 311, y + 97) * 0.38;
  if (edge) return paper > 0.6 ? 1 : 0;
  return paper < 0.27 ? 0 : paper < 0.36 ? 0.55 : 1;
}

/** 결 무늬 점 하나의 크기(페이지 좌표) */
export const CRAYON_DOT = 0.9;

const tiles = new Map<string, HTMLCanvasElement>();

export function crayonTile(color: string, edge: boolean): HTMLCanvasElement {
  const key = `${color} ${edge}`;
  let canvas = tiles.get(key);
  if (canvas) return canvas;
  canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d')!;
  context.fillStyle = color;
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) {
      const ink = crayonInk(x, y, edge);
      if (!ink) continue;
      context.globalAlpha = ink;
      context.fillRect(x, y, 1, 1);
    }
  }
  tiles.set(key, canvas);
  return canvas;
}
