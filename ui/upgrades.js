// What the company can become (PLAN §56): the upgrades of sim/rail/upgrades.js as cards for a depot's store, and the
// milestones that open them (sim/goals.js) as a page of the Money panel, with how far each is.
import { T } from './strings.js';
import { ICONS } from './icons.js';
import { GOALS } from '../sim/data.js';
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

/** The company's upgrades as cards. card, sale: the store's own parts (ui/store.js). */
export function upgradeCards(w, { card, sale }) {
  return UPGRADES.map(k => {
    const up = w.upgrades, own = up.has(k), locked = up.locked(k), p = up.price(k), g = GOAL[GOALS.upgrades[k].goal];
    return card(`tall ${own ? 'have' : locked ? 'locked' : ''}`, PICS[k]({ cls: locked ? 'shade' : '' }), U.names[k], D.company, U.info[k],
      own ? `<p class="done"><i class="ico good"></i> ${U.have}</p>` : locked ? `<div class="need"><i class="ico lock"></i>${progress(w, g)}</div>` : sale(`upgrade:${k}`, U.names[k], p.money, p.bill));
  }).join('');
}

/** The milestones, those still ahead first: what is asked, what it pays and what it opens. */
export function goalsHtml(w) {
  const open = GOAL_LIST.filter(g => !w.goals.has(g.id)), done = GOAL_LIST.filter(g => w.goals.has(g.id)), GOODS = { wood: 'logs', iron: 'iron' };
  const pays = g => { const r = w.goals.reward(g); return (r.money ? tag(`+${money(r.money)}`) : '') + Object.entries(r.goods).map(([k, t]) => tag(`+${T.build.tonnes(t)}`, false, ICONS[GOODS[k]])).join(''); };
  const row = (g, got) => `<div class="goal${got ? ' got' : ''}"><i class="ico ${got ? 'good' : 'clock'}"></i><div><b>${U.titles[g.id]}</b>${got ? `<small>${U.goals[g.kind](g.need)}</small>` : progress(w, g)}${g.opens ? `<small class="opens">${U.opens(U.opened[g.opens])}</small>` : ''}</div><span class="tags">${pays(g)}</span></div>`;
  return `<p><small>${U.how}</small></p>${open.length ? open.map(g => row(g, false)).join('') : `<p>${U.all}</p>`}${done.length ? `<h4>${U.reached(done.length, GOAL_LIST.length)}</h4>${done.map(g => row(g, true)).join('')}` : ''}`;
}
/** A milestone's news, with what it brought. */
export function goalText(id, w) {
  const g = GOAL[id], r = w ? w.goals.reward(g) : { money: 0, goods: {} }, got = [r.money ? money(r.money) : '', ...Object.entries(r.goods).map(([k, t]) => `${T.build.tonnes(t)} ${T.build.goods[k]}`)].filter(Boolean).join(', ');
  return `${U.news(U.goals[g.kind](g.need), got)}${g.opens ? ` ${U.next[g.opens]}` : ''}`;
}
