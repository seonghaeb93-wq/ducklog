import { LayoutGrid, Minus, Palette as PaletteIcon, Pipette, Plus } from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { alphaOf, faded, hexToHsv, hsvToHex, parseHex, tinted, toHex, type Hsv } from '../ink/color';
import { sampler } from '../ink/eyedropper';
import { penColors } from '../store/penColors';
import { recentColors, RECENT } from '../store/recentColors';

/** 저장한 색 칸을 어디에 둘지. 주지 않으면 펜 색 칸 */
export interface Slots {
  load(): (string | null)[];
  save(next: (string | null)[]): void;
}

/** 색 고리의 지름, 고리 안쪽 반지름, 가운데 마름모의 중심에서 꼭짓점까지 */
const SIZE = 216;
const MIDDLE = SIZE / 2;
const INNER = 74;
const CORNER = 62;
const DEG = Math.PI / 180;

/** 색상은 바깥 고리에서, 채도와 밝기는 가운데 마름모에서 고른다. 위가 흰색, 오른쪽이 원색, 아래와 왼쪽이 검정 */
function Wheel({ hsv, onChange }: { hsv: Hsv; onChange(next: Hsv): void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  /** 누른 채 끄는 동안에는 처음 누른 쪽만 바꾼다 */
  const onRing = useRef(false);

  useEffect(() => {
    const context = canvas.current!.getContext('2d')!;
    context.setTransform(2, 0, 0, 2, 0, 0);
    context.clearRect(0, 0, SIZE, SIZE);
    // 색상각이 시계 반대 방향으로 늘어난다(빨강이 오른쪽, 초록이 왼쪽 위).
    const hues = context.createConicGradient(0, MIDDLE, MIDDLE);
    for (let i = 0; i <= 6; i++) hues.addColorStop(i / 6, `hsl(${360 - i * 60} 100% 50%)`);
    context.fillStyle = hues;
    context.beginPath();
    context.arc(MIDDLE, MIDDLE, MIDDLE, 0, Math.PI * 2);
    context.arc(MIDDLE, MIDDLE, INNER, 0, Math.PI * 2, true);
    context.fill();
    // 마름모: 45도 돌린 정사각형. 한 변은 채도, 다른 변은 어두움
    const side = CORNER * Math.SQRT2;
    context.translate(MIDDLE, MIDDLE - CORNER);
    context.rotate(Math.PI / 4);
    context.fillStyle = hsvToHex({ h: hsv.h, s: 1, v: 1 });
    context.fillRect(0, 0, side, side);
    const white = context.createLinearGradient(0, 0, side, 0);
    white.addColorStop(0, '#fff');
    white.addColorStop(1, '#fff0');
    const black = context.createLinearGradient(0, 0, 0, side);
    black.addColorStop(0, '#0000');
    black.addColorStop(1, '#000');
    for (const fill of [white, black]) {
      context.fillStyle = fill;
      context.fillRect(0, 0, side, side);
    }
  }, [hsv.h]);

  function pick(event: PointerEvent<HTMLDivElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    const scale = SIZE / bounds.width;
    const x = (event.clientX - bounds.left) * scale - MIDDLE;
    const y = (event.clientY - bounds.top) * scale - MIDDLE;
    if (onRing.current) {
      const h = (-Math.atan2(y, x) / DEG + 360) % 360;
      // 검정에서 색을 고르면 보이지 않으므로 원색으로 올려 준다.
      onChange(hsv.v < 0.2 ? { h, s: 1, v: 1 } : { ...hsv, h });
      return;
    }
    const clamp = (value: number) => Math.max(0, Math.min(1, value));
    const s = clamp((x + y) / (2 * CORNER) + 0.5);
    const dark = clamp((y - x) / (2 * CORNER) + 0.5);
    onChange({ h: hsv.h, s, v: 1 - dark });
  }

  const ring = (MIDDLE + INNER) / 2;
  const dark = 1 - hsv.v;
  return (
    <div
      className="wheel"
      style={{ width: SIZE, height: SIZE }}
      onPointerDown={(event) => {
        const bounds = event.currentTarget.getBoundingClientRect();
        const distance = Math.hypot(event.clientX - bounds.left - bounds.width / 2, event.clientY - bounds.top - bounds.height / 2);
        onRing.current = distance * (SIZE / bounds.width) > INNER - 6;
        event.currentTarget.setPointerCapture(event.pointerId);
        pick(event);
      }}
      onPointerMove={(event) => event.currentTarget.hasPointerCapture(event.pointerId) && pick(event)}
    >
      <canvas ref={canvas} width={SIZE * 2} height={SIZE * 2} />
      <span className="knob" style={{ left: MIDDLE + Math.cos(-hsv.h * DEG) * ring, top: MIDDLE + Math.sin(-hsv.h * DEG) * ring, background: hsvToHex({ h: hsv.h, s: 1, v: 1 }) }} />
      <span className="knob" style={{ left: MIDDLE + CORNER * (hsv.s - dark), top: MIDDLE - CORNER + CORNER * (hsv.s + dark), background: hsvToHex(hsv) }} />
    </div>
  );
}

/** 값 하나를 끌거나 -, +로 한 칸씩 바꾸는 줄 */
function Slider({ label, text, value, min, max, track, onChange }: { label: string; text: string; value: number; min: number; max: number; track: string; onChange(value: number): void }) {
  const set = (next: number) => onChange(Math.max(min, Math.min(max, next)));
  return (
    <div className="cslider">
      <output>{text}</output>
      <button aria-label={`${label} 낮추기`} onClick={() => set(value - 1)}>
        <Minus size={14} aria-hidden />
      </button>
      <input type="range" aria-label={label} min={min} max={max} value={value} onChange={(event) => set(Number(event.target.value))} style={{ background: track }} />
      <button aria-label={`${label} 높이기`} onClick={() => set(value + 1)}>
        <Plus size={14} aria-hidden />
      </button>
    </div>
  );
}

/** 팔레트에 늘 있는 색 */
const PRESETS = ['#000000', '#ffffff', '#ff0000', '#ff4000', '#ffa500', '#ffff00', '#8eff00', '#00ff00', '#00ff2a', '#00ffa2', '#00ffff', '#00adff', '#0055ff', '#0000ff', '#5c00ff', '#b800ff', '#ff00ff', '#ff00aa', '#ff004f', '#fff5e1', '#ffefb5', '#ffe7ac', '#ffc89c', '#c39474'];

const RgbIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
    <circle cx="12" cy="8" r="5.5" />
    <circle cx="8" cy="15" r="5.5" />
    <circle cx="16" cy="15" r="5.5" />
  </svg>
);
const TABS = [
  ['palette', '팔레트', <LayoutGrid size={20} aria-hidden />],
  ['rgb', 'RGB', <RgbIcon />],
] as const;
/** 마지막으로 본 탭. 창을 다시 열어도 그대로 */
let lastTab: (typeof TABS)[number][0] = 'rgb';

interface PanelProps {
  color: string;
  /** 창을 열 때 쓰고 있던 색 */
  before: string;
  onColor(color: string): void;
  onPick(): void;
  kept: Slots;
  ink: boolean;
}

function Panel({ color, before, onColor, onPick, kept, ink }: PanelProps) {
  const [hsv, setHsv] = useState(() => hexToHsv(color));
  const [strength, setStrength] = useState(() => alphaOf(color));
  const mix = ink ? faded : tinted;
  const [code, setCode] = useState(color);
  const [slots, setSlots] = useState(kept.load);
  const [tab, setTab] = useState(lastTab);
  const hold = useRef<{ timer: number; done: boolean }>({ timer: 0, done: false });

  // 색이 밖에서 바뀌면 맞춘다. 휠에서 바꾼 경우에는 색상각을 잃지 않게 그대로 둔다.
  useEffect(() => {
    if (mix(hsvToHex(hsv), strength) !== color) {
      setHsv(hexToHsv(color));
      setStrength(alphaOf(color));
    }
    setCode((current) => (parseHex(current) === color ? current : color));
  }, [color]);
  useEffect(() => () => clearTimeout(hold.current.timer), []);

  const choose = (next: Hsv, level = strength) => {
    setHsv(next);
    setStrength(level);
    onColor(mix(hsvToHex(next), level));
  };
  const solid = hsvToHex(hsv);
  const rgb = [1, 3, 5].map((i) => parseInt(solid.slice(i, i + 2), 16));
  const withChannel = (at: number, value: number) => {
    const [r, g, b] = rgb.map((old, i) => (i === at ? value : old));
    return toHex(r, g, b);
  };
  const setChannel = (at: number, value: number) => {
    const next = hexToHsv(withChannel(at, value));
    // 회색에는 색상각이 없으므로 고리의 손잡이를 그대로 둔다.
    choose(next.s ? next : { ...next, h: hsv.h });
  };

  const save = (index: number) => {
    const next = slots.map((slot, i) => (i === index ? color : slot));
    setSlots(next);
    kept.save(next);
  };
  const swatch = (option: string, key: string | number) => (
    <button key={key} aria-label={`색 ${option}`} aria-pressed={option === color} style={{ background: option }} onClick={() => onColor(mix(option.slice(0, 7), strength))} />
  );

  return (
    <>
      <div className="chead">
        <strong>색상</strong>
        <button title="화면에서 색 가져오기" aria-label="화면에서 색 가져오기" onClick={onPick}>
          <Pipette size={18} aria-hidden />
        </button>
        {/* 왼쪽은 열 때 쓰던 색, 오른쪽은 지금 만드는 색 */}
        <div className="compare">
          <button title="쓰던 색으로 되돌리기" aria-label="쓰던 색으로 되돌리기" onClick={() => onColor(before)}>
            <span style={{ background: before }} />
          </button>
          <span aria-label="만드는 색">
            <span style={{ background: color }} />
          </span>
        </div>
      </div>

      <div className="cbody">
        {tab === 'rgb' ? (
          <>
            <div className="cwheel">
              <Wheel hsv={hsv} onChange={(next) => choose(next)} />
              <input
                className="code"
                aria-label="색 코드"
                value={code}
                maxLength={9}
                spellCheck={false}
                autoCapitalize="off"
                onChange={(event) => {
                  setCode(event.target.value);
                  // 입력 중에는 6자리가 다 됐을 때만 바꾼다.
                  const next = event.target.value.replace('#', '').length === 6 && parseHex(event.target.value);
                  if (next) onColor(next);
                }}
                onBlur={() => setCode(parseHex(code) ?? color)}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter') return;
                  const next = parseHex(code);
                  if (next) onColor(next);
                  event.currentTarget.blur();
                }}
              />
            </div>
            {['빨강', '초록', '파랑'].map((name, i) => (
              <Slider key={name} label={name} text={String(rgb[i])} value={rgb[i]} min={0} max={255} track={`linear-gradient(to right, ${withChannel(i, 0)}, ${withChannel(i, 255)})`} onChange={(value) => setChannel(i, value)} />
            ))}
          </>
        ) : (
          <>
            <div className="cgrid">
              {PRESETS.map((option) => swatch(option, option))}
              {slots.map((slot, i) => (
                <button
                  key={i}
                  aria-label={slot ? `내 색 ${slot}` : '지금 색 저장'}
                  aria-pressed={slot === color}
                  style={slot ? { background: slot } : undefined}
                  onPointerDown={() => {
                    hold.current.done = false;
                    if (!slot) return;
                    // 길게 누르면 지금 색으로 바꿔 넣는다.
                    hold.current.timer = window.setTimeout(() => {
                      hold.current.done = true;
                      save(i);
                    }, 550);
                  }}
                  onPointerUp={() => clearTimeout(hold.current.timer)}
                  onPointerLeave={() => clearTimeout(hold.current.timer)}
                  onClick={() => {
                    if (hold.current.done) return;
                    if (slot) onColor(slot);
                    else save(i);
                  }}
                >
                  {!slot && <Plus size={16} aria-hidden />}
                </button>
              ))}
            </div>
            <p className="hint">+ 로 저장 · 길게 누르면 바꾸기</p>
            <div className="cgrid recent" aria-label="최근에 쓴 색">
              {recentColors.load().map((option) => swatch(option, option))}
              {Array.from({ length: Math.max(0, RECENT - recentColors.load().length) }, (_, i) => (
                <span key={`blank${i}`} />
              ))}
            </div>
          </>
        )}
      </div>

      <div className="calpha">
        <Slider
          label="진하기"
          text={`${Math.round(strength * 100)}%`}
          value={Math.round(strength * 100)}
          min={10}
          max={100}
          track={`linear-gradient(to right, ${mix(solid, 0.1)}, ${solid}), repeating-conic-gradient(#ddd 0 25%, #fff 0 50%) 0 0 / 10px 10px`}
          onChange={(value) => choose(hsv, value / 100)}
        />
      </div>

      <div className="ctabs" role="tablist">
        {TABS.map(([id, name, icon]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab((lastTab = id))}>
            {icon}
            {name}
          </button>
        ))}
      </div>
    </>
  );
}

/** 물방울 모양 확대경의 크기. 꼭짓점이 가리키는 곳이다 */
const DROP = { width: 92, height: 114 };

/** 화면을 덮고, 대거나 끄는 곳의 색을 펜 끝 위에 보여 준다. 떼면 그 색을 가져온다 */
function Picking({ onDone }: { onDone(color: string | null): void }) {
  const [aim, setAim] = useState<{ x: number; y: number; color: string | null } | null>(null);
  const picked = useRef<string | null>(null);
  const finish = useRef(0);
  const read = useRef<ReturnType<typeof sampler> | null>(null);
  // 색 선택창이 사라진 화면이 그려진 뒤, 확대경을 띄우기 전에 한 번 찍는다.
  useEffect(() => {
    const ready = window.setTimeout(() => (read.current ??= sampler()), 150);
    return () => {
      clearTimeout(ready);
      clearTimeout(finish.current);
    };
  }, []);

  const look = (event: PointerEvent<HTMLDivElement>) => {
    if (!read.current) return;
    picked.current = read.current(event.clientX, event.clientY);
    setAim({ x: event.clientX, y: event.clientY, color: picked.current });
  };
  /** 위쪽 끝에서는 확대경이 잘리므로 아래로 뒤집는다 */
  const below = !!aim && aim.y < DROP.height + 8;

  return createPortal(
    <div
      className="picking"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        look(event);
      }}
      // S펜은 화면 가까이 가져가기만 해도 따라온다.
      onPointerMove={look}
      onPointerUp={(event) => {
        read.current ??= sampler();
        look(event);
        // 바로 덮개를 치우면 뒤따르는 클릭이 아래 화면에 가므로 잠깐 뒤에 닫는다.
        finish.current = window.setTimeout(() => onDone(picked.current), 80);
      }}
      onClick={(event) => event.stopPropagation()}
    >
      <p>색을 가져올 곳을 누르세요</p>
      {aim && (
        <>
          <svg className="drop" width={DROP.width} height={DROP.height} viewBox="0 0 92 114" aria-hidden style={{ left: aim.x - DROP.width / 2, top: below ? aim.y + 6 : aim.y - DROP.height - 6, transform: below ? 'rotate(180deg)' : undefined }}>
            <path d="M46 112L17 79A44 44 0 1 1 75 79Z" fill="#eceae6" stroke="#0004" />
            <circle cx="46" cy="46" r="36" fill={aim.color ?? '#fff'} stroke="#0005" />
            {!aim.color && <path d="M21 71L71 21" stroke="#e05260" strokeWidth="3" />}
          </svg>
          <svg className="cross" width="44" height="44" viewBox="-22 -22 44 44" aria-hidden style={{ left: aim.x - 22, top: aim.y - 22 }}>
            {['#fff', '#333'].map((ink, i) => (
              <path key={ink} d="M0-20V-5M0 5V20M-20 0H-5M5 0H20M-1 0H1" stroke={ink} strokeWidth={i ? 1.5 : 3.5} strokeLinecap="round" />
            ))}
          </svg>
        </>
      )}
    </div>,
    document.body,
  );
}

/** 색 선택창의 폭과, 다 보이는 데 필요한 높이 */
const WIDTH = 280;
const HEIGHT = 520;

/** 색 목록 맨 오른쪽의 버튼과, 누르면 열리는 색 선택창 */
export function ColorPicker({ color, custom, onColor, kept = penColors, palette = false, ink = false }: { color: string; custom: boolean; onColor(color: string): void; kept?: Slots; palette?: boolean; ink?: boolean }) {
  const [state, setState] = useState<'closed' | 'open' | 'picking'>('closed');
  const [at, setAt] = useState({ top: 0, left: 0 });
  const [before, setBefore] = useState(color);
  const trigger = useRef<HTMLButtonElement>(null);

  function open() {
    const bounds = trigger.current!.getBoundingClientRect();
    // 화면 아래쪽 단추에서 열면 창이 다 보이게 위로 올린다.
    setAt({ top: Math.max(8, Math.min(bounds.bottom + 8, window.innerHeight - HEIGHT)), left: Math.max(8, Math.min(bounds.left - 90, window.innerWidth - WIDTH - 8)) });
    setBefore(color);
    setState('open');
  }

  function close() {
    if (color !== before) recentColors.add(color);
    setState('closed');
  }

  return (
    <>
      <button ref={trigger} title="색 고르기" aria-label="색 고르기" aria-pressed={custom} onClick={open}>
        {palette ? (
          // 휠에서 고른 색을 쓰는 중이면 아이콘이 그 색이 된다.
          <PaletteIcon size={20} color={custom ? color : undefined} aria-hidden />
        ) : (
          <span className="rainbow">{custom && <span style={{ background: color }} />}</span>
        )}
      </button>

      {state === 'open' && (
        <>
          <div className="backdrop" onClick={close} />
          <div className="picker" role="dialog" aria-label="색 고르기" style={{ ...at, maxHeight: `calc(100dvh - ${at.top + 8}px)` }}>
            <Panel color={color} before={before} onColor={onColor} onPick={() => setState('picking')} kept={kept} ink={ink} />
          </div>
        </>
      )}

      {state === 'picking' && (
        <Picking
          onDone={(picked) => {
            if (picked) onColor(picked);
            setState('open');
          }}
        />
      )}
    </>
  );
}
