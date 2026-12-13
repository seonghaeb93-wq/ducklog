// 책장을 넘기는 효과. 지난 장과 새 장의 복사본을 반씩 잘라 가운데를 축으로 돌린다.

const TIMING: KeyframeAnimationOptions = { duration: 750, easing: 'cubic-bezier(0.45, 0.05, 0.25, 1)', fill: 'both' };

/**
 * 종이가 90도를 넘는 순간(진행 0.5)에 보이는 면을 직접 바꾼다.
 * 사파리(아이패드)는 backface-visibility만으로는 뒷면의 글씨가 거꾸로 비친다.
 */
function swapFaces(first: HTMLElement, second: HTMLElement, options: KeyframeAnimationOptions = TIMING) {
  const steps = (from: number) => [{ opacity: from }, { opacity: from, offset: 0.5 }, { opacity: 1 - from, offset: 0.5 }, { opacity: 1 - from }];
  first.animate(steps(1), options);
  second.animate(steps(0), options);
}

/** 지금 보이는 장의 복사본. 캔버스 그림까지 옮긴다. */
export function clonePage(page: HTMLElement): HTMLElement {
  const copy = page.cloneNode(true) as HTMLElement;
  const originals = [...page.querySelectorAll('canvas')];
  copy.querySelectorAll('canvas').forEach((canvas, i) => {
    if (originals[i].width && originals[i].height) canvas.getContext('2d')!.drawImage(originals[i], 0, 0);
  });
  // 보이지 않는 글자판까지 옮기면 첫 장면이 끊긴다.
  copy.querySelectorAll('.barrel-grid, .decor-selection').forEach((element) => element.remove());
  copy.querySelectorAll('[data-surface]').forEach((element) => element.removeAttribute('data-surface'));
  renameIds(copy);
  Object.assign(copy.style, { transform: 'none', transition: 'none', pointerEvents: 'none', visibility: 'visible' });
  return copy;
}

let copies = 0;

/**
 * 복사본의 무늬 id를 새로 붙인다. 그대로 두면 url(#id)가 숨겨 둔 원본의 무늬를 가리켜
 * 표지·테이프 바탕이 투명해지고 뒤의 달력이 비친다.
 */
function renameIds(copy: HTMLElement) {
  const suffix = `-copy${++copies}`;
  const renamed = new Set<string>();
  copy.querySelectorAll('[id]').forEach((element) => {
    renamed.add(element.id);
    element.id += suffix;
  });
  copy.querySelectorAll('[fill^="url(#"], [stroke^="url(#"]').forEach((element) => {
    for (const name of ['fill', 'stroke']) {
      const id = element.getAttribute(name)?.match(/^url\(#(.+)\)$/)?.[1];
      if (id && renamed.has(id)) element.setAttribute(name, `url(#${id}${suffix})`);
    }
  });
}

function place(element: HTMLElement, left: number, top: number, width: number, height: number) {
  Object.assign(element.style, { position: 'absolute', left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px`, pointerEvents: 'none' });
  return element;
}

/** 새 장이 그려지기 전까지 지난 장을 덮어 둔다 */
export function coverWith(copy: HTMLElement, page: HTMLElement) {
  place(copy, page.offsetLeft, page.offsetTop, page.offsetWidth, page.offsetHeight);
  page.parentElement!.appendChild(copy);
}

let finishRunning: (() => void) | null = null;

/** 넘기는 중이면 바로 끝낸다. 다음 장을 복사하기 전에 부른다. */
export const finishFlip = () => finishRunning?.();

/** direction 1 = 다음 장(오른쪽 장이 왼쪽으로), -1 = 이전 장 */
export function flip(old: HTMLElement, page: HTMLElement, direction: number) {
  finishFlip();
  // 책을 덮거나 펼칠 때는 앞표지 한 장을 넘긴다.
  if (old.classList.contains('closed')) return flipCover(old, clonePage(page), old, page, true);
  if (page.classList.contains('closed')) return flipCover(clonePage(page), old, old, page, false);
  const stage = page.parentElement!;
  const [left, top, width, height] = [page.offsetLeft, page.offsetTop, page.offsetWidth, page.offsetHeight];
  const half = width / 2;
  const next = clonePage(page);

  /** 장의 왼쪽 또는 오른쪽 절반만 보이는 조각 */
  const piece = (source: HTMLElement, side: 'left' | 'right') => {
    const frame = document.createElement('div');
    frame.className = 'flip-half';
    frame.appendChild(place(clonePage(source), side === 'right' ? -half : 0, 0, width, height));
    return frame;
  };

  const forward = direction > 0;
  const under = [
    place(piece(forward ? old : next, 'left'), left, top, half, height),
    place(piece(forward ? next : old, 'right'), left + half, top, half, height),
  ];
  const leaf = place(document.createElement('div'), forward ? left + half : left, top, half, height);
  leaf.className = 'flip-leaf';
  leaf.style.transformOrigin = forward ? 'left center' : 'right center';
  const front = place(piece(old, forward ? 'right' : 'left'), 0, 0, half, height);
  const back = place(piece(next, forward ? 'left' : 'right'), 0, 0, half, height);
  front.classList.add('flip-face');
  back.classList.add('flip-face', 'back');
  leaf.append(front, back);

  page.style.visibility = 'hidden';
  stage.append(...under, leaf);
  old.remove();
  swapFaces(front, back);

  const turn = leaf.animate(
    [{ transform: 'perspective(2600px) rotateY(0deg)' }, { transform: `perspective(2600px) rotateY(${forward ? -180 : 180}deg)` }],
    TIMING,
  );
  const finish = () => {
    finishRunning = null;
    turn.cancel();
    [...under, leaf].forEach((element) => element.remove());
    page.style.visibility = '';
  };
  finishRunning = finish;
  turn.onfinish = finish;
}

/** 책 둘레에 비어져 나온 표지와 종이까지 담는 여유(px) */
const PAD = 32;

/**
 * 덮은 책(closed)과 펼친 책(opened) 사이를 잇는다. 앞표지가 책등을 축으로 넘어가고
 * 그 뒷면이 펼친 책의 왼쪽 장이 되면서, 가운데 놓였던 책이 제자리로 옮겨 간다.
 */
function flipCover(closed: HTMLElement, opened: HTMLElement, old: HTMLElement, page: HTMLElement, opening: boolean) {
  const stage = page.parentElement!;
  const [left, top, width, height] = [page.offsetLeft, page.offsetTop, page.offsetWidth, page.offsetHeight];
  const half = width / 2;
  const front = closed.cloneNode(true) as HTMLElement;
  // 들리는 것은 앞표지뿐이다. 뒤표지와 종이는 오른쪽에 남는다.
  front.querySelectorAll('.closed-book, .month-tabs').forEach((element) => element.remove());
  opened.querySelectorAll('.month-tabs').forEach((element) => element.remove());
  // 덮었을 때 앞표지 아래에 남는 뒤표지와 종이
  const rear = closed.cloneNode(true) as HTMLElement;
  rear.querySelectorAll('.front-cover, .month-tabs').forEach((element) => element.remove());

  /** 장의 복사본에서 x부터 width만큼만 보이는 조각. 위아래로는 PAD만큼 더 보인다. */
  const piece = (source: HTMLElement, x: number, shown: number) => {
    const frame = document.createElement('div');
    frame.className = 'flip-half';
    const copy = clonePage(source);
    copy.style.translate = 'none';
    frame.appendChild(place(copy, -x, PAD, width, height));
    return place(frame, 0, -PAD, shown, height + PAD * 2);
  };

  const wrapper = place(document.createElement('div'), left, top, width, height);
  wrapper.className = 'flip-cover';
  const under = piece(opened, half, half + PAD);
  const base = piece(rear, half, half + PAD);
  under.style.left = base.style.left = `${half}px`;
  const leaf = place(document.createElement('div'), half, 0, half, height);
  leaf.className = 'flip-leaf';
  leaf.style.transformOrigin = 'left center';
  const face = piece(front, half, half + 8);
  face.classList.add('flip-face');
  // 뒷면은 제자리에서 뒤집혀 있으므로, 왼쪽 여유만큼 밖에서 시작해야 넘긴 뒤 왼쪽 장과 맞는다.
  const back = piece(opened, -PAD, half + PAD);
  back.classList.add('flip-face', 'back');
  leaf.append(face, back);
  wrapper.append(base, under, leaf);

  page.classList.add('covering');
  page.style.visibility = 'hidden';
  stage.append(wrapper);
  old.remove();

  // 덮기는 열기를 거꾸로 돌리지 않는다. 거꾸로 돌리면 천천히 움직이다 끝에서 쾅 닫힌다.
  const options: KeyframeAnimationOptions = { ...TIMING, duration: 900 };
  const between = <T,>(closedState: T, openState: T) => (opening ? [closedState, openState] : [openState, closedState]);
  const turn = leaf.animate(
    between(0, -180).map((angle) => ({ transform: `perspective(2400px) rotateY(${angle}deg)` })),
    options,
  );
  const slide = wrapper.animate(
    between(-width / 4, 0).map((x) => ({ transform: `translateX(${x}px)` })),
    options,
  );
  swapFaces(opening ? face : back, opening ? back : face, options);
  // 표지에 가려지는 동안 펼친 오른쪽 장은 덮은 책의 두께로 바뀐다. 끝에서 모양이 튀지 않는다.
  const fade = (layer: HTMLElement, shown: boolean) =>
    layer.animate(
      (opening ? [0, 0.05, 0.5, 1] : [0, 0.5, 0.95, 1]).map((offset, i) => ({ offset, opacity: (i < 2) === (opening !== shown) ? 1 : 0 })),
      options,
    );
  const fades = [fade(under, true), fade(base, false)];
  // 월 탭은 책 가장자리를 따라 함께 움직인다.
  const tabs = page.querySelector<HTMLElement>('.month-tabs');
  // 덮은 책의 탭은 가장자리에서 13px, 펼친 책은 표지 폭(24px)만큼 밖에 있다.
  const travel = width / 4 + 11;
  const ride = tabs?.animate([{ transform: `translateX(${opening ? -travel : travel}px)` }, { transform: 'translateX(0)' }], options);
  const finish = () => {
    finishRunning = null;
    [turn, slide, ...fades, ride].forEach((animation) => animation?.cancel());
    wrapper.remove();
    page.classList.remove('covering');
    page.style.visibility = '';
  };
  finishRunning = finish;
  turn.onfinish = finish;
}

const appear = (elements: NodeListOf<Element>) => [...elements].map((element) => element.animate([{ opacity: 0 }, { opacity: 0, offset: 0.75 }, { opacity: 1 }], TIMING));

/** 펼친 책(opened는 그 복사본)을 덮어 표지(cover)가 되게 한다. openCover를 거꾸로 한 모습이다. */
export function closeCover(cover: HTMLElement, opened: HTMLElement, width: number, height: number) {
  finishFlip();
  const stage = cover.parentElement!;
  const half = width / 2;
  const [w, h] = [cover.offsetWidth, cover.offsetHeight];

  // 표지 밑에 남는 오른쪽 장. 넘어오는 표지를 따라 옮겨 가며 사라진다.
  const rest = place(clonePage(opened), 0, 0, width, height);
  rest.style.clipPath = 'inset(0 0 0 50%)';

  const leaf = place(document.createElement('div'), half, 0, half, height);
  leaf.className = 'flip-leaf';
  leaf.style.transformOrigin = 'left center';
  const front = place(clonePage(cover), 0, 0, half, height);
  front.classList.add('flip-face');
  front.style.margin = '0';
  const back = document.createElement('div');
  back.className = 'flip-half flip-face back';
  back.appendChild(place(clonePage(opened), 0, 0, width, height));
  place(back, 0, 0, half, height);
  leaf.append(front, back);
  cover.style.visibility = 'hidden';
  stage.append(rest, leaf);

  const turn = leaf.animate(
    [
      { transform: 'translate(0px, 0px) perspective(1600px) rotateY(-180deg) scale(1, 1)' },
      // 끝 모양은 닫힌 표지와 같은 크기다.
      { transform: `translate(${-half}px, ${(h - height) / 2}px) perspective(1600px) rotateY(0deg) scale(${w / half}, ${h / height})` },
    ],
    TIMING,
  );
  swapFaces(back, front);
  const under = rest.animate([{ transform: 'translateX(0)', opacity: 1 }, { opacity: 1, offset: 0.55 }, { transform: `translateX(${-half}px)`, opacity: 0 }], TIMING);
  const appearing = appear(stage.querySelectorAll('.tab, .shut'));
  const finish = () => {
    finishRunning = null;
    [turn, under, ...appearing].forEach((animation) => animation.cancel());
    leaf.remove();
    rest.remove();
    cover.style.visibility = '';
  };
  finishRunning = finish;
  turn.onfinish = finish;
}

/** 닫힌 책의 표지를 왼쪽으로 넘겨 펼친다. 표지 뒷면이 펼친 책의 왼쪽 장이 된다. */
export function openCover(body: HTMLElement, face: HTMLElement) {
  finishFlip();
  const stage = body.parentElement!;
  const [width, height] = [body.offsetWidth, body.offsetHeight];
  const half = width / 2;

  const leaf = place(document.createElement('div'), half, 0, half, height);
  leaf.className = 'flip-leaf';
  leaf.style.transformOrigin = 'left center';
  const front = place(face, 0, 0, half, height);
  front.classList.add('flip-face');
  front.style.margin = '0';
  const back = document.createElement('div');
  back.className = 'flip-half flip-face back';
  back.appendChild(place(clonePage(body), 0, 0, width, height));
  place(back, 0, 0, half, height);
  leaf.append(front, back);
  stage.appendChild(leaf);
  // 넘기는 동안 왼쪽 장은 아직 없다.
  body.style.clipPath = 'inset(0 0 0 50%)';

  // 닫혀 있던 자리에서 시작해, 넘기면서 책등이 가운데로 간다.
  const slide = [{ transform: `translateX(${-half}px)` }, { transform: 'translateX(0)' }];
  // 오른쪽 변의 인덱스는 책과 함께 움직이고, 나머지(위·아래 인덱스와 단추)는 다 펼쳐진 뒤에 나타난다.
  const riding = [...stage.querySelectorAll('.tab.right')].map((tab) => tab.animate(slide, TIMING));
  const appearing = appear(stage.querySelectorAll('.tab.top, .tab.bottom, .shut, .binder-small'));
  const turn = leaf.animate(
    [{ transform: `translateX(${-half}px) perspective(1600px) rotateY(0deg)` }, { transform: 'translateX(0) perspective(1600px) rotateY(-180deg)' }],
    TIMING,
  );
  const moving = body.animate(slide, TIMING);
  swapFaces(front, back);
  const finish = () => {
    finishRunning = null;
    [turn, moving, ...riding, ...appearing].forEach((animation) => animation.cancel());
    leaf.remove();
    body.style.clipPath = '';
  };
  finishRunning = finish;
  turn.onfinish = finish;
}
