import { Highlighter } from 'lucide-react';
import { strokeSession } from './stroke';
import type { PointerTool } from './types';

export const highlighter: PointerTool = {
  kind: 'pointer',
  id: 'highlighter',
  label: '형광펜',
  icon: Highlighter,
  group: 'write',
  palette: 'highlighterColors',
  sizes: [14, 22, 34],
  defaultSize: 22,
  popover: 'variants',
  start: (context, point) => strokeSession('highlighter', context, point),
};
