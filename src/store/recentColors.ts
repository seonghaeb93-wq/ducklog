// 색 선택창에서 최근에 만든 색. 새것이 앞.
import { parseHex } from '../ink/color';

const STORAGE = 'diary.recentColors';
export const RECENT = 8;

export const recentColors = {
  load(): string[] {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(STORAGE) ?? '[]');
      if (Array.isArray(saved)) return saved.flatMap((one) => (typeof one === 'string' && parseHex(one)) || []).slice(0, RECENT);
    } catch (cause) {
      console.error('최근 색을 읽지 못했습니다.', cause);
    }
    return [];
  },
  add(color: string) {
    try {
      localStorage.setItem(STORAGE, JSON.stringify([color, ...recentColors.load().filter((one) => one !== color)].slice(0, RECENT)));
    } catch (cause) {
      console.error('최근 색을 저장하지 못했습니다.', cause);
    }
  },
};
