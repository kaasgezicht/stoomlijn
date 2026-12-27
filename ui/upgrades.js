// What the company can become (PLAN §56): the upgrades of sim/rail/upgrades.js as cards for a depot's store, and the
// milestones that open them (sim/goals.js) as a page of the Money panel, with how far each is.
import { T } from './strings.js';
import { ICONS } from './icons.js';
import { GOALS, STAGES, STOCK, TRACK } from '../sim/data.js';
import { STAGE } from '../sim/stages.js';
import { GOAL, GOAL_LIST } from '../sim/goals.js';
import { UPGRADES } from '../sim/rail/upgrades.js';
import { TileMap } from '../sim/map.js';
import { Track } from '../sim/track/track.js';
import { drawTrack } from '../render/track.js';
import { art, artOf } from './portrait.js';
import { tags, lackOf, lackHtml, buyButton, tag } from './shopparts.js';

const U = T.upgrades, D = T.depot, money = T.build.money, th = 0, along = (names, step = 16) => names.map((name, i) => ({ name, th, X: (i - (names.length - 1) / 2) * step, Y: 0 }));

/** A steel bridge as the world draws it, on its own: no sprite in the atlas shows one. */
function bridge(f) {
  const m = new TileMap(16, 16), t = new Track(m); m.track = t; m.heights.fill(0);
  t.addSpan({ kind: 'bridge', type: 'steel', x: 4, y: 7, side: 2, h: 0, z: 5, g: 0, n: 4 });
  const b = { x: -Math.round(f.W / 2) - 8, y: 24, w: f.W, h: f.H };
  drawTrack(m.chunkData(0, 0), b, f.FB, f.FD, new Uint8Array(f.W * f.H), () => false);
}
const PICS = {
  junction: o => art('up.junction', along(['station.junction.endL', 'station.junction.door', 'station.junction.endR']), o),
  grand: o => art('up.grand', along(['station.grand.endL', 'station.grand.tower', 'station.grand.endR']), o),
  machines: o => art('up.machines', [{ name: 'gantry.bridge1', th: 0 }, { name: 'gantry.trolley', th: 0, Z: 0 }], o),
  steel: o => artOf('up.steel', bridge, o),
};

/** How far milestone g is: words and a bar. */
function progress(w, g) {
  const got = Math.floor(w.goals.got(g)), part = g.kind === 'level' ? levelPart(w, g) : got / g.need;
  return `<small>${U.goals[g.kind](g.need)}${g.kind === 'level' ? '' : ` (${got.toLocaleString('en')})`}</small><span class="bar"><i style="width:${Math.round(100 * part)}%"></i></span>`;
}
/** How far the best served village is on its way to level g.need, 0-1. */
function levelPart(w, g) {
  return Math.min(1, Math.max(0, ...w.villages.list.filter(v => w.goals.places.has(v.id)).map(v => ((v.level || 0) >= g.need ? 1 : (w.villages.points.get(v.id) || 0) / w.villages.pointsFor(g.need)))));
}

/** The company's upgrades as cards, those a milestone has opened (what is still to come: goalsHtml). card, sale: the store's own parts (ui/store.js). */
export function upgradeCards(w, { card, sale }) {
  return UPGRADES.filter(k => !w.upgrades.locked(k)).map(k => {
    const own = w.upgrades.has(k), p = w.upgrades.price(k);
    return card(`tall ${own ? 'have' : ''}`, PICS[k](), U.names[k], D.company, U.info[k],
      own ? `<p class="done"><i class="ico good"></i> ${U.have}</p>` : sale(`upgrade:${k}`, U.names[k], p.money, p.bill));
  }).join('');
}

/** What opens next (sim/stages.js): what it brings, and each way there with how far it is. */
function nextHtml(w) {
  const n = w.stages.next(), S = T.growth; if (!n) return '';
  const way = c => Object.keys(c).map(k => { const got = Math.min(c[k], Math.floor(w.stages.got(k))); return `<small>${S.need[k](c[k])} (${got.toLocaleString('en')})</small><span class="bar"><i style="width:${Math.round(100 * got / c[k])}%"></i></span>`; }).join('');
  return `<div class="goal next"><i class="ico clock"></i><div><b>${S.next(S.names[n.stage.id])}</b><small class="opens">${S.brings[n.stage.id]}</small>${n.soon ? `<small>${S.soon}</small>` : n.stage.any.map(way).join(`<small class="or">${S.or}</small>`)}</div></div>`;
}
/** The track office, as long as it can't be bought: how much is mended. */
const officeNext = w => (w.office.locked && !w.office.built && w.office.mended ? `<div class="goal"><i class="ico clock"></i><div><b>${D.office}</b><small>${D.officeLocked(w.office.mended, TRACK.office.unlock)}</small><span class="bar"><i style="width:${Math.round(100 * w.office.mended / TRACK.office.unlock)}%"></i></span></div></div>` : '');
/** The news of a stage that opened. there: its works are on this map. */
export const stageText = (id, there) => (there ? T.growth.opened[id] : T.growth.plans(Object.keys(STOCK.locos).filter(k => STAGES.wares[k] === id && !STOCK.locos[k].works).map(k => T.rail.locos[k])));
/** When the works of this type can be used: words for its panel, or '' when it is open. */
export const waitsText = (w, type) => stageWaits(w.stages.waits(type));
/** When stage id opens, in words; '' for none. */
export function stageWaits(id) { const s = STAGE[id]; return s ? T.growth.waits(T.growth.names[id], s.any.map(c => Object.keys(c).map(k => T.growth.need[k](c[k])).join(T.growth.and)).join(T.growth.orElse)) : ''; }

/** The milestones, those still ahead first: what is asked, what it pays and what it opens. */
export function goalsHtml(w) {
  const open = GOAL_LIST.filter(g => !w.goals.has(g.id)), done = GOAL_LIST.filter(g => w.goals.has(g.id));
  const pays = g => { const r = w.goals.reward(g); return r ? tag(`+${money(r)}`) : ''; };
  const row = (g, got) => `<div class="goal${got ? ' got' : ''}"><i class="ico ${got ? 'good' : 'clock'}"></i><div><b>${U.titles[g.id]}</b>${got ? `<small>${U.goals[g.kind](g.need)}</small>` : progress(w, g)}${g.opens ? `<small class="opens">${U.opens(U.opened[g.opens])}</small>` : ''}</div><span class="tags">${pays(g)}</span></div>`;
  return `${nextHtml(w)}<p><small>${U.how}</small></p>${officeNext(w)}${open.length ? open.map(g => row(g, false)).join('') : `<p>${U.all}</p>`}${done.length ? `<h4>${U.reached(done.length, GOAL_LIST.length)}</h4>${done.map(g => row(g, true)).join('')}` : ''}`;
}
/** A milestone's news, with what it brought. */
export function goalText(id, w) {
  const g = GOAL[id], r = w ? w.goals.reward(g) : 0, got = r ? money(r) : '';
  return `${U.news(U.goals[g.kind](g.need), got)}${g.opens ? ` ${U.next[g.opens]}` : ''}`;
}
