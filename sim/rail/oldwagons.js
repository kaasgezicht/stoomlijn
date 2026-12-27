// The wagons that left the game (PLAN §123): what becomes of them in a save of before v44. `swapWagons` is plain data in, plain data out
// (sim/save.js calls it for every train): each coach becomes one coach, two short goods wagons one long one, a short one left over a long
// one too. `settle` does what needs the world, once it is loaded: the money and iron that come back, people beyond the seats, and room for
// trains that got longer. A long wagon for which there is no room is taken off and paid back; if it is the train's only one, the train is
// stored in the nearest depot instead. What it did is in world.swapped, for the message.
import { CARGO, STOCK } from '../data.js';
import { billOf } from '../stores.js';
import { flipPiece, nextPiece, plen, trim, held } from './path.js';

/** What they were: the wagon they become, price (£), iron (t); two: it takes two of them. */
const GONE = {
  first: { to: 'coach', price: 2000, iron: 4 }, longCoach: { to: 'coach', price: 2500, iron: 8 }, longFirst: { to: 'coach', price: 4200, iron: 8 }, brake: { to: 'coach', price: 1400, iron: 4 },
  timber: { to: 'longTimber', two: true, price: 900, iron: 4 }, hopper: { to: 'bigHopper', two: true, price: 1000, iron: 4 },
};
const NONE = () => [0, 0, 0, ''];

/**
 * The new wagons of a train with these; loads: [[t, from, tick, kind]] per wagon, or none. Returns { same } or { wagons, loads, to (new number of each
 * old wagon), grown (numbers of the new ones that were a single short one), spill ({ kind: t } without room), back ({ price, iron } of the coaches) }.
 */
export function swapWagons(was, had) {
  if (!was.some(k => GONE[k])) return { same: true };
  const wagons = [], loads = [], to = [], open = {}, spill = {}, back = { price: 0, iron: 0 };
  was.forEach((k, i) => {
    const g = GONE[k], load = [...(had?.[i] || NONE())];
    if (g?.two && open[k] !== undefined) {                  // the second of a pair: its goods go on top, if they are the same
      const j = open[k], l = loads[j]; delete open[k]; to.push(j);
      const [keep, less] = load[0] > l[0] ? [load, l] : [l, load], kind = k === 'timber' ? 'wood' : less[3];
      if (!less[0] || k === 'timber' || less[3] === keep[3]) keep[0] += less[0]; else spill[kind] = (spill[kind] || 0) + less[0];
      loads[j] = keep; return;
    }
    to.push(wagons.length); if (g?.two) open[k] = wagons.length;
    if (g && !g.two) { const n = STOCK.wagons[g.to]; back.price += g.price - n.price; back.iron += g.iron - n.iron; }
    wagons.push(g ? g.to : k); loads.push(load);
  });
  return { wagons, loads, to, grown: Object.values(open).sort((a, b) => a - b), spill, back };
}

/** Room for train tr at its length now, behind it: its path made long enough, over track that is free. */
function fits(w, tr) {
  const path = [...tr.path]; let c = tr.d; for (const q of path.slice(0, -1)) c += plen(q);
  while (c < tr.len - 1e-6) {
    const q = nextPiece(w, flipPiece(path[0])); if (!q || path.some(o => o.x === q.x && o.y === q.y && o.p === q.p)) return false;
    path.unshift(flipPiece(q)); c += plen(q);
  }
  if (path.slice(held({ ...tr, path })).some(q => w.claims.owner(q, tr.id))) return false;
  tr.path = path; return true;
}

/** The machines that work on train id: its wagons have other numbers now (to: -1 is gone). What the crane has in its grab for a wagon that is gone goes into the stores. */
function renumber(w, id, to) {
  for (const k of w.gantry.cranes.values()) if (k.train === id) {
    if (k.moves.some(m => m.ev?.wi !== undefined && !(to[m.ev.wi] >= 0))) { if (k.carry) w.stores.have.wood += CARGO.bundle; k.carry = null; k.moves = []; k.mi = k.mt = 0; k.g = 0; }
    else for (const m of k.moves) if (m.ev?.wi !== undefined) m.ev.wi = to[m.ev.wi];
  }
  for (const m of w.bulk.machines.values()) if (m.train === id) { m.wi = -1; m.f = 0; if (m.ph !== 'idle') m.ph = 'raise'; }
}

/** list: [{ id, to, grown, spill, back }] of the trains with other wagons (from the save's migration). swapped.stored: trains it put into storage. */
export function settle(w, list) {
  const T = w.trains, base = STOCK.wagons, out = { trains: [], paid: 0, iron: 0, off: [], stored: [] }, before = w.stores.have.iron, cash = w.money.cash;
  const iron = t => { if (t) w.stores.take(billOf([{ iron: t }, w.money.costs]), -1); }, stow = l => { for (const k in l) w.stores.have[k] += l[k]; };
  /** Out of a depot again, engine first, as after Change wagons: one of these that has room for it. */
  const from = (tr, depots) => {
    w.claims.release(tr); T.list.delete(tr.id); T.refreshOcc(); if (depots.some(d => !T.place({ ...tr, load: 0 }, d).why)) return true;
    T.list.set(tr.id, tr); T.refreshOcc(); return false;
  };
  /** Its only wagon doesn't fit: into storage in the nearest depot, if there is one. */
  const store = tr => {
    const h = tr.path.at(-1), d = [...w.stations.depots.values()].sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y) || a.id - b.id)[0]; if (!d) return false;
    w.storage.put(tr, d); out.stored.push(tr.name); return true;
  };
  const wait = [], pay = (tr, price, t) => { if (price) w.money.book('trains', w.money.cost(price), tr.id); iron(t); };
  for (const s of list) {
    const tr = T.list.get(s.id); out.trains.push(tr.name); renumber(w, s.id, s.to); w.passengers.fit(tr); pay(tr, s.back.price, s.back.iron);
    if (!fits(w, tr)) wait.push([tr, s.grown]); else { trim(tr); T.refreshOcc(); }
  }
  let spilt = 0; for (const [tr, grown] of wait) {
    for (const wi of [...grown].reverse()) {
      if (fits(w, tr)) break; const at = w.trains.inDepot(tr);
      if ((at && from(tr, [at])) || (tr.wagons.length === 1 && store(tr))) break;       // its only one
      const k = tr.wagons[wi], l = w.gantry.loadsOf(tr)[wi], kind = base[k].cargo === 'wood' ? 'wood' : l.k; if (l.t) { stow({ [kind]: l.t }); if (kind === 'iron') spilt += l.t; }
      renumber(w, tr.id, tr.wagons.map((_, i) => (i === wi ? -1 : i > wi ? i - 1 : i)));
      w.gantry.loads.get(tr.id).splice(wi, 1); tr.wagons.splice(wi, 1); tr.len -= base[k].parts[0].len + STOCK.gap; pay(tr, base[k].price, base[k].iron); if (!out.off.includes(tr.name)) out.off.push(tr.name);
    }
    T.refreshOcc();
  }
  out.paid = w.money.cash - cash; out.iron = w.stores.have.iron - before - spilt;
  for (const s of list) stow(s.spill);
  w.claims.restore(); w.swapped = out;
}
