// 스티커 만들기: 사진에서 누끼를 따서 이름 붙인 장에 넣는다. 사진은 기기 밖으로 나가지 않는다.
import { pickFile } from '../store/files';
import { ChevronDown, Undo2, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { canvasOf, cutAuto, openPicture, toData } from '../decor/cutImage';
import { MAX_PIECES } from '../decor/cutout';

/** 만든 스티커의 크기 한도(px) */
const STICKER_SIDE = 360;

type Mode = 'auto' | 'draw' | 'whole';
type Loop = [number, number][];

const MODES: [Mode, string][] = [
  ['auto', '자동 누끼'],
  ['draw', '직접 따기'],
  ['whole', '사진 그대로'],
];

/** 그린 선 안쪽만 남긴다 */
function cutLoop(source: HTMLCanvasElement, loop: Loop): HTMLCanvasElement | null {
  const xs = loop.map(([x]) => x);
  const ys = loop.map(([, y]) => y);
  const left = Math.max(0, Math.min(...xs));
  const top = Math.max(0, Math.min(...ys));
  const width = Math.min(source.width, Math.max(...xs)) - left;
  const height = Math.min(source.height, Math.max(...ys)) - top;
  if (width < 8 || height < 8) return null;
  const canvas = canvasOf(width, height);
  const context = canvas.getContext('2d')!;
  context.beginPath();
  loop.forEach(([x, y]) => context.lineTo(x - left, y - top));
  context.closePath();
  context.clip();
  context.drawImage(source, -left, -top);
  return canvas;
}

interface Props {
  /** 이미 있는 장 이름 */
  pages: string[];
  /** 처음에 적어 둘 이름 */
  initial: string;
  onMake(pieces: string[], page: string): Promise<void>;
  onClose(): void;
}

export function StickerMaker({ pages, initial, onMake, onClose }: Props) {
  const [source, setSource] = useState<HTMLCanvasElement | null>(null);
  const [mode, setMode] = useState<Mode>('auto');
  const [tolerance, setTolerance] = useState(20);
  const [loops, setLoops] = useState<Loop[]>([]);
  const [name, setName] = useState(initial);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  /** 장 목록을 펼쳤는지 */
  const [listing, setListing] = useState(false);
  const view = useRef<HTMLCanvasElement>(null);
  const drawing = useRef<{ pointerId: number; loop: Loop } | null>(null);
  const picking = useRef<HTMLInputElement | null>(null);

  const pieces = useMemo(() => {
    if (!source) return [];
    if (mode === 'whole') return [source];
    if (mode === 'auto') return cutAuto(source, tolerance);
    return loops.map((loop) => cutLoop(source, loop)).filter((piece) => piece !== null);
  }, [source, mode, tolerance, loops]);

  const paint = (live?: Loop) => {
    const canvas = view.current;
    if (!canvas || !source) return;
    canvas.width = source.width;
    canvas.height = source.height;
    const context = canvas.getContext('2d')!;
    context.drawImage(source, 0, 0);
    if (mode !== 'draw') return;
    context.lineWidth = Math.max(2, source.width / 200);
    context.strokeStyle = '#ff3d7f';
    context.lineJoin = 'round';
    for (const loop of live ? [...loops, live] : loops) {
      context.beginPath();
      loop.forEach(([x, y]) => context.lineTo(x, y));
      if (loop !== live) context.closePath();
      context.stroke();
    }
  };
  useEffect(() => paint());

  const choose = () => {
    picking.current = pickFile('image/*', (file) => {
      if (!file.type.startsWith('image/') || file.type.includes('svg')) {
        setMessage('사진이나 그림 파일만 넣을 수 있어요.');
        return;
      }
      openPicture(file).then(
        (canvas) => {
          setSource(canvas);
          setLoops([]);
          setMessage('');
        },
        () => setMessage('이 이미지는 읽을 수 없어요. JPG나 PNG로 바꿔서 넣어 주세요.'),
      );
    });
  };

  const at = (event: React.PointerEvent): [number, number] => {
    const bounds = view.current!.getBoundingClientRect();
    return [((event.clientX - bounds.left) / bounds.width) * source!.width, ((event.clientY - bounds.top) / bounds.height) * source!.height];
  };

  const make = () => {
    setBusy(true);
    onMake(pieces.map((piece) => toData(piece, STICKER_SIDE)), name.trim()).then(onClose, (cause: unknown) => {
      setBusy(false);
      setMessage(cause instanceof Error ? cause.message : '스티커를 저장하지 못했습니다.');
    });
  };

  // 창 안에서 일어난 일이 뒤의 스티커북으로 새지 않게 한다.
  const hold = (event: React.SyntheticEvent) => event.stopPropagation();

  return createPortal(
    <div className="maker-shade" onPointerDown={hold} onPointerMove={hold} onPointerUp={hold} onClick={hold}>
      <div className="maker" role="dialog" aria-label="스티커 만들기">
        <header>
          <h3>스티커 만들기</h3>
          <button aria-label="만들기 닫기" onClick={onClose}>
            <X size={18} aria-hidden />
          </button>
        </header>
        <button className="maker-pick" onClick={choose}>
          {source ? '다른 사진 고르기' : '사진 고르기'}
        </button>
        {source && (
          <>
            <div className="maker-modes">
              {MODES.map(([id, label]) => (
                <button key={id} aria-pressed={mode === id} onClick={() => setMode(id)}>
                  {label}
                </button>
              ))}
            </div>
            <canvas
              ref={view}
              className={mode === 'draw' ? 'maker-view drawing' : 'maker-view'}
              onPointerDown={(event) => {
                if (mode !== 'draw' || drawing.current) return;
                event.preventDefault();
                event.currentTarget.setPointerCapture(event.pointerId);
                drawing.current = { pointerId: event.pointerId, loop: [at(event)] };
              }}
              onPointerMove={(event) => {
                const active = drawing.current;
                if (active?.pointerId !== event.pointerId) return;
                active.loop.push(at(event));
                paint(active.loop);
              }}
              onPointerUp={(event) => {
                const active = drawing.current;
                if (active?.pointerId !== event.pointerId) return;
                drawing.current = null;
                if (active.loop.length > 2) setLoops([...loops, active.loop]);
              }}
              onPointerCancel={() => {
                drawing.current = null;
                paint();
              }}
            />
            {mode === 'auto' && (
              <label className="maker-range">
                배경 지우는 정도
                <input type="range" min={0} max={100} step={5} value={tolerance} onChange={(event) => setTolerance(Number(event.target.value))} />
              </label>
            )}
            {mode === 'draw' && (
              <p>
                그림 둘레를 한 바퀴씩 그려 주세요.
                <button disabled={!loops.length} onClick={() => setLoops(loops.slice(0, -1))}>
                  <Undo2 size={16} aria-hidden /> 마지막 선 취소
                </button>
              </p>
            )}
            <p>
              스티커 {pieces.length}개{pieces.length === MAX_PIECES && ' (한 번에 만들 수 있는 최대)'}
            </p>
            <div className="maker-result">
              {pieces.map((piece, i) => (
                <img key={i} src={piece.toDataURL()} alt="" />
              ))}
            </div>
            {pages.length > 0 && (
              <div className="maker-pages">
                <button className="maker-drop" aria-expanded={listing} onClick={() => setListing(!listing)}>
                  <span>저장한 장에 넣기</span>
                  <strong>{pages.includes(name.trim()) ? name.trim() : '장 고르기'}</strong>
                  <ChevronDown size={16} aria-hidden />
                </button>
                {listing && (
                  <div className="maker-list" role="listbox" aria-label="저장한 장">
                    {pages.map((page) => (
                      <button
                        key={page}
                        role="option"
                        aria-selected={page === name.trim()}
                        onClick={() => {
                          setName(page);
                          setListing(false);
                        }}
                      >
                        {page}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            <input className="maker-name" aria-label="장 이름" placeholder={pages.length ? '또는 새 장 이름' : '장 이름 (예: 곰돌이)'} maxLength={20} value={name} onChange={(event) => setName(event.target.value)} />
            <button className="maker-make" disabled={busy || !pieces.length || !name.trim()} onClick={make}>
              {busy ? '만드는 중' : pages.includes(name.trim()) ? `'${name.trim()}' 장에 추가하기` : '새 장 만들어 넣기'}
            </button>
          </>
        )}
        {message && <p role="alert">{message}</p>}
      </div>
    </div>,
    document.body,
  );
}
