// 책의 장 번호. 0 = 표지, 1 = 1년 달력, 2~13 = 1~12월, 14~16 = 메모 장
import { monthKey } from './calendar/grid';

/** 12월 장 */
export const MONTH_END = 13;
/** 메모 장의 수. 펼친 두 면이 한 장이다 */
export const MEMOS = 3;
/** 맨 뒤의 장. 메모를 끄면 12월에서 끝난다 */
export const lastLeaf = (memo: boolean) => (memo ? MONTH_END + MEMOS : MONTH_END);
export const isMonthLeaf = (leaf: number) => leaf >= 2 && leaf <= MONTH_END;
/** 몇 번째 메모 장인지. 메모 장이 아니면 0 */
export const memoOf = (leaf: number) => Math.max(0, leaf - MONTH_END);
export const monthOf = (leaf: number) => leaf - 1;
export const leafOfMonth = (month: number) => month + 1;
export const leafName = (leaf: number) => (leaf === 0 ? '표지' : leaf === 1 ? '연간' : memoOf(leaf) ? `메모${memoOf(leaf)}` : `${monthOf(leaf)}월`);
export const leafHash = (year: number, leaf: number) =>
  leaf === 0 ? '#cover' : leaf === 1 ? '#year' : memoOf(leaf) ? `#memo-${memoOf(leaf)}` : `#${monthKey(year, monthOf(leaf))}`;

/** 주소에 장이 없으면 표지부터 */
export function leafFromHash(hash: string): number {
  if (hash === '#year') return 1;
  const memo = Number(hash.match(/^#memo-(\d)$/)?.[1] ?? 0);
  if (memo >= 1 && memo <= MEMOS) return MONTH_END + memo;
  const month = Number(hash.match(/^#\d{4}-(\d{2})$/)?.[1] ?? 0);
  return month >= 1 && month <= 12 ? leafOfMonth(month) : 0;
}
