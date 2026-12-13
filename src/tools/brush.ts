// 붓: 수채화와 크레파스. 저장은 연필의 결('water', 'crayon')로 한다.
import { Brush } from 'lucide-react';
import { strokeSession } from './stroke';
import type { PointerTool } from './types';

export const brush: PointerTool = {
  kind: 'pointer',
  id: 'brush',
  label: '수채화·크레파스',
  icon: Brush,
  group: 'write',
  palette: 'penColors',
  sizes: [3, 5, 8],
  defaultSize: 5,
  variants: [
    { id: 'water', label: '수채화' },
    { id: 'crayon', label: '크레파스' },
  ],
  popover: 'variants',
  start: (context, point) => strokeSession('pencil', context, point),
};
