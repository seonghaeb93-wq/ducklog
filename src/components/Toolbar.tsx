import { ChevronLeft, ChevronRight, PenTool, Pencil } from 'lucide-react';
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { tools } from '../tools';
import { levelOf, sizeAt } from '../tools/sizes';
import type { AppActions, PointerTool } from '../tools/types';
import { ColorPicker } from './ColorPicker';
import { Palette } from './Palette';
import { WriterIcon } from './WriterIcon';
import { pen } from '../tools/pen';
import { brush } from '../tools/brush';
import { pencil } from '../tools/pencil';
import { highlighter } from '../tools/highlighter';

const FOLDED = 'diary.toolbarFolded';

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
  /** 굵기 밀대의 손잡이 그림. 빈 값이면 동그라미 */
  knob: string;
}

export function Toolbar({ app, current, color, size, palette, variant, onVariant, onPick, onTool, onColor, onSize, knob }: Props) {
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
  const sizes = (
    <label className="size-slider">
      <span className="size-dot">
        <span className="dot" style={{ width: dot, height: dot }} />
      </span>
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
      <output>{level}</output>
    </label>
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
        </div>
      )}
    </>
  );
}
