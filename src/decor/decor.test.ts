import { describe, expect, it } from 'vitest';
import { backupAge, parseBackup, makeBackup } from '../store/backupFormat';
import { lunarLabel, lunarOf } from '../calendar/lunar';
import { ALL_PAGES, PAGE_NO, ART } from './catalog';
import { cleanPrefs } from '../store/backupFormat';
import { CAPS, tapePath } from './caps';
import { backgroundMask, findPieces } from './cutout';
import { arranged, moveTo } from './geometry';
import { RETIRED } from './trackers';
import { handles, inside, reorder } from './geometry';

describe('스티커 목록', () => {
  const arts = ALL_PAGES.flatMap((page) => page.arts);
  it('이름표가 겹치지 않고 저장 형식에 맞는다', () => {
    expect(new Set(arts.map((art) => art.id)).size).toBe(arts.length);
    expect(ART.size).toBeGreaterThan(arts.length + RETIRED.length);
    expect(arts.every((art) => /^[\w:.-]{1,80}$/.test(art.id))).toBe(true);
  });
  it('두 번 톡 쳐서 되돌리기는 기본으로 켜져 있고, 끈 것은 지켜진다', () => {
    expect(cleanPrefs({}).tapUndo).toBe(true);
    expect(cleanPrefs({ tapUndo: false }).tapUndo).toBe(false);
    expect(cleanPrefs(cleanPrefs({ tapUndo: false })).tapUndo).toBe(false);
  });
  it('장마다 넘치지 않게 담는다', () => {
    const counts = Object.fromEntries(ALL_PAGES.map((page) => [page.title, page.arts.length]));
    expect(counts).toMatchObject({ 날씨: 25, 티켓: 25, 식물: 25, '식물 2': 25, 메모지: 25, '클립·리본': 25, 문구: 25, 도장: 25, 상태: 25, 계획: 9 });
    expect(ALL_PAGES.every((page) => page.arts.length <= 25)).toBe(true);
    expect(ALL_PAGES.slice(-6).map((page) => page.title)).toEqual(['빈티지', '티켓', '식물', '식물 2', '메모지', '계획']);
    // 오리 로고는 장이 아니라 '내 스티커'에 놓이지만 스티커로 붙일 수 있다.
    expect(ART.has('logo-01')).toBe(true);
    expect([PAGE_NO['식물'], PAGE_NO['식물 2']]).toEqual([18, 19]);
    expect([PAGE_NO['메모지'], PAGE_NO['티켓'], PAGE_NO['계획']]).toEqual([8, 16, 17]);
    const names = (title: string) => ALL_PAGES.find((page) => page.title === title)!.arts.map((art) => art.name);
    expect(names('도장').slice(0, 5)).toEqual(['참 잘함', '완료', '약속', '칭찬해', 'OK']);
    expect(names('도장').at(-1)).toBe('YES');
    expect(names('클립·리본').at(-1)).toBe('갈색 리본');
    expect(names('클립·리본')[8]).toBe('서류 클립');
    expect(names('메모지').slice(0, 5)).toEqual(['분홍 줄 메모', '분홍 모눈 메모', '하늘 줄 메모', '하늘 모눈 메모', '체크리스트']);
    expect(names('메모지').at(-1)).toBe('흰 메모지');
    expect(ART.has('u-flower')).toBe(true);
    expect(names('계획').slice(-2)).toEqual(['오늘 할 일', '네 컷 칸']);
    expect(['m-grid', 'm-line', 'c-pin'].every((id) => ART.has(id))).toBe(true);
    expect(ART.has('k-habit') && !counts['트래커']).toBe(true);
  });
  it('스티커북에서 뺀 그림도 붙여 둔 곳에는 남는다', () => {
    expect(RETIRED.every((art) => ART.has(art.id))).toBe(true);
  });
});

describe('다이어리 밖으로 나가지 않기', () => {
  it('스티커를 장 안으로 민다', () => {
    const item = inside({ type: 'sticker', id: 's', art: 'sun', x: -50, y: 2000, size: 100, rotation: 0 }, 1600, 1000);
    expect(item).toMatchObject({ x: 50, y: 950 });
  });
  it('테이프는 길이를 지키며 옮긴다', () => {
    const item = inside({ type: 'tape', id: 't', pattern: 'sky', x1: 1500, y1: 5, x2: 1700, y2: 5, width: 34 }, 1600, 1000);
    expect(item).toMatchObject({ x1: 1383, x2: 1583, y1: 17, y2: 17 });
  });
});

describe('백업 검사', () => {
  it('지나치게 긴 이름표가 있으면 받지 않는다', () => {
    const items = [{ type: 'sticker' as const, id: 'a'.repeat(200), art: 'sun', x: 1, y: 1, size: 10, rotation: 0 }];
    const text = JSON.stringify(makeBackup([{ id: 'month:2027-01', items, updatedAt: 0 }], [], new Date(0)));
    expect(() => parseBackup(text)).toThrow();
  });
});

describe('백업 알림', () => {
  const day = 86_400_000;
  const record = (updatedAt: number) => ({ id: 'month:2027-01', items: [{ type: 'sticker' as const, id: 's', art: 'sun', x: 1, y: 1, size: 10, rotation: 0 }], updatedAt });
  it('2주 넘게 백업하지 않은 필기가 있으면 알린다', () => {
    expect(backupAge(0, [record(day)], 20 * day)).toBe(19);
    expect(backupAge(2 * day, [record(3 * day)], 20 * day)).toBe(18);
  });
  it('쓴 것이 없거나, 백업 뒤로 쓴 것이 없거나, 얼마 안 됐으면 조용하다', () => {
    expect(backupAge(0, [], 100 * day)).toBeNull();
    expect(backupAge(5 * day, [record(3 * day)], 100 * day)).toBeNull();
    expect(backupAge(0, [record(day)], 3 * day)).toBeNull();
  });
});

describe('음력', () => {
  it('2027년 명절이 맞는다', () => {
    expect(lunarOf('2027-02-07')).toMatchObject({ month: 1, day: 1 }); // 설날
    expect(lunarOf('2027-05-13')).toMatchObject({ month: 4, day: 8 }); // 부처님오신날
    expect(lunarLabel('2027-09-15')).toBe('음 8.15'); // 추석
    expect(lunarLabel('2027-09-16')).toBe('');
  });
  it('윤달을 표시한다', () => {
    expect(lunarLabel('2025-07-25')).toBe('음 윤6.1');
  });
});

describe('테이프 끝 모양', () => {
  it('모든 모양이 길이를 넘지 않는다', () => {
    for (const { id } of CAPS) {
      const xs = [...tapePath(200, 34, id, id, 'seed').matchAll(/[ML](-?[\d.]+) /g)].map((m) => Number(m[1]));
      expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...xs)).toBeLessThanOrEqual(200);
    }
  });
  it('찢은 모양은 같은 조각이면 늘 같고 다른 조각이면 다르다', () => {
    expect(tapePath(200, 34, 'torn', 'torn', 'a')).toBe(tapePath(200, 34, 'torn', 'torn', 'a'));
    expect(tapePath(200, 34, 'torn', 'torn', 'a')).not.toBe(tapePath(200, 34, 'torn', 'torn', 'b'));
  });
});

describe('겹치는 순서', () => {
  const at = (id: string, x: number) => ({ type: 'sticker' as const, id, art: 'sun', x, y: 100, size: 100, rotation: 0 });
  const items = [at('a', 100), at('far', 900), at('b', 120), at('c', 140)];
  const ids = (list: { id: string }[]) => list.map((item) => item.id);
  it('맨 앞과 맨 뒤', () => {
    expect(ids(reorder(items, 'a', 'front'))).toEqual(['far', 'b', 'c', 'a']);
    expect(ids(reorder(items, 'c', 'back'))).toEqual(['c', 'a', 'far', 'b']);
  });
  it('한 칸은 겹쳐 있는 것을 넘어간다', () => {
    expect(ids(reorder(items, 'a', 'forward'))).toEqual(['far', 'b', 'a', 'c']);
    expect(ids(reorder(items, 'b', 'backward'))).toEqual(['b', 'a', 'far', 'c']);
  });
  it('바뀔 것이 없으면 같은 목록이다', () => {
    expect(reorder(items, 'c', 'front')).toBe(items);
    expect(reorder(items, 'far', 'forward')).toBe(items);
    expect(reorder(items, 'a', 'backward')).toBe(items);
  });
});

describe('여백과 단추', () => {
  it('여백이 있으면 그만큼 더 나갈 수 있다', () => {
    const item = { type: 'sticker' as const, id: 's', art: 'sun', x: -500, y: 100, size: 100, rotation: 0 };
    expect(inside(item, 350, 380, 175)).toMatchObject({ x: -125 });
    expect(inside(item, 350, 380)).toMatchObject({ x: 50 });
  });
  it('위가 좁으면 수정 단추를 테이프 아래에 둔다', () => {
    const tape = { type: 'tape' as const, id: 't', pattern: 'sky', x1: 100, y1: 20, x2: 300, y2: 20, width: 34 };
    expect(handles(tape).edit.y).toBeGreaterThan(20);
    expect(handles({ ...tape, y1: 500, y2: 500 }).edit.y).toBeLessThan(500);
  });
});

describe('백업의 끝 모양', () => {
  it('모르는 모양이면 받지 않는다', () => {
    const tape = { type: 'tape' as const, id: 't', pattern: 'sky', x1: 0, y1: 0, x2: 9, y2: 0, width: 34, cap1: 'evil' as never };
    const text = JSON.stringify(makeBackup([{ id: 'month:2027-01', items: [tape], updatedAt: 0 }], [], new Date(0)));
    expect(() => parseBackup(text)).toThrow();
  });
});

describe('누끼', () => {
  // 흰 바탕에 빨간 네모 둘
  const sheet = (alpha: number) => {
    const data = new Uint8ClampedArray(200 * 100 * 4);
    for (let y = 0; y < 100; y++) {
      for (let x = 0; x < 200; x++) {
        const red = y >= 20 && y < 60 && ((x >= 20 && x < 60) || (x >= 120 && x < 170));
        data.set(red ? [220, 30, 40, 255] : [255, 255, 255, alpha], (y * 200 + x) * 4);
      }
    }
    return data;
  };

  it.each([255, 0])('배경(불투명도 %i)을 지우고 그림마다 나눈다', (alpha) => {
    const pieces = findPieces(backgroundMask(sheet(alpha), 200, 100, 20), 200, 100);
    expect(pieces.map((p) => [p.x, p.y, p.width, p.height])).toEqual([
      [20, 20, 40, 40],
      [120, 20, 50, 40],
    ]);
    expect(pieces[0].alpha.every((a) => a === 1)).toBe(true);
  });

  it('종이 가장자리 같은 가는 선은 스티커로 만들지 않는다', () => {
    const data = sheet(255);
    for (let y = 0; y < 100; y++) data.set([0, 0, 0, 255], (y * 200 + 100) * 4);
    expect(findPieces(backgroundMask(data, 200, 100, 20), 200, 100)).toHaveLength(2);
  });

  it('그림 안의 흰 곳은 남긴다', () => {
    const data = sheet(255);
    for (let y = 35; y < 45; y++) for (let x = 35; x < 45; x++) data.set([255, 255, 255, 255], (y * 200 + x) * 4);
    expect(findPieces(backgroundMask(data, 200, 100, 20), 200, 100)[0].alpha.every((a) => a === 1)).toBe(true);
  });
});

describe('스티커북 장 구성이 바뀌어도 인덱스는 같은 그림을 가리킨다', () => {
  const mark = { color: '#ff8fa8', side: 'right', at: 0 };
  it('예전 설정만 한 번 옮긴다', () => {
    const first = cleanPrefs({ bookmarks: { 4: mark, 18: mark, 19: mark } });
    expect(Object.keys(first.bookmarks)).toEqual(['a:4', 'mine', 'cover']);
    expect(cleanPrefs(first).bookmarks).toEqual(first.bookmarks);
    const second = cleanPrefs({ layout: 2, bookmarks: { 1: mark, 6: mark, 7: mark } });
    expect(Object.keys(second.bookmarks)).toEqual(['a:3', 'mine', 'cover']);
    expect(Object.keys(cleanPrefs({ layout: 3, bookmarks: { 'c:곰돌이#2': mark, bad: mark } }).bookmarks)).toEqual(['c:곰돌이#2']);
  });
});

describe('스티커북 자리 바꾸기', () => {
  it('저장한 순서를 따르고 새로 넣은 것은 뒤에', () => {
    expect(arranged(['a', 'b', 'c', 'd'], ['c', 'gone', 'a'])).toEqual(['c', 'a', 'b', 'd']);
  });
  it('놓은 자리로 옮긴다', () => {
    expect(moveTo(['a', 'b', 'c', 'd'], 'a', 'c')).toEqual(['b', 'c', 'a', 'd']);
    expect(moveTo(['a', 'b', 'c', 'd'], 'd', 'b')).toEqual(['a', 'd', 'b', 'c']);
  });
});
