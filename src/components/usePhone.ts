// 휴대폰을 세로로 든 화면. 태블릿(세로 794px)과 마우스를 쓰는 노트북은 여기에 들지 않는다.
import { useSyncExternalStore } from 'react';

const PHONE = '(max-width: 600px) and (orientation: portrait) and (pointer: coarse)';

export const isPhone = () => window.matchMedia(PHONE).matches;

const subscribe = (changed: () => void) => {
  const query = window.matchMedia(PHONE);
  query.addEventListener('change', changed);
  return () => query.removeEventListener('change', changed);
};

export const usePhone = () => useSyncExternalStore(subscribe, isPhone);
