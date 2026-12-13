import { ChevronLeft, ChevronRight, Minus, PenTool, Pencil, Plus } from 'lucide-react';
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { tools } from '../tools';
import { levelOf, sizeAt } from '../tools/sizes';
import type { AppActions, LineStyle, PointerTool } from '../tools/types';
import { ColorPicker } from './ColorPicker';
import { Palette } from './Palette';
import { WriterIcon } from './WriterIcon';
import { pen } from '../tools/pen';
import { brush } from '../tools/brush';
import { pencil } from '../tools/pencil';
import { highlighter } from '../tools/highlighter';

const FOLDED = 'diary.toolbarFolded';

/** 고를 수 있는 선 모양과 단추에 그리는 견본 */
const LINES: { id?: LineStyle; label: string; dash?: string; shape?: string }[] = [
  { label: '기본 선' },
  { id: 'taper', label: '끝이 가는 선', shape: 'M7 3.5C3 3.5 3 8.5 7 8.5L37 6.4V5.6Z' },
  { id: 'dash', label: '파선', dash: '6 10' },
  { id: 'dot', label: '점선', dash: '0.1 6' },
];

interface Props {
  app: AppActions;
  current: PointerTool;
  color: string;
  size: number;
  palette: string[];
  variant?: string;
  onVariant(variant: string): void;
  /** 도구와 그 종류를 함께 고른다 */
  onPick(tool: PointerTool, variant: string): void;
  onTool(tool: PointerTool): void;
  onColor(color: string): void;
  onSize(size: number): void;
  line?: LineStyle;
  onLine(line?: LineStyle): void;
  /** 굵기 밀대의 손잡이 그림. 빈 값이면 동그라미 */
  knob: string;
}

export function Toolbar({ app, current, color, size, palette, variant, onVariant, onPick, onTool, onColor, onSize, line, onLine, knob }: Props) {
  // 만년필은 따로 두지 않고 필기도구 창에서 연필들과 함께 고른다.
  const shown = tools.filter((tool) => tool !== pen && !(tool.kind === 'action' && tool.hidden?.(app)));
  const writing = current === pen || current === pencil;
  /** 마지막으로 쓴 필기도구. 다른 도구를 쓰다가 돌아올 때 그것을 고른다 */
  const [writer, setWriter] = useState<PointerTool>(pencil);
  if (writing && writer !== current) setWriter(current);
  const WriterButton = writer === pen ? PenTool : Pencil;
  /** 도구 아래 작은 창의 위치. null이면 닫힘 */
  const [menu, setMenu] = useState<{ top: number; left: number } | null>(null);
  const popup = useRef<HTMLDivElement>(null);
  // 마우스 모드에서는 data-keep이 없는 것을 모두 회색으로 잠근다.
  const bar = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    for (const child of bar.current?.children ?? []) (child as HTMLElement).inert = app.mouse && !child.hasAttribute('data-keep');
  });

  // 바깥을 누르면 닫는다. 그 누름은 그대로 전달되어 바로 지울 수 있다.
  useEffect(() => {
    if (!menu) return;
    const close = (event: PointerEvent) => {
      const target = event.target as Element;
      if (!popup.current?.contains(target) && !target.closest('[data-popover-trigger]')) setMenu(null);
    };
    window.addEventListener('pointerdown', close, true);
    return () => window.removeEventListener('pointerdown', close, true);
  }, [menu]);

  function press(tool: PointerTool, button: HTMLElement) {
    onTool(tool);
    if (!tool.popover) return setMenu(null);
    const bounds = button.getBoundingClientRect();
    setMenu(menu && current === tool ? null : { top: bounds.bottom + 8, left: Math.max(8, bounds.left - 60) });
  }

  /** 접으면 지금 도구 단추 하나만 남는다 */
  const [folded, setFolded] = useState(() => localStorage.getItem(FOLDED) === 'yes');
  const fold = (next: boolean) => {
    setFolded(next);
    setMenu(null);
    try {
      localStorage.setItem(FOLDED, next ? 'yes' : 'no');
    } catch (cause) {
      console.warn('도구 모음 상태를 저장하지 못했습니다.', cause);
    }
  };

  const variants = current.variants?.map((option) => (
    <button key={option.id} className="chip" aria-pressed={option.id === variant} onClick={() => onVariant(option.id)}>
      {option.label}
    </button>
  ));
  const nibs = pen.variants!;
  const nib = Math.max(0, nibs.findIndex((option) => option.id === variant));
  const writers = (
    <>
      <div className="writers">
        {[...pencil.variants!.map((option) => ({ ...option, tool: pencil })), { id: 'fountain', label: pen.label, tool: pen }].map((option) => {
          const chosen = current === option.tool && (option.tool === pen || option.id === variant);
          return (
            <button
              key={option.id}
              aria-label={option.label}
              aria-pressed={chosen}
              onClick={() => {
                if (option.tool === pen) return onTool(pen);
                onPick(pencil, option.id);
              }}
            >
              <WriterIcon kind={option.id} />
              <span>{option.label}</span>
            </button>
          );
        })}
      </div>
      {current === pen && (
        <label className="nib-slider">
          <span>필압</span>
          <input type="range" aria-label="필압" min={0} max={nibs.length - 1} step={1} value={nib} onChange={(event) => onVariant(nibs[Number(event.target.value)].id)} />
          <output>{nibs[nib].label}</output>
        </label>
      )}
    </>
  );
  const paints = (
    <div className="writers">
      {brush.variants!.map((option) => (
        <button
          key={option.id}
          aria-label={option.label}
          aria-pressed={option.id === variant}
          onClick={() => onVariant(option.id)}
        >
          <WriterIcon kind={option.id} />
          <span>{option.label}</span>
        </button>
      ))}
    </div>
  );
  /** 쓰는 도구는 굵기를 도구 모음이 아니라 고르기 창에서, 펜마다 따로 정한다 */
  const ownSize = writing || current === brush || current === highlighter;
  const level = levelOf(size, current.sizes);
  // 점의 크기는 눈금을 따라 자란다.
  const dot = 3 + level * 0.17;
  const sizeDot = (
    <span className="size-dot">
      <span className="dot" style={{ width: dot, height: dot }} />
    </span>
  );
  const slider = (
      <input
        type="range"
        aria-label="굵기"
        className={knob ? 'with-picture' : undefined}
        style={{ '--level': `${level}%`, ...(knob && { '--knob': `url("${knob}")` }) } as CSSProperties}
        min={0}
        max={100}
        value={level}
        onChange={(event) => onSize(sizeAt(Number(event.target.value), current.sizes))}
      />
  );
  const sizes = ownSize ? (
    // 고르기 창에서는 원 아래의 −, 숫자 아래의 +로 한 눈금씩 맞춘다.
    <div className="size-slider steps">
      <span className="size-step">
        {sizeDot}
        <button aria-label="굵기 줄이기" disabled={level <= 0} onClick={() => onSize(sizeAt(level - 1, current.sizes))}>
          <Minus size={16} aria-hidden />
        </button>
      </span>
      {slider}
      <span className="size-step">
        <output>{level}</output>
        <button aria-label="굵기 늘리기" disabled={level >= 100} onClick={() => onSize(sizeAt(level + 1, current.sizes))}>
          <Plus size={16} aria-hidden />
        </button>
      </span>
    </div>
  ) : (
    <label className="size-slider">
      {sizeDot}
      {slider}
      <output>{level}</output>
    </label>
  );
  const lines = (
    <div className="line-styles">
      {LINES.map((option) => (
        <button key={option.label} title={option.label} aria-label={option.label} aria-pressed={option.id === line} onClick={() => onLine(option.id)}>
          <svg width="40" height="12" viewBox="0 0 40 12" aria-hidden>
            {option.shape ? <path d={option.shape} fill="currentColor" /> : <line x1="5" y1="6" x2="35" y2="6" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeDasharray={option.dash} />}
          </svg>
        </button>
      ))}
    </div>
  );

  if (folded)
    return (
      <div className="toolbar">
        <button title="도구 펼치기" aria-label="도구 펼치기" className="unfold" onClick={() => fold(false)}>
          <current.icon size={20} aria-hidden />
          <ChevronRight size={16} aria-hidden />
        </button>
      </div>
    );

  return (
    <>
      <div className="toolbar" ref={bar}>
        <button data-keep title="도구 접기" aria-label="도구 접기" onClick={() => fold(true)}>
          <ChevronLeft size={18} aria-hidden />
        </button>
        {shown.map((tool, i) => (
          <Fragment key={tool.id}>
            {i > 0 && shown[i - 1].group !== tool.group && <span className="divider" />}
            {tool === pencil ? (
              <button title="필기도구" aria-label="필기도구" aria-pressed={writing} data-popover-trigger onClick={(event) => press(writer, event.currentTarget)}>
                <WriterButton size={20} aria-hidden />
              </button>
            ) : (
            <button
              title={tool.label}
              aria-label={tool.label}
              data-keep={tool.id === 'mouse' || tool.id === 'decorate' || undefined}
              aria-pressed={tool.kind === 'pointer' ? tool === current : tool.active?.(app)}
              data-popover-trigger={tool.kind === 'pointer' && tool.popover ? true : undefined}
              disabled={tool.kind === 'action' && tool.disabled?.(app)}
              onClick={(event) => (tool.kind === 'pointer' ? press(tool, event.currentTarget) : tool.run(app))}
            >
              <tool.icon size={20} aria-hidden />
            </button>
            )}
          </Fragment>
        ))}
        {variants && !current.popover && (
          <>
            <span className="divider" />
            {variants}
          </>
        )}
        {!ownSize && current.popover !== 'all' && current.sizes.length > 1 && (
          <>
            <span className="divider" />
            {sizes}
          </>
        )}
        {palette.length > 0 && <span className="divider" />}
        {palette.length > 0 && <Palette palette={palette} color={color} onColor={onColor} />}
        {palette.length > 0 && <ColorPicker palette ink basics={palette} color={color} custom={!palette.includes(color)} onColor={onColor} />}
      </div>

      {menu && current.popover && !app.mouse && (
        <div ref={popup} className="tool-popover" role="dialog" aria-label={writing ? '필기도구' : current.label} style={menu}>
          {writing ? writers : current === brush ? paints : variants && <div>{variants}</div>}
          {(ownSize || current.popover === 'all') && <div>{sizes}</div>}
          {ownSize && lines}
        </div>
      )}
    </>
  );
}
