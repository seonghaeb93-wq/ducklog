export interface Hsv {
  h: number; // 0~360
  s: number; // 0~1
  v: number; // 0~1
}

/** "#abc", "abc", "#aabbcc" → "#aabbcc". 8자리는 뒤 두 자리가 진하기(투명도). 색 코드가 아니면 null */
export function parseHex(text: string): string | null {
  const body = text.trim().replace(/^#/, '').toLowerCase();
  if (/^[0-9a-f]{3}$/.test(body)) return `#${[...body].map((c) => c + c).join('')}`;
  if (/^[0-9a-f]{8}$/.test(body)) return `#${body.endsWith('ff') ? body.slice(0, 6) : body}`;
  return /^[0-9a-f]{6}$/.test(body) ? `#${body}` : null;
}

/** 진하기(0~1). 6자리 색은 1 */
export const alphaOf = (hex: string) => (hex.length === 9 ? parseInt(hex.slice(7), 16) / 255 : 1);

/** 펜 색: 진하기만큼 비치게 */
export const faded = (hex: string, strength: number) => (strength >= 1 ? hex : hex + Math.round(strength * 255).toString(16).padStart(2, '0'));

/** 속지·테마 색: 비칠 수 없으니 흰색을 섞어 연하게 */
export const tinted = (hex: string, strength: number) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) * strength + 255 * (1 - strength));
  return toHex(r, g, b);
};

export const toHex = (r: number, g: number, b: number) =>
  `#${[r, g, b].map((n) => Math.round(n).toString(16).padStart(2, '0')).join('')}`;

export function hsvToHex({ h, s, v }: Hsv): string {
  const channel = (n: number) => {
    const k = (n + h / 60) % 6;
    return 255 * v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1)));
  };
  return toHex(channel(5), channel(3), channel(1));
}

export function hexToHsv(hex: string): Hsv {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const range = max - Math.min(r, g, b);
  let h = 0;
  if (range) {
    if (max === r) h = ((g - b) / range + 6) % 6;
    else if (max === g) h = (b - r) / range + 2;
    else h = (r - g) / range + 4;
  }
  return { h: h * 60, s: max ? range / max : 0, v: max };
}

/*
 * 색 고리 가운데의 원: 채도(s)와 밝기(v)의 네모를 원으로 펴서 고른다.
 * 위가 흰색, 오른쪽이 원색, 아래와 왼쪽이 검정이다. x, y는 반지름을 1로 본 화면 좌표.
 */
const HALF = Math.SQRT1_2;

/** 원 위의 자리 → 채도·밝기. 원 밖은 가장 가까운 가장자리로 본다 */
export function fromDisc(x: number, y: number): { s: number; v: number } {
  const long = Math.max(1, Math.hypot(x, y));
  const [p, q] = [((x + y) / long) * HALF, ((y - x) / long) * HALF];
  const root = (n: number) => Math.sqrt(Math.max(0, n));
  const half = (a: number, b: number) => (root(2 + a * a - b * b + 2 * Math.SQRT2 * a) - root(2 + a * a - b * b - 2 * Math.SQRT2 * a)) / 2;
  const clamp = (n: number) => Math.max(0, Math.min(1, n));
  return { s: clamp((half(p, q) + 1) / 2), v: clamp(1 - (half(q, p) + 1) / 2) };
}

/** 채도·밝기 → 원 위의 자리 */
export function toDisc(s: number, v: number): [x: number, y: number] {
  const [a, b] = [2 * s - 1, 1 - 2 * v];
  const [p, q] = [a * Math.sqrt(1 - (b * b) / 2), b * Math.sqrt(1 - (a * a) / 2)];
  return [(p - q) * HALF, (p + q) * HALF];
}
