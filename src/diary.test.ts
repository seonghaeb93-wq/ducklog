import { describe, expect, it } from 'vitest';
import { hexToHsv, hsvToHex, parseHex } from './ink/color';
import { hasBarrel } from './ink/input';
import { swipeOffset, swipeStep } from './ink/swipe';
import { HOME, MAX_SCALE, clampView, zoomAt } from './ink/view';
import { calendarCells, miniCells, CALENDAR } from './calendar/grid';
import holidays from './holidays/KR/2027.json';
import { takeExact, takeLast } from './store/history';
import { erase, erasePartial } from './tools/eraser';
import { weightFor } from './ink/render';
import { recognizeShape } from './ink/shapes';
import { follow, type Ends, type Trail } from './components/barrel';
import { nibPoints } from './ink/fountain';
import { toSixRows } from './calendar/migrate';
import { isApple } from './ink/input';
import { makeBackup, mergeColors, mergeItems, parseBackup } from './store/backupFormat';
import type { Point } from './tools/types';
import { isDoubleTap } from './ink/doubletap';
import type { Item, StrokeItem } from './tools/types';

describe('기기 구분', () => {
  it('아이패드는 S펜 지우개를 끄고, 갤럭시탭은 켠다', () => {
    expect(isApple('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15')).toBe(true);
    expect(isApple('Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 CriOS/125.0 Mobile/15E148 Safari/604.1')).toBe(true);
    expect(isApple('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36')).toBe(false);
    expect(isApple('Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 SamsungBrowser/25.0 Chrome/121.0 Safari/537.36')).toBe(false);
  });
});

describe('달력 배치', () => {
  it.each([2027, 2028])('%i년의 모든 날짜가 겹치지 않고 달력 안에 들어간다', (year) => {
    for (let month = 1; month <= 12; month++) {
      const cells = calendarCells(year, month);
      expect(cells).toHaveLength(new Date(year, month, 0).getDate());
      expect(new Set(cells.map((c) => `${c.rect.x},${c.rect.y}`)).size).toBe(cells.length);
      for (const { rect } of cells) {
        expect(rect.y + rect.height).toBeLessThanOrEqual(CALENDAR.y + CALENDAR.height + 0.01);
      }
      expect(miniCells(year, month)).toHaveLength(cells.length);
    }
  });

  it('6주가 걸리는 달은 6줄이고 마지막 날짜도 제 칸을 갖는다', () => {
    const cells = calendarCells(2027, 5);
    const [d24, d31] = [cells[23], cells[30]];
    expect(d31.rect.height).toBe(CALENDAR.height / 6);
    expect(d31.rect.y).toBe(d24.rect.y + d24.rect.height);
    expect(calendarCells(2027, 2)[0].rect.height).toBe(CALENDAR.height / 5);
  });

  it('5줄 때 쓴 것은 같은 날짜 칸으로 옮긴다', () => {
    const at = (date: number, dx: number, dy: number) => {
      const { rect } = calendarCells(2027, 5)[date - 1];
      return { type: 'sticker' as const, id: `d${date}`, art: 'sun', x: rect.x + dx, y: rect.y + dy, size: 40, rotation: 0 };
    };
    // 예전 배치: 5월 1일은 첫 줄 7번째, 31일은 24일 칸(다섯째 줄 둘째)의 아래 절반
    const column = CALENDAR.width / 7;
    const old1 = { ...at(1, 0, 0), x: CALENDAR.x + 6 * column + 50, y: CALENDAR.y + 60 };
    const old31 = { ...at(31, 0, 0), x: CALENDAR.x + column + 50, y: CALENDAR.y + (CALENDAR.height / 5) * 4.5 + 20 };
    const outside = { ...old1, id: 'side', x: 1300, y: 700 };
    const [a, b, c] = toSixRows('month:2027-05', [old1, old31, outside]) as (typeof old1)[];
    expect(a).toMatchObject({ x: old1.x, y: CALENDAR.y + 50 });
    expect(b.y).toBeCloseTo(calendarCells(2027, 5)[30].rect.y + 20, 0);
    expect(c).toBe(outside);
    const list = [old1];
    expect(toSixRows('month:2027-02', list)).toBe(list);
    expect(toSixRows('check:2027-05', list)).toBe(list);
  });

  it('윤년 2월', () => {
    expect(calendarCells(2028, 2)).toHaveLength(29);
  });
});

describe('2027년 공휴일', () => {
  // 2027년 월력요항: 일요일을 뺀 계산 대상 24일, 그중 설날·현충일·광복절·개천절이 일요일
  it('월력요항의 일수와 맞는다', () => {
    const dates = Object.keys(holidays);
    expect(dates).toHaveLength(24);
    const sundays = dates.filter((d) => new Date(`${d}T00:00:00`).getDay() === 0);
    expect(sundays).toEqual(['2027-02-07', '2027-06-06', '2027-08-15', '2027-10-03']);
  });
});

describe('지우개와 되돌리기', () => {
  const stroke: Item = {
    type: 'stroke',
    id: 'a',
    tool: 'pen',
    color: '#000',
    size: 4,
    simulatePressure: false,
    points: [
      [0, 0, 0.5],
      [100, 0, 0.5],
    ],
  };

  it('획의 중간을 가로지르면 지운다', () => {
    expect(erase([stroke], [50, -100, 0], [50, 100, 0], 8)).toEqual([]);
    expect(erase([stroke], [50, 40, 0], [60, 40, 0], 8)).toEqual([stroke]);
  });

  it('보이지 않는 영역의 변경은 건드리지 않는다', () => {
    const stack = [
      { id: 'month:2027-01', before: [], after: [stroke] },
      { id: 'month:2027-02', before: [], after: [stroke] },
    ];
    expect(takeLast(stack, ['month:2027-01'])?.id).toBe('month:2027-01');
    expect(stack.map((c) => c.id)).toEqual(['month:2027-02']);
  });
});

describe('S펜 버튼', () => {
  const pen = { pointerType: 'pen', button: 0, buttons: 1, pressure: 0.5 };

  it('평소 필기는 지우개가 아니다', () => {
    expect(hasBarrel(pen)).toBe(false);
  });

  it('버튼 신호를 알아본다', () => {
    expect(hasBarrel({ ...pen, button: 2, buttons: 2 })).toBe(true);
    expect(hasBarrel({ ...pen, button: 5, buttons: 32 })).toBe(true);
    expect(hasBarrel({ ...pen, pointerType: 'mouse', button: 2 })).toBe(false);
  });
});

describe('확대', () => {
  const page = { width: 800, height: 500 };
  const stage = { width: 800, height: 600 };

  it('1배 밑으로는 줄지 않고 원래 자리로 돌아온다', () => {
    expect(clampView({ scale: 0.4, x: 50, y: 50 }, page, stage)).toEqual(HOME);
    expect(clampView({ scale: 9, x: 0, y: 0 }, page, stage).scale).toBe(MAX_SCALE);
  });

  it('페이지가 화면 밖으로 벗어나지 않는다', () => {
    expect(clampView({ scale: 2, x: 9999, y: -9999 }, page, stage)).toEqual({ scale: 2, x: 400, y: -200 });
  });

  it('화면 가운데 점을 주면 페이지의 어느 가장자리든 그 점까지 가져올 수 있다', () => {
    // 화면 가운데가 확대 전 페이지 가운데에서 (100, 50) 만큼 떨어져 있을 때
    const middle = { left: 100, right: 100, top: 50, bottom: 50 };
    // 확대한 페이지의 폭 1600, 높이 1000. 왼쪽 가장자리(x-800)가 점 100까지, 오른쪽(x+800)이 점 100까지 올 수 있다.
    expect(clampView({ scale: 2, x: 9999, y: 9999 }, page, stage, middle)).toEqual({ scale: 2, x: 900, y: 550 });
    expect(clampView({ scale: 2, x: -9999, y: -9999 }, page, stage, middle)).toEqual({ scale: 2, x: -700, y: -450 });
  });

  it('손가락 아래 지점이 그대로 있다', () => {
    const at = { x: 100, y: 40 };
    expect(zoomAt(HOME, 2, at, at)).toEqual({ scale: 2, x: -100, y: -40 });
  });
});

describe('색 코드', () => {
  it('여러 형태를 받아들이고 잘못된 값은 거른다', () => {
    expect(parseHex(' #ABC ')).toBe('#aabbcc');
    expect(parseHex('1f5fbf')).toBe('#1f5fbf');
    expect(parseHex('#12345')).toBeNull();
    expect(parseHex('파랑')).toBeNull();
  });

  it('색상환 값으로 바꿨다가 되돌려도 같다', () => {
    for (const hex of ['#000000', '#ffffff', '#2b2b2b', '#1f5fbf', '#d63c3c', '#ffd84d', '#8a4fbf']) {
      expect(hsvToHex(hexToHsv(hex))).toBe(hex);
    }
  });
});

describe('달 넘기기', () => {
  it('1월에서는 왼쪽으로만 밀린다', () => {
    expect(swipeOffset(-200, true, false)).toBe(-200);
    expect(swipeOffset(200, true, false)).toBe(0);
    expect(swipeStep(-200, 1000)).toBe(1);
  });

  it('조금만 밀면 넘어가지 않고, 반대쪽은 이전 달이다', () => {
    expect(swipeStep(-60, 1000)).toBe(0);
    expect(swipeOffset(200, true, true)).toBe(200);
    expect(swipeStep(200, 1000)).toBe(-1);
  });
});

describe('부분 지우개와 펜 톡톡', () => {
  const line: Item = { type: 'stroke', id: 'a', tool: 'pen', color: '#000', size: 4, simulatePressure: false, points: [[0, 0, 0.5], [100, 0, 0.5]] };

  it('가운데를 지우면 두 조각이 남는다', () => {
    const pieces = erasePartial([line], [50, -20, 0], [50, 20, 0], 8);
    expect(pieces).toHaveLength(2);
    expect((pieces[0] as StrokeItem).points.at(-1)![0]).toBeLessThan(42);
    expect((pieces[1] as StrokeItem).points[0][0]).toBeGreaterThan(58);
  });

  it('닿지 않은 획은 그대로 둔다', () => {
    expect(erasePartial([line], [50, 40, 0], [60, 40, 0], 8)[0]).toBe(line);
  });

  it('같은 자리를 빠르게 두 번 쳐야 한다', () => {
    const first = { x: 10, y: 10, time: 0, duration: 60, travel: 1 };
    expect(isDoubleTap(first, { ...first, time: 200 })).toBe(true);
    expect(isDoubleTap(first, { ...first, time: 800 })).toBe(false);
    expect(isDoubleTap(first, { ...first, time: 200, y: 30 })).toBe(false);
    expect(isDoubleTap(first, { ...first, time: 200, travel: 20 })).toBe(false);
  });

  it('점을 흔적 없이 빼낸다', () => {
    const after = [line];
    const stack = [{ id: 'a', before: [], after }];
    expect(takeExact(stack, 'a', [line])).toBeUndefined();
    expect(takeExact(stack, 'a', after)).toBeDefined();
    expect(stack).toHaveLength(0);
  });
});
describe('도형 보정', () => {
  /** 꼭짓점을 잇는 선을 손으로 그린 것처럼 조금 흔들어 만든다 */
  const draw = (corners: [number, number][], wobble = 3): Point[] =>
    corners.slice(1).flatMap(([x, y], i) => {
      const [px, py] = corners[i];
      return Array.from({ length: 20 }, (_, k): Point => {
        const t = k / 20;
        return [px + (x - px) * t + Math.sin(k * 2.1 + i) * wobble, py + (y - py) * t + Math.cos(k * 1.7 + i) * wobble, 0.5];
      });
    }).concat([[...corners.at(-1)!, 0.5]]);
  const ring = (n: number, radius: (i: number) => number, step = 1): [number, number][] =>
    Array.from({ length: n + 1 }, (_, i) => {
      const a = -Math.PI / 2 + ((i % n) * step * 2 * Math.PI) / n;
      return [300 + radius(i % n) * Math.cos(a), 300 + radius(i % n) * Math.sin(a)];
    });

  it('직선: 거의 수평이면 수평으로', () => {
    const line = recognizeShape(draw([[100, 100], [400, 108]]))!;
    expect(line).toHaveLength(2);
    expect(line[0][1]).toBe(line[1][1]);
  });

  it('삼각형과 사각형', () => {
    expect(recognizeShape(draw([[200, 100], [320, 300], [80, 300], [200, 100]]))).toHaveLength(4);
    const box = recognizeShape(draw([[200, 100], [400, 104], [397, 250], [200, 248], [201, 102]]))!;
    expect(box).toHaveLength(5);
    expect(box[0][1]).toBe(box[1][1]);
    expect(box[1][0]).toBe(box[2][0]);
  });

  it('변 중간에서 시작한 사각형', () => {
    expect(recognizeShape(draw([[300, 100], [400, 100], [400, 300], [100, 300], [100, 100], [300, 100]]))).toHaveLength(5);
  });

  it('원', () => {
    expect(recognizeShape(draw(ring(36, () => 120), 1))).toHaveLength(181);
  });

  it('한 획으로 그린 테두리 별과 겹쳐 그린 별', () => {
    expect(recognizeShape(draw(ring(10, (i) => (i % 2 ? 60 : 150)), 2))).toHaveLength(11);
    expect(recognizeShape(draw(ring(5, () => 150, 2), 2))).toHaveLength(6);
  });

  it('오각형·육각형은 각진 모양으로 만들지 않는다', () => {
    for (const sides of [5, 6]) {
      const made = recognizeShape(draw(ring(sides, () => 150), 2));
      // 둥글게 보이면 원이 될 수는 있어도 각진 모양이 되지는 않는다.
      expect(made === null || made.length === 181).toBe(true);
    }
  });

  it('둔각 삼각형과 삐뚤어진 삼각형도 그 모양대로', () => {
    expect(recognizeShape(draw([[100, 300], [500, 300], [330, 230], [100, 300]]))).toHaveLength(4);
    // 한 변이 살짝 꺾여 모서리가 더 잡히는 삼각형
    expect(recognizeShape(draw([[200, 100], [262, 196], [330, 300], [80, 300], [200, 100]], 4))).toHaveLength(4);
  });

  it('지나쳐 그리거나 덜 닫은 도형도 알아본다', () => {
    const over: [number, number][] = [[100, 100], [420, 100], [420, 320], [100, 320], [100, 100], [150, 98]];
    expect(recognizeShape(draw(over, 2))).toHaveLength(5);
    expect(recognizeShape(draw([[100, 100], [420, 100], [420, 320], [100, 320], [100, 135]], 2))).toHaveLength(5);
  });

  it('물결 밑줄은 고른 물결로', () => {
    // 높이와 간격이 들쭉날쭉한 ~~~
    const rough = Array.from({ length: 121 }, (_, i): [number, number] => [100 + i * 3, 300 + Math.sin(i / 6) * (9 + (i % 40) / 12) + (i % 3)]);
    const wave = recognizeShape(draw(rough, 1))!;
    expect(wave.length).toBeGreaterThan(30);
    const ys = wave.map((p) => p[1]);
    const swing = Math.max(...ys) - Math.min(...ys);
    expect(swing).toBeGreaterThan(14);
    expect(swing).toBeLessThan(30);
  });

  it('손이 조금 떨린 직선은 물결이 아니라 직선', () => {
    expect(recognizeShape(draw([[100, 200], [460, 203]], 2))).toHaveLength(2);
    expect(recognizeShape(draw([[100, 200], [460, 260]], 1))).toHaveLength(2);
  });

  /** 점 목록을 손떨림처럼 조금 흔든다 */
  const shake = (list: [number, number][], amount = 1.2): Point[] => list.map(([x, y], i): Point => [x + Math.sin(i * 1.9) * amount, y + Math.cos(i * 2.3) * amount, 0.5]);

  it('휘어진 선(호)은 매끈한 호로', () => {
    // 가운데로 갈수록 반지름이 변하는, 손으로 그린 호
    const hand = Array.from({ length: 70 }, (_, i): [number, number] => {
      const a = Math.PI * 0.85 + (i / 69) * 0.9;
      const r = 230 - i * 0.9;
      return [300 + r * Math.cos(a), 400 + r * Math.sin(a)];
    });
    const arc = recognizeShape(shake(hand))!;
    expect(arc.length).toBeGreaterThan(8);
    // 되도록 곧은 선이 되지 않고, 원래 끝점 근처에서 시작하고 끝난다.
    expect(Math.hypot(arc[0][0] - hand[0][0], arc[0][1] - hand[0][1])).toBeLessThan(12);
    expect(Math.hypot(arc.at(-1)![0] - hand.at(-1)![0], arc.at(-1)![1] - hand.at(-1)![1])).toBeLessThan(14);
  });

  it('꺾은선(^ 모양)은 두 직선으로', () => {
    const caret = recognizeShape(draw([[210, 250], [255, 228], [262, 268]], 1.5))!;
    expect(caret).toHaveLength(3);
    expect(Math.abs(caret[1][0] - 255)).toBeLessThan(8);
  });

  it('고리가 이어진 선(돼지꼬리)은 그린 대로 둔다', () => {
    // 크기와 간격이 들쭉날쭉한 ℓℓℓ
    const coil = Array.from({ length: 220 }, (_, i): [number, number] => {
      const t = (i / 219) * 2 * Math.PI * 3;
      const wobble = 1 + Math.sin(t * 0.7) * 0.12;
      return [40 + 22 * t - 42 * wobble * Math.sin(t), 120 - 40 * wobble * Math.cos(t)];
    });
    expect(recognizeShape(shake(coil, 1.5))).toBeNull();
  });

  it('직선 세 개로 된 삼각형은 덜 닫혀도 삼각형으로', () => {
    // 끝이 시작에 닿지 않고, 한 변이 휘고, 모서리가 둥글다.
    const sloppy = recognizeShape(draw([[200, 100], [330, 305], [90, 292], [190, 132]], 3))!;
    expect(sloppy).toHaveLength(4);
    expect(sloppy[0]).toEqual(sloppy[3]);
    // 구불구불한 선의 한 토막은 삼각형이 아니다.
    expect(recognizeShape(draw([[100, 100], [150, 200], [200, 100], [250, 200], [300, 100]]))).toBeNull();
  });

  it('보정한 선은 손으로 쓴 평균 굵기를 지킨다', () => {
    const light = { type: 'stroke' as const, id: 'x', tool: 'pencil' as const, grain: 'hb' as const, color: '#000', size: 10, simulatePressure: false, points: Array.from({ length: 30 }, (_, i): Point => [100 + i * 10, 100, 0.3]) };
    const weight = weightFor(light)!;
    expect(weight).toBeLessThan(0.95);
    expect(weight).toBeGreaterThan(0.6);
    expect(weightFor({ ...light, tool: 'highlighter', points: light.points.map((p): Point => [p[0], p[1], 0.9]) })).toBeUndefined();
  });

  it('작은 획과 구불구불한 선은 그대로 둔다', () => {
    expect(recognizeShape(draw([[10, 10], [25, 12]]))).toBeNull();
    expect(recognizeShape(draw([[100, 100], [150, 200], [200, 100], [250, 200], [300, 100]]))).toBeNull();
  });
});

describe('S펜 버튼 지우개의 선택 따라가기', () => {
  const at = (x: number, y = 0) => ({ clientX: x, clientY: y });
  const run = (list: Ends[]) => {
    let trail: Trail | null = null;
    return list.map((ends) => {
      const step = follow(trail, ends);
      trail = step.trail;
      return step.erase && [step.erase.from.clientX, step.erase.to.clientX, step.joined];
    });
  };

  it('멀리 떨어진 새 선택은 이전 위치와 잇지 않는다', () => {
    const steps = run([{ anchor: at(10), focus: at(20) }, { anchor: at(800), focus: at(810) }]);
    expect(steps[1]).toEqual([800, 810, false]);
  });

  it('빠르게 끌어 첫 신호의 양 끝이 멀어도 지나온 길을 지운다', () => {
    expect(run([{ anchor: at(0), focus: at(400) }])).toEqual([[0, 400, false]]);
  });

  it('뒤로 끌어 양 끝의 자리가 바뀌어도 움직인 쪽을 따라간다', () => {
    const steps = run([{ anchor: at(300), focus: at(310) }, { anchor: at(260), focus: at(300) }, { anchor: at(220), focus: at(300) }]);
    expect(steps.slice(1)).toEqual([[310, 260, true], [260, 220, true]]);
  });
});

describe('만년필 필압', () => {
  // 가로로 긋다가 가운데에서만 꾹 누른 획
  const line = Array.from({ length: 60 }, (_, i): [number, number, number] => [i * 5, 0, i >= 20 && i < 40 ? 0.9 : 0.3]);

  it('평소 힘에서는 약·중·강이 같은 굵기', () => {
    expect(nibPoints(line, 'brush')[10][2]).toBeCloseTo(nibPoints(line, 'soft')[10][2]);
  });

  it('꾹 누른 부분만 부풀고 힘을 빼면 돌아온다', () => {
    const brush = nibPoints(line, 'brush');
    expect(brush[30][2]).toBeGreaterThan(brush[10][2] * 5);
    expect(brush[55][2]).toBeCloseTo(brush[10][2], 1);
    expect(brush[30][2]).toBeGreaterThan(nibPoints(line, 'medium')[30][2] * 1.5);
  });
});

describe('파일 백업', () => {
  const stroke = (id: string) => ({ type: 'stroke' as const, id, tool: 'pen' as const, color: '#000', size: 5, simulatePressure: false, points: [[1, 2, 0.5] as [number, number, number]] });

  it('내보낸 파일을 그대로 읽고 빈 곳은 뺀다', () => {
    const backup = makeBackup(
      [{ id: 'month:2027-01', items: [stroke('a')], updatedAt: 1 }, { id: 'day:2027-01-05', items: [], updatedAt: 2 }],
      ['#abcdef', null],
      new Date(0),
    );
    const read = parseBackup(JSON.stringify(backup));
    expect(read.surfaces.map((s) => s.id)).toEqual(['month:2027-01']);
    expect(read.customColors).toEqual(['#abcdef', null]);
  });

  it('다른 파일이나 망가진 내용은 거절한다', () => {
    expect(() => parseBackup('안녕')).toThrow();
    expect(() => parseBackup('{"app":"other","surfaces":[]}')).toThrow();
    const broken = makeBackup([{ id: 'month:2027-01', items: [{ ...stroke('a'), points: [] }], updatedAt: 1 }], [], new Date(0));
    expect(() => parseBackup(JSON.stringify(broken))).toThrow();
  });

  it('합치기는 없는 획만 더하고 지금 것은 건드리지 않는다', () => {
    const current = [stroke('a'), stroke('b')];
    expect(mergeItems(current, [stroke('b'), stroke('c')]).map((i) => i.id)).toEqual(['a', 'b', 'c']);
    expect(mergeItems(current, [stroke('a')])).toBe(current);
    expect(mergeColors(['#111111', null], ['#222222', '#111111'])).toEqual(['#111111', '#222222']);
  });
});
