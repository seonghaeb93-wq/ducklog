// 맨 뒤의 메모 장. 왼쪽과 오른쪽 면을 합쳐 한 장이다.
import { PAGE } from '../calendar/grid';
import type { Prefs } from '../store/backupFormat';
import type { Theme } from '../themes';

const TOP = 120;
/** 줄 간격. 속지 모양이 달라도 같은 자리를 써서 글씨가 어긋나지 않는다. */
const GAP = 39;
const ROWS = Array.from({ length: 22 }, (_, i) => TOP + i * GAP);
/** 왼쪽 면과 오른쪽 면의 시작. 가운데 접힌 곳은 비운다 */
const SIDES = [40, 835];
const WIDTH = PAGE.width / 2 - 75;

export function MemoBackground({ theme, paper, number }: { theme: Theme; paper: Prefs['paper']; number: number }) {
  const columns = Array.from({ length: 20 }, (_, i) => i * (WIDTH / 19));
  return (
    <g>
      <text x={40} y={70} fontSize={48} fontWeight={800} fill={theme.accent}>
        MEMO. 0{number}
      </text>
      {SIDES.map((left) => (
        <g key={left} transform={`translate(${left} 0)`}>
          {(paper === 'lined' || paper === 'grid') && ROWS.map((y) => <line key={y} x1={0} x2={WIDTH} y1={y} y2={y} stroke={theme.line} />)}
          {paper === 'grid' && columns.map((x) => <line key={x} x1={x} x2={x} y1={ROWS[0]} y2={ROWS[ROWS.length - 1]} stroke={theme.line} />)}
          {paper === 'dot' && ROWS.map((y) => columns.map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r={1.6} fill={theme.subtext} />))}
        </g>
      ))}
    </g>
  );
}
