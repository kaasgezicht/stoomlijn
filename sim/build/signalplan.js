// Where the Signals tool puts signals (PLAN §27.4). A chain is a run of pieces as a train goes over
// them ([{ x, y, p, s: the side it comes in by }]): the stretch dragged over, or the whole line between
// two switches. Along it signals stand every so many tiles, for the direction of the chain; right
// before a switch or crossing, and at the end of each platform, a path signal stands instead.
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
 * Signals along a chain: { signals: [{ x, y, p, s, kind }], cost, why }. kind: the plain ones
 * ('block', 'path', 'oneway'), every: tiles between them. Signals already there with that kind are left out.
 */
export function planSignals(w, chain, kind, every) {
  const sig = w.signals, n = chain.length, out = q => otherSide(q.p, q.s);
  const free = k => k < n && !sig.whyNot(chain[k].x, chain[k].y, chain[k].p, out(chain[k]));
  const joint = k => w.claims.crossing(chain[k]).length > 0 || w.graph.point(chain[k].x, chain[k].y, out(chain[k]), chain[k].p).ends.length > 2;
  const stn = k => (k < n ? w.stations.stationAt(chain[k].x, chain[k].y)?.id : undefined);
  const at = new Map();                                    // index in the chain -> kind
  for (let k = 1; k < n; k++) if (joint(k) && !joint(k - 1)) for (let j = k - 1; j >= Math.max(0, k - 3); j--) if (free(j)) { at.set(j, kind === 'block' ? 'path' : kind); break; }
  for (let k = 0; k < n; k++) if (stn(k) && stn(k + 1) !== stn(k) && free(k) && !at.has(k)) at.set(k, kind === 'block' ? 'path' : kind);
  const must = [...at.keys()].sort((a, b) => a - b);
  let gone = Infinity;                                     // tiles since the last signal
  for (let k = 0; k < n; k++) {
    if (k) gone += plen(chain[k]);
    if (at.has(k)) { gone = 0; continue; }
    if (gone < every - 1e-6 || stn(k) || joint(k) || !free(k)) continue;
    const next = must.find(j => j > k); let d = 0;
    if (next !== undefined) for (let j = k + 1; j <= next && d < APART; j++) d += plen(chain[j]);
    if (next !== undefined && d < APART) continue;
    at.set(k, kind); gone = 0;
  }
  const signals = [...at].sort((a, b) => a[0] - b[0]).map(([k, kd]) => ({ x: chain[k].x, y: chain[k].y, p: chain[k].p, s: out(chain[k]), kind: kd })).filter(g => sig.get(g.x, g.y, g.p, g.s)?.kind !== g.kind);
  const cost = w.builder.signalCost(signals);
  return { signals, chain, cost, why: !at.size ? 'noSpot' : !signals.length ? 'thereAlready' : w.money.can(cost) ? null : 'money' };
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
  const k = w.claims.key(o), tr = g.kind === 'oneway' && w.trains.list.get(w.claims.res.get(k));
  if (tr) { const i = tr.res.indexOf(k), from = i > 0 ? tr.res[i - 1] : w.claims.key(tr.path[tr.path.length - 1]); if (from === w.claims.key(g)) return { why: 'coming', id: tr.id }; }
  const to = { x: o.x, y: o.y, p: o.p, s: o.s, kind: g.kind };
  return { changes: [{ x: g.x, y: g.y, p: g.p, s: g.s, kind: null }, to], to };
}

/**
 * What a tap at a joint does: nothing there -> a signal for direction a, then only for b, then both,
 * then none. a, b: the two ends that meet there, the tapped side's first. Another kind there is
 * changed first. Returns the changes for builder.signals.
 */
export function cycle(w, a, b, kind) {
  const A = w.signals.get(a.x, a.y, a.p, a.s), B = w.signals.get(b.x, b.y, b.p, b.s), to = (q, k) => ({ x: q.x, y: q.y, p: q.p, s: q.s, kind: k });
  if ((A && A.kind !== kind) || (B && B.kind !== kind)) return [A && to(a, kind), B && to(b, kind)].filter(Boolean);
  if (A && B) return [to(a, null), to(b, null)];
  if (!A && !B) return [to(a, kind)];
  return A ? [to(a, null), to(b, kind)] : [to(a, kind)];
}
