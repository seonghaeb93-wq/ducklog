// 펜의 저장한 색. 색 선택창과 도구 모음의 팔레트가 함께 본다.
import { parseHex } from '../ink/color';

const STORAGE = 'diary.customColors';
/** 저장할 수 있는 색의 수. 기본색 5칸과 합쳐 팔레트 다섯 줄 */
export const MOST_COLORS = 35;
const listeners = new Set<() => void>();

export const penColors = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
  /** 저장된 글 그대로. 바뀌었는지 비교하는 데 쓴다. */
  raw: () => localStorage.getItem(STORAGE) ?? '[]',
  most: MOST_COLORS,
  /** 저장한 순서대로 */
  load(): string[] {
    try {
      const saved: unknown = JSON.parse(penColors.raw());
      if (Array.isArray(saved)) return saved.flatMap((one) => (typeof one === 'string' && parseHex(one)) || []).slice(0, MOST_COLORS);
    } catch (cause) {
      console.error('저장한 색을 읽지 못했습니다.', cause);
    }
    return [];
  },
  save(next: string[]) {
    try {
      localStorage.setItem(STORAGE, JSON.stringify(next));
    } catch (cause) {
      console.error('색을 저장하지 못했습니다.', cause);
    }
    listeners.forEach((listener) => listener());
  },
};
