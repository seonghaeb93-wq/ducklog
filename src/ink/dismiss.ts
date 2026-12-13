// 붙인 것이나 필기를 고르고 있거나(선택지가 떠 있거나) 글상자에 글을 쓰던 중이면, 다음 첫 톡은 그것을 마치기만 하고 아무것도 새로 쓰지 않는다.
let holding = false;

// 다른 처리가 선택이나 초점을 풀기 전에 먼저 본다.
globalThis.window?.addEventListener(
  'pointerdown',
  () => {
    const content = document.activeElement?.closest<HTMLElement>('.text-content');
    const writing = !!content?.isContentEditable && !!content.textContent?.replace(/​/g, '').trim();
    holding = writing || !!document.querySelector('.decor-selection, .selection-menu');
  },
  true,
);

/** 지금 누름이 '마치기'인지 */
export const tapOnlyCloses = () => holding;
