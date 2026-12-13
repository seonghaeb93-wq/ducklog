// 마스킹 테이프 걸이. 노트 칸 아래의 막대에 롤이 옆으로 끼워져 있고, 늘어진 끝을 당겨 톱날에 뜯어 쓴다.
import { pickFile } from '../store/files';
import { Bookmark, ImagePlus, Trash2 } from 'lucide-react';
import { useRef, useState, useSyncExternalStore } from 'react';
import { TAPES, TapePattern, tapeStyle } from '../decor/tapes';
import { assets } from '../store/assets';
import { didPull, startPull } from './pull';

/** 앞에서 본 롤 하나. 폭이 테이프 폭, 위아래의 음영이 둥근 몸통이다. */
function Roll({ id, active }: { id: string; active: boolean }) {
  const pattern = `rack-${id}`;
  const tail = active ? 'M6 34h20v22l-4-3l-4 3l-4-3l-4 3l-4-3Z' : 'M6 34h20v12l-4-3l-4 3l-4-3l-4 3l-4-3Z';
  return (
    <svg viewBox="0 0 32 58" width={32} height={58} aria-hidden>
      <defs>
        <TapePattern id={pattern} tape={tapeStyle(id)} fit={{ width: 34, length: 24 }} />
        <linearGradient id={`${pattern}-round`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0.22" />
          <stop offset="0.28" stopColor="#fff" stopOpacity="0.45" />
          <stop offset="0.55" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.32" />
        </linearGradient>
      </defs>
      <path d={tail} fill={`url(#${pattern})`} />
      <path d={tail} fill="#000" opacity={0.08} />
      <rect x={0} y={-17} width={24} height={34} rx={5} fill={`url(#${pattern})`} transform="translate(4 20)" />
      <rect x={4} y={3} width={24} height={34} rx={5} fill={`url(#${pattern}-round)`} stroke="#0003" />
    </svg>
  );
}

/** 늘어놓은 순서: 고정한 것 → 기본 → 내 테이프 */
const order = (favorites: string[], own: string[]) => {
  const all = [...TAPES.map((tape) => tape.id), ...own];
  return [...favorites.filter((id) => all.includes(id)), ...all.filter((id) => !favorites.includes(id))];
};

const PER_SHELF = 3;

interface Props {
  /** 붙이는 중인 무늬 */
  active: string | null;
  onPick(id: string | null): void;
  favorites: string[];
  onFavorites(favorites: string[]): void;
  onError(message: string): void;
}

export function TapeRack({ active, onPick, favorites, onFavorites, onError }: Props) {
  /** 마지막으로 만진 롤. 책갈피 단추가 이것을 고정한다. */
  const [held, setHeld] = useState<string | null>(null);
  const picking = useRef<HTMLInputElement | null>(null);
  useSyncExternalStore(assets.subscribe, assets.version);
  const ids = order(favorites, assets.list('tape').map((asset) => asset.id));
  const shelves = Array.from({ length: Math.ceil(ids.length / PER_SHELF) }, (_, i) => ids.slice(i * PER_SHELF, (i + 1) * PER_SHELF));
  const target = held ?? active;
  const pinned = !!target && favorites.includes(target);
  /** 한 번 눌러 삭제를 물어본 테이프 */
  const [asked, setAsked] = useState<string | null>(null);
  const mine = !!target && assets.list('tape').some((asset) => asset.id === target);

  const removeOwn = (id: string) => {
    if (asked !== id) {
      setAsked(id);
      return;
    }
    // 목록에서만 뺀다. 이미 붙인 테이프의 무늬는 남는다.
    assets.hide(id).then(
      () => {
        onFavorites(favorites.filter((other) => other !== id));
        if (active === id) onPick(null);
        setHeld(null);
        setAsked(null);
      },
      () => onError('테이프를 삭제하지 못했습니다.'),
    );
  };

  const addOwn = () => {
    picking.current = pickFile('image/*', (file) => {
      assets.add(file, 'tape').catch((cause: unknown) => onError(cause instanceof Error ? cause.message : '이미지를 넣지 못했습니다.'));
    });
  };

  const roll = (id: string) => (
    <button
      key={id}
      className={favorites.includes(id) ? 'roll pinned' : 'roll'}
      title={tapeStyle(id).name}
      aria-label={`${tapeStyle(id).name} 테이프`}
      aria-pressed={id === active}
      onPointerDown={(event) => {
        setHeld(id);
        setAsked(null);
        startPull(event, event.currentTarget.querySelector('svg')!, { type: 'tape', pattern: id });
      }}
      onClick={(event) => {
        if (!didPull(event)) onPick(id === active ? null : id);
      }}
    >
      <Roll id={id} active={id === active} />
    </button>
  );

  return (
    <div className="rack" aria-label="마스킹 테이프 걸이">
      <div className="rack-top">
        <span>Washi</span>
        <button
          title={pinned ? '위에 고정 풀기' : '고른 테이프를 위에 고정'}
          aria-label={pinned ? '위에 고정 풀기' : '고른 테이프를 위에 고정'}
          aria-pressed={pinned}
          disabled={!target}
          onClick={() => target && onFavorites(pinned ? favorites.filter((id) => id !== target) : [target, ...favorites])}
        >
          <Bookmark size={15} fill={pinned ? '#e8606f' : 'none'} aria-hidden />
        </button>
        <button title="내 그림으로 테이프 만들기" aria-label="내 테이프 넣기" onClick={addOwn}>
          <ImagePlus size={15} aria-hidden />
        </button>
      </div>
      {mine && target && (
        <button className="rack-remove" onClick={() => removeOwn(target)}>
          <Trash2 size={12} aria-hidden /> {asked === target ? '한 번 더 누르면 삭제' : '이 테이프 삭제'}
        </button>
      )}
      <div className="shelves">
        {shelves.map((shelf, i) => (
          <div className="shelf" key={i}>
            {shelf.map(roll)}
          </div>
        ))}
      </div>
    </div>
  );
}
