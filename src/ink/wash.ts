// 수채화: 붓 자국의 테두리를 조금씩 다르게 여러 번 흐트러뜨려, 아주 옅게 겹쳐 칠한다.
// (Tyler Hobbs가 정리한 다각형 변형 방식) 겹친 곳은 진하고 가장자리는 물이 번진 듯 옅어진다.
import { noise } from './grain';

export type Ring = number[][];

/** 겹쳐 칠하는 횟수와 한 겹의 진하기 */
export const LAYERS = 9;
export const LAYER_ALPHA = 0.1;

/** 점 사이가 spacing쯤 되게 테두리를 고르게 다시 찍는다 */
function resample(ring: Ring, spacing: number): Ring {
  const out: Ring = [ring[0]];
  let left = spacing;
  for (let i = 1; i <= ring.length; i++) {
    let [x, y] = ring[i - 1];
    const [nx, ny] = ring[i % ring.length];
    let length = Math.hypot(nx - x, ny - y);
    while (length >= left) {
      const t = left / length;
      [x, y] = [x + (nx - x) * t, y + (ny - y) * t];
      out.push([x, y]);
      length -= left;
      left = spacing;
    }
    left -= length;
  }
  return out;
}

/** 변마다 가운데 점을 하나 넣고 변에 수직으로 밀어낸다 */
function deform(ring: Ring, amount: number, seed: number): Ring {
  return ring.flatMap(([x, y], i) => {
    const [nx, ny] = ring[(i + 1) % ring.length];
    const [dx, dy] = [nx - x, ny - y];
    // 두 번 뽑아 더해, 작은 흔들림이 많고 큰 흔들림은 드물게 한다.
    const push = (noise(i + seed * 131, seed) + noise(seed, i + seed * 57) - 1) * amount;
    return [
      [x, y],
      [(x + nx) / 2 - dy * push, (y + ny) / 2 + dx * push],
    ];
  });
}

/** 테두리 하나에서 겹겹의 모양을 만든다. 같은 입력이면 늘 같은 결과다. */
export function washLayers(outline: Ring, width: number): Ring[] {
  if (outline.length < 3) return [];
  const base = deform(resample(outline, Math.max(4, width * 0.55)), 0.5, 1);
  return Array.from({ length: LAYERS }, (_, layer) => deform(deform(deform(base, 0.55, layer * 2 + 3), 0.45, layer * 2 + 4), 0.35, layer * 3 + 40));
}
