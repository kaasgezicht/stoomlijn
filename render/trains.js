// Drawing stations, depots and trains (D1-D2). At full-size pixels they are atlas sprites
// composited with depth (worldview `extra`); trains are placed between simulation steps (`alpha`)
// and each car is turned to the line between its two bogies, so cars follow curves smoothly.
// Zoomed out to 1/2 and 1/4 the same sprites are shrunk into the frame (worldview). Over the frame
// (no depth): smoke, the switch settings, and on the map, trains and platforms as flat marks.
// FT1: the waiting passengers on the platforms and the fares rising over the trains (people.js).
// Yard stations have no platforms: gantry.js draws the wood yards and logs, bulk.js coal and iron.
import { pxLine, pxEdge, pxRimmed, pxArrow, GOLD } from './marks.js';
import { TILE } from '../sim/map.js';
import { MID, PIECES, otherSide, headingOut } from '../sim/track/bits.js';
import { pointBack } from '../sim/rail/path.js';
import { partsOf } from '../sim/rail/trains.js';
import { STOCK } from '../sim/data.js';
import { stationSprites } from './stations.js';
import { walkerSprites } from './walkers.js';
import { toScreen, landAt } from './ghost.js';
import { Steam } from './steam.js';
import { RailMap, trainMark, TRAIN, COACH } from './railmap.js';
import { crowdSprites, doorSprites, drawPopups } from './people.js';
import { woodSprites } from './gantry.js';
import { bulkSprites } from './bulk.js';
import { linesideSprites, trolleySprite } from './lineside.js';
import { signalSprites } from './signals.js';
import { pieceLine } from './wearline.js';
import { stationPart } from './stationparts.js';
import { machine, billboard } from './machines.js';
import { someone, semaphoreAt } from './life.js';
import { villagerSprites } from './villagers.js';
import { MACHINES, stepOf } from '../models/machines.js';
import { hasJib, cranes } from './jib.js';
import { mendSprites } from './mendsprites.js';
import { mendOf } from './mending.js';
import { hoseSprites } from './hoses.js';
import { planeOf, before, carAt, cutEntry } from './doorcut.js';
import { REST } from '../models/locos/cranetank.js';
import { DETAILED, detailOf } from '../models/detailed.js';
import { isYard } from '../sim/rail/yardplan.js';

const RAIL = 1.5;                                  // model origin above the track height (world units)

/** Every car of a train as drawn now: [{ model, X, Y, Z, th, loco, len, in }]. back0: how far the drawing lags the head. in: 'gone', it is inside a depot, or 'cut', its far wall hides part of it (doorcut.js). */
export function carsOf(world, tr, back0 = 0) {
  const parts = partsOf(tr.loco, tr.wagons), out = [], gap = STOCK.gap;
  let c = 0;
  for (const p of parts) {
    const mid = c + p.len / 2, at = tr.flip ? tr.len - mid : mid, half = p.len * 0.32;
    const f = pointBack(world.track, tr, back0 + at - (tr.flip ? -half : half)), b = pointBack(world.track, tr, back0 + at + (tr.flip ? -half : half));
    // f is the bogie towards the loco end of the train: the model's +x points there
    out.push({ model: p.model, X: (f[0] + b[0]) / 2, Y: (f[1] + b[1]) / 2, Z: (f[2] + b[2]) / 2 + RAIL, th: Math.atan2(f[1] - b[1], f[0] - b[0]), loco: p.loco, len: p.len, wheel: p.wheel });
    c += p.len + gap;
  }
  const p = planeOf(world, tr, depotPart); if (p) { out.plane = p; for (const q of out) q.in = carAt(p, q); }
  return out;
}

const WHEEL = 2.3;                           // the radius of a tender's wheels, about

/**
 * Driving-wheel turns of a train's loco as drawn now (0..1 of a turn); with r (the wheel radius
 * of a wagon or tender) half a turn of such a wheel: it looks the same after that, and has four pictures of it.
 */
/** How far a train has rolled as drawn now (world units, backwards while it runs tender first). */
export const rolled = (tr, lag = 0) => (tr.odo - (tr.flip ? -lag : lag)) * TILE;

export function wheelPhase(tr, lag = 0, r = 0) {
  const odo = tr.odo - (tr.flip ? -lag : lag);
  const t = r ? odo * TILE / (Math.PI * r) : odo * TILE / (2 * Math.PI * (STOCK.locos[tr.loco].wheel || 4));
  return t - Math.floor(t);
}

const onScreen = (cam, X, Y, Z, m = 80) => { const [x, y] = toScreen(cam, X, Y, Z); return x > -m && y > -m && x < cam.W + m && y < cam.H + m; };

/** May any of a train be on the screen? */
function trainNear(world, cam, t) { const [X, Y, Z] = pointBack(world.track, t, 0); return onScreen(cam, X, Y, Z, 120 + (t.len + 2) * TILE * 1.5 * Math.max(1, cam.vis)); }

/** A depot's building: its model, heading and place. */
export function depotPart(world, d) {
  const [a, b] = PIECES[d.p].sides.map(s => MID[s]);
  return { name: d.shed ? 'depot.engines' : 'depot.shed', th: headingOut(d.p, d.out) * Math.PI / 4, X: (d.x + (a[0] + b[0]) / 2) * TILE, Y: (d.y + (a[1] + b[1]) / 2) * TILE, Z: world.track.pieceZ(d.x, d.y, d.p)[0] * 2 };
}

/** Sprites for the world view's depth compositor (full-size pixels only). */
export function railSprites(world, atlas, cam, alpha) {
  if (!atlas) return [];
  const out = [], st = world.stations, tr = world.track;
  const res = cam.res, close = atlas.close; if (res >= 1) close.frame(res === 1); if (!cam.calm) close.hurry();        // 2x and 4x: bodies made by a worker (finesprites.js)
  const ahead = (name, th, X, Y, Z) => { if (cam.middle(X, Y, Z)) close.ahead(name, th, res); };      // and the next size before it is needed
  // dist: how far it has rolled; for a machine, how high it hangs over the ground (null: no shadow)
  const add = (name, th, X, Y, Z, ph = 0, dist = 0) => {
    if (!onScreen(cam, X, Y, Z, 80 * Math.max(1, cam.vis))) return; if (MACHINES[name]) { ahead(stepOf(name, ph - Math.floor(ph)), th, X, Y, Z); out.push(machine(atlas, name, th, X, Y, Z, ph, dist, res)); return; }
    const n = detailOf(name, ph), { made, fine } = close.shown(n, th, res); ahead(n, th, X, Y, Z); out.push({ name, spr: atlas.sprite(name, th, ph), fine, made, gear: (made || fine) && (() => DETAILED[n].gear(dist)), X, Y, Z });
  };
  const put = o => { if (onScreen(cam, o.X, o.Y, o.Z, 100 * Math.max(1, cam.vis))) { ahead(o.name, o.th, o.X, o.Y, o.Z); out.push(stationPart(atlas, o, res)); } };
  const person = (p, X, Y, Z) => { if (onScreen(cam, X, Y, Z, 30 * Math.max(1, cam.vis))) { ahead(`folk.${p.k}`, p.th, X, Y, Z); out.push(someone(close, p, X, Y, Z + 0.5, res)); } };
  const bill = (f, X, Y, Z) => { if (onScreen(cam, X, Y, Z, 80 * Math.max(1, cam.vis))) out.push(billboard(f, X, Y, Z + 0.5, res)); };
  // things far off the screen are left out before their parts are worked out
  const near = (X, Y, Z, tiles) => onScreen(cam, X, Y, Z, 120 + tiles * TILE * 1.5 * Math.max(1, cam.vis));
  const stnNear = s => near((s.x + 0.5) * TILE, (s.y + 0.5) * TILE, tr.pieceZ(...st.tiles(s)[0], s.axis)[0] * 2, s.len + 6);
  for (const s of st.list.values()) if (!isYard(s.cls) && stnNear(s)) { stationSprites(world, s, put); crowdSprites(world, s, world.passengers.standingAt(s.id), world.tick / 10, person); walkerSprites(world, s, (world.tick - 1 + alpha) / 10, person); }
  signalSprites(world, (kind, th, go, back, X, Y, Z) => { const e = v => (v > 0.5 ? 4 : 0); ahead(back === null ? `signal.${kind}#${e(go)}` : `signal.${kind}2#${e(go)}${e(back)}`, th, X, Y, Z); out.push(semaphoreAt(atlas, kind, th, go, X, Y, Z, res, back)); }, (X, Y, Z) => onScreen(cam, X, Y, Z, 80 * Math.max(1, cam.vis)));
  if (res >= 0.5) villagerSprites(world, near, world.tick - 1 + alpha, person);
  linesideSprites(world, alpha, add, bill);
  const cars = t => carsOf(world, t, (1 - alpha) * t.lastMove);
  woodSprites(world, alpha, add, bill, cars, (X, Y, Z) => onScreen(cam, X, Y, Z, 200));
  bulkSprites(world, alpha, add, bill, cars, (X, Y, Z) => onScreen(cam, X, Y, Z, 200));
  for (const d of st.depots.values()) {            // over the middle of its piece, open where the trains leave
    put(depotPart(world, d));
  }
  for (const t of world.trains.list.values()) {
    if (!trainNear(world, cam, t)) { trolleySprite(world, t, alpha, add); continue; }
    const lag = (1 - alpha) * t.lastMove, ph = wheelPhase(t, lag);
    trolleySprite(world, t, alpha, add);
    const all = carsOf(world, t, lag), cs = all.filter(c => c.in !== 'gone'); if (!cs.length) continue; doorSprites(world, t, all, alpha, person); let from = out.length;
    const cut = c => { if (c.in) for (; from < out.length; from++) out[from] = cutEntry(out[from], all.plane); from = out.length; };
    const m = res >= 1 ? mendOf(world, t, alpha, all) : null; for (const c of cs) { if (hasJib(c.model)) mendSprites(cranes.pose ? { pose: cranes.pose(world, t), men: [] } : m || { pose: REST, men: [] }, c, res, close, out); add(c.model, c.th, c.X, c.Y, c.Z, c.loco ? ph : wheelPhase(t, lag, c.wheel || WHEEL), rolled(t, lag)); cut(c); }
    if (res >= 2 && world.upgrades.has('brakes')) hoseSprites(cs, out, all.plane);
    if (m && !cs.some(c => hasJib(c.model))) mendSprites(m, null, res, close, out);
  }
  return out;
}

/** Smoke puffs and zoomed-out marks, drawn over the frame. */
export class RailOverlay {
  constructor() { this.steam = new Steam(); this.map = new RailMap(); this.last = 0; }

  draw(ctx, world, cam, level, alpha, now, selected = null, hour = null, claims = selected, farms = null) {
    const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0; this.last = now;
    ctx.save();
    // sprites down to 1/4; on the map (and while the frame fades into it) trains are marks
    const fade = cam.isMap ? 1 : 1 - cam.frameAlpha;
    if (fade > 0) { ctx.globalAlpha = fade; this.flat(ctx, world, cam, alpha, selected); ctx.globalAlpha = 1; } else this.map.drop();
    if (!cam.isMap) {
      this.steam.draw(ctx, world, cam, dt, t => trainNear(world, cam, t) && carsOf(world, t, (1 - alpha) * t.lastMove), hour, farms);
      drawPopups(ctx, world, cam, id => { const t = world.trains.list.get(id); return t ? carsOf(world, t, (1 - alpha) * t.lastMove).find(c => c.loco && c.in !== 'gone') : null; });
    } else this.steam.clear();
    if (claims) this.claimed(ctx, world, cam, world.trains.list.get(claims));         // not while only following it
    this.switches(ctx, world, cam);
    ctx.restore();
  }

  /** The map: the railway (railmap.js), and the trains on it: coloured strokes along their cars, or an arrow where they would be too small. */
  flat(ctx, world, cam, alpha, selected) {
    this.map.draw(ctx, world, cam); const w = Math.max(4, 10 * cam.vis), long = 2 * TILE * cam.vis > 6;
    for (const t of world.trains.list.values()) {
      if (!trainNear(world, cam, t)) continue;
      const lag = (1 - alpha) * t.lastMove; if (t.inside && carsOf(world, t, lag).every(c => c.in === 'gone')) continue;
      if (!long) { const [p, q] = [0, 1].map(b => toScreen(cam, ...pointBack(world.track, t, lag + b * Math.min(1, t.len)))); trainMark(ctx, ...p, p[0] - q[0], p[1] - q[1], t.id === selected); continue; }
      const cars = carsOf(world, t, lag).filter(c => c.in !== 'gone').map(c => { const dx = Math.cos(c.th) * c.len * 7, dy = Math.sin(c.th) * c.len * 7; return { loco: c.loco, pts: [toScreen(cam, c.X - dx, c.Y - dy, c.Z), toScreen(cam, c.X + dx, c.Y + dy, c.Z)] }; });
      for (const c of cars) pxEdge(ctx, c.pts, w); for (const c of cars) pxLine(ctx, c.pts, t.id === selected ? GOLD : c.loco ? TRAIN : COACH, w);
    }
  }

  /** Each switch: a short stroke along the way it is set, gold, or red while a train has it (zoomed in enough to see it). */
  switches(ctx, world, cam) {
    if (cam.vis < 0.4) return;
    const seen = n => { const X = n.x * TILE, Y = n.y * TILE; return onScreen(cam, X, Y, landAt(world.map, X, Y), 80 * Math.max(1, cam.vis) + 40); };
    for (const s of world.trains.switchList(seen)) {
      const e = s.node.ends[s.i], to = s.to;
      const px = (e.x + MID[e.s][0]) * TILE, py = (e.y + MID[e.s][1]) * TILE, z = world.track.sideZ(e.x, e.y, e.s, e.p >= 6 ? 1 : 0) * 2 + 3;
      const far = (q, f) => { const m = MID[q.s], o = MID[otherSide(q.p, q.s)]; return [(q.x + m[0] + (o[0] - m[0]) * f) * TILE, (q.y + m[1] + (o[1] - m[1]) * f) * TILE]; };
      const back = far(e, 0.45), on = far(to, 0.6);
      const busy = s.node.ends.some(q => world.claims.owner(q, 0)), pts = [[...back, z], [px, py, z], [...on, z]].map(q => toScreen(cam, ...q)), [m, tip] = pts.slice(1), l = Math.hypot(tip[0] - m[0], tip[1] - m[1]) || 1;
      pxRimmed(ctx, pts, busy ? '#ff7a5a' : GOLD, Math.max(4, 2 * Math.min(2, cam.vis))); if (cam.vis > 0.7) pxArrow(ctx, ...tip, (tip[0] - m[0]) / l, (tip[1] - m[1]) / l, 4 * Math.max(1, Math.min(2, cam.vis)), busy ? '#ff7a5a' : GOLD);
    }
  }

  /** The track the selected train has claimed ahead (claims.js), a pale green line. */
  claimed(ctx, world, cam, t) {
    if (!t?.res.length) return;
    const lines = t.res.map(k => pieceLine(world, cam, k)), w = Math.max(2, 4 * cam.vis);
    for (const q of lines) pxEdge(ctx, q, w); for (const q of lines) pxLine(ctx, q, '#8cf07c', w);
  }

}
