// 필기를 더할 때 페이지를 처음부터 다시 그리지 않기 위한 판단. 획이 많으면 다시 그리기가 느려진다(특히 수채화).
import type { Item } from '../tools/types';

/** 앞서 그린 목록에 뒤로 붙기만 했으면 붙은 것들, 아니면 null(처음부터 다시 그려야 한다) */
export function appended(drawn: Item[], items: Item[]): Item[] | null {
  if (items.length <= drawn.length || drawn.some((item, i) => item !== items[i])) return null;
  const added = items.slice(drawn.length);
  // 형광펜은 글씨 아래에 깔려야 해서 위에 덧그릴 수 없다.
  return added.some((item) => item.type === 'stroke' && item.tool === 'highlighter') ? null : added;
}
