// The Money panel (G3, PLAN §40) with five years of the automatic player's company (tests/sim/autoplayer.js, played here in Node):
// its graphs by mouse with a readout (main picture: the money curve), the books (-books); on a phone by touch the first page
// (-phone), the graphs (-phonegraphs), trains and stations (-trains, -stations), a tap opens one; difficulty in the New game panel (-level).
import { play } from '../sim/autoplayer.js';
export const query = '?seed=d1&map=256&speed=0';
export const device = { viewport: { width: 1000, height: 700 }, deviceScaleFactor: 2, hasTouch: true };

const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));

export async function run(page, { shot, expect }) {
  const { w } = play('d1', 5, { lines: 2 }), save = JSON.stringify(w.toSave()), months = w.books.months, last = months.at(-1);
  await page.evaluate(s => { const o = game.world.constructor.fromSave(JSON.parse(s)); game.session.start(o); const t = [...o.trains.list.values()][0].path.at(-1); game.view.cam.lookAtTile(t.x, t.y, 1); }, save); await frames(page); await page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 }); await frames(page);
  const text = () => page.evaluate(() => document.querySelector('#money').innerText), tab = async (k, how) => { await page[how](`#money [data-tab="${k}"]`); await page.waitForTimeout(300); };
  const fits = () => page.evaluate(() => { const p = document.querySelector('#money'), r = p.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && p.scrollWidth <= p.clientWidth && [...p.querySelectorAll('.tabs button')].every(b => b.scrollWidth <= b.clientWidth); });
  await page.click('#cash'); await tab('graphs', 'click');
  const at = async (id, part) => { const r = await page.evaluate(id => { const b = document.querySelector(`#money [data-chart="${id}"]`); b.scrollIntoView({ block: 'nearest' }); const q = b.getBoundingClientRect(); return [q.x, q.y, q.width, q.height]; }, id); return [r[0] + r[2] * part, r[1] + r[3] / 2]; };
  const tip = id => page.evaluate(id => { const t = document.querySelector(`#money [data-chart="${id}"] .tip`); return t.hidden ? '' : t.innerText; }, id);
  await page.mouse.move(...await at('worth', 0.6)); const t1 = await tip('worth'); expect(/\w{3} 187\d/.test(t1) && /£[\d,]+ Value/.test(t1) && /£[\d,]+ Cash/.test(t1), `the readout (${t1})`);
  await shot(); await page.focus('#money [data-chart="earned"] svg'); await page.keyboard.press('ArrowRight'); expect(/187\d/.test(await tip('earned')), 'by keyboard'); expect(await fits(), 'it fits');
  await tab('books', 'click'); const b = await text(); expect(/1874/.test(b) && /1873/.test(b) && /Running costs/.test(b) && /All time/.test(b), `the books (${b})`); await shot('-books');

  await page.setViewportSize({ width: 390, height: 780 }); await tab('money', 'tap'); let t = await text();
  expect(/Company value/.test(t) && /You have no loan/.test(t) && /Difficulty: Normal/.test(t) && await fits(), `first page (${t})`);
  await page.tap('#money [data-act="borrow"]'); await page.tap('#money [data-act="borrow"]'); await page.waitForTimeout(300); t = await text(); expect(/£20,000 of £100,000/.test(t) && /Now £83 a month/.test(t), `borrowed (${t})`); await shot('-phone');
  await page.tap('#money [data-act="repayAll"]'); await page.waitForTimeout(300); expect(await page.evaluate(() => game.world.money.loan) === 0, 'all paid back');
  await tab('graphs', 'tap'); await page.touchscreen.tap(...await at('earned', 0.9)); expect(/187[45]/.test(await tip('earned')), `by touch (${await tip('earned')})`); expect(await fits(), 'it fits'); await shot('-phonegraphs');
  await tab('stations', 'tap'); t = await text(); expect((t.match(/on and off/g) || []).length === 4 && await fits(), `four stations (${t})`); await shot('-stations');
  await tab('trains', 'tap'); t = await text(); expect(/Train 1/.test(t) && /Train 2/.test(t) && await fits(), `two trains (${t})`); await shot('-trains');
  await page.tap('#money [data-open="train"]'); await page.waitForTimeout(300); expect(await page.evaluate(() => document.querySelector('#money').hidden && /^Train \d/.test(document.querySelector('#trains .panel').innerText)), 'its own panel');
  expect(last.value > months[11].value + 60000, `it grew (${months[11].value}, ${last.value})`);

  await page.evaluate(() => game.menu.open('new')); await page.waitForTimeout(300); const rules = () => page.evaluate(() => [...document.querySelectorAll('#menu [data-rule]')].map(i => i.value).join());
  await page.selectOption('#menu [data-f="level"]', 'hard'); expect(await rules() === '4,6', `hard (${await rules()})`);
  await page.evaluate(() => { const i = document.querySelector('#menu [data-rule="costs"]'); i.value = 9; i.dispatchEvent(new Event('input', { bubbles: true })); }); expect(await page.inputValue('#menu [data-f="level"]') === 'custom', 'own choice');
  await page.selectOption('#menu [data-f="level"]', 'relaxed'); expect(await rules() === '6,4', 'relaxed'); await page.locator('#menu [data-f="level"]').scrollIntoViewIfNeeded(); await shot('-level');
}
