// 스티커와 테이프를 SVG로 그린다. 페이지, 걸이, 다이어리에서 함께 쓴다.
import { memo, useId } from 'react';
import { assets } from '../store/assets';
import type { DecorItem, Item, StickerItem, TapeItem } from '../tools/types';
import type { Shape } from './art';
import { tapePath } from './caps';
import { ART } from './catalog';
import { handles, isDecor } from './geometry';
import { isApple } from '../ink/input';
import { TapePattern, TapeTiles, tapeStyle } from './tapes';

function Part({ shape, border }: { shape: Shape; border: boolean }) {
  const opacity = border ? undefined : shape.opacity;
  const paint = border
    ? { fill: '#fff', stroke: '#fff', strokeWidth: (shape.width ?? 0) + 9 }
    : { fill: shape.fill ?? 'none', stroke: shape.stroke ?? 'none', strokeWidth: shape.width };
  if (shape.text) {
    return (
      <text x={shape.x} y={shape.y} fontSize={shape.size} fontWeight={800} textAnchor="middle" fontFamily="system-ui, sans-serif" {...paint} opacity={opacity}>
        {shape.text}
      </text>
    );
  }
  return <path d={shape.d} strokeLinecap="round" strokeLinejoin="round" {...paint} opacity={opacity} />;
}

/** 100×100 크기의 스티커. 흰 테두리를 두른다. */
export function StickerArt({ art }: { art: string }) {
  const builtin = ART.get(art);
  // 티켓·글귀는 그림에 테두리가 이미 있다.
  if (builtin?.image) return <image href={builtin.image} width={100} height={100} preserveAspectRatio="xMidYMid meet" />;
  if (builtin?.flat) {
    return (
      <g opacity={0.92}>
        {builtin.shapes.map((shape, i) => (
          <Part key={i} shape={shape} border={false} />
        ))}
      </g>
    );
  }
  // 내 그림을 즉석사진 틀에 넣은 것
  if (art.startsWith('frame:')) {
    const photo = assets.get(art.slice(6));
    if (!photo) return null;
    return (
      <>
        <rect x={9} y={5} width={86} height={96} rx={2} fill="#000" opacity={0.14} />
        <rect x={7} y={2} width={86} height={96} rx={2} fill="#fff" />
        <image href={photo.data} x={13} y={8} width={74} height={70} preserveAspectRatio="xMidYMid slice" />
      </>
    );
  }
  if (builtin) {
    return (
      <>
        <g opacity={0.12} transform="translate(1.5 2.5)">
          {builtin.shapes.map((shape, i) => (
            <path key={i} d={shape.d} fill="#000" stroke="#000" strokeWidth={(shape.width ?? 0) + 9} strokeLinecap="round" strokeLinejoin="round" />
          ))}
        </g>
        {builtin.shapes.map((shape, i) => (
          <Part key={`b${i}`} shape={shape} border />
        ))}
        {builtin.shapes.map((shape, i) => (
          <Part key={i} shape={shape} border={false} />
        ))}
      </>
    );
  }
  const own = assets.get(art);
  return own ? <image href={own.data} width={100} height={100} preserveAspectRatio="xMidYMid meet" /> : null;
}

function StickerView({ item }: { item: StickerItem }) {
  return (
    <g transform={`translate(${item.x} ${item.y}) rotate(${item.rotation}) scale(${item.size / 100}) ${item.flip ? 'scale(-1 1) ' : ''}translate(-50 -50)`}>
      <StickerArt art={item.art} />
    </g>
  );
}

/** fill은 pattern 이름. tiles면 pattern 대신 무늬를 직접 그리고 fill을 테두리 자르기 이름으로 쓴다. */
// 다른 테이프를 긋는 동안 이미 붙인 것까지 다시 그리지 않는다.
const TapeView = memo(function TapeView({ item, fill, tiles }: { item: TapeItem; fill: string; tiles: boolean }) {
  // 왼쪽에서 오른쪽으로 그려야 글자 무늬가 뒤집히지 않는다.
  const flipped = item.x2 < item.x1;
  const [x1, y1, x2, y2] = flipped ? [item.x2, item.y2, item.x1, item.y1] : [item.x1, item.y1, item.x2, item.y2];
  const [start, end] = flipped ? [item.cap2, item.cap1] : [item.cap1, item.cap2];
  const length = Math.hypot(x2 - x1, y2 - y1);
  const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  const path = tapePath(length, item.width, start, end, item.id);
  return (
    <g transform={`translate(${x1} ${y1}) rotate(${angle})`}>
      <path d={path} fill="#000" opacity={0.08} transform="translate(1 2)" />
      {tiles ? (
        <g opacity={0.82}>
          <clipPath id={fill}>
            <path d={path} />
          </clipPath>
          <g clipPath={`url(#${fill})`}>
            <TapeTiles tape={tapeStyle(item.pattern)} fit={{ width: item.width, length }} />
          </g>
        </g>
      ) : (
        <path d={path} fill={`url(#${fill})`} opacity={0.82} />
      )}
    </g>
  );
});

const TRASH = 'M-6 -4h12M-2 -4v-2h4v2M-4.5 -4l1 10h7l1-10';
const PENCIL = 'M-5 5l1-4l7-7l3 3l-7 7ZM1 -4l3 3';
/** 가운데 선을 두고 마주 보는 두 세모 */
const MIRROR = 'M0 -7v14M-3 -4l-4 4l4 4ZM3 -4l4 4l-4 4Z';

function Selection({ item, unit }: { item: DecorItem; unit: number }) {
  const { remove, resize, edit, flip } = handles(item, unit);
  const knob = (at: { x: number; y: number }, color: string, mark: string) => (
    <g transform={`translate(${at.x} ${at.y}) scale(${unit})`}>
      <g transform="scale(0.7)">
        <circle r={13} fill="#fff" stroke={color} strokeWidth={2.2} />
        <path d={mark} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </g>
    </g>
  );
  return (
    <g>
      {item.type === 'sticker' ? (
        <rect
          x={item.x - item.size / 2}
          y={item.y - item.size / 2}
          width={item.size}
          height={item.size}
          transform={`rotate(${item.rotation} ${item.x} ${item.y})`}
          fill="none"
          stroke="#3b8fd4"
          strokeWidth={1.5 * unit}
          strokeDasharray={`${6 * unit} ${4 * unit}`}
        />
      ) : (
        <line x1={item.x1} y1={item.y1} x2={item.x2} y2={item.y2} stroke="#3b8fd4" strokeWidth={1.5 * unit} strokeDasharray={`${6 * unit} ${4 * unit}`} />
      )}
      {knob(remove, '#e05260', TRASH)}
      {knob(edit, '#3f9d6b', PENCIL)}
      {knob(resize, '#3b8fd4', 'M-4 4L4 -4M0 -4h4v4M0 4h-4v-4')}
      {flip && knob(flip, '#8a6fc4', MIRROR)}
    </g>
  );
}

interface Props {
  items: Item[];
  width: number;
  height: number;
  /** 고른 꾸미기. 단추를 함께 그린다. */
  selected: string | null;
  /** 화면 1px이 페이지 좌표로 얼마인지 */
  unit: number;
  /** 양옆에 더 있는 여백 */
  pad?: number;
}

export function DecorLayer({ items, width, height, selected, unit, pad = 0 }: Props) {
  const prefix = useId().replace(/:/g, '');
  const decor = items.filter(isDecor);
  const view = `${-pad} 0 ${width + pad * 2} ${height}`;
  const chosen = decor.find((item) => item.id === selected);
  const tiles = isApple();

  return (
    <>
      <svg className="decor" viewBox={view}>
        <defs>
          {/* 모르는 무늬 이름은 첫 무늬로 보여 준다. 무늬는 조각의 길이에 맞추므로 조각마다 하나 */}
          {decor.map((item, i) =>
            item.type === 'tape' && !tiles ? (
              <TapePattern key={item.id} id={`${prefix}-${i}`} tape={tapeStyle(item.pattern)} fit={{ width: item.width, length: Math.hypot(item.x2 - item.x1, item.y2 - item.y1) }} />
            ) : null,
          )}
        </defs>
        {decor.map((item, i) =>
          item.type === 'tape' ? (
            <TapeView key={item.id} item={item} fill={`${prefix}-${i}`} tiles={tiles} />
          ) : (
            <StickerView key={item.id} item={item} />
          ),
        )}
      </svg>
      {/* 고른 표시는 필기보다 위에 그린다 */}
      {chosen && (
        <svg className="decor-selection" viewBox={view}>
          <Selection item={chosen} unit={unit} />
        </svg>
      )}
    </>
  );
}
