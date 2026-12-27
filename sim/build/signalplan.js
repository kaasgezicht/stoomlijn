// Where the Signals tool puts signals (PLAN §27.4). A chain is a run of pieces as a train goes over
// them ([{ x, y, p, s: the side it comes in by }]): the stretch dragged over, or the whole line between
// two switches. Along it signals stand every so many tiles, for the direction of the chain; right
// before a switch or crossing, and at the end of each platform, a path signal stands instead. Below: what the menu of a signal does (PLAN §120).
import { otherSide } from '../track/bits.js';
import { flipPiece, plen } from '../rail/path.js';

export const SPACINGS = [4, 6, 8, 12, 16, 24];
const APART = 3;                                          // tiles kept free before a path signal
const same = (a, b) => a.x === b.x && a.y === b.y && a.p === b.p;

/** Every way on from path piece q. */
function ons(w, q) {
  const pt = w.graph.point(q.x, q.y, otherSide(q.p, q.s), q.p), i = pt.ends.findIndex(e => same(e, q));
  return i < 0 ? [] : pt.partners[i].map(j => { const { x, y, p, s } = pt.ends[j]; return { x, y, p, s }; });
}

/** The shortest run of pieces from piece a to tile (x, y), setting off either way, or null. */
export function chainTo(w, a, x, y, max = 6000) {
  const start = [a, flipPiece(a)].map(q => ({ q, from: null })), seen = new Set(), key = q => `${w.claims.key(q)},${q.s}`;
  let row = start;
  for (let n = 0; row.length && n < max;) {
    const next = [];
    for (const c of row) for (const q of ons(w, c.q)) {
      const k = key(q); if (seen.has(k)) continue; seen.add(k); n++;
      const e = { q, from: c };
      if (q.x === x && q.y === y) { const out = []; for (let i = e; i; i = i.from) out.unshift(i.q); return out; }
      next.push(e);
    }
    row = next;
  }
  return null;
}
/** The plain line piece a is on, from node to node, in the direction of a. */
export function wholeLine(w, a) {
  const run = q => { const out = []; for (let n = q; ;) { const o = ons(w, n); if (o.length !== 1 || w.graph.point(n.x, n.y, otherSide(n.p, n.s), n.p).ends.length > 2 || out.length > 4000 || same(o[0], a)) return out; n = o[0]; out.push(n); } };
  const on = run(a), ring = on.length > 1 && ons(w, on.at(-1)).some(q => same(q, a));
  return ring ? [a, ...on] : [...run(flipPiece(a)).reverse().map(flipPiece), a, ...on];
}

/**
 * Signals along a chain: { signals: [{ x, y, p, s, kind }], posts: how many one sees of them, cost, why }. kind: the plain ones
 * ('block', 'path', 'oneway'), every: tiles between them. Signals already there with that kind are left out.
 * both: those on the plain line for both directions (PLAN §128); before switches and at platforms each direction has its own, and none stands right
 * after a switch, where a train that waits for it would stay on the switch.
 */
export function planSignals(w, chain, kind, every, both = false) {
  const sig = w.signals, n = chain.length, out = q => otherSide(q.p, q.s);
  const free = k => k < n && !sig.whyNot(chain[k].x, chain[k].y, chain[k].p, out(chain[k]));
  const joint = k => w.claims.crossing(chain[k]).length > 0 || w.graph.point(chain[k].x, chain[k].y, out(chain[k]), chain[k].p).ends.length > 2;
  const stn = k => (k < n ? w.stations.stationAt(chain[k].x, chain[k].y)?.id : undefined);
  const at = new Map(), pathy = kind === 'block' ? 'path' : kind;      // index in the chain -> kind
  for (let k = 1; k < n; k++) if (joint(k) && !joint(k - 1)) for (let j = k - 1; j >= Math.max(0, k - 3); j--) if (free(j)) { at.set(j, pathy); break; }
  for (let k = 0; k < n; k++) if (stn(k) && stn(k + 1) !== stn(k) && free(k) && !at.has(k)) at.set(k, pathy);
  const must = [...at.keys()].sort((a, b) => a - b), other = o => o && { x: o.x, y: o.y, p: o.p, s: o.s };
  // for trains the other way: at the joint after chain[k], for their way out of chain[k + 1]
  const back = new Set(), leave = k => k >= 0 && k + 1 < n && !sig.whyNot(chain[k + 1].x, chain[k + 1].y, chain[k + 1].p, chain[k + 1].s); if (kind === 'oneway') both = false;
  if (both) {
    for (let k = 0; k < n; k++) if ((k === 0 ? w.graph.point(chain[0].x, chain[0].y, chain[0].s, chain[0].p).ends.length > 2 : joint(k - 1)) && !joint(k)) for (let j = k; j < Math.min(n, k + 3); j++) if (leave(j)) { back.add(j); break; }
    for (let k = 0; k + 1 < n; k++) if (stn(k + 1) && stn(k) !== stn(k + 1) && leave(k)) back.add(k);
  }
  let gone = Infinity;                                     // tiles since the last signal
  for (let k = 0; k < n; k++) {
    if (k) gone += plen(chain[k]);
    if (at.has(k) || back.has(k)) { gone = 0; continue; }
    if (gone < every - 1e-6 || stn(k) || joint(k) || !free(k)) continue;
    const next = [...must, ...back].filter(j => j > k).sort((a, b) => a - b)[0]; let d = 0;
    if (next !== undefined) for (let j = k + 1; j <= next && d < APART; j++) d += plen(chain[j]);
    if (next !== undefined && d < APART) continue;
    at.set(k, kind); gone = 0;
  }
  const own = ([k, kd]) => ({ x: chain[k].x, y: chain[k].y, p: chain[k].p, s: out(chain[k]), kind: kd }), all = [...at].sort((a, b) => a[0] - b[0]);
  const signals = [...all.flatMap(([k, kd]) => { const g = own([k, kd]), o = both && !must.includes(k) && other(sig.beyond(g)); return o && !sig.whyNot(o.x, o.y, o.p, o.s) ? [g, { ...o, kind: kd }] : [g]; }),
    ...[...back].map(k => ({ x: chain[k + 1].x, y: chain[k + 1].y, p: chain[k + 1].p, s: chain[k + 1].s, kind: pathy }))].filter(g => sig.get(g.x, g.y, g.p, g.s)?.kind !== g.kind);
  const cost = w.builder.signalCost(signals);
  const pairs = both ? signals.filter(g => { const o = sig.beyond(g); return o && signals.some(q => q.kind === g.kind && q.x === o.x && q.y === o.y && q.p === o.p && q.s === o.s); }).length / 2 : 0;
  return { signals, chain, cost, posts: signals.length - pairs, why: !at.size && !back.size ? 'noSpot' : !signals.length ? 'thereAlready' : w.money.can(cost) ? null : 'money' };
}

/**
 * Signal g turned to the other side of its joint, for trains the other way: { changes (for the builder), to: the signal it becomes }, or
 * { why }: 'pair' (one for each way already), 'span', or 'coming' with the train's id: a one-way signal lets nothing past from behind, and
 * that train has claimed its way past it and may not be able to stop.
 */
export function turnPlan(w, g) {
  const sig = w.signals, o = sig.beyond(g); if (!o || sig.get(g.x, g.y, g.p, g.s) !== g) return { why: 'noTrack' };
  if (sig.get(o.x, o.y, o.p, o.s)) return { why: 'pair' };
  const why = sig.whyNot(o.x, o.y, o.p, o.s); if (why) return { why };
  const id = g.kind === 'oneway' && against(w, o); if (id) return { why: 'coming', id };
  const to = { x: o.x, y: o.y, p: o.p, s: o.s, kind: g.kind };
  return { changes: [{ x: g.x, y: g.y, p: g.p, s: g.s, kind: null }, to], to };
}

/** The joint next to signal end g, for the same way: the one after it, or (back) the one before; where track splits or ends null. Any end of a piece will do for g. */
export function nextJoint(w, g, back = false) {
  const sig = w.signals, from = back ? { x: g.x, y: g.y, p: g.p, s: otherSide(g.p, g.s) } : g;
  if (['end', 'switch', 'noTrack'].includes(sig.whyNot(from.x, from.y, from.p, from.s))) return null;
  const o = sig.beyond(from); return o && { x: o.x, y: o.y, p: o.p, s: back ? o.s : otherSide(o.p, o.s) };
}
/** The signal for the other way at g's joint, if one stands there. */
export function partner(w, g) { const o = w.signals.beyond(g); return (o && w.signals.get(o.x, o.y, o.p, o.s)) || null; }
/** The other half of signal g when the two are one signal for both directions (PLAN §128): of the same kind at the same joint; else null. */
export function twin(w, g) { const o = g.kind === 'oneway' ? null : partner(w, g); return o?.kind === g.kind ? o : null; }
const posted = new WeakMap();
/** Every signal as it stands: Map of each signal in the list -> { g: the one that was there first, o: its twin or null }; twins share theirs. */
export function posts(w) {
  const had = posted.get(w.signals); if (had && had.version === w.signals.version && had.list === w.signals.list) return had.of;
  const of = new Map(); for (const g of w.signals.list.values()) if (!of.has(g)) { const o = twin(w, g), p = { g, o }; of.set(g, p); if (o) of.set(o, p); }
  posted.set(w.signals, { version: w.signals.version, list: w.signals.list, of }); return of;
}
/** One of each: the signals to draw and to tap. */
export const standing = w => { const of = posts(w); return [...of.keys()].filter(g => of.get(g).g === g); };
/** The train that has claimed its way over the joint of end g against it, or 0: a one-way signal put there would close its way. */
function against(w, g) {
  const o = w.signals.beyond(g), k = w.claims.key(g), tr = o && w.trains.list.get(w.claims.res.get(k)); if (!tr) return 0;
  const i = tr.res.indexOf(k); return (i > 0 ? tr.res[i - 1] : w.claims.key(tr.path[tr.path.length - 1])) === w.claims.key(o) ? tr.id : 0;
}
/** Changes with their price, or why not. */
const priced = (w, changes, more = {}) => { const cost = w.builder.signalCost(changes); return { changes, cost, why: cost > 0 && !w.money.can(cost) ? 'money' : null, ...more }; };
const put = (q, kind) => ({ x: q.x, y: q.y, p: q.p, s: q.s, kind });

/** Signal g also for the other way: { changes, cost, why }. why: 'pair' (it is there), 'shut' (two one-way signals close the line), 'span'. */
export function bothWays(w, g) {
  const o = w.signals.beyond(g); if (partner(w, g)) return { why: 'pair' };
  if (g.kind === 'oneway') return { why: 'shut' };
  const why = w.signals.whyNot(o.x, o.y, o.p, o.s); return why ? { why } : priced(w, [put(o, g.kind)]);
}
/** Of a pair only g stays. */
export function oneWay(w, g) { const o = partner(w, g); return o ? priced(w, [put(o, null)]) : { why: 'single' }; }
/** Signal g as another kind, one for both directions both halves of it: { changes, cost, why, id }. */
export function kindPlan(w, g, kind) {
  if (kind === 'oneway' && partner(w, g)) return { why: 'shut' }; const o = twin(w, g); if (o) return priced(w, [put(g, kind), put(o, kind)]);
  const id = kind === 'oneway' && g.kind !== kind ? against(w, g) : 0; return id ? { why: 'coming', id } : priced(w, [put(g, kind)]);
}
/** The nearest free joints before and after signal g: [{ x, y, p, s, kind, back }] for signals like it, none past a switch, a bridge or the line's end. back: its other half, if g is for both directions. */
export function beside(w, g) {
  const out = [], two = twin(w, g);
  for (const back of [true, false]) for (let q = nextJoint(w, g, back), n = 0; q && n < 60 && !w.signals.whyNot(q.x, q.y, q.p, q.s); q = nextJoint(w, q, back), n++) {
    if (w.signals.get(q.x, q.y, q.p, q.s) || partner(w, q)) continue;
    const o = two && w.signals.beyond(q); if (o && w.signals.whyNot(o.x, o.y, o.p, o.s)) continue;
    if (g.kind !== 'oneway' || !against(w, q)) out.push({ ...put(q, g.kind), ...(o ? { back: put(o, g.kind) } : {}) }); break;
  }
  return out;
}
