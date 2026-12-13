// 왼쪽 판의 노트 칸: 한 줄에 두 칸, 줄 수는 가진 노트만큼. 어느 칸에 둘지는 마음대로다.
/** 빈 칸. 저장해 둔 순서에서도 자리를 지킨다 */
export const BLANK = '-';
export const COLUMNS = 2;
export const MOST_ROWS = 3;

/** 저장해 둔 자리대로 노트를 놓고, 자리가 없는 노트는 앞의 빈 칸부터 채운다 */
export function arrange(saved: string[], ids: string[]): string[] {
  const cells: string[] = Array(Math.ceil(ids.length / COLUMNS) * COLUMNS).fill(BLANK);
  const rest = ids.filter((id) => {
    const at = saved.indexOf(id);
    if (at < 0 || at >= cells.length) return true;
    cells[at] = id;
    return false;
  });
  for (const id of rest) cells[cells.indexOf(BLANK)] = id;
  return cells;
}

/** id를 to번째 칸으로 옮긴다. 거기 있던 것은 id가 있던 칸으로 간다 */
export function moveTo(cells: string[], id: string, to: number): string[] {
  const from = cells.indexOf(id);
  if (from < 0 || to < 0 || to >= cells.length) return cells;
  const next = [...cells];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}
