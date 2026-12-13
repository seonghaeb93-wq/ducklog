import { Mouse, Pointer, Settings, Redo2, Undo2 } from 'lucide-react';
import { isApp } from '../store/standalone';
import type { ActionTool } from './types';

export const undo: ActionTool = {
  kind: 'action',
  id: 'undo',
  label: '되돌리기',
  icon: Undo2,
  group: 'history',
  run: (app) => app.undo(),
  disabled: (app) => !app.canUndo,
};

export const redo: ActionTool = {
  kind: 'action',
  id: 'redo',
  label: '다시 하기',
  icon: Redo2,
  group: 'history',
  run: (app) => app.redo(),
  disabled: (app) => !app.canRedo,
};

export const finger: ActionTool = {
  kind: 'action',
  id: 'finger',
  label: '손가락 필기',
  icon: Pointer,
  group: 'write',
  run: (app) => app.toggleFinger(),
  active: (app) => app.finger,
};

/** 웹 브라우저에서만 보인다. 설치한 앱에는 없다. */
export const mouse: ActionTool = {
  kind: 'action',
  id: 'mouse',
  label: '마우스 모드',
  icon: Mouse,
  group: 'settings',
  run: (app) => app.toggleMouse(),
  active: (app) => app.mouse,
  hidden: () => isApp,
};

export const decorate: ActionTool = {
  kind: 'action',
  id: 'decorate',
  label: '꾸밈 설정',
  icon: Settings,
  group: 'settings',
  run: (app) => app.openSettings(),
};
