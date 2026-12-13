// 둥글고 살짝 기운 글씨. 끝이 둥근 선으로 직접 그려서, 기기에 그런 글씨체가 없어도 같게 보인다.

/** 글자마다 [폭, 길]이고 높이는 14 */
const GLYPHS: Record<string, [number, string]> = {
  S: [10, 'M9 3C7.5 .3 1 .2 1 3.800C1 7.400 9 6.600 9 10.600C9 14.800 2 14.800 .8 11.8'],
  T: [10, 'M.5 1H9.5M5 1V14'],
  I: [2, 'M1 1V14'],
  C: [10, 'M9.5 3.5C8 .2 .8 -.2 .8 7.500C.8 15.200 8 14.800 9.500 11.5'],
  K: [9.5, 'M1 1V14M8.500 1L1.500 8.200M4 6.200L9 14'],
  E: [8.5, 'M8 1H4Q1 1 1 4V11Q1 14 4 14H8M1 7.500H7'],
  D: [9.5, 'M1 1V14H4C10 14 10 1 4 1Z'],
  A: [10, 'M1 14L5 1L9 14M2.6 9H7.4'],
  Y: [10, 'M1 1L5 7.5L9 1M5 7.5V14'],
  X: [10, 'M1 1L9 14M9 1L1 14'],
  H: [10, 'M1 1V14M9 1V14M1 7.5H9'],
  N: [10, 'M1 14V1L9 14V1'],
  G: [10, 'M9.5 3.5C8 .2 .8 -.2 .8 7.5C.8 15.2 9.2 15 9.2 9.5V8.5H5.5'],
  R: [9.5, 'M1 14V1H5C10.500 1 10.500 8 5 8H1M5.500 8L9 14'],
  '0': [10, 'M5 1C2.2 1 1 4 1 7.5S2.2 14 5 14S9 11 9 7.5S7.8 1 5 1Z'],
  '1': [7, 'M1.2 3.8L5 1V14'],
  '2': [10, 'M1.2 4.2C1.4 0 8.8 -.2 8.8 4.2C8.8 7.2 4 10.2 1.2 14H9'],
  '3': [10, 'M1.5 2.8C3.5 0 8.8 .5 8.8 4C8.8 6.5 6.5 7.2 4 7.2C6.8 7.2 9.2 8 9.2 10.8C9.2 14.8 3 15 1 12'],
  '4': [10, 'M7 14V1L1 10H9.5'],
  '5': [10, 'M8.5 1H2.5L1.8 7C3 6 9.2 5.5 9.2 10.2C9.2 14.8 3 15 1 12.2'],
  '6': [10, 'M8 1.5C4 .5 1 4 1 9C1 12 2.8 14 5.2 14S9 12.3 9 10S7.4 6 5 6S1.4 7.8 1 9.5'],
  '7': [10, 'M1 1H9L3.5 14'],
  '8': [10, 'M5 1C2.8 1 1.5 2.2 1.5 4S3 7.2 5 7.2S8.5 5.8 8.5 4S7.2 1 5 1ZM5 7.2C2.5 7.2 1 8.6 1 10.6S2.8 14 5 14S9 12.6 9 10.6S7.5 7.2 5 7.2Z'],
  '9': [10, 'M9 5.5C8.6 7.5 7 9 5 9S1 7.2 1 5S2.8 1 5 1S9 3 9 6C9 11 6 14.5 2 13.2'],
};
const GAP = 3.4;

interface Props {
  text: string;
  /** 가운데 x와 위쪽 y */
  x: number;
  y: number;
  height: number;
  color: string;
  /** 기울기(도) */
  slant?: number;
}

export function RoundWord({ text, x, y, height, color, slant = 11 }: Props) {
  let at = 0;
  const letters = [...text].flatMap((letter, i) => {
    // 글자 그림이 없는 글자는 건너뛴다.
    if (!GLYPHS[letter]) return [];
    const [width, path] = GLYPHS[letter];
    const left = at;
    at += width + GAP;
    return [<path key={i} d={path} transform={`translate(${left} 0)`} />];
  });
  const scale = height / 14;
  // 기울인 만큼 왼쪽으로 밀리므로 조금 오른쪽에서 시작한다.
  return (
    <g transform={`translate(${x - ((at - GAP) / 2 - slant * 0.14) * scale} ${y}) scale(${scale}) skewX(${-slant})`} fill="none" stroke={color} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
      {letters}
    </g>
  );
}
