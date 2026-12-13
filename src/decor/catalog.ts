// 스티커 전체 목록. 기본 8장(art.ts)에 다꾸 재료와 기록 칸(trackers.ts)을 더한다. 그림은 모두 직접 그린 것.
import { ART_PAGES, INK, a, box, circle, fill, heart, line, oval, text, type Art, type ArtPage, type Shape } from './art';
import { EXTRA, skyClip } from './extra';
import { LOGO, PLANTS, TICKETS, TREES } from './pictures';
import { RETIRED, TRACKERS } from './trackers';

/** 가운데가 아닌 곳의 글자 */
const word = (value: string, x: number, y: number, size: number, color = INK): Shape => ({ text: value, x, y, size, fill: color });
const around = (n: number, radius: number, r: number, cx = 50, cy = 50) =>
  Array.from({ length: n }, (_, i) => circle(cx + radius * Math.cos((i * 2 * Math.PI) / n), cy + radius * Math.sin((i * 2 * Math.PI) / n), r)).join('');
const grid = (x1: number, x2: number, y1: number, y2: number, gap: number) => {
  let d = '';
  for (let x = x1; x <= x2; x += gap) d += `M${x} ${y1}V${y2}`;
  for (let y = y1; y <= y2; y += gap) d += `M${x1} ${y}H${x2}`;
  return d;
};
const lines = (x1: number, x2: number, y1: number, y2: number, gap: number) => {
  let d = '';
  for (let y = y1; y <= y2; y += gap) d += `M${x1} ${y}H${x2}`;
  return d;
};

/** 위에 글씨를 쓰는 메모지는 크게 붙는다 */
const memo = (id: string, name: string, shapes: Shape[]): Art => ({ ...a(id, name, shapes), scale: 2.4 });
/** 도장·낙서는 종이 스티커가 아니라 잉크라서 흰 테두리와 그림자가 없다 */
const ink = (id: string, name: string, shapes: Shape[], scale = 1): Art => ({ ...a(id, name, shapes), flat: true, scale });

const RED = '#d9534f';
const stamp = (id: string, label: string, size = 24) =>
  ink(id, label, [line(circle(50, 50, 43), RED, 4), line(circle(50, 50, 35), RED, 1.5), text(label, 50 + size / 3, size, RED)], 1.1);

const badge = (id: string, label: string, color: string, size = 17): Art => ({
  ...a(id, label, [fill(box(2, 30, 96, 40, 8), color), line(box(7, 35, 86, 30, 5), '#ffffff', 1.5), text(label, 50 + size / 3, size, '#5a463a')]),
  scale: 1.5,
});

const shine = (cx: number, cy: number): Shape => ({ ...fill(oval(cx, cy, 6, 9), '#ffffff'), opacity: 0.65 });
const leafOn = (x: number, y: number) => fill(`M${x} ${y}q14-16 28-6q-12 16-28 6Z`, '#6fae62');

const MORE: ArtPage[] = [
  {
    title: '메모지',
    arts: [
      memo('m-grid', '모눈 메모지', [fill(box(10, 10, 80, 80, 3), '#fff6c9'), line(grid(18, 82, 18, 82, 8), '#e7d98f', 0.6), { ...fill(box(34, 4, 32, 11, 1), '#f2b8a0'), opacity: 0.85 }]),
      memo('m-line', '줄 메모지', [fill(box(14, 6, 72, 88, 5), '#ffe3ea'), line(lines(22, 78, 28, 84, 9), '#f1b3c2', 0.8), fill(circle(50, 14, 4), '#e8788f')]),
      memo('m-apple', '사과 메모지', [fill('M50 24c16-12 42-4 42 20c0 28-20 50-32 50c-5 0-6-3-10-3s-5 3-10 3C28 94 8 72 8 44c0-24 26-32 42-20Z', '#d9534f'), fill('M50 30c13-9 36-3 36 15c0 23-17 42-27 42c-4 0-5-2-9-2s-5 2-9 2c-10 0-27-19-27-42c0-18 23-24 36-15Z', '#fbf5d8'), line(grid(24, 76, 40, 74, 8.5), '#e6dcb2', 0.5), fill('M52 24q2-16 12-20l6 6q-6 8-12 14Z', '#3f7a3a')]),
      memo('m-cloud', '구름 메모지', [fill('M24 80a20 20 0 0 1-2-40a22 22 0 0 1 34-14a20 20 0 0 1 26 18a18 18 0 0 1-6 36Z', '#e3f2fd'), line('M24 80a20 20 0 0 1-2-40a22 22 0 0 1 34-14a20 20 0 0 1 26 18a18 18 0 0 1-6 36Z', '#9ac9ea', 1.2)]),
      memo('m-tag', '꼬리표', [fill('M26 8h48l14 18v66H12V26Z', '#d9b98c'), line('M30 14h40l10 14v58H20V28Z', '#a8855a', 0.8), fill(circle(50, 22, 6), '#ffffff'), line('M50 22Q38 6 22 4', '#8a6a45', 1.5)]),
      memo('m-torn', '찢은 종이', [fill('M8 14l10 3l9-4l11 4l12-3l11 4l10-4l12 3l9-2v72l-10-3l-9 4l-12-3l-11 4l-10-4l-12 3l-10-3l-10 3Z', '#f3ead9')]),
      memo('m-check', '체크리스트', [fill(box(14, 6, 72, 88, 4), '#fffdf6'), fill(box(14, 6, 72, 14, 4), '#9fd8c4'), word('CHECK LIST', 50, 16, 8, '#ffffff'), line([30, 44, 58, 72].map((y) => box(22, y, 8, 8, 1.5)).join(''), '#7a8f86', 1.2), line(lines(36, 78, 38, 80, 14), '#d6e4dd', 0.8)]),
      memo('m-ring', '링 노트', [fill(box(12, 12, 76, 82, 4), '#ffffff'), line(box(12, 12, 76, 82, 4), '#c9c3b8', 1), line(lines(20, 80, 34, 84, 10), '#c8dcef', 0.8), line([22, 34, 46, 58, 70].map((x) => `M${x + 4} 6v14`).join(''), '#8b8f96', 3)]),
    ],
  },
  {
    title: '도장',
    arts: [
      stamp('t-good', '참 잘함', 20),
      stamp('t-done', '완료', 26),
      stamp('t-promise', '약속', 26),
      stamp('t-praise', '칭찬해', 22),
      stamp('t-ok', 'OK', 34),
      stamp('t-best', '최고', 28),
      ink('t-heart', '하트 도장', [line(circle(50, 50, 43), RED, 4), fill('M50 72C32 59 24 49 25 40c2-10 18-13 25 1c7-14 23-11 25-1c1 9-7 19-25 32Z', RED)], 1.1),
      ink('t-paw', '발바닥 도장', [fill(oval(50, 66, 22, 18) + oval(22, 44, 10, 13) + oval(40, 26, 10, 13) + oval(62, 26, 10, 13) + oval(80, 44, 10, 13), '#7b6bb5')]),
    ],
  },
  {
    title: '낙서',
    arts: [
      ink('d-star', '손그림 별', [line('M50 10L61 38L91 40L68 59L77 89L50 72L24 90L32 60L9 41L39 38L51 12', '#3d3a38', 3.5)]),
      ink('d-burst', '반짝선', [line('M50 8v26M50 66v26M8 50h26M66 50h26M22 22l17 17M61 61l17 17M78 22L61 39M39 61L22 78', '#3d3a38', 4)]),
      ink('d-flower', '손그림 꽃', [line('M50 38C38 6 20 28 40 46C6 36 12 70 42 56C24 86 58 94 54 60C74 90 96 62 60 52C94 34 70 12 56 42', '#e8788f', 4), fill(circle(50, 50, 7), '#ffcf4d')]),
      ink('d-heart', '겹 하트', [line(heart, '#e8606f', 4), line('M50 74C30 58 20 46 23 35c4-12 20-12 27 5', '#e8606f', 2.5)]),
      ink('d-swirl', '빙글', [line('M50 52c-6-2-4-12 4-12c12 0 14 18 2 24c-16 8-34-6-28-24c8-22 42-24 52-2c10 24-12 48-38 44', '#5b8fd6', 4)]),
      ink('d-arrow', '화살표', [line('M8 70C30 20 62 20 88 52M88 52l-3-22M88 52l-22 0', '#3d3a38', 4.5)]),
      ink('d-under', '물결 밑줄', [line('M4 54q8-12 16 0t16 0t16 0t16 0t16 0t14 0', '#ff8f5a', 5)], 1.6),
      ink('d-crown', '손그림 왕관', [line('M14 74L10 28l22 22L50 16l18 34l22-22l-4 46ZM18 86h64', '#e0a32e', 4.5)]),
    ],
  },
  {
    title: '문구',
    arts: [
      badge('w-today', '오늘도 수고했어', '#ffe3ea', 12),
      badge('w-nice', '좋은 하루', '#e3f2fd'),
      badge('w-birth', '생일 축하해', '#fff2c4', 15),
      badge('w-trip', '여행 가는 날', '#dff3e4', 14),
      badge('w-plan', '약속 있음', '#efe3fb'),
      badge('w-exam', '시험', '#ffe0cc', 20),
      badge('w-rest', '쉬는 날', '#e8ecd6', 19),
      badge('w-happy', '행복해', '#ffd9d9', 19),
    ],
  },
  {
    title: '클립·리본',
    arts: [
      a('c-clip', '클립', [line('M62 24v46a12 12 0 0 1-24 0V20a8 8 0 0 1 16 0v46a3.5 3.5 0 0 1-7 0V28', '#9aa3ad', 5)]),
      a('c-bulldog', '집게', [line('M36 40C22 4 78 4 64 40', '#a8863f', 5), fill('M16 42h68l-6 42H22Z', '#caa14f'), fill(box(20, 38, 60, 10, 4), '#e0bb6a')]),
      a('c-safety', '옷핀', [line('M20 66L74 24a9 9 0 1 1 6 12L26 78a9 9 0 1 1-6-12ZM26 70L72 44', '#a5adb8', 4)]),
      a('c-bow', '갈색 리본', [fill('M48 42C26 20 8 24 12 42s20 20 36 6ZM52 42c22-22 40-18 36 0s-20 20-36 6Z', '#7a4a3a'), line('M46 48Q34 66 26 88M54 48q12 18 20 40', '#7a4a3a', 8), fill(circle(50, 45, 8), '#5f372b')]),
      a('c-button', '단추', [fill(circle(50, 50, 38), '#e7a6b4'), line(circle(50, 50, 28), '#cf8797', 3), fill(circle(41, 41, 5) + circle(59, 41, 5) + circle(41, 59, 5) + circle(59, 59, 5), '#ffffff'), line('M41 41l18 18M59 41L41 59', '#8f5563', 2.5)]),
      a('c-wax', '꽃 씰링', [fill(around(14, 36, 9) + circle(50, 50, 36), '#9d3b45'), line(circle(50, 50, 27), '#c2646d', 3), fill(around(6, 12, 8) + circle(50, 50, 6), '#c2646d')]),
      a('c-wax2', '금색 씰링', [fill(around(13, 36, 10) + circle(50, 50, 36), '#c9a04e'), line(circle(50, 50, 27), '#e8cc87', 3), fill('M50 68C36 58 30 50 31 43c2-9 15-10 19 1c4-11 17-10 19-1c1 7-5 15-19 25Z', '#e8cc87')]),
      a('c-pin', '단추 압정', [fill(circle(50, 50, 30), '#6fa8dc'), shine(40, 40)]),
    ],
  },
  {
    title: '빈티지',
    arts: [
      a('v-stamp', '우표', [fill(box(12, 12, 76, 76, 2) + [18, 32, 46, 60, 74].map((p) => circle(p + 4, 12, 4) + circle(p + 4, 88, 4) + circle(12, p + 4, 4) + circle(88, p + 4, 4)).join(''), '#f4ead8'), fill(box(22, 22, 56, 56, 1), '#8fb3b0'), fill(circle(62, 38, 9), '#f6d98b'), fill('M22 78l20-30l16 20l8-10l12 20Z', '#5f7f6c')]),
      a('v-ticket', '티켓', [fill('M6 28h88v16a8 8 0 0 0 0 16v14H6V60a8 8 0 0 0 0-16Z', '#e8d3a8'), line('M70 32v38', '#9c7f52', 1.5), word('TICKET', 38, 50, 14, '#7a5c34'), word('ADMIT ONE', 38, 64, 8, '#7a5c34'), word('27', 82, 56, 14, '#7a5c34')]),
      a('v-envelope', '편지 봉투', [fill(box(8, 24, 84, 56, 4), '#e9dcc3'), line('M10 28l40 30l40-30M10 78l30-28M90 78L60 50', '#b9a27c', 2), fill(circle(50, 58, 9), '#a8434d')]),
      { ...a('v-vinyl', 'LP판', [fill(circle(50, 50, 44), '#33302e'), line(circle(50, 50, 36) + circle(50, 50, 28), '#5b5754', 1), fill(circle(50, 50, 18), '#d9886a'), fill(circle(50, 50, 3), '#fff'), word('side A', 50, 43, 7, '#fff')]), scale: 1.3 },
      a('v-key', '옛 열쇠', [line(circle(32, 32, 16) + circle(32, 32, 7) + 'M44 44l40 40M70 70l-10 10M80 80l-9 9', '#b08a45', 6)]),
      { ...a('v-lace', '레이스 받침', [fill(around(18, 40, 8) + circle(50, 50, 40), '#fffaf0'), line(around(18, 38, 3.5), '#d8c8ac', 1.2), line(circle(50, 50, 29), '#d8c8ac', 1.5), line(around(10, 20, 6), '#d8c8ac', 1.2)]), scale: 1.8 },
      { ...a('v-news', '신문 조각', [fill('M8 20l20-4l18 5l22-6l24 5v62l-18 4l-22-5l-20 6l-24-5Z', '#e9e2d0'), word('THE DAILY', 50, 34, 11, '#4c4640'), line(lines(18, 47, 44, 74, 5) + lines(54, 82, 44, 74, 5), '#8d857a', 1.2)]), scale: 1.7 },
      { ...a('v-film', '필름', [fill(box(4, 24, 92, 52, 3), '#3a3532'), fill([10, 22, 34, 46, 58, 70, 82].map((x) => box(x, 28, 6, 6, 1) + box(x, 66, 6, 6, 1)).join(''), '#f4ead8'), fill([10, 39, 68].map((x) => box(x, 39, 22, 22, 2)).join(''), '#b6a58c')]), scale: 1.8 },
    ],
  },
  {
    title: '과일',
    arts: [
      a('f-apple', '유광 사과', [fill('M50 32c16-12 40-2 40 22c0 22-18 38-28 38c-6 0-7-3-12-3s-6 3-12 3c-10 0-28-16-28-38c0-24 24-34 40-22Z', '#e4444f'), line('M50 32q0-14 8-22', '#7a4a2a', 5), leafOn(54, 18), shine(28, 50)]),
      a('f-cherry', '유광 체리', [line('M30 62q8-36 38-52M70 66q-8-30-2-56', '#5f8f46', 4), fill(circle(28, 70, 20), '#c7203a'), fill(circle(70, 72, 20), '#d92c45'), shine(21, 62), shine(63, 64)]),
      a('f-peach', '복숭아', [fill('M50 30C78 12 96 40 90 62S66 94 50 90C34 94 16 84 10 62S22 12 50 30Z', '#ffab91'), line('M50 30q-10 28 0 56', '#ee8a74', 3), leafOn(50, 22), shine(28, 48)]),
      a('f-melon', '수박', [fill('M6 34h88a44 44 0 0 1-88 0Z', '#4f9a55'), fill('M12 34h76a38 38 0 0 1-76 0Z', '#f6f2d8'), fill('M17 34h66a33 33 0 0 1-66 0Z', '#ef5a64'), fill([[34, 46], [50, 52], [66, 46], [42, 58], [58, 58]].map(([x, y]) => oval(x, y, 2.5, 4)).join(''), '#3a2a24')]),
      a('f-grape', '포도', [line('M50 24V8', '#7a5a3a', 5), fill([[34, 36], [52, 32], [68, 38], [42, 52], [60, 52], [34, 66], [52, 68], [68, 64], [46, 82]].map(([x, y]) => circle(x, y, 12)).join(''), '#8c5fb3'), leafOn(52, 18), shine(30, 32)]),
      a('f-lemon', '레몬', [fill('M10 54C16 30 34 20 54 22c14 1 22 6 28 14q10 2 10 12q-2 8-8 8C80 78 62 88 42 84q-14-2-22-12q-10 0-10-8Z', '#ffdd4a'), shine(32, 44)]),
      a('f-orange', '귤', [fill(circle(50, 56, 36), '#ff9f2e'), leafOn(48, 24), fill(circle(50, 24, 5), '#5f8f46'), shine(34, 46)]),
      a('f-straw', '유광 딸기', [fill('M50 92C22 76 10 52 18 38c8-14 22-8 32-6c10-2 24-8 32 6c8 14-4 38-32 54Z', '#e8394c'), fill('M24 30l18 2l8-18l8 18l18-2l-14 14H38Z', '#5aa84f'), fill([[34, 52], [50, 60], [66, 52], [42, 72], [60, 72]].map(([x, y]) => oval(x, y, 2, 3)).join(''), '#ffe9a8'), shine(30, 50)]),
    ],
  },
  {
    title: '압화',
    arts: [
      ink('p-lavender', '라벤더', [line('M50 96Q46 60 52 14', '#7d9a6a', 2.5), fill([14, 24, 34, 44, 54].map((y, i) => oval(46 - (i % 2) * 3, y + 4, 5, 8) + oval(57 + (i % 2) * 3, y, 5, 8)).join(''), '#9a86c8'), line('M50 80q-16-6-20-20M50 72q14-6 18-18', '#7d9a6a', 2.5)], 1.7),
      ink('p-cosmos', '코스모스', [line('M50 52q6 24-6 44', '#7d9a6a', 2.5), { ...fill(around(8, 20, 12, 50, 36), '#f2a0b8'), opacity: 0.85 }, fill(circle(50, 36, 8), '#e3b23c'), line('M46 76q-14-2-22-14M48 66q12-4 16-14', '#7d9a6a', 2)], 1.6),
      ink('p-fern', '고사리', [line('M26 96Q50 60 72 8', '#6b8f5e', 2.5), fill([[34, 78], [42, 64], [50, 50], [58, 36], [64, 24]].map(([x, y], i) => `M${x} ${y}q${-22 + i * 3} ${-2} ${-24 + i * 3} ${-18 + i}q${18 - i * 2} 2 ${24 - i * 3} ${18 - i}ZM${x} ${y}q${22 - i * 3} ${4} ${28 - i * 3} ${-8}q${-14 + i * 2} ${-8} ${-28 + i * 3} ${8}Z`).join(''), '#86a874')], 1.7),
      ink('p-baby', '안개꽃', [line('M50 96V54M50 70L28 34M50 62l22-32M50 54V18M40 52L18 56M62 46l22 6', '#8aa27a', 1.5), fill([[28, 30], [72, 26], [50, 12], [16, 56], [86, 52], [36, 16], [64, 14], [22, 40], [80, 36], [50, 34]].map(([x, y]) => circle(x, y, 5.5)).join(''), '#ffffff'), fill([[28, 30], [72, 26], [50, 12], [16, 56], [86, 52], [36, 16], [64, 14], [22, 40], [80, 36], [50, 34]].map(([x, y]) => circle(x, y, 1.8)).join(''), '#d9c48a')], 1.6),
      ink('p-euca', '유칼립투스', [line('M30 96Q40 52 74 10', '#7a8f7e', 2.5), { ...fill([[34, 78], [30, 60], [50, 56], [44, 42], [66, 34], [56, 24], [76, 14]].map(([x, y]) => circle(x, y, 10)).join(''), '#8fb3a2'), opacity: 0.85 }], 1.7),
      ink('p-pansy', '팬지', [fill(circle(36, 34, 20) + circle(64, 34, 20), '#7a5fb0'), fill(circle(28, 58, 20) + circle(72, 58, 20), '#e6c9f0'), fill(circle(50, 70, 24), '#ffd45c'), line('M50 52v18M50 52l-16 6M50 52l16 6', '#4b356f', 2.5), fill(circle(50, 52, 5), '#ffb02e')], 1.2),
      ink('p-gingko', '은행잎', [line('M50 96Q52 74 50 56', '#b98f2e', 3), fill('M50 58C26 66 6 46 12 26q14-18 34-8l4 14l4-14q20-10 34 8c6 20-14 40-38 32Z', '#e8bb3e'), line('M50 56L24 32M50 56L36 24M50 56l14-32M50 56l26-24', '#c9982a', 1.2)], 1.2),
      ink('p-maple', '단풍잎', [line('M50 94V62', '#8a4a2a', 3), fill('M50 6l9 22l16-9l-4 24l22-3l-14 18l12 10l-30 4l2 8l-13-8l-13 8l2-8l-30-4l12-10L7 40l22 3l-4-24l16 9Z', '#c9573a')], 1.2),
    ],
  },
];

const [trackers, plans] = TRACKERS;
const sources = [...ART_PAGES, ...MORE];

/** 장의 번호. 인덱스와 바꾼 순서가 이 번호로 저장되므로, 장의 자리를 옮겨도 번호는 그대로다. */
export const PAGE_NO: Record<string, number> = Object.fromEntries([...sources.map((page) => page.title), '티켓', '계획', '식물', '식물 2'].map((title, i) => [title, i]));

/** 사용자가 다이어리에서 놓아 본 순서를 기본으로 한다 */
const ARRANGED: Record<string, string> = {
  상태: 'todo memo dday good birthday pay n-work n-off n-rest n-date n-meet n-exam n-due n-hospital n-gym n-trip n-anniv n-party n-delivery n-study n-plan n-check n-love done important',
  '클립·리본':
    'c-safety c-clip k2-safety c-wax c-wax2 k2-clip-p k2-clip-g k2-clip-y j-paperclip k2-pin-r k2-btn-r c-button k2-btn-y k2-btn-b k2-pin-b k2-bind-p k2-bind-b k2-bind-k c-bulldog k2-twine k2-bow-g k2-bow-y k2-bow-k k2-bow-i c-bow',
  메모지:
    'u-line-pink u-grid-pink u-line-sky u-grid-sky m-check u-line-mint u-grid-mint u-line-lemon u-grid-lemon m-ring u-line-lilac u-grid-lilac u-berry m-apple u-lemon m-tag m-torn m-cloud u-star u-heart u-bear u-cat u-house u-talk u-blank',
  계획: 'k-money k-goal k-wish k-week k-trip k-sleep k-meal k-l-todo k-photo',
};
/** 도장은 이름 순서로 */
const STAMPS = ['참 잘함', '완료', '약속', '칭찬해', 'OK', '최고', '통과', '확인', '노력상', '100점', '화이팅', '비밀', 'NO', '하트 도장', '발바닥 도장', '고마워', '신나', '휴식', '입금', '구매', '청소', '산책', '물 마심', '일찍 잠', 'YES'];
/** 스티커북에서 뺀 그림. 이미 붙인 것은 보여야 한다. */
const REMOVED = new Set(['m-grid', 'm-line', 'c-pin', 'u-flower']);

const drawn = (page: ArtPage): ArtPage => {
  const all = [...page.arts, ...(EXTRA[page.title] ?? []), ...(page.title === '클립·리본' ? [skyClip] : [])].filter((art) => !REMOVED.has(art.id));
  const order = ARRANGED[page.title]?.split(' ') ?? (page.title === '도장' ? STAMPS.map((name) => all.find((art) => art.name === name)?.id ?? name) : []);
  const rank = (id: string) => (order.indexOf(id) + 1 || order.length + 1);
  return { ...page, arts: [...all].sort((x, y) => rank(x.id) - rank(y.id)) };
};

const memoPaper = sources.find((page) => page.title === '메모지')!;
const vintagePage = sources.find((page) => page.title === '빈티지')!;

/** 장마다 25개(계획 9개). 트래커 자리는 티켓이 대신한다. 빈티지는 티켓의 왼쪽 장, 식물은 티켓 다음 장, 메모지는 계획 바로 앞이다. */
export const ALL_PAGES: ArtPage[] = [...sources.filter((page) => page !== memoPaper && page !== vintagePage).map(drawn), drawn(vintagePage), TICKETS, PLANTS, TREES, drawn(memoPaper), drawn(plans)];

const removed = [...sources.flatMap((page) => page.arts), ...Object.values(EXTRA).flat()].filter((art) => REMOVED.has(art!.id)) as Art[];
export const ART = new Map([...ALL_PAGES.flatMap((page) => page.arts), ...LOGO.arts, ...trackers.arts, ...RETIRED, ...removed].map((art) => [art.id, art]));
