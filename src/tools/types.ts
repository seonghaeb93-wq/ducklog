import type { LucideIcon } from 'lucide-react';
import type { Cap } from '../decor/caps';
import type { NibLevel } from '../ink/fountain';
import type { Grain } from '../ink/grain';

export type Point = [x: number, y: number, pressure: number];

/** 선 모양. 없으면 기본(고른 굵기의 이어진 선) */
export type LineStyle = 'taper' | 'dash' | 'dot';

export interface StrokeItem {
  type: 'stroke';
  id: string;
  tool: 'pen' | 'pencil' | 'highlighter';
  /** 연필 질감 */
  grain?: Grain;
  /** 만년필 필압 세기. 없으면 'soft' */
  nib?: NibLevel;
  color: string;
  size: number;
  line?: LineStyle;
  /** 마우스처럼 필압이 없는 입력 */
  simulatePressure: boolean;
  points: Point[];
  /** 도형으로 보정한 획. 점이 꼭짓점이며 곧은 선으로 그린다. */
  shape?: boolean;
  /** 보정한 획의 굵기 배율. 손으로 쓴 평균 굵기에 맞춘다. 없으면 1 */
  weight?: number;
}

/** 마스킹 테이프 한 조각. 두 끝점 사이에 붙는다. */
export interface TapeItem {
  type: 'tape';
  id: string;
  pattern: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
  /** (x1, y1) 끝과 (x2, y2) 끝의 단면. 없으면 톱니 */
  cap1?: Cap;
  cap2?: Cap;
}

/** 스티커. art는 기본 스티커 이름이거나 내 이미지 id */
export interface StickerItem {
  type: 'sticker';
  id: string;
  art: string;
  x: number;
  y: number;
  size: number;
  /** 도(deg) */
  rotation: number;
  /** 좌우를 뒤집었는지 */
  flip?: boolean;
}

export type DecorItem = TapeItem | StickerItem;

/** 글상자. html은 서식 있는 글(text/html.ts의 규칙) */
export interface TextItem {
  type: 'text';
  /** 줄 간격. 없으면 기본 */
  line?: number;
  id: string;
  x: number;
  y: number;
  w: number;
  /** 폭을 손잡이로 정한 상자. 없으면 쓴 글에 맞춰 폭이 바뀌고 w는 마지막으로 잰 값이다 */
  fixed?: boolean;
  html: string;
}

/** 저장되는 모든 항목. 새 종류는 type 값을 달리해 여기에 더한다. */
export type Item = StrokeItem | DecorItem | TextItem;

export interface ToolContext {
  /** 시작 시점의 항목 */
  items: Item[];
  color: string;
  size: number;
  /** 도구에서 고른 종류 */
  variant?: string;
  /** 도구에서 고른 선 모양 */
  line?: LineStyle;
  simulatePressure: boolean;
  /** 그리는 중인 항목 표시 */
  preview(item: Item | null): void;
  /** 저장 전 임시 상태 표시(지우개) */
  draft(items: Item[] | null): void;
  /** 저장. 되돌리기 한 단계가 된다. */
  commit(items: Item[]): void;
  /** 붙인 꾸미기를 바로 고를 수 있게 선택한다 */
  select?(id: string): void;
  /** 이 영역의 가로 길이(페이지 좌표). 꾸미기의 기본 크기를 정한다. */
  width: number;
  height: number;
  /** 양옆에 더 있는 여백(크게 보기) */
  pad: number;
}

export interface ToolSession {
  /** ahead는 펜이 곧 갈 것으로 짐작한 자리. 보여 주기만 하고 남기지 않는다 */
  move(points: Point[], ahead?: Point[]): void;
  end(): void;
  /** 그리다 멈추면 도형으로 보정 */
  snap?(): void;
  /** 저장하지 않고 버린다 */
  cancel(): void;
}

interface ToolBase {
  id: string;
  label: string;
  icon: LucideIcon;
  /** 도구 모음에서 같은 묶음끼리 붙여 놓는다 */
  group: string;
}

/** 화면에 대고 쓰는 도구 */
export interface PointerTool extends ToolBase {
  kind: 'pointer';
  palette?: 'penColors' | 'highlighterColors';
  sizes: number[];
  defaultSize: number;
  /** 같은 도구 안에서 고르는 종류. 첫 번째가 기본값 */
  variants?: { id: string; label: string }[];
  /** 처음 고른 종류. 없으면 첫 번째 */
  defaultVariant?: string;
  /** 도구 아래 작은 창에서 고른다. 'all'은 종류와 굵기, 'variants'는 종류만(굵기는 도구 모음에) */
  popover?: 'all' | 'variants';
  /** 손가락·마우스로도 쓰는 도구(꾸미기 붙이기) */
  anyPointer?: boolean;
  start(context: ToolContext, point: Point): ToolSession;
}

/** 누르면 바로 실행되는 버튼 */
export interface ActionTool extends ToolBase {
  kind: 'action';
  run(app: AppActions): void;
  active?(app: AppActions): boolean;
  disabled?(app: AppActions): boolean;
  hidden?(app: AppActions): boolean;
}

export interface AppActions {
  undo(): void;
  redo(): void;
  canUndo: boolean;
  canRedo: boolean;
  openSettings(): void;
  /** 손가락으로도 쓰는지 */
  finger: boolean;
  mouse: boolean;
  toggleMouse(): void;
  toggleFinger(): void;
}

export type Tool = PointerTool | ActionTool;
