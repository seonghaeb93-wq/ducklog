// 화면 동작 점검: 만들어 둔 사이트(dist)를 띄워 크롬으로 주요 동작을 눌러 보고 결과를 알려 준다.
// 사용법: npm run build 한 뒤 npm run smoke   (계산 로직은 npm test 가 본다)
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { open, sleep } from './smoke/browser.mjs';

if (!existsSync('dist/index.html')) throw new Error('먼저 npm run build 를 해 주세요.');
const PORT = 5390;
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
const results = [];
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? '통과' : '실패'}  ${name}${ok ? '' : detail ? ` — ${detail}` : ''}`); };
let page;
try {
  await sleep(1500);
  page = await open(`http://localhost:${PORT}/#2027-06`);
  const { run, send, drag, click, point, reset, errors } = page;
  const prefs = { layout: 3, arranged: 1 };

  // 1) 올가미로 스티커 만들기: 알림은 밝은 모드에서 흰색, 연타해도 하나만, '내 스티커'에 저장
  await reset(prefs, { view: 'icon', spread: 0 });
  const at = (x, y) => point('[data-surface="month:2027-06"]', x / 1600, y / 1000);
  await drag([await at(300, 700), await at(380, 760), await at(460, 700), await at(540, 780)], 'pen');
  await click('[aria-label="올가미"]');
  await drag([await at(220, 620), await at(640, 620), await at(640, 860), await at(220, 860), await at(220, 620)], 'pen');
  await sleep(500);
  const menu = await run(`[...document.querySelectorAll('.selection-menu button')].map((b) => b.textContent).join('|')`);
  check('올가미 메뉴에 스티커로 만들기가 있다', menu === '잘라내기|복사|삭제|스티커로 만들기', menu);
  await run(`(() => { const b = [...document.querySelectorAll('.selection-menu button')].find((x) => x.textContent.includes('스티커로')); b.click(); b.click(); })()`);
  await sleep(1200);
  const notice = await run(`(() => { const n = document.querySelector('.notice'); return n ? { text: n.textContent, bg: getComputedStyle(n).backgroundColor } : null; })()`);
  check('알림이 뜨고 밝은 모드에서는 흰색이다', !!notice && notice.text.includes('내 스티커') && /^rgba?\(255, 255, 255/.test(notice.bg), JSON.stringify(notice));
  const stored = await run(`(async () => { const db = await new Promise((r) => { const o = indexedDB.open('diary'); o.onsuccess = () => r(o.result); }); const all = await new Promise((r) => { const g = db.transaction('assets').objectStore('assets').getAll(); g.onsuccess = () => r(g.result); }); db.close(); return all.map((a) => a.page); })()`);
  check('연달아 눌러도 스티커는 하나, 장은 내 스티커', stored.length === 1 && stored[0] === '내 스티커', JSON.stringify(stored));

  // 2) 스티커북: 내 스티커 첫 칸은 오리 로고, 만든 스티커가 뒤따른다
  await reset(prefs, { view: 'open', spread: 1 });
  const first = await run(`(() => { const p = [...document.querySelectorAll('.binder-page')].find((x) => x.querySelector('h3')?.textContent === '내 스티커'); return p ? [...p.querySelectorAll('.pick')].map((b) => b.getAttribute('aria-label')) : null; })()`);
  check('내 스티커 장이 있고 로고가 첫 칸이다', !!first && first[0] === '로고 1 스티커', JSON.stringify(first));

  // 3) 인덱스 붙이기: 누른 상태가 유지되고 터치 파란 칠이 없다
  await click('.binder-page [aria-label="인덱스 붙이기"]');
  await sleep(800);
  const mark = await run(`(() => { const b = document.querySelector('.binder-page [aria-label="인덱스 붙이기"]'); const s = getComputedStyle(b); return { pressed: b.getAttribute('aria-pressed'), bg: s.backgroundColor, tap: s.webkitTapHighlightColor }; })()`);
  check('인덱스 단추가 눌린 상태를 유지한다', mark.pressed === 'true' && mark.bg !== 'rgba(0, 0, 0, 0)', JSON.stringify(mark));
  check('단추에 터치 파란 칠이 없다', mark.tap === 'rgba(0, 0, 0, 0)', mark.tap);

  // 4) 장 넘기기: 제목줄이 넘어가는 장 위로 올라오지 않고, 끝나면 장식이 남지 않는다
  await reset(prefs, { view: 'open', spread: 2 });
  const before = await run(`[...document.querySelectorAll('.binder-page h3')].map((h) => h.textContent).join('|')`);
  await run(`document.querySelector('.floating [aria-label="다음 장"]').click()`);
  await sleep(350);
  const stacked = await run(`[...document.querySelectorAll('.floating .binder-page header')].map((h) => getComputedStyle(h).zIndex).filter((z) => z !== 'auto')`);
  check('넘기는 동안 제목줄이 장 위로 올라오지 않는다', stacked.length === 0, `z-index ${stacked.join(',')}`);
  await sleep(1000);
  const after = await run(`[...document.querySelectorAll('.binder-page h3')].map((h) => h.textContent).join('|')`);
  const leftover = await run(`document.querySelectorAll('.flip-leaf, .flip-half').length`);
  check('다 넘기면 새 장이 보이고 넘기던 장식은 사라진다', after !== before && leftover === 0, `${before} → ${after}, 남은 ${leftover}`);

  // 5) 두 번 톡 쳐서 되돌리기: 켜면 필기가 줄고(되돌림), 끄면 되돌리지 않고 점만 늘어난다
  for (const on of [true, false]) {
    await reset({ ...prefs, tapUndo: on }, { view: 'icon', spread: 0 });
    await drag([await at(300, 700), await at(380, 760), await at(460, 700)], 'pen');
    const drawn = await page.saved('month:2027-06');
    const spot = await at(1000, 800);
    await page.tapPen(spot);
    await sleep(60);
    await page.tapPen(spot);
    const left = await page.saved('month:2027-06');
    check(on ? '두 번 톡 치면 직전 필기가 되돌려진다(켬)' : '두 번 톡 쳐도 되돌리지 않는다(끔)', drawn >= 1 && (on ? left < drawn : left > drawn), `그린 뒤 ${drawn}개, 톡톡 뒤 ${left}개`);
  }

  // 6) 교환일기: 쓰고, 보내면 잠기고, 친구 파일을 받으면 내 차례가 된다
  await reset(prefs, { view: 'icon', spread: 0 });
  const text = (selector, word) => run(`(() => { const b = [...document.querySelectorAll(${JSON.stringify(selector)})].find((x) => x.textContent.includes(${JSON.stringify(word)})); if (!b) return false; b.click(); return true; })()`);
  await click('[aria-label="교환일기 열기"]');
  await click('[aria-label="교환일기 펼치기"]');
  await sleep(800);
  check('교환일기 첫 화면에서 표지를 고를 수 있다', (await run(`document.querySelectorAll('.exchange .xstart .xcovers .swatch').length`)) >= 8);
  await text('.exchange .chip', '내가 먼저');
  await sleep(400);
  // 날짜를 직접 정해서 새 장을 쓴다
  await run(`(() => { const input = document.querySelector('.exchange input[type=date]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, '2027-03-05'); input.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await sleep(200);
  await text('.exchange .chip', '새 장 쓰기');
  await sleep(1200);
  check('새 장 쓰기를 누르면 다음 장으로 넘어간다', (await run(`JSON.parse(localStorage.getItem('diary.exchange.book')).spread`)) === 1);
  const label = await run(`document.querySelector('.exchange .jump')?.textContent ?? ''`);
  check('정한 날짜가 장 고르기 목록에 보인다', label.includes('3/5'), label);
  // 보내기 전의 장은 지울 수 있다
  await click('.exchange .xfoot .more');
  await text('.xmenu button', '이 장 지우기');
  await click('.xmenu .xsure');
  await sleep(500);
  check('보내기 전의 장은 지울 수 있다', (await run(`JSON.parse(localStorage.getItem('diary.exchange')).pages.length`)) === 0);
  await text('.exchange .chip', '새 장 쓰기');
  await sleep(1200);
  const sheet = await point('.exchange .xsheet', 0.4, 0.5);
  await drag([sheet, { x: sheet.x + 40, y: sheet.y + 20 }, { x: sheet.x + 90, y: sheet.y - 10 }], 'pen');
  const written = await run(`(async () => { const db = await new Promise((r) => { const o = indexedDB.open('diary'); o.onsuccess = () => r(o.result); }); const rows = await new Promise((r) => { const g = db.transaction('surfaces').objectStore('surfaces').getAll(); g.onsuccess = () => r(g.result); }); db.close(); return rows.filter((x) => x.id.startsWith('xj:')).reduce((n, x) => n + x.items.length, 0); })()`);
  check('교환일기 장에 필기가 저장된다', written === 1, `${written}개`);
  // 보내는 파일을 붙잡아 둔다
  await run(`(() => { const make = URL.createObjectURL.bind(URL); URL.createObjectURL = (blob) => { window.__sent = blob; return make(blob); }; })()`);
  await click('.exchange .xfoot .more');
  await text('.xmenu button', '보내기');
  const ask = await run(`document.querySelector('.xmenu .hint')?.textContent ?? ''`);
  check('보내기 전에 한 번 더 묻는다', ask.includes('고칠 수 없어요'), ask);
  await text('.xmenu button', '네, 보내기');
  await sleep(800);
  const state = await run(`document.querySelector('.exchange h3 small')?.textContent ?? ''`);
  check('보낸 장은 잠긴 표시가 된다', state.includes('잠김'), state);
  await drag([sheet, { x: sheet.x + 60, y: sheet.y + 60 }], 'pen');
  const afterLock = await run(`(async () => { const db = await new Promise((r) => { const o = indexedDB.open('diary'); o.onsuccess = () => r(o.result); }); const rows = await new Promise((r) => { const g = db.transaction('surfaces').objectStore('surfaces').getAll(); g.onsuccess = () => r(g.result); }); db.close(); return rows.filter((x) => x.id.startsWith('xj:')).reduce((n, x) => n + x.items.length, 0); })()`);
  check('잠긴 장에는 쓸 수 없다', afterLock === written, `${written}개 → ${afterLock}개`);
  // 일기 만들기 장은 첫 펼침에 있다
  await click('.floating.exchange [aria-label="이전 장"]');
  await sleep(1200);
  check('상대 장이 오기 전에는 새 장을 쓸 수 없다', !(await run(`[...document.querySelectorAll('.exchange .chip')].some((b) => b.textContent.includes('새 장 쓰기'))`)));
  // 친구가 답장한 것처럼: 쓴 사람과 장 이름만 바꿔서 받는다
  await run(`(async () => {
    const mine = JSON.parse(localStorage.getItem('diary.exchange'));
    const pkg = JSON.parse(await window.__sent.text());
    const friend = { id: 'u-friend-test', name: '친구' };
    pkg.from = friend;
    pkg.pages = pkg.pages.map((p) => ({ ...p, id: 'p-friend-page-1', by: friend.id }));
    const file = new File([JSON.stringify(pkg)], 'friend.json', { type: 'application/json' });
    const click = HTMLInputElement.prototype.click;
    HTMLInputElement.prototype.click = function () {
      if (this.type !== 'file') return click.call(this);
      Object.defineProperty(this, 'files', { value: [file] });
      this.onchange?.();
    };
    window.__mineId = mine.me.id;
  })()`);
  await click('.exchange .xfoot .more');
  await text('.xmenu button', '친구가 보낸 파일 가져오기');
  await sleep(1200);
  const got = await run(`document.querySelector('.notice')?.textContent ?? ''`);
  check('친구의 장을 받으면 내 차례가 된다', got.includes('받았어요') && got.includes('내 차례'), got);
  const pages = await run(`JSON.parse(localStorage.getItem('diary.exchange')).pages.map((p) => p.by === window.__mineId ? '나' : '친구').join(',')`);
  check('장이 번갈아 쌓인다', pages === '나,친구', pages);
  await click('.floating.exchange [aria-label="이전 장"]');
  await sleep(1200);
  check('받은 뒤에는 새 장을 쓸 수 있다', await run(`[...document.querySelectorAll('.exchange .chip')].some((b) => b.textContent.includes('새 장 쓰기'))`));

  check('콘솔에 오류가 없다', errors.length === 0, errors.join(' / '));
} catch (cause) {
  results.push(false);
  console.log(`실패  점검 중 오류 — ${cause.message}`);
} finally {
  page?.close();
  server.kill();
}
const failed = results.filter((ok) => !ok).length;
console.log(failed ? `\n실패 ${failed}개` : `\n모두 통과 (${results.length}개)`);
process.exit(failed ? 1 : 0);
