// The guided start (PLAN §57): a card on top of the build bar with the step (sim/guide.js says which), what to do now
// and where; the button to press next shines (body[data-guide], ui/skin.css), rings and name plates mark the places in the
// world. A tap near a ring counts as a tap on it (spot(), used by the Route and Station tools). Skip ends it for good;
// after the last step the card opens the milestones. The search for the first line runs in the Route tool's worker.
import { T } from './strings.js';
import { ICONS } from './icons.js';
import { GUIDE_STEPS } from '../sim/guide.js';
import { hasCrane } from '../sim/rail/repair.js';
import { toScreen, landAt } from '../render/ghost.js';
import { pxPlate, pxRing, pxArrow, RIM, GOLD } from '../render/marks.js';
import { LESSON_STEPS } from '../sim/lesson.js';
import { lessonNow, LESSON_ICON } from './lesson.js';
import { INTRO_STEPS } from '../sim/intro.js';
import { introNow, introWords, introIcon } from './intro.js';
import { stampedInit } from '../workers/load.js';

const G = T.guide, ICON = { line: 'route', stations: 'station', depot: 'depot', train: 'trains', run: 'play', loop: 'turnloop', end: 'good' }, SNAP_PX = 30;

export function createGuide({ getWorld, getCam, build, trains, goTo, onGoals, onDone, lessons, onLesson, known, onIntro, quiet }) {
  const el = document.createElement('div'); el.className = 'guide'; el.hidden = true; build.el.prepend(el);
  let shown = '', last = 0, job = null;                       // job: the search now running, { world, worker }

  /** Look for the first line in a worker, then show where it starts. */
  async function look(w) {
    const mine = job = { world: w, worker: null }, g = w.guide, over = () => job !== mine || getWorld() !== w || !g.on, c = getCam(), from = c && [c.x, c.y, c.zoom], still = () => from && c === getCam() && c.x === from[0] && c.y === from[1] && c.zoom === from[2];
    try {
      const init = stampedInit('./sim/build/routesteps.js'), wk = mine.worker = new Worker(new URL(init.map['./workers/route.worker.js'] || './workers/route.worker.js', init.base), { type: 'module' });
      const ask = (m, is) => new Promise((res, rej) => { wk.onerror = rej; wk.onmessage = e => { if (e.data.error) rej(new Error(e.data.error)); else if (e.data[is]) res(e.data[is]); }; wk.postMessage(m); });
      await ask({ init }, 'ready');
      const it = g.search(); let r = it.next();
      while (!r.done && !over()) r = it.next(await ask({ id: 1, pref: 'cheapest', cross: true, ...r.value, shun: [...r.value.shun] }, 'legs'));
      if (!over() && g.plan && !build.state.tool && g.state().step === 'line' && still()) show(g.plan.start);      // not once the player has moved the view: the card points the way
    } catch (e) { console.warn('guided start:', e); }                      // without a proposal it still tells what to do
    g.looking = false; mine.worker?.terminate(); if (job === mine) job = null;
  }
  /** Bring a tile into the middle of what the bars leave free (on a phone they take half the screen). */
  function show([x, y]) {
    goTo(x, y); const c = getCam(), r = document.getElementById('game').getBoundingClientRect(), top = document.getElementById('hud').getBoundingClientRect().bottom, low = build.el.getBoundingClientRect().top;
    if (innerWidth < 640) { c.y += (r.top + r.height / 2 - (top + low) / 2) * c.H / r.height / c.vis; c.clamp(); }
  }
  const end = w => { w.guide.stop(); job?.worker?.terminate(); job = null; onDone(); update(0, true); };

  /** What to do now: { step, text, at (the place it is about), marks: [{ x, y, name, ring }], press (what shines) }. */
  function now(w) {
    const g = w.guide, s = g.state(), p = g.plan, tool = build.state.tool, names = s.villages.map(v => v.name), ready = build.state.check && build.state.steps.length && build.state.check.status !== 'red';
    const mark = ([x, y], v, ring = true) => ({ x, y, name: v?.name, ring }), one = (text, press, at = null, marks = []) => ({ step: s.step, text, press, at, marks });
    switch (s.step) {
      case 'line': {
        if (g.looking) return one(G.looking, '');
        const [a, b] = p ? s.villages : [], marks = p ? [mark(p.start, a), mark(p.goal, b)] : [];
        if (tool !== 'route') return one(p ? G.line(...names) : G.anyLine, 'route', p?.start, marks);
        if (build.route.busy) return one(G.wait, '', null, []);
        if (ready) return one(G.build, 'build', null, []);
        if (!p) return one(build.route.start ? G.anyEnd : G.anyStart, '');
        return build.route.start && !build.route.goal ? one(G.lineEnd(b.name), '', p.goal, [marks[1]]) : one(G.lineStart(a.name), '', p.start, [marks[0]]);
      }
      case 'stations': {
        const marks = s.places.map(q => mark([q.x, q.y], g.village(q.v))), at = marks[0] && [marks[0].x, marks[0].y];
        if (!marks.length) return one(G.noRoom(names.at(-1)), 'station');
        if (tool !== 'station') return one(s.served ? G.station2(marks[0].name) : G.station(...names), 'station', at, marks);
        return build.fixed ? one(G.build, 'build', null, []) : one(G.stationPut(marks[0].name), '', at, marks);
      }
      case 'depot': {
        const e = w.stations.depotEnds()[0]?.from; return tool === 'depot' ? one(G.depotPut, '', e, []) : one(G.depot, 'depot', e, e ? [mark(e, null)] : []);
      }
      case 'train': {
        const d = [...w.stations.depots.values()].at(-1), at = d && [d.x, d.y], m = trains.state.mode;
        return m === 'store' ? one(G.buy, 'buy') : m === 'depot' ? one(G.store, 'store') : one(tool ? G.toolOff : G.train, tool ? 'cancel' : '', at, at ? [mark(at, null)] : []);
      }
      case 'run': {
        const ts = [...w.trains.list.values()].filter(t => !hasCrane(t)); if (!ts.every(t => w.orders.idle(t))) return one(G.run, 'speed');      // first it needs stops (PLAN §119)
        const h = ts[0].path.at(-1), { mode, id } = trains.state; return mode === 'orders' ? one(G.stopsAll, 'allStops') : mode === 'train' && w.trains.list.has(id) ? one(G.stopsRoute, 'orders') : one(tool ? G.toolOff : G.stops, tool ? 'cancel' : '', [h.x, h.y], [mark([h.x, h.y], null)]);
      }
      case 'loop': {
        const marks = s.loops.map(q => mark([q.x, q.y], g.village(q.v))), at = [marks[0].x, marks[0].y];
        if (tool !== 'template') return one(marks.length > 1 ? G.loop : G.loop2(marks[0].name), 'template', at, marks);
        const c = build.fixed && build.state.check; if (c && c.status === 'red' && c.reasons.every(r => r.code === 'train')) return one(G.loopWait, 'speed', null, marks);
        return c && c.status !== 'red' ? one(G.build, 'build', null, marks) : one(G.loopPut(marks[0].name), '', at, marks);
      }
      default: return one(G.end, 'goals');
    }
  }

  /** The lesson with the second train, once the guided start is over; not for who has had it or skipped it in another game. */
  const taught = w => !!w && !w.guide.on && w.lesson.on && lessons();
  /** A new trade's card (sim/intro.js), once the others are over; not for who has had it in another game. */
  const told = w => !!w && w.intro.shows;
  const active = w => !!w && (w.guide.on || taught(w) || told(w));
  let cur = null, lesson = false, intro = null, mine = null;      // mine: how many cards of this game were over at the last look
  function update(t, force = false) {
    const w = getWorld(), on = !!w?.guide.on;
    if (job && (job.world !== w || !on)) { job.worker?.terminate(); job = null; }
    if (on && w.guide.looking && !job) look(w);
    if (!force && t - last < 200) return; last = t;
    if (w && w.lesson.on && !lessons() && (w.intro.on || w.intro.queue.length)) w.lesson.stop();      // it isn't shown, so it mustn't keep another card waiting
    if (w && w.intro.on && known().includes(w.intro.on)) w.intro.skip(); if (w && (mine?.w !== w || mine.n !== w.intro.told.length)) { mine = { w, n: w.intro.told.length }; if (mine.n) onIntro(w.intro.told); }
    lesson = taught(w); intro = !on && !lesson && told(w) ? w.intro.on : null; cur = on ? now(w) : lesson ? lessonNow(w, build) : intro ? introNow(w, build) : null;
    const G = lesson ? { ...T.guide, ...T.lesson } : intro ? { ...T.guide, ...introWords(intro) } : T.guide, STEPS = lesson ? LESSON_STEPS : intro ? INTRO_STEPS : GUIDE_STEPS, icon = lesson ? LESSON_ICON : intro ? introIcon(intro) : ICON;
    const i = cur && STEPS.indexOf(cur.step), h = !cur ? '' : `<i class="big">${ICONS[icon[cur.step]]}</i><div><b>${G.titles[cur.step]}</b>${i < 0 ? '' : `<span class="pips" title="${G.stepOf(i + 1, STEPS.length)}">${STEPS.map((_, k) => `<i class="${k < i ? 'done' : k === i ? 'on' : ''}"></i>`).join('')}</span>`}<p>${cur.text}</p></div>
      <div class="side">${cur.at ? `<button data-guide="show" title="${G.showTip}">${G.show}</button>` : ''}${i < 0 && (lesson || intro) ? `<button data-guide="skip" class="go">${G.done}</button>` : i < 0 ? `<button data-guide="goals" class="go">${G.goals}</button>` : `<button data-guide="skip" title="${G.skipTip}">${G.skip}</button>`}</div>`;
    if (h !== shown) { shown = h; el.innerHTML = h; el.hidden = !h; }
    { const v = quiet() ? 'hidden' : ''; if (el.style.visibility !== v) el.style.visibility = v; }      // a message heard once: one thing at a time; its place stays
    const press = cur?.press || ''; if ((document.body.dataset.guide || '') !== press) document.body.dataset.guide = press;
  }
  el.addEventListener('click', e => {
    const b = e.target.closest('button'), w = getWorld(); if (!b || !w) return; e.stopPropagation();
    if (b.dataset.guide === 'show' && cur?.at) { if ((cur.step === 'loop' || intro) && innerWidth < 640) trains.open(null); return show(cur.at); }      // a phone has no room for the train's panel beside it
    if (b.dataset.guide === 'goals') { end(w); return onGoals(); }
    if (b.dataset.guide === 'skip' && intro) { w.intro.skip(); return update(0, true); }
    if (b.dataset.guide === 'skip') { if (!lesson) return end(w); w.lesson.stop(); onLesson(); update(0, true); }
  });

  const scr = (w, x, y) => toScreen(getCam(), (x + 0.5) * 16, (y + 0.5) * 16, landAt(w.map, (x + 0.5) * 16, (y + 0.5) * 16));
  /** The ring near canvas point (px, py), as a tile, or null. */
  function spot(px, py) {
    const w = getWorld(), cam = getCam(); if (!w || !cam || cam.isMap || !cur?.marks.length || !active(w)) return null;
    let best = null, near = SNAP_PX; for (const m of cur.marks) if (m.ring) { const [x, y] = scr(w, m.x, m.y), d = Math.hypot(x - px, y - py); if (d < near) { near = d; best = m; } }
    return best && { x: best.x, y: best.y };
  }
  /** The turning loop proposed near canvas point (px, py), or null. */
  function loop(px, py) {
    const q = spot(px, py); if (q && lesson) { const p = getWorld().lesson.state()?.at; return p && p.x === q.x && p.y === q.y ? p : null; }
    const s = q && getWorld().guide.state(); return (s?.step === 'loop' && s.loops.find(l => l.x === q.x && l.y === q.y)) || null; }
  /** The signal the lesson wants near canvas point (px, py), or null. */
  function signal(px, py) { const q = lesson && spot(px, py), s = q && getWorld().lesson.state(); return (s?.step === 'signals' && s.signals.find(g => g.x === q.x && g.y === q.y)) || null; }
  /** The waypoints between the proposed start and end, if (gx, gy) is that end: they keep both ends straight for the stations. */
  function via(start, gx, gy) {
    const g = getWorld()?.guide, p = g?.on && g.state().step === 'line' && g.plan; if (!p || gx !== p.goal[0] || gy !== p.goal[1]) return [];
    const q = p.via.map(([x, y]) => ({ x, y })); return start.x === p.start[0] && start.y === p.start[1] ? q : q.slice(1);
  }
  function draw(ctx, t) {
    const w = getWorld(), cam = getCam(); if (!w || !cam || !cur?.marks.length || !active(w)) return;
    const hop = Math.round(Math.abs(Math.sin(t / 350)) * 4) * 2;
    ctx.save();
    for (const m of cur.marks) {
      const [x, y] = scr(w, m.x, m.y); if (x < -80 || y < -80 || x > cam.W + 80 || y > cam.H + 80) continue;
      if (m.ring && !cam.isMap) { pxRing(ctx, x, y, 22, 12, 8, RIM); pxRing(ctx, x, y, 20, 10, 4, GOLD); }
      if (m.name) pxPlate(ctx, m.name, x, y - 6 - hop); else pxArrow(ctx, x, y - 26 - hop, 0, 1, 14, GOLD);
    }
    ctx.restore();
  }
  return { el, update, draw, spot, via, loop, signal, get now() { return cur; } };
}
