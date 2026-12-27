// Each new thing introduced (S5, PLAN §118.3), played with the mouse; scene introphone: on a phone by touch. For wood, iron and coal: the message (-<trade>), then the card with its
// button shining (-<trade>1), Show me, the station at each end by the tool, the train (-<trade>3), the last page (-<trade>4). Main picture: the wood card with the works in view.
import { middle, wait } from './guide.js';
import { INTRO_STEPS } from '../../sim/intro.js';
export const query = '?seed=d1&map=512&speed=0&preset=lowlands';
export const stages = true;
export const device = { viewport: { width: 1200, height: 860 }, deviceScaleFactor: 1, hasTouch: true };

const settle = page => page.waitForFunction(() => { const i = window.game.view.info(); return i.missing === 0 && i.queued === 0 && i.busy === 0; }, null, { timeout: 20000 });
const card = page => page.evaluate(() => { const e = document.querySelector('#build .guide'), p = e.querySelector('p'); return { there: !e.hidden && getComputedStyle(e).visibility !== 'hidden', text: e.innerText.replace(/\s+/g, ' '), lines: p ? Math.round(p.getBoundingClientRect().height / parseFloat(getComputedStyle(p).lineHeight)) : 0 }; });
const note = page => page.evaluate(() => { const n = document.querySelector('#note'); return { there: !n.hidden, text: n.textContent, lines: Math.round((n.clientHeight - parseFloat(getComputedStyle(n).paddingTop) * 2) / parseFloat(getComputedStyle(n).lineHeight) || 1) }; });
const TRADES = { wood: ['wood', 'sawmill', 'workshop', 'longTimber'], iron: ['bulk', 'ironmine', 'factory', 'bigHopper'], coal: ['bulk', 'coalmine', 'factory', 'bigHopper'] };

export async function play(page, tap, { shot, expect }) {
  const press = async sel => { const p = await middle(page, sel); expect(p.free, `${sel} can be pressed`); await tap(p.x, p.y); await wait(page); };
  const shines = k => page.evaluate(t => { const b = document.querySelector(`#build [data-tool="${t}"]`); return !b.hidden && getComputedStyle(b).animationName === 'shine'; }, k);
  await page.evaluate(() => { const w = game.world; w.money.cash = 1e6; Object.assign(w.stores.have, { wood: 9000, iron: 9000, coal: 900 }); });
  for (const [id, [tool, mine, works, car]] of Object.entries(TRADES)) {
    // it opens: a message, no card beside it, the button shines
    await page.evaluate(k => { const w = game.world, s = w.stages; w.tick += (10 - w.tick % 10) % 10; for (const q of ['signals', 'wood', 'iron', 'coal']) { if (q === k) break; if (!s.at.has(q)) s.at.set(q, 0); } s.last = -9000; w.intro.rest = 0; w.passengers.carried = { wood: 1000, iron: 4000, coal: 10000 }[k]; for (let i = 0; i < 20; i++) w.step(); game.view.cam.moved = true; }, id);
    await wait(page, 700); let n = await note(page), c = await card(page); expect(n.there && new RegExp(`^${id} is open`, 'i').test(n.text) && n.lines <= 2, `the message (${JSON.stringify(n)})`); expect(!c.there, `no card beside it (${c.text})`); expect(await shines(tool), `the ${tool} button shines`); await shot(`-${id}`);
    await press('#note'); expect(await page.evaluate(() => !document.querySelector('#money').hidden), 'a tap on it opens Milestones'); await page.evaluate(() => document.querySelector('#money .close').click()); await wait(page, 400);
    // the card: each step in its turn, Show me goes there
    const says = async re => { for (let k = 0; k < 40 && !re.test((await card(page)).text); k++) await wait(page, 100); const q = await card(page); expect(q.there && re.test(q.text) && q.lines <= 2, `${re}: ${JSON.stringify(q)}`); };
    const lay = type => page.evaluate(async ([t, cls]) => {       // the track along its yard: how it gets there is the player's
      const { layPath } = await import('./sim/track/lay.js'), w = game.world, s = w.intro.state(), i = s.at, m = w.map; if (i.type !== t) return `at ${i.type}`; const [x0, y0, x1] = i.track, ax = y0 === i.track[3], n = ax ? Math.abs(x1 - x0) + 1 : Math.abs(i.track[3] - y0) + 1;
      const e = ax ? [Math.max(x0, x1), y0] : [x0, Math.max(y0, i.track[3])], h = m.corner(...e); for (let a = 1; a <= 8; a++) for (let b = 0; b <= 1; b++) { const q = ax ? [e[0] + a, e[1] + b] : [e[0] + b, e[1] + a]; m.setCorner(...q, h); if (!b) m.setFlags(...q, 0); }
      layPath(w.track, { x: Math.min(x0, x1), y: Math.min(y0, i.track[3]), side: ax ? 2 : 3, h: ax ? 0 : 2, z: m.corner(Math.min(x0, x1), Math.min(y0, i.track[3])) * 4 }, `${n + 6}S`); return w.track.bitsAt(x0, y0) ? '' : `no track (${cls})`;
    }, [type, tool]);
    for (const [k, type] of [mine, works].entries()) {
      const has = await page.evaluate(() => game.world.intro.state().step); if (has === 'train') { expect(id === 'coal', 'the factory has its station already'); break; }
      await says([/beside an? (sawmill|iron mine|coal mine)/, /Now one beside a (wood workshop|factory)/][k]); if (!k) await shot(`-${id}1`);
      await press('#build [data-guide="show"]'); await wait(page, 500); await settle(page); const why = await lay(type); expect(!why, why); await settle(page); if (id === 'wood' && !k) await shot();
      await press(`#build [data-tool="${tool}"]`); expect(!await shines(tool), 'taken up: it shines no more');
      const p = await page.evaluate(() => { const [x, y] = game.guide.now.at, c = game.view.cam, X = (x + 0.5) * 16, Y = (y + 0.5) * 16, Z = game.world.map.corner(x, y) * 8, cv = document.getElementById('game'), r = cv.getBoundingClientRect(); return { x: r.left + (c.W / 2 + (X - Y - c.x) * c.vis) * r.width / c.W, y: r.top + (c.H / 2 + ((X + Y) / 2 - Z - c.y) * c.vis) * r.height / c.H }; });
      await tap(p.x, p.y); await wait(page, 500); await press('#build [data-act="build"]'); await wait(page, 500); expect(await page.evaluate(t => { const w = game.world, i = w.map.sites.industries.find(q => q.type === t && [...w.stations.list.values()].some(s => s.ind === q.id)); return !!i; }, type), `a station at the ${type}`);
      await page.evaluate(() => { if (game.build.state.tool) game.build.setTool(game.build.state.tool); }); await wait(page, 300);
    }
    await says(/send a train with (timber wagons|hoppers)/); await shot(`-${id}3`);
    await page.evaluate(c => { const w = game.world, s = w.intro.state(), at = [...w.stations.list.values()].find(q => q.ind === s.from.id), d = [...w.stations.depotEnds()].find(e => { const f = e.from || e; return Math.hypot(f[0] - at.x, f[1] - at.y) < 14; }), f = d.from || d, dep = w.stations.addDepot(f[0], f[1]), t = w.trains.buy(dep.id, 'tank', [c]); w.orders.set(t, [{ id: at.id }]); }, car);
    await says(/on its way/); await page.evaluate(k => { const w = game.world; if (k === 'wood') w.industries.wood += 20; else w.goals.brought(20, k); }, id);
    await says(/Done$/); await shot(`-${id}4`); expect((await card(page)).text.length < 130, 'short'); await press('#build [data-guide="skip"]'); await wait(page, 300); expect(!(await card(page)).there, 'closed');
  }
  expect(await page.evaluate(() => game.settings.intro.length === 3 && game.world.intro.told.length === 3), 'not again in a next game'); expect(INTRO_STEPS.length === 3, 'three steps');
}
export async function run(page, ctx) { await play(page, (x, y) => page.mouse.click(x, y), ctx); }
