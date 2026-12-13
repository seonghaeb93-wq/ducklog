// 8공 스티커 다이어리. 놓인 자리에서 펼쳐지고, 펼친 채로 다이어리에 붙인다.
import { pickFile } from '../store/files';
import type { Dock } from './book/BookShell';
import { Bookmark, Frame, ImagePlus, Pencil, Scissors, Trash2 } from 'lucide-react';
import { useRef, useState, useSyncExternalStore } from 'react';
import { COVERS, CoverFill } from '../covers';
import { ALL_PAGES, PAGE_NO } from '../decor/catalog';
import { LOGO } from '../decor/pictures';
import { StickerArt } from '../decor/DecorShapes';
import { arranged, moveTo } from '../decor/geometry';
import { MADE, assets } from '../store/assets';
import type { Bookmark as Mark, Prefs, Spot } from '../store/backupFormat';
import { BookShell } from './book/BookShell';
import { MARK_COLORS, freeSpot } from './book/Tabs';
import { useBook } from './book/useBook';
import { StickerMaker } from './StickerMaker';
import { didPull, startPull } from './pull';

/** 한 장에 들어가는 수: 스티커 5×5, 표지 3×3. 내 이미지 장은 위에 단추 줄이 있어 4줄 */
const PER_PAGE = 25;
const PER_MINE = 20;
const PER_COVER = 9;

/** 꾹 누른 것으로 보는 시간(ms) */
const HOLD = 550;

interface Leaf {
  /** 인덱스를 저장하는 이름표. 장이 늘거나 줄어도 같은 장을 가리킨다. */
  key: string;
  /** 장 위에 적는 제목. 넘쳐서 이어지는 장은 비운다. */
  title: string;
  /** 번호 없는 장 이름 */
  name: string;
  /** 장 고르는 목록에 적는 이름. 이어지는 장은 번호가 붙는다. */
  label: string;
  kind: 'cover' | 'mine' | 'art' | 'custom';
  /** 이 장에 놓이는 것: 스티커나 표지의 id */
  ids: string[];
  /** 순서를 함께 쓰는 장들의 이름표("점"과 "점 2") */
  group: string;
  /** 그 묶음의 전체 순서 */
  all: string[];
}

/** 넘치는 것은 다음 장으로. 비어 있어도 한 장은 있다. */
function split(key: string, title: string, kind: Leaf['kind'], ids: string[], per: number): Leaf[] {
  return Array.from({ length: Math.max(1, Math.ceil(ids.length / per)) }, (_, i) => ({
    key: i ? `${key}#${i + 1}` : key,
    title: i ? '' : title,
    name: title,
    label: i ? `${title} ${i + 1}` : title,
    kind,
    ids: ids.slice(i * per, (i + 1) * per),
    group: key,
    all: ids,
  }));
}

/** '내 사진 넣기' 칸 */
const ADD = '+';

/** 장 순서: 표지, 내 이미지·스티커 만들기, 내 스티커(올가미로 만든 것), 기본 스티커, 내가 만든 장 */
function leaves(order: Prefs['order']): Leaf[] {
  const own = assets.list('sticker');
  const covers = [...COVERS.map((cover) => cover.id), ...assets.list('cover').map((asset) => asset.id), ADD];
  return [
    ...split('cover', '표지', 'cover', covers, PER_COVER),
    ...split('mine', '내 이미지', 'mine', arranged(own.filter((asset) => !asset.page).map((asset) => asset.id), order.mine), PER_MINE),
    // 올가미로 만든 스티커는 내 이미지 바로 옆 장에 모은다. 비어 있어도 자리는 있다.
    ...split(`c:${MADE}`, MADE, 'custom', arranged([...LOGO.arts.map((art) => art.id), ...own.filter((asset) => asset.page === MADE).map((asset) => asset.id)], order[`c:${MADE}`]), PER_PAGE),
    ...ALL_PAGES.map((page): Leaf => {
      const key = `a:${PAGE_NO[page.title]}`;
      const ids = arranged(page.arts.map((art) => art.id), order[key]);
      // '식물 2'처럼 이어지는 장은 장 위에 이름을 쓰지 않고 목록에만 보인다.
      return { key, title: / \d+$/.test(page.title) ? '' : page.title, name: page.title, label: page.title, kind: 'art', ids, group: key, all: ids };
    }),
    ...assets.pages().filter((name) => name !== MADE).flatMap((name) => split(`c:${name}`, name, 'custom', arranged(own.filter((asset) => asset.page === name).map((asset) => asset.id), order[`c:${name}`]), PER_PAGE)),
  ];
}
interface Props {
  spot: Spot | null;
  onMove(spot: Spot): void;
  cover: string;
  onCover(cover: string): void;
  marks: Prefs['bookmarks'];
  onMarks(marks: Prefs['bookmarks']): void;
  order: Prefs['order'];
  onOrder(order: Prefs['order']): void;
  onPick(art: string): void;
  dock: Dock;
  onError(message: string): void;
}

export function StickerBinder({ spot, onMove, cover, onCover, marks, onMarks, order, onOrder, onPick, onError, dock }: Props) {
  /** 내 이미지를 즉석사진 틀에 넣어 붙인다. 설정의 사진 틀과 따로 이 책 안에서 켜고 끈다 */
  const [framed, setFramed] = useState(false);
  const [doomed, setDoomed] = useState<string | null>(null);
  /** 꾹 누른 손을 떼는 것은 붙이기가 아니다 */
  const held = useRef(false);
  /** 고르기 창이 닫힐 때까지 입력 요소를 붙잡아 둔다 */
  const picking = useRef<HTMLInputElement | null>(null);
  useSyncExternalStore(assets.subscribe, assets.version);
  /** 스티커 만들기 창. 값은 처음에 적어 둘 장 이름 */
  const [making, setMaking] = useState<string | null>(null);

  const book = leaves(order);
  const shell = useBook({ storageKey: 'diary.binder', count: book.length, held, grab: '.pick', onLeave: () => setDoomed(null) });

  const [renaming, setRenaming] = useState<string | null>(null);
  const rename = (from: string, typed: string) => {
    setRenaming(null);
    const to = typed.trim().slice(0, 20);
    if (!to || to === from) return;
    if (to === MADE || assets.pages().includes(to)) return onError(`'${to}' 장이 이미 있어요. 다른 이름을 써 주세요.`);
    assets.renamePage(from, to).then(
      () => {
        // 인덱스와 바꿔 둔 순서도 새 이름을 따라간다.
        const moved = (key: string) => (key === `c:${from}` || (key.startsWith(`c:${from}#`) && /^\d+$/.test(key.slice(from.length + 3))) ? `c:${to}${key.slice(from.length + 2)}` : key);
        const rekey = <T,>(record: Record<string, T>) => Object.fromEntries(Object.entries(record).map(([key, value]) => [moved(key), value]));
        onMarks(rekey(marks));
        onOrder(rekey(order));
      },
      (cause: unknown) => onError(`이름을 바꾸지 못했습니다. ${cause}`),
    );
  };

  const setMark = (page: string, mark: Mark | null) => {
    const next = { ...marks };
    if (mark) next[page] = mark;
    else delete next[page];
    onMarks(next);
  };
  const addImage = (kind: 'sticker' | 'cover') => {
    picking.current = pickFile('image/*', (chosen) => {
      assets.add(chosen, kind).then(
        (id) => kind === 'cover' && onCover(id),
        (cause: unknown) => onError(cause instanceof Error ? cause.message : '이미지를 넣지 못했습니다.'),
      );
    });
  };

  /**
   * 누른 채 가만히 있으면 스티커가 들린다. 그대로 끌면 자리를 바꾸고,
   * 끌지 않고 떼면 내 스티커(asset)에는 지우기 단추가 뜬다.
   */
  const hold = (event: React.PointerEvent<HTMLElement>, asset: string | undefined) => {
    const { pointerId, clientX, clientY } = event;
    const button = event.currentTarget;
    let moved = false;
    held.current = false;
    const timer = window.setTimeout(() => {
      if (moved) return;
      held.current = true;
      button.classList.add('lifted');
    }, HOLD);
    // 들린 동안에는 손가락 끌기가 장 스크롤이 되지 않게 한다.
    const still = (next: TouchEvent) => {
      if (held.current && next.cancelable) next.preventDefault();
    };
    const move = (next: PointerEvent) => {
      if (next.pointerId === pointerId && Math.hypot(next.clientX - clientX, next.clientY - clientY) >= 10) moved = true;
    };
    const end = (next: PointerEvent) => {
      if (next.pointerId !== pointerId) return;
      clearTimeout(timer);
      button.classList.remove('lifted');
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      window.removeEventListener('touchmove', still);
      // 뒤따르는 click이 끝난 뒤에 단추를 바꾼다.
      if (asset && held.current && !moved && next.type === 'pointerup') window.setTimeout(() => setDoomed(asset), 0);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    window.addEventListener('touchmove', still, { passive: false });
  };

  /** 끌어온 스티커를 같은 묶음의 다른 스티커 위에 놓으면 그 자리로 옮긴다 */
  const place = (leaf: Leaf, id: string, x: number, y: number) => {
    const under = document.elementFromPoint(x, y);
    const target = under?.closest<HTMLElement>('[data-pick]');
    if (target?.dataset.group === leaf.group && target.dataset.pick) onOrder({ ...order, [leaf.group]: moveTo(leaf.all, id, target.dataset.pick) });
    // 책 위에 놓은 것은 다이어리에 붙이지 않는다.
    return !!under?.closest('.binder-open');
  };

  /** asset이 있으면 내 스티커라서 꾹 눌러 지울 수 있다 */
  const sticker = (leaf: Leaf, id: string, art: string, name: string, asset?: string) => {
    const picture = (
      <svg viewBox="-8 -8 116 116" aria-hidden>
        <StickerArt art={art} />
      </svg>
    );
    if (asset && doomed === asset) {
      return (
        // 새 단추로 바꿔야(다른 key) 꾹 누르던 손을 떼는 것이 바로 삭제가 되지 않는다.
        <button
          key={`delete-${asset}`}
          className="pick removing"
          aria-label="이 스티커 삭제"
          onClick={() => {
            setDoomed(null);
            assets.hide(asset).catch((cause) => onError(`삭제하지 못했습니다. ${cause}`));
          }}
        >
          {picture}
          <Trash2 size={16} aria-hidden />
        </button>
      );
    }
    return (
      <button
        key={art}
        className="pick"
        data-pick={id}
        data-group={leaf.group}
        title={name}
        aria-label={`${name} 스티커`}
        onContextMenu={(event) => event.preventDefault()}
        onPointerDown={(event) => {
          setDoomed(null);
          hold(event, asset);
          startPull(event, event.currentTarget.querySelector('svg')!, { type: 'sticker', art }, { held: () => held.current, onDrop: (x, y) => place(leaf, id, x, y) });
        }}
        onClick={(event) => {
          if (!didPull(event) && !held.current) onPick(art);
        }}
      >
        {picture}
      </button>
    );
  };
  const swatch = (id: string) => (
    <button key={id} className="swatch" title={COVERS.find((c) => c.id === id)?.name ?? '내 사진'} aria-label={`${COVERS.find((c) => c.id === id)?.name ?? '내 사진'} 표지`} aria-pressed={id === cover} onClick={() => onCover(id)}>
      <svg viewBox="0 0 200 260" aria-hidden>
        <CoverFill cover={id} width={200} height={260} />
      </svg>
    </button>
  );

  const names = new Map([...ALL_PAGES.flatMap((p) => p.arts), ...LOGO.arts].map((art) => [art.id, art.name]));
  const page = (index: number) => {
    const leaf = book[index];
    // 장이 홀수면 마지막 짝은 아무것도 적지 않은 빈 종이를 둔다.
    if (!leaf) return <section className="binder-page blank" key={`empty-${index}`} aria-hidden />;
    const mark = marks[leaf.key];
    return (
      <section className="binder-page" key={leaf.key}>
        <header>
          {renaming === leaf.key ? (
            <input
              className="page-name"
              aria-label="장 이름"
              defaultValue={leaf.name}
              maxLength={20}
              autoFocus
              onFocus={(event) => event.target.select()}
              onBlur={(event) => rename(leaf.name, event.target.value)}
              onKeyDown={(event) => {
                // Esc가 스티커북까지 닫지 않게 여기서 멈춘다.
                event.stopPropagation();
                if (event.key === 'Enter' && !event.nativeEvent.isComposing) event.currentTarget.blur();
                if (event.key === 'Escape') setRenaming(null);
              }}
            />
          ) : (
            <h3 title={leaf.title}>{leaf.title}</h3>
          )}
          {leaf.kind === 'custom' && (
            <button className="more" title="이 장에 더 넣기" aria-label="이 장에 더 넣기" onClick={() => setMaking(leaf.name)}>
              <ImagePlus size={18} aria-hidden />
            </button>
          )}
          {leaf.kind === 'custom' && leaf.name !== MADE && (
            <button className="more" title="장 이름 고치기" aria-label="장 이름 고치기" onClick={() => setRenaming(leaf.key)}>
              <Pencil size={17} aria-hidden />
            </button>
          )}
          {/* 색 고르기는 작게 해서 인덱스 단추 왼쪽에 둔다 */}
          {mark && (
            <div className="mark-colors">
              {MARK_COLORS.map((color) => (
                <button key={color} aria-label={`인덱스 색 ${color}`} aria-pressed={color === mark.color} onClick={() => setMark(leaf.key, { ...mark, color })}>
                  <span style={{ background: color }} />
                </button>
              ))}
            </div>
          )}
          <button
            title="인덱스 붙이기"
            aria-label="인덱스 붙이기"
            aria-pressed={!!mark}
            onClick={() => setMark(leaf.key, mark ? null : { color: MARK_COLORS[index % MARK_COLORS.length], side: 'right', at: freeSpot(marks) })}
          >
            <Bookmark size={18} fill={mark?.color ?? 'none'} aria-hidden />
          </button>
        </header>
        {leaf.kind === 'cover' ? (
          <div className="covers">
            {leaf.ids.map((id) =>
              id === ADD ? (
                <button key={ADD} className="swatch add" onClick={() => addImage('cover')}>
                  <ImagePlus size={22} aria-hidden />
                  내 사진
                </button>
              ) : (
                swatch(id)
              ),
            )}
          </div>
        ) : (
          // 계획표는 아홉 개가 장을 가득 채운다.
          <div className={leaf.title === '계획' && leaf.kind === 'art' ? 'stickers nine' : 'stickers'}>
            {leaf.ids.map((id) =>
              leaf.kind === 'art' || names.has(id) ? sticker(leaf, id, id, names.get(id)!) : sticker(leaf, id, leaf.kind === 'mine' && framed ? `frame:${id}` : id, leaf.name, id),
            )}
          </div>
        )}
        {leaf.kind === 'mine' && (
          <div className="mine-tools">
            <button onClick={() => setMaking('')}>
              <Scissors size={18} aria-hidden />
              스티커 만들기
              <small>누끼</small>
            </button>
            <button onClick={() => addImage('sticker')}>
              <ImagePlus size={18} aria-hidden />
              그림 넣기
              <small>사진 그대로</small>
            </button>
            <button aria-pressed={framed} onClick={() => setFramed(!framed)}>
              <Frame size={18} aria-hidden />
              사진 프레임
              <small>{framed ? 'ON' : 'OFF'}</small>
            </button>
          </div>
        )}
      </section>
    );
  };

  return (
    <BookShell name="스티커 다이어리" word="STICKER" cover={cover} spot={spot} onMove={onMove} marks={marks} onMarks={onMarks} book={book} shell={shell} dock={dock} page={page} menuRows={5}>
      {making !== null && (
        <StickerMaker
          pages={assets.pages().filter((name) => name !== MADE)}
          initial={making}
          onClose={() => setMaking(null)}
          onMake={async (pieces, name) => {
            // '내 스티커'는 올가미로 만든 것이 모이는 장이라 새 장 이름으로는 쓰지 않는다(그 장의 '더 넣기'는 가능).
            if (name === MADE && making !== MADE) throw new Error(`'${MADE}'는 올가미로 만든 스티커가 모이는 장 이름이에요. 다른 이름을 써 주세요.`);
            await assets.addPieces(pieces, name);
            // 새 스티커가 놓인 장(그 이름의 마지막 장)을 펼친다.
            shell.setSpread(Math.floor(leaves(order).map((leaf) => leaf.group).lastIndexOf(`c:${name}`) / 2));
          }}
        />
      )}
    </BookShell>
  );
}
