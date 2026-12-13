// 장마다 25개가 되도록 더한 그림. art.ts·catalog.ts처럼 모두 직접 그린 것이다.
import { INK, a, box, circle, fill, heart, line, oval, star, text, type Art, type Shape } from './art';

const W = '#ffffff';
const SKIN = '#ffd966';
const eyes = (y: number, gap = 12) => fill(circle(50 - gap, y, 3.5) + circle(50 + gap, y, 3.5), INK);
const cheeks = (y: number, gap = 22) => fill(oval(50 - gap, y, 6, 4) + oval(50 + gap, y, 6, 4), '#ff9d9d');
const smile = (y: number) => line(`M43 ${y}q7 7 14 0`, INK, 3);
const around = (n: number, radius: number, r: number, cx = 50, cy = 50) =>
  Array.from({ length: n }, (_, i) => circle(cx + radius * Math.cos((i * 2 * Math.PI) / n), cy + radius * Math.sin((i * 2 * Math.PI) / n), r)).join('');
const word = (value: string, x: number, y: number, size: number, color = INK): Shape => ({ text: value, x, y, size, fill: color });
const ball = (color: string, r = 34, cy = 56) => fill(circle(50, cy, r), color);
const stem = (color = '#5a8a4a') => line('M50 24q0-12 10-16', color, 5);
const leafTop = fill('M52 20q14-16 30-8q-12 18-30 8Z', '#79bd6e');
const cloud = (color: string, dy = 0) => fill(`M24 ${70 + dy}a17 17 0 0 1 2-34a24 24 0 0 1 46-4a19 19 0 0 1 4 38Z`, color);
const sun = (cx: number, cy: number, r: number) => [fill(star(cx, cy, r * 1.5, r * 1.05, 10), '#ffb53c'), fill(circle(cx, cy, r), '#ffcf4d')];
const drop = (x: number, y: number, color = '#6fb7f0') => fill(`M${x} ${y}q-9 13 0 17q9-4 0-17Z`, color);

// ── 날씨 ─────────────────────────
const weather = [
  a('w-partly', '해와 구름', [...sun(66, 32, 18), cloud('#d6ecfb', 8)]),
  a('w-overcast', '흐림', [cloud('#aeb9c6', -10), cloud('#cfd8e2', 14)]),
  a('w-bolt', '번개', [cloud('#9fb0c8', -12), fill('M52 52L34 78h12l-6 18l26-30H52l8-14Z', '#ffd23f')]),
  a('w-shower', '여우비', [...sun(70, 28, 15), cloud('#bfe3fb', 0), drop(34, 70), drop(52, 76), drop(70, 70)]),
  a('w-snowfall', '눈 오는 날', [cloud('#d9e6f5', -12), fill(circle(30, 72, 6) + circle(52, 84, 6) + circle(72, 70, 6), '#9cc9ef')]),
  a('w-flake', '눈송이', [line('M50 8v84M14 29l72 42M86 29L14 71M38 14l12 10l12-10M38 86l12-10l12 10', '#6fb7f0', 6)]),
  a('w-wind', '바람', [line('M10 34h50a12 12 0 1 0-12-12M10 52h68a13 13 0 1 1-13 13M10 70h32', '#7fb2c9', 7)]),
  a('w-fog', '안개', [cloud('#d5dbe1', -20), line('M16 68h68M26 80h58M18 92h40', '#a9b4c0', 6)]),
  a('w-drop', '물방울', [fill('M50 8C30 38 20 52 20 64a30 28 0 0 0 60 0C80 52 70 38 50 8Z', '#7ec8ff'), eyes(62), smile(70)]),
  a('w-hot', '더움', [fill(box(40, 8, 20, 62, 10), W), ball('#f0606d', 18, 74), line('M50 70V24', '#f0606d', 8), line('M66 22h12M66 36h8M66 50h12', INK, 3)]),
  a('w-cold', '추움', [fill(box(40, 8, 20, 62, 10), W), ball('#5fa8e6', 18, 74), line('M50 70V52', '#5fa8e6', 8), line('M66 22h12M66 36h8M66 50h12', INK, 3)]),
  a('w-night', '별밤', [fill('M52 18a34 34 0 1 0 28 52a28 28 0 0 1-28-52Z', '#ffe27a'), fill(star(70, 24, 12, 5) + star(86, 46, 8, 3.5), '#ffd23f')]),
  a('w-twister', '회오리', [line('M14 18h72M20 32h60M30 46h44M36 60h30M44 74h18M48 88h10', '#8fa3b5', 8)]),
  a('w-boots', '장화', [fill('M30 12h30v54h18a12 12 0 0 1 12 12v10H30Z', '#ffcf4d'), fill(box(28, 10, 34, 12, 4), '#f2b13c'), drop(16, 30), drop(80, 28)]),
  a('w-fan', '부채', [fill('M50 78L8 36a60 52 0 0 1 84 0Z', '#9fd8c4'), line('M50 78L24 24M50 78V18M50 78l26-54', W, 3), line('M50 76v18', '#a8855a', 8)]),
  a('w-petal', '벚꽃비', [fill(oval(30, 30, 12, 9) + oval(68, 24, 9, 12) + oval(52, 58, 13, 9) + oval(24, 72, 9, 11) + oval(78, 70, 12, 9), '#ffb7cd')]),
  a('w-autumn', '낙엽', [fill('M50 8l9 20l18-8l-6 24l23 4l-20 16l6 12l-24-4l-4 20l-6-20l-24 4l6-12L8 48l23-4l-6-24l18 8Z', '#e3883f'), line('M50 40v52', '#8a4a2a', 3)]),
];

// ── 기분 ─────────────────────────
const mood = (id: string, name: string, color: string, ...parts: Shape[]) => a(id, name, [ball(color, 40, 50), ...parts]);
const shut = line('M28 44q8-8 16 0M56 44q8-8 16 0', INK, 3.5);
const moods = [
  mood('f-joy', '신남', SKIN, shut, fill('M32 58h36q-4 22-18 22t-18-22Z', INK), fill(oval(50, 74, 9, 5), '#ff8a8a'), cheeks(58, 28)),
  mood('f-calm', '편안', '#c9ecc0', line('M28 46q8 7 16 0M56 46q8 7 16 0', INK, 3.5), smile(63), cheeks(57)),
  mood('f-shy', '부끄', SKIN, eyes(44), fill(oval(28, 58, 11, 7) + oval(72, 58, 11, 7), '#ff8f8f'), line('M44 66q6 3 12 0', INK, 3)),
  mood('f-sick', '아픔', '#d9ecb0', line('M30 40l12 8M70 40l-12 8', INK, 3.5), fill(box(30, 56, 40, 24, 8), W), line('M30 60L14 52M70 60l16-8M36 64h28M36 72h28', '#a8c8dc', 2.5)),
  mood('f-sweat', '당황', SKIN, eyes(46), line('M40 68q5-5 10 0t10 0', INK, 3), drop(78, 18)),
  mood('f-blank', '멍', '#e4e0da', eyes(46), line('M40 66h20', INK, 3.5)),
  mood('f-tongue', '메롱', SKIN, eyes(42), line('M36 60h28', INK, 3.5), fill('M42 60h18v10a9 9 0 0 1-18 0Z', '#ff7f8f')),
  mood('f-cry', '펑펑', SKIN, line('M28 40h16M56 40h16', INK, 3.5), fill(box(31, 44, 10, 34, 5) + box(59, 44, 10, 34, 5), '#7ec8ff'), fill(oval(50, 68, 8, 7), INK)),
  mood('f-adore', '푹 빠짐', SKIN, fill('M34 52c-18-12-10-27 0-17c10-10 18 5 0 17ZM66 52c-18-12-10-27 0-17c10-10 18 5 0 17Z', '#ef5d74'), fill('M34 62h32q-4 18-16 18t-16-18Z', INK)),
  mood('f-star', '반했음', SKIN, fill(star(34, 42, 12, 5) + star(66, 42, 12, 5), '#ff8a3c'), smile(64)),
  mood('f-pout', '삐짐', '#ffc98a', line('M28 40h14M58 40h14', INK, 3.5), eyes(48), line('M42 70q8-10 16 0', INK, 3.5), cheeks(62, 28)),
  mood('f-fever', '열남', '#ff9a85', line('M30 46h12M58 46h12', INK, 3.5), line('M40 68q10-6 20 0', INK, 3.5), fill(box(30, 16, 40, 14, 6), '#d6efff')),
  mood('f-pale', '오싹', '#bfd8f5', eyes(46), fill(oval(50, 68, 9, 8), INK), line('M28 22v14M40 18v14M52 18v14', '#6f8fc0', 3)),
  mood('f-angel', '천사', '#ffe9b0', shut, smile(62), cheeks(56), line(oval(50, 10, 20, 6), '#f2b13c', 5)),
  mood('f-devil', '장난', '#b79ae0', fill('M16 26L14 4l20 12ZM84 26l2-22l-20 12Z', '#8a62c4'), line('M30 40l14 6M70 40l-14 6', INK, 3.5), eyes(52), line('M36 64q14 14 28 0', INK, 3.5)),
  mood('f-yum', '맛있다', SKIN, shut, line('M34 60q16 16 32 0', INK, 3.5), fill('M58 68q12 2 8 12q-10 4-8-12Z', '#ff7f8f'), cheeks(56, 27)),
  mood('f-idea', '번뜩', SKIN, eyes(46), smile(64), fill(star(80, 18, 14, 6), '#ffb02e')),
];

// ── 음식 ─────────────────────────
const food = [
  a('d-donut', '도넛', [ball('#e7a95c', 38, 52), fill('M50 18c20 0 34 14 34 30q-8 12-16 2q-8 14-18 2q-10 14-18 0q-8 10-16-4c0-16 14-30 34-30Z', '#ff9ec0'), fill(circle(50, 50, 12), W), fill(box(34, 28, 10, 4, 2) + box(60, 34, 4, 10, 2) + box(30, 42, 4, 8, 2), '#fff2a8')]),
  a('d-pizza', '피자', [fill('M10 24q40-24 80 0L50 94Z', '#ffd466'), fill('M10 24q40-24 80 0l-6 10q-34-18-68 0Z', '#d99a55'), fill(circle(38, 42, 8) + circle(62, 46, 8) + circle(50, 68, 7), '#e0564c')]),
  a('d-burger', '햄버거', [fill('M12 42q4-30 38-30t38 30Z', '#e7a95c'), fill(box(10, 46, 80, 10, 5), '#79bd6e'), fill(box(14, 56, 72, 14, 7), '#8a5a3c'), fill(box(14, 72, 72, 16, 8), '#e7a95c'), fill(oval(34, 26, 4, 2) + oval(52, 20, 4, 2) + oval(68, 28, 4, 2), '#fff0c8')]),
  a('d-riceball', '주먹밥', [fill('M50 10q10 0 22 26t18 36q4 20-14 20H24q-18 0-14-20q6-10 18-36t22-26Z', W), fill(box(34, 62, 32, 30, 3), '#3f4a3a'), eyes(46, 10), cheeks(54, 20)]),
  a('d-ramen', '라면', [line('M30 38q8-10 0-22M52 38q8-10 0-22', '#c9c0b4', 4), fill('M8 46h84q-4 40-42 42Q12 86 8 46Z', '#e0564c'), fill(oval(50, 46, 40, 10), '#ffd466'), line('M22 46q8-8 14 0t14 0t14 0t14 0', '#f2a83c', 3)]),
  a('d-egg', '계란프라이', [fill('M50 10c24-4 44 14 38 34c12 20-6 46-30 42c-20 14-50-2-46-24C0 40 22 8 50 10Z', W), ball('#ffc93c', 20, 50), eyes(48, 8), smile(56)]),
  a('d-cookie', '쿠키', [ball('#d9a066', 38, 52), fill(circle(34, 38, 6) + circle(62, 34, 5) + circle(70, 60, 6) + circle(40, 68, 5) + circle(52, 52, 4), '#6d4a33')]),
  a('d-candy', '사탕', [fill('M30 50L8 30v40ZM70 50l22-20v40Z', '#ff9ec0'), ball('#ff7f9c', 24, 50), line('M38 36q14 6 10 30M54 32q14 10 8 34', W, 4)]),
  a('d-lolli', '막대사탕', [line('M50 60v34', '#c9c0b4', 6), ball('#ffd466', 30, 38), line('M50 38a6 6 0 0 1 12 0a14 14 0 0 1-26 0a22 22 0 0 1 42-6', '#ef6a5f', 5)]),
  a('d-pudding', '푸딩', [fill(oval(50, 86, 42, 8), '#d6e8f5'), fill('M22 82l10-50h36l10 50Z', '#ffe08a'), fill('M30 42l2-10h36l2 10q-6 12-10 0q-8 14-14 0q-6 10-10 0Z', '#a8663c'), eyes(60, 10), smile(68)]),
  a('d-milk', '우유', [fill('M26 34h48v56H26Z', W), fill('M26 34l12-22h24l12 22Z', '#a9d4f5'), fill(box(26, 52, 48, 22, 0), '#7ec8ff'), word('MILK', 50, 68, 15, W)]),
  a('d-cupcake', '컵케이크', [fill('M22 56h56l-8 36H30Z', '#c98f6b'), fill('M16 58q-4-18 16-20q2-22 24-20q16 2 14 18q20 2 14 22Z', '#ffc1d6'), ball('#e0564c', 8, 16)]),
  a('d-dumpling', '만두', [fill('M8 70q2-46 42-46t42 46q-42 18-84 0Z', '#f7e6c4'), line('M34 30l6 16M50 24v18M66 30l-6 16', '#d9bd8c', 3), eyes(58, 12), cheeks(66, 24)]),
  a('d-gimbap', '김밥', [ball('#35422f', 40, 50), ball(W, 32, 50), fill(box(34, 40, 14, 14, 2), '#ffd23f'), fill(box(52, 38, 14, 14, 2), '#f08a4b'), fill(box(38, 56, 24, 12, 2), '#79bd6e')]),
  a('d-sushi', '초밥', [fill(box(12, 48, 76, 36, 18), W), fill('M8 50q10-30 42-30t42 30q-42 16-84 0Z', '#ff9a6b'), line('M30 34l8 18M48 28l8 24M66 32l6 18', '#ffd0b8', 3)]),
  a('d-popcorn', '팝콘', [fill(circle(34, 30, 14) + circle(52, 22, 15) + circle(70, 32, 13) + circle(48, 38, 14), '#fff0b8'), fill('M22 40h56l-8 52H30Z', W), fill('M34 40h10l-2 52h-6ZM58 40h10l-6 52h-6Z', '#e0564c')]),
  a('d-fries', '감자튀김', [fill(box(32, 14, 8, 40, 3) + box(44, 8, 8, 46, 3) + box(56, 18, 8, 36, 3) + box(66, 12, 8, 42, 3), '#ffd23f'), fill('M20 44h60l-8 48H28Z', '#e0564c'), smile(68)]),
];

// ── 꽃과 풀 ──────────────────────
const tulip = (id: string, name: string, color: string) =>
  a(id, name, [line('M50 56v36', '#5fae62', 6), fill('M50 84q-24 0-28-22q24 0 28 22ZM50 78q22-2 26-22q-22 2-26 22Z', '#82c67f'), fill('M28 18l12 12l10-18l10 18l12-12v22a22 20 0 0 1-44 0Z', color)]);
const bloom = (id: string, name: string, petal: string, heartColor: string, n = 5) =>
  a(id, name, [fill(around(n, 24, n > 6 ? 13 : 18), petal), ball(heartColor, 13, 50)]);
const greens = [
  tulip('g-tulip-y', '노랑 튤립', '#ffd23f'),
  tulip('g-tulip-p', '보라 튤립', '#b79ae0'),
  bloom('g-blossom', '벚꽃', '#ffc1d6', '#ef6a92'),
  bloom('g-violet', '제비꽃', '#9d8ae0', '#ffe27a'),
  bloom('g-cosmos', '코스모스', '#ff8fb8', '#ffcf4d', 8),
  bloom('g-buttercup', '미나리아재비', '#ffd84d', '#e59b2f'),
  bloom('g-forget', '물망초', '#8fc4f2', '#fff2a8'),
  a('g-rose', '장미', [line('M50 56v36', '#4f8a52', 6), fill('M50 78q-22 2-24-18q22-2 24 18Z', '#6aa860'), ball('#e0485c', 28, 36), line('M50 36a6 6 0 0 1 10 4a13 13 0 0 1-24-2a19 19 0 0 1 36-8', '#ffb0bb', 4)]),
  a('g-pot', '화분', [line('M50 60V30', '#5fae62', 5), fill('M50 40q-28 2-30-24q28-2 30 24ZM50 34q26 0 30-24q-28-2-30 24Z', '#79bd6e'), fill('M26 60h48l-7 32H33Z', '#d98b62'), fill(box(22, 56, 56, 10, 4), '#e39b73')]),
  a('g-ginkgo', '은행잎', [line('M50 58q4 22 14 34', '#c9a02f', 5), fill('M50 62C18 56 6 36 14 18q16-12 34 6l2 12l2-12q18-18 34-6c8 18-4 38-36 44Z', '#ffd23f')]),
  a('g-maple', '단풍', [line('M50 94V62', '#8a4a2a', 4), fill('M50 6l9 22l16-9l-4 24l22-3l-14 18l12 10l-30 4l2 8l-13-8l-13 8l2-8l-30-4l12-10L7 40l22 3l-4-24l16 9Z', '#e0563f')]),
  a('g-tree', '나무', [fill(box(43, 58, 14, 34, 4), '#a8754c'), fill(circle(50, 34, 24) + circle(30, 50, 18) + circle(70, 50, 18), '#79bd6e')]),
  a('g-pine', '소나무', [fill(box(44, 70, 12, 22, 3), '#8a5a3c'), fill('M50 6l24 30H62l22 30H16l22-30H26Z', '#4f9a6a')]),
  a('g-lavender', '라벤더', [line('M40 94q4-30 6-52M62 94q-4-26 0-46', '#7aa86a', 4), fill([14, 26, 38].map((y) => oval(41, y + 6, 7, 6) + oval(52, y, 7, 6)).join('') + oval(62, 44, 7, 7) + oval(66, 32, 6, 6), '#a88ae0')]),
  a('g-bouquet', '꽃다발', [fill(circle(32, 30, 15), '#ff8fa8'), fill(circle(68, 30, 15), '#ffd23f'), fill(circle(50, 18, 15), '#b79ae0'), fill('M20 40h60L50 94Z', '#d9c2a0'), fill('M50 66l-18-8v16ZM50 66l18-8v16Z', '#e0564c')]),
  a('g-dandelion', '민들레', [line('M50 52v42', '#7aa86a', 4), line('M50 34V6M50 34l20-20M50 34h28M50 34l20 20M50 34v26M50 34L30 54M50 34H22M50 34L30 14', '#c9c3b8', 3), fill([[50, 6], [70, 14], [78, 34], [70, 54], [30, 54], [22, 34], [30, 14]].map(([x, y]) => circle(x, y, 5)).join(''), W), ball('#e7b86a', 8, 34)]),
  a('g-grass', '풀', [fill('M12 90q4-40 14-56q0 30 6 40q2-40 18-60q-4 40 4 54q4-30 20-44q-8 32-2 46q6-18 16-24q-8 22-4 44Z', '#79bd6e')]),
];

// ── 꾸밈 ─────────────────────────
const hearts = (id: string, name: string, color: string) => a(id, name, [fill(heart, color), line('M22 36q2-12 14-13', W, 5)]);
const stars = (id: string, name: string, color: string) => a(id, name, [fill(star(50, 52, 44, 21), color), eyes(50, 9), smile(59)]);
const bow = (id: string, name: string, color: string, knot: string) =>
  a(id, name, [fill('M48 46C28 22 8 24 10 44s18 26 38 8ZM52 46c20-24 40-22 38-2s-18 26-38 8Z', color), fill('M46 52L28 90l14-4l8 8l6-38ZM54 52l18 38l-14-4l-8 8l-6-38Z', color), ball(knot, 10, 48)]);
const decos = [
  hearts('q-heart-p', '분홍 하트', '#ffb0c8'),
  hearts('q-heart-y', '노랑 하트', '#ffd23f'),
  hearts('q-heart-g', '초록 하트', '#8fd08f'),
  hearts('q-heart-b', '파랑 하트', '#7ec8ff'),
  hearts('q-heart-v', '보라 하트', '#b79ae0'),
  stars('q-star-p', '분홍 별', '#ffaec6'),
  stars('q-star-b', '파랑 별', '#a9d8ff'),
  stars('q-star-v', '보라 별', '#c8b2ee'),
  bow('q-bow-r', '빨강 리본', '#e0564c', '#b83e36'),
  bow('q-bow-b', '하늘 리본', '#8cc8f0', '#5aa6da'),
  bow('q-bow-v', '보라 리본', '#c0a6ea', '#9a7cd0'),
  a('q-arrow', '큐피드', [fill(heart, '#ff7f9c'), line('M6 82L90 14M90 14H72M90 14v18M12 66v16h16', INK, 4)]),
  a('q-note', '음표', [line('M42 72V18q24 4 28 24', '#7a6ad1', 8), fill(oval(30, 74, 15, 12), '#7a6ad1')]),
  a('q-shoot', '별똥별', [line('M10 90l34-34M10 66l24-24M34 90l24-24', '#ffc93c', 5), fill(star(64, 36, 28, 13), '#ffd84d')]),
  a('q-gem', '보석', [fill('M26 16h48l18 24L50 90L8 40Z', '#7fd3e8'), fill('M26 16l10 24H8ZM74 16L64 40h28ZM36 40h28L50 90Z', '#b5e8f5')]),
  a('q-clover', '행운', [fill(circle(36, 36, 17) + circle(64, 36, 17) + circle(36, 62, 17) + circle(64, 62, 17), '#8fd07f'), line('M50 50q4 28 22 42', '#5a9a52', 5)]),
  a('q-drops', '방울방울', [fill(circle(34, 62, 24), '#ffc1d6'), fill(circle(68, 38, 18), '#b8dcf8'), fill(circle(70, 76, 12), '#d4c4f2'), line('M24 54q4-8 12-9', W, 4)]),
];

// ── 메모 ─────────────────────────
const tag = (id: string, value: string, color: string, size = 21): Art => a(id, value, [fill(box(6, 32, 88, 36, 18), color), text(value, 50 + size / 3, size, W)]);
const tags = [
  tag('n-work', '출근', '#7a9fd6', 24),
  tag('n-off', '퇴근', '#8dbb7a', 24),
  tag('n-rest', '휴무', '#f2a0b8', 24),
  tag('n-date', '약속', '#ef8a6b', 24),
  tag('n-meet', '회의', '#8186c9', 24),
  tag('n-exam', '시험', '#e0564c', 24),
  tag('n-due', '마감', '#c95f7a', 24),
  tag('n-hospital', '병원', '#6fbfb0', 24),
  tag('n-gym', '운동', '#f2933c', 24),
  tag('n-trip', '여행', '#5fb0e8', 24),
  tag('n-anniv', '기념일', '#d07ac0', 22),
  tag('n-party', '회식', '#b58563', 24),
  tag('n-delivery', '택배', '#c9a25a', 24),
  tag('n-study', '공부', '#6f9a8a', 24),
  tag('n-plan', 'PLAN', '#9ab0c8', 23),
  tag('n-check', 'CHECK', '#7fae8a', 20),
  tag('n-love', 'LOVE', '#ff8fa8', 23),
];

// ── 동물 ─────────────────────────
const head = (color: string, ...behind: Shape[]) => [...behind, fill(oval(50, 56, 36, 32), color)];
const critters = [
  a('z-hamster', '햄스터', [...head('#f5c987', fill(circle(24, 28, 11) + circle(76, 28, 11), '#e0a862')), fill(oval(34, 66, 15, 13) + oval(66, 66, 15, 13), W), eyes(50), cheeks(66), fill(oval(50, 60, 4, 3), '#ef6a92')]),
  a('z-fox', '여우', [fill('M14 48L16 8l30 22ZM86 48L84 8L54 30Z', '#f08a4b'), fill('M50 92C26 82 10 66 12 46q38-30 76 0c2 20-14 36-38 46Z', '#f08a4b'), fill('M50 92C32 84 18 72 16 56q20 4 34 18q14-14 34-18c-2 16-16 28-34 36Z', W), eyes(52, 15), fill(oval(50, 78, 6, 4), INK)]),
  a('z-tiger', '호랑이', [...head('#ffb347', fill(circle(24, 30, 13) + circle(76, 30, 13), '#ffb347')), line('M50 26v12M38 28l4 10M62 28l-4 10M16 56h12M84 56H72', '#7a4a2a', 4), eyes(52), fill(oval(50, 68, 13, 10), W), fill(oval(50, 63, 5, 3), INK), smile(70)]),
  a('z-lion', '사자', [fill(around(11, 34, 13, 50, 52), '#d98b3c'), ball('#ffd07a', 28, 52), eyes(46, 10), fill(oval(50, 58, 5, 4), INK), smile(63)]),
  a('z-monkey', '원숭이', [fill(circle(14, 52, 13) + circle(86, 52, 13), '#c99a72'), ball('#a8754c', 36, 52), fill(circle(38, 48, 14) + circle(62, 48, 14) + oval(50, 66, 24, 17), '#f3dcc0'), eyes(48), smile(68)]),
  a('z-koala', '코알라', [fill(circle(18, 38, 17) + circle(82, 38, 17), '#a9b4bf'), fill(circle(18, 38, 9) + circle(82, 38, 9), '#f2d6dc'), fill(oval(50, 56, 32, 30), '#a9b4bf'), eyes(48, 15), fill(oval(50, 60, 9, 13), INK)]),
  a('z-penguin', '펭귄', [fill(oval(50, 52, 34, 42), '#4a5568'), fill(oval(50, 62, 24, 30), W), eyes(40, 11), fill('M42 48h16l-8 10Z', '#ff9a3c'), fill(oval(36, 93, 10, 5) + oval(64, 93, 10, 5), '#ff9a3c')]),
  a('z-duck', '오리', [ball('#ffe066', 34, 50), eyes(42, 13), fill(oval(50, 60, 20, 10), '#ff9a3c'), line('M34 60h32', '#d9742a', 2), cheeks(54, 24)]),
  a('z-cow', '젖소', [fill(oval(16, 40, 13, 8) + oval(84, 40, 13, 8), '#f3d9c0'), ...head(W), fill('M22 36q14-12 22 4q-8 14-22 4ZM76 62q-10 2-10-14q14-8 18 2Z', '#4a3f3a'), eyes(50), fill(oval(50, 72, 20, 12), '#ffc1cc'), fill(circle(43, 72, 3) + circle(57, 72, 3), INK)]),
  a('z-sheep', '양', [fill(around(10, 28, 14, 50, 46), '#f4f1ea'), fill(oval(50, 58, 22, 24), '#f3d9c0'), eyes(54, 9), smile(66)]),
  a('z-whale', '고래', [line('M34 26q-4-16-14-14M34 26q4-16 14-14', '#7ec8ff', 4), fill('M8 58q0-30 38-30t36 30l12-16l2 30l-14-4q-8 22-36 22Q8 90 8 58Z', '#6fa8dc'), fill('M14 68q30 16 60 0q-8 20-30 20t-30-20Z', '#e3f0fb'), fill(circle(28, 54, 4), INK)]),
  a('z-fish', '물고기', [fill('M8 50q26-38 58-6l26-20v52L66 56Q34 88 8 50Z', '#ff9a6b'), fill(circle(26, 44, 4), INK), line('M42 36q10 14 0 28', W, 4)]),
  a('z-octo', '문어', [fill('M16 56q0-44 34-44t34 44v18q0 14-9 10t-5-12q-2 22-10 22t-6-18q-2 18-8 18t-6-18q-2 18-10 16t-6-20q-2 14-9 12t-5-12Z', '#ff8f9c'), eyes(46), cheeks(56), smile(56)]),
  a('z-owl', '부엉이', [fill('M20 24L18 6l20 10ZM80 24l2-18l-20 10Z', '#a8754c'), fill(oval(50, 54, 36, 38), '#a8754c'), fill(oval(50, 68, 22, 22), '#f3dcc0'), fill(circle(36, 40, 15) + circle(64, 40, 15), W), eyes(40, 14), fill('M44 52h12l-6 10Z', '#ff9a3c')]),
  a('z-hedgehog', '고슴도치', [fill(star(50, 48, 44, 30, 14), '#8a6a50'), fill(oval(50, 62, 28, 24), '#f3dcc0'), eyes(56, 11), fill(oval(50, 68, 5, 4), INK), cheeks(68, 19)]),
  a('z-butterfly', '나비', [fill('M48 48C30 6 2 14 10 40s24 22 38 12ZM52 48c18-42 46-34 38-8S66 62 52 52Z', '#b79ae0'), fill('M48 54C24 52 14 72 26 82s22-8 22-24ZM52 54c24-2 34 18 22 28s-22-8-22-24Z', '#ffaec6'), line('M50 34v46M50 36L40 18M50 36l10-18', INK, 4)]),
  a('z-bee', '꿀벌', [fill(oval(36, 30, 16, 20) + oval(64, 30, 16, 20), '#d6efff'), fill(oval(50, 60, 34, 28), '#ffd23f'), line('M46 36v48M64 40v40', INK, 8), fill(circle(28, 56, 4), INK), line('M22 66q6 6 12 2', INK, 3)]),
];

// ── 일상 ─────────────────────────
const daily = [
  a('l-clock', '시계', [ball(W, 38, 50), line(circle(50, 50, 38), '#7a9fd6', 8), line('M50 28v22l16 10', INK, 5)]),
  a('l-alarm', '알람', [fill(circle(22, 22, 13) + circle(78, 22, 13), '#ef8a6b'), line('M30 82l-10 12M70 82l10 12', INK, 5), ball('#ffd9a0', 34, 54), line('M50 36v18h14', INK, 5)]),
  a('l-phone', '휴대폰', [fill(box(28, 6, 44, 88, 10), '#4a5568'), fill(box(33, 16, 34, 64, 3), '#bfe3fb'), fill(circle(50, 87, 3.5), W)]),
  a('l-laptop', '노트북', [fill(box(18, 18, 64, 46, 6), '#8f9aa6'), fill(box(24, 24, 52, 34, 2), '#cfe8ff'), fill('M8 68h84l-6 14H14Z', '#b9c4cf')]),
  a('l-car', '자동차', [fill('M20 46l10-22h40l10 22Z', '#ef6a5f'), fill(box(8, 44, 84, 32, 12), '#ef6a5f'), fill(box(33, 29, 15, 15, 2) + box(53, 29, 15, 15, 2), '#d6efff'), fill(circle(27, 78, 11) + circle(73, 78, 11), INK)]),
  a('l-bus', '버스', [fill(box(14, 10, 72, 70, 12), '#ffcf4d'), fill(box(22, 22, 25, 26, 4) + box(53, 22, 25, 26, 4), '#d6efff'), fill(circle(30, 82, 10) + circle(70, 82, 10), INK), fill(circle(28, 64, 5) + circle(72, 64, 5), W)]),
  a('l-bike', '자전거', [line(circle(24, 68, 18) + circle(76, 68, 18), INK, 5), line('M24 68l18-30h28M42 38l14 30h-32M56 68l16-38h-8M36 34h14', '#e0564c', 5)]),
  a('l-bulb', '아이디어', [ball('#ffe066', 30, 40), fill(box(38, 66, 24, 20, 4), '#b9c4cf'), line('M38 74h24M38 80h24M42 42l8 10l8-10M50 52v14', '#a8855a', 3)]),
  a('l-key', '열쇠', [line(circle(30, 36, 18), '#e7b23c', 11), line('M42 50l40 40M64 72l12-12M76 84l10-10', '#e7b23c', 10)]),
  a('l-pill', '약', [fill(box(10, 34, 80, 32, 16), W), fill('M26 34h24v32H26a16 16 0 0 1 0-32Z', '#ef6a5f'), line(box(10, 34, 80, 32, 16), '#c9b8b0', 2)]),
  a('l-tooth', '치과', [fill('M20 30q4-24 30-14q26-10 30 14q4 22-8 34q-2 28-12 28t-10-22q-10 0-10 0q0 22-10 22T28 64Q16 52 20 30Z', W), line('M20 30q4-24 30-14q26-10 30 14', '#b8dcf8', 4), eyes(42), smile(50)]),
  a('l-dumbbell', '아령', [fill(box(10, 28, 16, 44, 6) + box(74, 28, 16, 44, 6), '#6a7686'), fill(box(24, 36, 10, 28, 4) + box(66, 36, 10, 28, 4), '#8f9aa6'), fill(box(32, 44, 36, 12, 3), '#b9c4cf')]),
  a('l-bag', '가방', [line('M34 34q0-24 16-24t16 24', '#a8754c', 6), fill(box(16, 32, 68, 58, 12), '#c98f5c'), fill(box(30, 52, 40, 24, 6), '#e0aa76'), fill(box(45, 48, 10, 12, 3), '#ffe27a')]),
  a('l-shoe', '신발', [fill('M8 40h28q8 20 36 22q22 4 20 18H8Z', '#7ec8ff'), fill(box(8, 74, 84, 12, 6), W), line('M40 54l8-8M50 60l8-8', W, 4)]),
  a('l-shirt', '빨래', [fill('M32 14L8 30l12 20l12-6v46h36V44l12 6l12-20l-24-16q-8 12-18 12t-18-12Z', '#9fd8c4')]),
  a('l-movie', '영화', [fill(box(10, 36, 80, 52, 6), '#4a3f3a'), fill('M10 36l4-20l76 6l-2 14Z', '#4a3f3a'), line('M26 18l8 16M48 20l8 16M70 22l8 14', W, 6), fill('M40 50l26 14l-26 14Z', W)]),
  a('l-money', '용돈', [fill(box(8, 26, 84, 50, 8), '#9fd08f'), ball('#d9f0cf', 17, 51), word('₩', 50, 59, 22, '#4f8a52')]),
];

// ── 메모지 ───────────────────────
const rules = [28, 42, 56, 70, 84].map((y) => `M20 ${y}h60`).join('');
const squares = [22, 36, 50, 64, 78].map((v) => `M${v} 18v68M16 ${v}h68`).join('');
/** 위에 아무것도 붙지 않은 색 메모지 */
const sheetMemo = (id: string, name: string, paper: string, rule: Shape): Art => ({ ...a(id, name, [fill(box(12, 8, 76, 86, 4), paper), rule]), scale: 2.4 });
const memos = (
  [
    ['pink', '분홍', '#ffe3ec', '#eab9c8'],
    ['sky', '하늘', '#e3f2fd', '#bcd8ec'],
    ['mint', '민트', '#e2f5ec', '#b8ddcc'],
    ['lemon', '레몬', '#fff7c9', '#e8da92'],
    ['lilac', '라일락', '#f0e9fb', '#d3c4ee'],
  ] as const
).flatMap(([id, name, paper, rule]) => [sheetMemo(`u-line-${id}`, `${name} 줄 메모`, paper, line(rules, rule, 0.9)), sheetMemo(`u-grid-${id}`, `${name} 모눈 메모`, paper, line(squares, rule, 0.5))]);

/** 아무것도 없는 흰 메모지. 흰 종이 위에서도 보이게 아래쪽에 옅은 그림자를 겹쳐 둔다 */
const blankMemo: Art = {
  ...a('u-blank', '흰 메모지', [
    { ...fill(box(16, 13, 76, 86, 3), '#000000'), opacity: 0.05 },
    { ...fill(box(15, 11.5, 76, 86, 3), '#000000'), opacity: 0.07 },
    { ...fill(box(13.5, 10, 76, 86, 3), '#000000'), opacity: 0.09 },
    fill(box(12, 8, 76, 86, 3), '#ffffff'),
    line(box(12, 8, 76, 86, 3), '#e3e0d9', 0.6),
  ]),
  scale: 2.4,
};

/** 모양 메모지. 가운데 밝은 곳에 글을 쓴다. */
const shaped = (id: string, name: string, shapes: Shape[]): Art => ({ ...a(id, name, shapes), scale: 2.4 });
const PAPER = '#fffaf0';
const HEART = 'M50 92C18 70 4 52 6 33c2-26 32-32 44-9c12-23 42-17 44 9c2 19-12 37-44 59Z';
const shapedMemos = [
  shaped('u-heart', '하트 메모지', [fill(HEART, '#ff9db4'), fill('M50 80C27 63 16 50 17 36c2-18 23-21 33-4c10-17 31-14 33 4c1 14-10 27-33 44Z', PAPER)]),
  shaped('u-star', '별 메모지', [fill(star(50, 52, 50, 31), '#ffcf4d'), fill(circle(50, 54, 25), PAPER)]),
  shaped('u-bear', '곰 메모지', [fill(circle(22, 22, 16) + circle(78, 22, 16), '#c08a60'), fill(circle(22, 22, 8) + circle(78, 22, 8), '#f3dcc0'), fill(oval(50, 56, 42, 38), '#c08a60'), fill(oval(50, 64, 33, 26), PAPER), fill(circle(36, 32, 3.5) + circle(64, 32, 3.5), INK)]),
  shaped('u-cat', '고양이 메모지', [fill('M12 46L14 6l28 18h16l28-18l2 40Z', '#9aa6b8'), fill(oval(50, 56, 42, 36), '#9aa6b8'), fill(box(20, 42, 60, 42, 18), PAPER), fill(circle(36, 32, 3.5) + circle(64, 32, 3.5), INK), line('M6 50l14 3M6 62l14-1M94 50l-14 3M94 62l-14-1', INK, 2)]),
  shaped('u-berry', '딸기 메모지', [fill('M50 96C20 80 8 54 16 38c8-14 24-10 34-8c10-2 26-6 34 8c8 16-4 42-34 58Z', '#ef5a68'), fill('M22 32l20 0l8-24l8 24l20 0l-16 14H38Z', '#5aa84f'), fill(box(27, 44, 46, 32, 12), PAPER)]),
  shaped('u-lemon', '레몬 메모지', [fill('M6 56C12 30 32 18 54 20c16 1 26 8 32 18q10 3 10 12q-2 9-9 9C78 80 62 90 42 86q-16-2-24-14q-12 0-12-16Z', '#ffdd4a'), fill(oval(50, 54, 33, 24), PAPER), fill('M56 20q10-16 26-12q-8 16-26 12Z', '#79bd6e')]),
  shaped('u-talk', '말풍선 메모지', [fill('M18 10h64q12 0 12 12v44q0 12-12 12H46L24 94l4-16H18Q6 78 6 66V22q0-12 12-12Z', '#8fd0c0'), fill(box(13, 17, 74, 54, 8), PAPER)]),
  shaped('u-house', '집 메모지', [fill(box(66, 14, 10, 22, 1), '#a8754c'), fill('M50 4L96 44H4Z', '#ef7d6a'), fill(box(14, 42, 72, 52, 3), '#e9c79a'), fill(box(20, 46, 60, 42, 3), PAPER)]),
  shaped('u-flower', '꽃 메모지', [fill(Array.from({ length: 8 }, (_, i) => circle(50 + 31 * Math.cos((i * Math.PI) / 4), 50 + 31 * Math.sin((i * Math.PI) / 4), 16)).join(''), '#c9aef0'), fill(circle(50, 50, 33), PAPER)]),
];

// ── 도장 ─────────────────────────
const stamp = (id: string, value: string, color: string, size: number): Art => ({
  ...a(id, value, [line(circle(50, 50, 43), color, 4), line(circle(50, 50, 35), color, 1.5), text(value, 50 + size / 3, size, color)]),
  flat: true,
  scale: 1.1,
});
const RED = '#d9534f';
const BLUE = '#3f6fb5';
const GREEN = '#3f8a5a';
const stamps = [
  stamp('o-pass', '통과', RED, 26),
  stamp('o-confirm', '확인', RED, 26),
  stamp('o-effort', '노력상', RED, 21),
  stamp('o-hundred', '100점', RED, 21),
  stamp('o-cheer', '화이팅', RED, 21),
  stamp('o-thanks', '고마워', BLUE, 21),
  stamp('o-fun', '신나', BLUE, 26),
  stamp('o-rest', '휴식', BLUE, 26),
  stamp('o-pay', '입금', BLUE, 26),
  stamp('o-buy', '구매', BLUE, 26),
  stamp('o-clean', '청소', GREEN, 26),
  stamp('o-walk', '산책', GREEN, 26),
  stamp('o-water', '물 마심', GREEN, 18),
  stamp('o-early', '일찍 잠', GREEN, 18),
  stamp('o-no', 'NO', RED, 32),
  stamp('o-yes', 'YES', GREEN, 28),
  stamp('o-secret', '비밀', RED, 26),
];

// ── 낙서 ─────────────────────────
const scribble = (id: string, name: string, d: string, color = INK, width = 4): Art => ({ ...a(id, name, [line(d, color, width)]), flat: true });
const doodles = [
  scribble('s-wave', '물결', 'M6 50q11-16 22 0t22 0t22 0t22 0', '#3f6fb5', 5),
  scribble('s-zigzag', '지그재그', 'M6 60l14-22l14 22l14-22l14 22l14-22l14 22', '#d9534f'),
  scribble('s-double', '두 줄', 'M8 46q42-10 84-2M12 60q40-8 76-2'),
  scribble('s-loop', '고리 밑줄', 'M6 56c16 0 22-20 12-20s-4 20 14 20s22-20 12-20s-4 20 14 20s22-20 12-20s-4 20 18 20'),
  scribble('s-ring', '동그라미 치기', 'M62 14C20 4 4 34 10 56s34 36 60 28s24-44 4-60q-12-10-34-8', '#d9534f'),
  scribble('s-box', '네모 치기', 'M14 22q36-8 74-2q2 30-2 60q-36 6-72 0q-4-30 2-62'),
  scribble('s-bracket', '대괄호', 'M32 12H16v76h16M68 12h16v76H68'),
  scribble('s-curve', '꺾인 화살표', 'M14 20q54-4 64 56M62 66l18 12l8-20', '#3f6fb5', 5),
  scribble('s-spiral', '소용돌이', 'M50 50a6 6 0 0 1 10 4a14 14 0 0 1-26-2a22 22 0 0 1 42-10a30 30 0 0 1-48 34', '#7a6ad1'),
  scribble('s-bang', '느낌표', 'M36 14l4 46M68 14l-4 46M40 80v4M64 80v4', '#d9534f', 9),
  scribble('s-question', '물음표', 'M32 30q4-20 22-18t16 18q-2 12-14 18t-8 18M48 84v4', '#3f6fb5', 8),
  scribble('s-shine', '반짝 선', 'M50 12v20M50 68v20M12 50h20M68 50h20M24 24l14 14M62 62l14 14M76 24L62 38M38 62L24 76', '#e59b2f', 5),
  scribble('s-heart', '손그림 하트', 'M50 82C16 62 6 36 22 22q18-12 28 12q8-26 28-14c18 14 6 42-30 66q-8 6-14 0', '#e0485c'),
  scribble('s-star', '손그림 별', 'M50 8L28 86l62-52l-80 2l66 50L50 8', '#e59b2f'),
  scribble('s-cross', '가위표', 'M20 18q28 28 62 66M80 18Q54 52 18 82', '#d9534f', 6),
  scribble('s-tick', '체크', 'M14 52q14 10 22 28q18-42 52-62', '#3f8a5a', 8),
  scribble('s-flower', '낙서 꽃', 'M50 38c-14-26-38-6-14 8c-28 6-14 36 8 16c0 28 30 22 14-2c28 10 32-24 2-18c16-22-10-34-10-4M50 62q2 18-6 32', '#c95f9a', 3.5),
];

// ── 문구 ─────────────────────────
const pencil = (id: string, name: string, color: string) =>
  a(id, name, [fill('M64 10l26 26l-48 48l-26-26Z', color), fill('M16 58l26 26L8 92Z', '#f3dcc0'), fill('M11 78l11 11l-14 3Z', INK), fill('M64 10l10-8l24 24l-8 10Z', '#ff9ec0')]);
const marker = (id: string, name: string, color: string) => a(id, name, [fill(box(34, 26, 32, 66, 7), color), fill('M40 26V12l20-6v20Z', INK), fill(box(34, 46, 32, 24, 0), W), line('M42 58h16', color, 6)]);
const supplies = [
  pencil('j-pencil-y', '노랑 연필', '#ffd23f'),
  pencil('j-pencil-b', '파랑 연필', '#7ec8ff'),
  pencil('j-pencil-g', '초록 연필', '#8fd08f'),
  marker('j-mark-y', '노랑 형광펜', '#ffe45c'),
  marker('j-mark-p', '분홍 형광펜', '#ff9ec0'),
  marker('j-mark-g', '연두 형광펜', '#b5e86a'),
  a('j-eraser', '지우개', [fill(box(10, 34, 80, 36, 8), '#f6f2ea'), fill(box(40, 34, 50, 36, 8), '#6fa8dc'), line('M52 52h26', W, 5)]),
  a('j-scissors', '가위', [line('M30 70L76 10M70 70L24 10', '#8f9aa6', 8), line(circle(24, 78, 13) + circle(76, 78, 13), '#ef6a5f', 8)]),
  a('j-ruler', '자', [fill('M8 70L70 8l22 22l-62 62Z', '#ffe08a'), line('M20 70l8 8M32 58l6 6M44 46l8 8M56 34l6 6M68 22l8 8', INK, 3)]),
  a('j-note', '공책', [fill(box(20, 8, 66, 84, 6), '#9fc7e8'), fill(box(34, 20, 40, 22, 3), W), line('M42 31h24', '#8a9aa8', 3), line([20, 36, 52, 68, 82].map((y) => `M12 ${y}h16`).join(''), INK, 4)]),
  a('j-crayon', '크레용', [fill(box(32, 28, 36, 64, 5), '#e0564c'), fill('M32 28L50 4l18 24Z', '#ff8a80'), fill(box(32, 44, 36, 34, 0), '#ffe0b8'), word('RED', 50, 66, 13, '#b83e36')]),
  a('j-palette', '팔레트', [fill('M50 10C22 10 6 30 8 52s20 38 40 36q14-2 8-14t8-14q28 4 28-16C92 24 74 10 50 10Z', '#e9c79a'), fill(circle(32, 34, 8), '#e0564c'), fill(circle(56, 26, 8), '#ffd23f'), fill(circle(76, 40, 8), '#6fa8dc'), fill(circle(26, 58, 8), '#8fd08f')]),
  a('j-brush', '붓', [line('M80 12L44 56', '#a8754c', 9), fill('M48 52l-10-6q-18 8-16 28q-4 12-14 14q22 10 38-4q10-12 2-32Z', '#6fa8dc')]),
  a('j-calc', '계산기', [fill(box(20, 6, 60, 88, 10), '#8f9aa6'), fill(box(28, 14, 44, 20, 3), '#d9f0cf'), fill([46, 62, 78].flatMap((y) => [32, 50, 68].map((x) => circle(x, y, 6))).join(''), W)]),
  a('j-tape', '테이프', [ball('#ffd9a0', 36, 48), fill(circle(50, 48, 16), W), fill('M50 84h42l-4-8l4-8H62Z', '#ffe9c4')]),
  a('j-stapler', '스테이플러', [fill(box(8, 70, 84, 14, 6), '#5f8fc4'), fill('M10 52Q14 30 40 28l50 8q6 14-2 24H16q-8-2-6-8Z', '#7ec8ff'), fill(box(20, 60, 62, 8, 2), '#8f9aa6'), fill(circle(80, 62, 8), '#5f8fc4'), line('M26 40q18-6 44 0', W, 4)]),
  a('j-folder', '파일', [fill('M8 20h30l8 10h46v58H8Z', '#f2b13c'), fill(box(8, 38, 84, 50, 5), '#ffd266')]),
];

// ── 클립·리본 ────────────────────
const paperClip = (id: string, name: string, color: string) => a(id, name, [line('M38 28v42a12 12 0 0 0 24 0V24a20 20 0 0 0-40 0v50a28 28 0 0 0 56 0V28', color, 7)]);
const binderClip = (id: string, name: string, color: string) => a(id, name, [line('M34 44V16a8 8 0 0 1 16 0M66 44V16a8 8 0 0 0-16 0', '#8f9aa6', 4), fill('M20 42h60l10 40H10Z', color), line('M24 50h52', W, 3)]);
const button = (id: string, name: string, color: string) => a(id, name, [ball(color, 36, 50), line(circle(50, 50, 26), '#00000033', 3), fill(circle(42, 42, 5) + circle(58, 42, 5) + circle(42, 58, 5) + circle(58, 58, 5), W)]);
/** 문구 장에서 옮겨 온 하늘색 클립 */
export const skyClip = a('j-paperclip', '서류 클립', [line('M38 30v40a12 12 0 0 0 24 0V26a20 20 0 0 0-40 0v46a28 28 0 0 0 56 0V30', '#7a9fd6', 6)]);
const clips = [
  paperClip('k2-clip-p', '분홍 클립', '#ff8fb8'),
  paperClip('k2-clip-g', '초록 클립', '#5fb878'),
  paperClip('k2-clip-y', '금색 클립', '#e7b23c'),
  binderClip('k2-bind-p', '분홍 집게', '#ff9ec0'),
  binderClip('k2-bind-b', '파랑 집게', '#6fa8dc'),
  binderClip('k2-bind-k', '검정 집게', '#4a4a52'),
  button('k2-btn-r', '빨강 단추', '#e0564c'),
  button('k2-btn-y', '노랑 단추', '#f2c23c'),
  button('k2-btn-b', '하늘 단추', '#7ec8ff'),
  bow('k2-bow-g', '초록 리본', '#8fc98f', '#5fa862'),
  bow('k2-bow-y', '노랑 리본', '#ffd866', '#e0b030'),
  bow('k2-bow-k', '검정 리본', '#5a5560', '#38343c'),
  bow('k2-bow-i', '아이보리 리본', '#f3e6cc', '#d9c49a'),
  a('k2-safety', '옷핀', [line('M20 40h56a14 14 0 0 1 0 28H34M20 40q-14 8 0 18l60-4', '#a8b2bd', 6), fill(circle(82, 56, 9), '#8f9aa6')]),
  a('k2-pin-r', '둥근 압정', [line('M50 56v36', '#8f9aa6', 5), ball('#e0564c', 28, 36), fill(circle(40, 27, 7), '#ff9a92')]),
  a('k2-pin-b', '파랑 압정', [line('M50 56v36', '#8f9aa6', 5), ball('#5f9ae0', 28, 36), fill(circle(40, 27, 7), '#a8ccf5')]),
  a('k2-twine', '끈 리본', [line('M50 50q-34-34-36-6t36 6q34-34 36-6t-36 6q-14 16-22 38M50 50q14 16 22 38', '#b58563', 5)]),
];

// ── 빈티지 ───────────────────────
const SEPIA = '#8a6a45';
const postage = (id: string, name: string, color: string, value: string) =>
  a(id, name, [fill(box(14, 10, 72, 80, 2), '#f6efdf'), fill([14, 28, 42, 56, 70, 86].map((x) => circle(x, 10, 4) + circle(x, 90, 4)).join(''), W), fill(box(22, 18, 56, 52, 2), color), word(value, 50, 84, 12, SEPIA), fill(star(50, 44, 18, 8), '#f6efdf')]);
const vintage = [
  postage('v-post-r', '붉은 우표', '#b5655a', '430'),
  postage('v-post-g', '초록 우표', '#7f9a6f', '380'),
  postage('v-post-b', '남색 우표', '#5f7290', '520'),
  a('v-ticket2', '입장권', [fill('M8 28h84v14a8 8 0 0 0 0 16v14H8V58a8 8 0 0 0 0-16Z', '#e8d2a6'), line('M32 28v44', SEPIA, 2), word('TICKET', 61, 55, 14, SEPIA)]),
  a('v-receipt', '영수증', [fill('M22 8h56v84l-7-5l-7 5l-7-5l-7 5l-7-5l-7 5l-7-5l-7 5Z', '#fbf7ea'), line('M30 24h40M30 36h40M30 48h26M30 60h40M52 74h18', SEPIA, 3)]),
  a('v-film2', '필름', [fill(box(6, 26, 88, 48, 4), '#4a3f3a'), fill([12, 26, 40, 54, 68, 80].map((x) => box(x, 30, 7, 7, 1) + box(x, 63, 7, 7, 1)).join(''), '#f6efdf'), fill(box(14, 42, 32, 17, 2) + box(54, 42, 32, 17, 2), '#c9a97c')]),
  a('v-envelope2', '편지 봉투', [fill(box(8, 24, 84, 56, 3), '#e4cba4'), line('M8 26l42 32l42-32', '#a8855a', 2.5), ball('#a8453f', 10, 58)]),
  a('v-postcard', '엽서', [fill(box(6, 22, 88, 58, 3), '#f3ead4'), line('M50 30v42M58 54h28M58 64h28', SEPIA, 2), fill(box(68, 28, 18, 18, 1), '#9a7a6a'), line('M14 40h28M14 50h28M14 60h20', SEPIA, 2)]),
  a('v-label', '라벨', [fill('M16 24h68l10 12v28L84 76H16L6 64V36Z', '#efe0c0'), line(box(16, 32, 68, 36, 4), SEPIA, 2), word('MEMORY', 50, 55, 13, SEPIA)]),
  a('v-doily', '레이스', [fill(around(16, 38, 8), '#f6efdf'), ball('#f6efdf', 38, 50), fill(around(12, 28, 3.5), '#d9c49a'), line(circle(50, 50, 18), '#d9c49a', 2)]),
  a('v-hourglass', '모래시계', [fill('M28 14h44q0 24-18 36q18 12 18 36H28q0-24 18-36q-18-12-18-36Z', '#e3f0f2'), fill('M36 28h28q-6 12-14 18q-8-6-14-18ZM32 86q4-18 18-22q14 4 18 22Z', '#d9b05a'), line('M22 14h56M22 86h56', SEPIA, 7)]),
  a('v-watch', '회중시계', [line('M50 20V10M42 8h16', '#b8934a', 5), ball('#d9b05a', 36, 56), fill(circle(50, 56, 27), '#fbf7ea'), line('M50 38v18l13 8', SEPIA, 4)]),
  a('v-glasses', '안경', [line(circle(27, 54, 18) + circle(73, 54, 18) + 'M45 50q5-8 10 0M9 50L4 34M91 50l5-16', SEPIA, 4.5)]),
  a('v-ink', '잉크병', [fill(box(34, 18, 32, 20, 3), '#7a5a3c'), fill(box(20, 36, 60, 56, 14), '#4a5a78'), fill(box(32, 52, 36, 24, 3), '#f3ead4'), word('INK', 50, 69, 13, SEPIA)]),
  a('v-quill', '깃펜', [fill('M90 8C56 12 30 34 26 66l12 6C66 66 86 42 90 8Z', '#c9b08a'), line('M80 18L14 92', SEPIA, 3.5)]),
  a('v-candle', '초', [fill('M50 6q14 16 0 26q-14-10 0-26Z', '#f2a83c'), fill(box(38, 32, 24, 50, 5), '#f3ead4'), fill(oval(50, 86, 34, 8), '#b8934a')]),
  a('v-cassette', '카세트', [fill(box(8, 22, 84, 58, 7), '#a89078'), fill(box(18, 30, 64, 26, 3), '#f3ead4'), fill(circle(34, 43, 8) + circle(66, 43, 8), '#4a3f3a'), fill('M24 64h52l6 16H18Z', '#8a7260')]),
];

// ── 과일 ─────────────────────────
const round = (id: string, name: string, color: string, shine = '#ffffff') =>
  a(id, name, [ball(color), stem(), leafTop, line('M26 46q4-12 14-16', shine, 5), eyes(56), smile(65), cheeks(64, 21)]);
const fruits = [
  round('r-orange', '오렌지', '#ffa235'),
  round('r-peach', '복숭아', '#ffb0a0'),
  round('r-persimmon', '감', '#f08432'),
  round('r-pear', '배', '#d9d46a'),
  round('r-tomato', '토마토', '#e8554a'),
  round('r-plum', '자두', '#a84a7a'),
  a('r-lemon', '레몬', [fill('M10 54q4-30 40-30t40 30q-10 30-40 30T10 54Z', '#ffe04a'), leafTop, eyes(52), smile(61)]),
  a('r-banana', '바나나', [fill('M16 22q2 52 60 52q12 0 14-8q-6 28-44 24Q8 82 6 40q0-14 10-18Z', '#ffd93b'), line('M16 22l-4-12', '#8a5a3c', 7)]),
  a('r-grape', '포도', [stem(), leafTop, fill([[34, 36], [52, 34], [68, 38], [26, 52], [44, 52], [62, 54], [76, 52], [36, 68], [54, 70], [46, 84]].map(([x, y]) => circle(x, y, 11)).join(''), '#8a62c4')]),
  a('r-melon', '수박', [fill('M6 34h88q-4 54-44 54T6 34Z', '#4f9a5a'), fill('M14 34h72q-4 44-36 44T14 34Z', '#ff6b6b'), fill([[34, 46], [52, 58], [68, 46], [44, 62]].map(([x, y]) => oval(x, y, 3, 4)).join(''), INK)]),
  a('r-pineapple', '파인애플', [fill('M50 36L34 8l14 12l2-16l2 16l14-12Z', '#5a9a52'), fill(oval(50, 63, 28, 31), '#ffc93c'), line('M30 48l36 36M42 38l32 32M70 48L34 84M58 38L26 70', '#d99a2a', 2.5)]),
  a('r-kiwi', '키위', [ball('#a8855a', 40, 50), fill(circle(50, 50, 33), '#9fd06a'), fill(circle(50, 50, 11), '#f3f6d8'), fill(around(10, 20, 2.5), INK)]),
  a('r-blueberry', '블루베리', [fill(circle(34, 62, 22) + circle(66, 58, 20) + circle(52, 32, 19), '#5a72c0'), fill(star(34, 58, 7, 3) + star(66, 54, 7, 3) + star(52, 28, 7, 3), '#3a4f90')]),
  a('r-avocado', '아보카도', [fill('M50 8q20 0 24 32q18 18 8 38t-32 18q-22 2-32-18T26 40Q30 8 50 8Z', '#5a8a3c'), fill('M50 18q13 0 17 28q14 16 5 30t-22 13q-13 1-22-13t5-30q4-28 17-28Z', '#d9e88a'), ball('#a8754c', 15, 66)]),
  a('r-coconut', '코코넛', [ball('#8a5a3c', 40, 52), fill(circle(50, 52, 31), '#fbf7ea'), fill(circle(50, 52, 17), '#d6efff'), line('M56 44l22-34', '#ef6a5f', 6)]),
  a('r-mango', '망고', [fill('M74 22q22 18 8 44T40 90Q12 92 12 66t24-34q14-24 38-10Z', '#ffb02e'), fill('M70 22q-2-16 16-16q2 16-16 16Z', '#5a9a52'), eyes(56), smile(65)]),
  a('r-grapefruit', '자몽', [ball('#ffb347', 40, 50), fill(circle(50, 50, 33), '#fff0e0'), fill(circle(50, 50, 28), '#ff8a7a'), line('M50 22v56M22 50h56M30 30l40 40M70 30L30 70', '#fff0e0', 3)]),
];

// ── 압화 ─────────────────────────
const pressed = (id: string, name: string, petal: string, core: string, n: number, long: number): Art => ({
  ...a(id, name, [
    line('M50 40q-6 26 4 54', '#7a8a5a', 3),
    fill('M50 76q-18-2-22-16q18-2 22 16ZM52 68q16-6 24-20q-18 0-24 20Z', '#8a9a68'),
    fill(
      Array.from({ length: n }, (_, i) => {
        const angle = (i * 2 * Math.PI) / n;
        const [x, y] = [50 + long * Math.cos(angle), 36 + long * Math.sin(angle)];
        const [px, py] = [(-Math.sin(angle) * long) / 2.6, (Math.cos(angle) * long) / 2.6];
        return `M50 36Q${(x + px).toFixed(1)} ${(y + py).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}Q${(x - px).toFixed(1)} ${(y - py).toFixed(1)} 50 36Z`;
      }).join(''),
      petal,
    ),
    fill(circle(50, 36, 6), core),
  ]),
  flat: true,
  scale: 1.3,
});
const flowers = [
  pressed('y-white', '흰 압화', '#e8e2d0', '#d9b05a', 8, 28),
  pressed('y-blue', '파랑 압화', '#8a9ac4', '#e0c46a', 5, 28),
  pressed('y-purple', '보라 압화', '#a88ab8', '#6a4a6a', 6, 30),
  pressed('y-pink', '분홍 압화', '#d99aa4', '#b5655a', 5, 30),
  pressed('y-yellow', '노랑 압화', '#e0c060', '#a8754c', 10, 30),
  pressed('y-red', '붉은 압화', '#b5605a', '#6a3a30', 4, 30),
  pressed('y-orange', '주황 압화', '#d99560', '#8a5a3c', 7, 29),
  pressed('y-cream', '크림 압화', '#ead9a8', '#b8934a', 12, 31),
  pressed('y-sky', '하늘 압화', '#a8c4d4', '#f0e2a0', 4, 26),
  pressed('y-wine', '자주 압화', '#8a4a6a', '#e0c46a', 6, 28),
  pressed('y-star', '별꽃', '#e4dcc8', '#8a9a68', 5, 22),
  pressed('y-daisy', '마른 데이지', '#efe8d6', '#c9973a', 14, 32),
  { ...a('y-fern', '고사리', [line('M50 96q-4-50 8-90', '#6a7a4a', 3), line([18, 32, 46, 60, 74].map((y, i) => `M53 ${y + 8}q-${14 + i * 3}-2-${18 + i * 4}-14M53 ${y + 8}q${14 + i * 3}-2 ${18 + i * 4}-14`).join(''), '#7a8a5a', 5)]), flat: true, scale: 1.3 },
  { ...a('y-eucalyptus', '유칼립투스', [line('M48 96q8-48 0-90', '#8a9a80', 3), fill([[34, 20], [64, 30], [32, 44], [66, 54], [34, 68], [64, 78]].map(([x, y]) => oval(x, y, 13, 10)).join(''), '#9ab0a0')]), flat: true, scale: 1.3 },
  { ...a('y-wheat', '밀', [line('M50 96V30', '#b8934a', 3), fill([16, 30, 44, 58].map((y) => oval(40, y + 4, 7, 11) + oval(60, y + 4, 7, 11)).join('') + oval(50, 10, 7, 11), '#d9b86a')]), flat: true, scale: 1.3 },
  { ...a('y-leaves', '마른 잎', [fill('M18 82q-8-50 40-66q10 46-40 66Z', '#a89060'), fill('M50 92q0-36 38-44q2 38-38 44Z', '#8a9a68'), line('M18 82q16-30 34-52M50 92q14-20 30-34', '#6a5a3a', 2)]), flat: true, scale: 1.3 },
  { ...a('y-hydrangea', '수국', [fill([[38, 28], [60, 26], [28, 48], [50, 46], [72, 46], [40, 66], [62, 66]].map(([x, y]) => around(4, 7, 7, x, y)).join(''), '#9aa8cc'), fill([[38, 28], [60, 26], [28, 48], [50, 46], [72, 46], [40, 66], [62, 66]].map(([x, y]) => circle(x, y, 2.5)).join(''), '#f0e8c0')]), flat: true, scale: 1.3 },
];

export const EXTRA: Record<string, Art[]> = {
  날씨: weather,
  기분: moods,
  음식: food,
  '꽃과 풀': greens,
  꾸밈: decos,
  상태: tags,
  동물: critters,
  일상: daily,
  메모지: [...memos, ...shapedMemos, blankMemo],
  도장: stamps,
  낙서: doodles,
  문구: supplies,
  '클립·리본': clips,
  빈티지: vintage,
  과일: fruits,
  압화: flowers,
};
