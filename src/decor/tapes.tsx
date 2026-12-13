// 마스킹 테이프 무늬. 모두 직접 만든 SVG 패턴이다.
import type { ReactNode } from 'react';
import { assets } from '../store/assets';

export interface TapeStyle {
  id: string;
  name: string;
  base: string;
  /** 무늬 한 칸의 크기(페이지 좌표) */
  tile: number;
  /** 가로가 세로보다 긴 무늬의 가로 길이 */
  wide?: number;
  motif?: ReactNode;
  /** 내 그림으로 만든 테이프 */
  image?: string;
}

const white = '#ffffff';

const plaid = (color: string) => (
  <>
    <rect width={8} height={22} fill={color} fillOpacity={0.45} />
    <rect width={22} height={8} fill={color} fillOpacity={0.45} />
    <path d="M15 0v22M0 15h22" stroke={color} strokeWidth={1.2} />
  </>
);
const blossom = (x: number, y: number, r: number, color: string) => (
  <>
    {[0, 72, 144, 216, 288].map((deg) => (
      <circle key={deg} cx={x + r * Math.cos((deg * Math.PI) / 180)} cy={y + r * Math.sin((deg * Math.PI) / 180)} r={r * 0.8} fill={color} />
    ))}
    <circle cx={x} cy={y} r={r * 0.6} fill="#f3d37a" />
  </>
);
const words = (value: string, color: string) => (
  <text x={4} y={15} fontSize={9} fontWeight={700} fill={color}>
    {value}
  </text>
);

export const TAPES: TapeStyle[] = [
  { id: 'sky', name: '하늘', base: '#a8dcf5', tile: 16 },
  { id: 'blush', name: '분홍', base: '#ffc4d3', tile: 16 },
  { id: 'butter', name: '버터', base: '#ffe58f', tile: 16 },
  { id: 'kraft', name: '크라프트', base: '#c9a57a', tile: 12, motif: <path d="M0 3h5M6 9h5" stroke="#a9845a" strokeWidth={1} /> },
  { id: 'stripe', name: '줄무늬', base: '#fdf6e8', tile: 14, motif: <path d="M-2 16L16-2M5 23L23 5M-9 9L9-9" stroke="#f29b9b" strokeWidth={4.5} /> },
  { id: 'dot', name: '물방울', base: '#9fd8c4', tile: 16, motif: <><circle cx={4} cy={4} r={3} fill={white} /><circle cx={12} cy={12} r={3} fill={white} /></> },
  { id: 'gingham', name: '체크', base: '#ffffff', tile: 18, motif: <><rect width={9} height={18} fill="#7ec8ff" fillOpacity={0.5} /><rect width={18} height={9} fill="#7ec8ff" fillOpacity={0.5} /></> },
  { id: 'grid', name: '모눈', base: '#fffdf2', tile: 12, motif: <path d="M12 0H0V12" fill="none" stroke="#b7c9dd" strokeWidth={1.4} /> },
  { id: 'flower', name: '꽃', base: '#e5d6f7', tile: 26, motif: <><path d="M13 5a4 4 0 1 1 0 8a4 4 0 1 1 0-8M5 13a4 4 0 1 1 8 0a4 4 0 1 1-8 0M13 13a4 4 0 1 1 8 0a4 4 0 1 1-8 0M13 13a4 4 0 1 1 0 8a4 4 0 1 1 0-8" fill={white} /><circle cx={13} cy={13} r={3} fill="#ffcf4d" /></> },
  { id: 'heart', name: '하트', base: '#fff0f3', tile: 22, motif: <path d="M11 17C3 12 4 6 7.5 6q2.5 0 3.5 3q1-3 3.5-3C18 6 19 12 11 17Z" fill="#ff8fa8" /> },
  { id: 'star', name: '별', base: '#31456e', tile: 24, motif: <path d="M12 5l2 5h5l-4 3.5l1.5 5.5l-4.5-3.2l-4.5 3.2L9 13.5L5 10h5Z" fill="#ffe58f" /> },
  { id: 'lace', name: '레이스', base: '#ffffff', tile: 14, motif: <><circle cx={7} cy={0} r={5} fill="none" stroke="#d9cdbd" strokeWidth={1.5} /><circle cx={7} cy={14} r={5} fill="none" stroke="#d9cdbd" strokeWidth={1.5} /><circle cx={7} cy={7} r={1.6} fill="#d9cdbd" /></> },
  { id: 'vintage', name: '빈티지 꽃', base: '#efe3c8', tile: 34, motif: <>{blossom(9, 10, 3.4, '#b76e68')}{blossom(26, 25, 3, '#8c9a76')}<path d="M14 14q6 2 7 8" stroke="#8c9a76" fill="none" /></> },
  { id: 'rose', name: '장미', base: '#f7d9d9', tile: 34, motif: <>{blossom(10, 12, 4, '#d9707c')}{blossom(27, 27, 4, '#e8949c')}</> },
  { id: 'plaid-red', name: '빨강 체크', base: '#fbf1e6', tile: 22, motif: plaid('#b8403f') },
  { id: 'plaid-navy', name: '남색 체크', base: '#eef0f4', tile: 22, motif: plaid('#3d5278') },
  { id: 'plaid-green', name: '초록 체크', base: '#f3f4e6', tile: 22, motif: plaid('#68804f') },
  { id: 'plaid-brown', name: '갈색 체크', base: '#e9dcc6', tile: 22, motif: plaid('#8a6242') },
  { id: 'lace-brown', name: '갈색 레이스', base: '#cbb08c', tile: 14, motif: <><circle cx={7} cy={0} r={4} fill="#f6efe2" /><circle cx={7} cy={14} r={4} fill="#f6efe2" /><circle cx={7} cy={7} r={2} fill="#f6efe2" /></> },
  { id: 'news', name: '신문', base: '#e9e2d0', tile: 38, motif: <path d="M2 5h22M27 5h9M2 11h30M2 17h16M21 17h15M2 23h26M2 29h12M17 29h19" stroke="#8d857a" strokeWidth={1.6} /> },
  { id: 'post', name: '우표', base: '#d8c9a8', tile: 34, motif: <><rect x={4} y={5} width={26} height={24} fill="#f6efe0" stroke="#9c7f52" strokeDasharray="2 2" /><path d="M7 26l7-11l6 8l3-4l5 7Z" fill="#7d9a8a" /><circle cx={23} cy={12} r={3} fill="#e8b14e" /></> },
  { id: 'today', name: '오늘 글자', base: '#fff3c9', tile: 24, wide: 58, motif: words('TODAY ♥', '#c98a2e') },
  { id: 'memory', name: '추억 글자', base: '#e9dfd3', tile: 24, wide: 58, motif: words('memories', '#7d6652') },
  { id: 'cherry', name: '체리', base: '#fdf6e8', tile: 28, motif: <><path d="M9 17q1-9 9-12M20 18q-1-8-2-13" stroke="#5f8f46" fill="none" /><circle cx={9} cy={19} r={4} fill="#d92c45" /><circle cx={20} cy={21} r={4} fill="#c7203a" /></> },
  { id: 'bow', name: '리본', base: '#ffe3ea', tile: 28, motif: <path d="M14 16C8 9 3 12 5 17s7 5 9-1c2 6 7 6 9 1s-3-8-9-1ZM13 18l-4 9M15 18l4 9" fill="#e8788f" stroke="#e8788f" /> },
  { id: 'cloud', name: '구름', base: '#b7dcf5', tile: 34, motif: <path d="M8 22a5 5 0 0 1 1-10a7 7 0 0 1 13-1a5.5 5.5 0 0 1 2 11Z" fill={white} transform="translate(0 3)" /> },
  { id: 'black-dot', name: '검정 땡땡이', base: '#3a3734', tile: 14, motif: <><circle cx={3} cy={3} r={2} fill={white} /><circle cx={10} cy={10} r={2} fill={white} /></> },
  { id: 'wave', name: '물결', base: '#d9f0ea', tile: 20, motif: <path d="M0 6q5-6 10 0t10 0M0 16q5-6 10 0t10 0" fill="none" stroke="#5fb3a0" strokeWidth={2} /> },
  { id: 'rainbow', name: '무지개', base: '#ffb3b3', tile: 20, motif: <><rect x={4} width={4} height={40} fill="#ffd59e" /><rect x={8} width={4} height={40} fill="#fff0a8" /><rect x={12} width={4} height={40} fill="#c3ecb2" /><rect x={16} width={4} height={40} fill="#b8dcf8" /></> },
  { id: 'confetti', name: '색종이', base: '#ffffff', tile: 30, motif: <><rect x={3} y={5} width={6} height={3} fill="#ff8fa8" transform="rotate(30 6 6)" /><circle cx={19} cy={8} r={2.4} fill="#7ec8ff" /><rect x={10} y={19} width={3} height={7} fill="#ffcf4d" transform="rotate(-35 12 22)" /><circle cx={25} cy={23} r={2.4} fill="#8fd18f" /></> },
];

export function tapeStyle(id: string): TapeStyle {
  const own = assets.get(id);
  if (own) return { id, name: '내 테이프', base: '#ffffff', tile: 34, wide: 34 * assets.ratio(id), image: own.data };
  return TAPES.find((tape) => tape.id === id) ?? TAPES[0];
}

/** 테이프의 폭과 길이에 무늬를 몇 번, 얼마나 늘여 넣을지 */
function fitTiles(tape: TapeStyle, fit: { width: number; length: number }) {
  const wide = tape.wide ?? tape.tile;
  const rows = Math.max(1, Math.floor(fit.width / tape.tile + 0.25));
  const down = fit.width / (rows * tape.tile);
  const columns = Math.max(1, Math.round(fit.length / (wide * down)));
  const along = fit.length > 0 ? fit.length / (columns * wide) : down;
  return { wide, rows, columns, along, down };
}

/** 무늬 한 칸 */
function Tile({ tape }: { tape: TapeStyle }) {
  const wide = tape.wide ?? tape.tile;
  return tape.image ? <image href={tape.image} width={wide} height={tape.tile} preserveAspectRatio="xMidYMid meet" /> : <>{tape.motif}</>;
}

/**
 * 무늬를 <pattern> 없이 한 칸씩 그린다(애플 기기).
 * 사파리는 pattern을 처음 그린 크기의 그림으로 저장해 두고 써서, 확대하면 흐려진다.
 * 좌표는 TapePattern의 fit과 같다.
 */
export function TapeTiles({ tape, fit }: { tape: TapeStyle; fit: { width: number; length: number } }) {
  const { wide, rows, columns, along, down } = fitTiles(tape, fit);
  return (
    <g transform={`translate(0 ${-fit.width / 2}) scale(${along} ${down})`}>
      <rect width={columns * wide} height={rows * tape.tile} fill={tape.base} />
      {(tape.image || tape.motif) &&
        Array.from({ length: rows * columns }, (_, i) => (
          // 안쪽 svg는 pattern처럼 칸 밖으로 나간 무늬를 잘라 낸다.
          <svg key={i} x={(i % columns) * wide} y={Math.floor(i / columns) * tape.tile} width={wide} height={tape.tile} overflow="hidden">
            <Tile tape={tape} />
          </svg>
        ))}
    </g>
  );
}

/**
 * fit을 주면 무늬를 테이프 좌표(길이 방향 x, 폭 가운데 y=0)에 맞춘다.
 * 폭과 길이에 무늬가 딱 정수 번 들어가게 늘이거나 줄여서 그림과 글자가 잘리지 않는다.
 */
export function TapePattern({ id, tape, fit }: { id: string; tape: TapeStyle; fit?: { width: number; length: number } }) {
  const wide = tape.wide ?? tape.tile;
  let transform: string | undefined;
  if (fit) {
    const { along, down } = fitTiles(tape, fit);
    transform = `translate(0 ${-fit.width / 2}) scale(${along} ${down})`;
  }
  return (
    <pattern id={id} width={wide} height={tape.tile} patternUnits="userSpaceOnUse" patternTransform={transform}>
      <rect width={wide} height={tape.tile} fill={tape.base} />
      <Tile tape={tape} />
    </pattern>
  );
}
