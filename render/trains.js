// Drawing stations, depots and trains (D1-D2). At full-size pixels they are atlas sprites
// composited with depth (worldview `extra`); trains are placed between simulation steps (`alpha`)
// and each car is turned to the line between its two bogies, so cars follow curves smoothly.
// Zoomed out to 1/2 and 1/4 the same sprites are shrunk into the frame (worldview). Over the frame
// (no depth): smoke, the switch settings, and on the map, trains and platforms as flat marks.
// FT1: the waiting passengers on the platforms and the fares rising over the trains (people.js).
// Yard stations have no platforms: gantry.js draws the wood yards and logs, bulk.js coal and iron.
import { TILE } from '../sim/map.js';
import { MID, PIECES, otherSide, headingOut } from '../sim/track/bits.js';
import { pointBack } from '../sim/rail/path.js';
import { partsOf } from '../sim/rail/trains.js';
import { STOCK } from '../sim/data.js';
import { layoutOf, laneTile as laneTileOf } from '../sim/rail/stations.js';
import { bridgeOf } from '../sim/rail/footbridge.js';
import { toScreen, landAt } from './ghost.js';
import { Steam } from './steam.js';
import { crowdSprites, doorSprites, drawPopups } from './people.js';
import { woodSprites } from './gantry.js';
import { bulkSprites } from './bulk.js';
import { signalSprites } from './signals.js';
import { pieceLine } from './wearline.js';
import { isYard } from '../sim/rail/yardplan.js';

const RAIL = 1.5;                                  // model origin above the track height (world units)
const STN_ANGLE = (axis, side) => (axis ? (side > 0 ? 3 : 1) : (side > 0 ? 0 : 2)) * Math.PI / 2;

/** Every car of a train as drawn now: [{ model, X, Y, Z, th, loco, len }]. back0: how far the drawing lags the head. */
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
  return out;
}

/**
 * Driving-wheel turns of a train's loco as drawn now (0..1 of a turn); the tender's wheels follow it.
 * With r (a wagon's wheel radius) the phase runs through one spoke spacing (an eighth of a turn).
 */
export function wheelPhase(tr, lag = 0, r = 0) {
  const odo = tr.odo - (tr.flip ? -lag : lag);
  const t = r ? odo * TILE / (2 * Math.PI * r) * 8 : odo * TILE / (2 * Math.PI * (STOCK.locos[tr.loco].wheel || 4));
  return t - Math.floor(t);
}

const onScreen = (cam, X, Y, Z, m = 80) => { const [x, y] = toScreen(cam, X, Y, Z); return x > -m && y > -m && x < cam.W + m && y < cam.H + m; };

/**
 * A station's sprites: per lane a platform tile (canopy over the middle third of a station, the
 * nameboard at the ends, or the middle of a halt), the island tiles, the footbridge, and the building's parts.
 * A quarter turn that runs the model's +x against the station's direction swaps the two ends.
 */
function stationSprites(world, s, add) {
  const st = world.stations, tr = world.track, l = layoutOf(s), big = s.cls === 'junction', lo = big ? 1 : Math.floor(s.len / 3), hi = s.len - lo, br = bridgeOf(s);
  const ends = s.cls === 'halt' ? [(s.len - 1) >> 1] : [0, s.len - 1], under = i => br && (i === br.i || i === br.i + 1);
  const Z = (x, y) => tr.pieceZ(x, y, s.axis)[0] * 2, at = (x, y) => [(x + 0.5) * TILE, (y + 0.5) * TILE];
  for (const { o, side } of l.lanes) st.tiles(s, o).forEach(([x, y], i) => {
    const isl = l.islands.includes(o + side);                            // its platform is the edge of the island beside it
    const part = under(i) || (isl && (side < 0 || !ends.includes(i))) ? 'station.bare' : ends.includes(i) ? 'station.board' : s.cls !== 'halt' && i >= lo && i < hi ? 'station.canopy' : 'station.platform';
    add(part, STN_ANGLE(s.axis, side), ...at(x, y), Z(x, y));
  });
  const [lx, ly] = laneTileOf(s, s.tracks[0], 0), Z0 = Z(lx, ly);
  for (const o of l.islands) st.tiles(s, o).forEach(([x, y], i) => add(under(i) ? 'station.islandBare' : i >= lo && i < hi ? 'station.islandCanopy' : 'station.island', STN_ANGLE(s.axis, 1), ...at(x, y), Z0));
  if (br) {
    const first = br.feet[0].o, last = br.feet[br.feet.length - 1].o, dir = side => ((side > 0) !== !!s.axis ? 'R' : 'L');       // the stairs run on along the station whichever way the part is turned
    for (let o = first; o <= last; o++) { const f = br.feet.find(q => q.o === o), side = f?.side || 1; add(`footbridge.${f?.kind || 'deck'}.${dir(side)}`, STN_ANGLE(s.axis, side), ...at(...laneTileOf(s, o, br.i)), Z0); }
  }
  const b = st.building(s); if (!b) return;
  const th = STN_ANGLE(s.axis, b.side), k = Math.round(th / (Math.PI / 2)) & 3, swap = k === 2 || k === 3;
  for (const [x, y, part] of b.tiles) {
    const name = part.endsWith('endL') ? (swap ? part.replace('endL', 'endR') : part) : part.endsWith('endR') ? (swap ? part.replace('endR', 'endL') : part) : part;
    const [X, Y] = at(x, y);
    add(`station.${name}`, th, X, Y, landAt(world.map, X, Y));
  }
}

/** May any of a train be on the screen? */
function trainNear(world, cam, t) { const [X, Y, Z] = pointBack(world.track, t, 0); return onScreen(cam, X, Y, Z, 120 + (t.len + 2) * TILE * 1.5 * Math.max(1, cam.vis)); }

/** Sprites for the world view's depth compositor (full-size pixels only). */
export function railSprites(world, atlas, cam, alpha) {
  if (!atlas) return [];
  const out = [], st = world.stations, tr = world.track;
  const add = (name, th, X, Y, Z, ph = 0) => { if (onScreen(cam, X, Y, Z)) out.push({ spr: atlas.sprite(name, th, ph), X, Y, Z }); };
  const person = (spr, X, Y, Z) => { if (onScreen(cam, X, Y, Z, 120)) out.push({ spr, X, Y, Z: Z + 0.5 }); };
  // things far off the screen are left out before their parts are worked out
  const near = (X, Y, Z, tiles) => onScreen(cam, X, Y, Z, 120 + tiles * TILE * 1.5 * Math.max(1, cam.vis));
  const stnNear = s => near((s.x + 0.5) * TILE, (s.y + 0.5) * TILE, tr.pieceZ(...st.tiles(s)[0], s.axis)[0] * 2, s.len + 6);
  for (const s of st.list.values()) if (!isYard(s.cls) && stnNear(s)) { stationSprites(world, s, add); crowdSprites(world, s, world.passengers.standingAt(s.id), world.tick / 10, person); }
  signalSprites(world, add, (X, Y, Z) => onScreen(cam, X, Y, Z));
  const cars = t => carsOf(world, t, (1 - alpha) * t.lastMove);
  woodSprites(world, alpha, add, person, cars);
  bulkSprites(world, alpha, add, person, cars, (X, Y, Z) => onScreen(cam, X, Y, Z, 200));
  for (const d of st.depots.values()) {            // over the middle of its piece, open where the trains leave
    const [a, b] = PIECES[d.p].sides.map(s => MID[s]);
    add('depot.shed', headingOut(d.p, d.out) * Math.PI / 4, (d.x + (a[0] + b[0]) / 2) * TILE, (d.y + (a[1] + b[1]) / 2) * TILE, tr.pieceZ(d.x, d.y, d.p)[0] * 2);
  }
  for (const t of world.trains.list.values()) {
    if (!trainNear(world, cam, t)) continue;
    const lag = (1 - alpha) * t.lastMove, ph = wheelPhase(t, lag);
    const cs = carsOf(world, t, lag); doorSprites(world, t, cs, alpha, person);
    for (const c of cs) add(c.model, c.th, c.X, c.Y, c.Z, c.wheel ? wheelPhase(t, lag, c.wheel) : ph);
  }
  return out;
}

/** Smoke puffs and zoomed-out marks, drawn over the frame. */
export class RailOverlay {
  constructor() { this.steam = new Steam(); this.last = 0; }

  draw(ctx, world, cam, level, alpha, now, selected = null) {
    const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0; this.last = now;
    ctx.save();
    // sprites down to 1/4; on the map (and while the frame fades into it) trains are marks
    const fade = cam.isMap ? 1 : 1 - cam.frameAlpha;
    if (fade > 0) { ctx.globalAlpha = fade; this.flat(ctx, world, cam, alpha, selected); ctx.globalAlpha = 1; }
    if (!cam.isMap) {
      this.steam.draw(ctx, world, cam, dt, t => trainNear(world, cam, t) && carsOf(world, t, (1 - alpha) * t.lastMove));
      drawPopups(ctx, world, cam, id => { const t = world.trains.list.get(id); return t ? carsOf(world, t, (1 - alpha) * t.lastMove).find(c => c.loco) : null; });
    } else this.steam.clear();
    if (selected) this.claimed(ctx, world, cam, world.trains.list.get(selected));
    this.switches(ctx, world, cam);
    if (selected && !cam.isMap) this.mark(ctx, world, cam, alpha, selected);
    ctx.restore();
  }

  /** Zoomed out: platforms as pale bands, trains as coloured strokes along their cars. */
  flat(ctx, world, cam, alpha, selected) {
    const st = world.stations, w = Math.max(2, 10 * cam.vis);
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(240, 232, 210, 0.9)'; ctx.lineWidth = w * 1.4;
    for (const s of st.list.values()) for (const { o, side } of layoutOf(s).lanes) {
      ctx.strokeStyle = s.cls === 'wood' ? 'rgba(150, 96, 56, 0.9)' : s.cls === 'bulk' ? 'rgba(70, 74, 84, 0.9)' : 'rgba(240, 232, 210, 0.9)';
      const t = st.tiles(s, o), a = t[0], b = t[t.length - 1], z = world.track.pieceZ(a[0], a[1], s.axis)[0] * 2, off = side * 0.35;
      const A = toScreen(cam, (a[0] + (s.axis ? 0.5 + off : 0.1)) * TILE, (a[1] + (s.axis ? 0.1 : 0.5 + off)) * TILE, z);
      const B = toScreen(cam, (b[0] + (s.axis ? 0.5 + off : 0.9)) * TILE, (b[1] + (s.axis ? 0.9 : 0.5 + off)) * TILE, z);
      ctx.beginPath(); ctx.moveTo(...A); ctx.lineTo(...B); ctx.stroke();
    }
    for (const t of world.trains.list.values()) {
      if (!trainNear(world, cam, t)) continue;
      const cars = carsOf(world, t, (1 - alpha) * t.lastMove);
      for (const c of cars) {
        const dx = Math.cos(c.th) * c.len * 7, dy = Math.sin(c.th) * c.len * 7;
        ctx.strokeStyle = t.id === selected ? '#ffd770' : c.loco ? '#1b1b20' : '#7a4a30'; ctx.lineWidth = Math.max(3, w);
        ctx.beginPath(); ctx.moveTo(...toScreen(cam, c.X - dx, c.Y - dy, c.Z)); ctx.lineTo(...toScreen(cam, c.X + dx, c.Y + dy, c.Z)); ctx.stroke();
      }
    }
  }

  /** Each switch: a short stroke along the way it is set, gold, or red while a train has it (zoomed in enough to see it). */
  switches(ctx, world, cam) {
    if (cam.vis < 0.4) return;
    ctx.lineCap = 'round'; ctx.lineWidth = Math.max(2, 2.5 * cam.vis);
    const seen = n => { const X = n.x * TILE, Y = n.y * TILE; return onScreen(cam, X, Y, landAt(world.map, X, Y), 80 * Math.max(1, cam.vis) + 40); };
    for (const s of world.trains.switchList(seen)) {
      const e = s.node.ends[s.i], to = s.to;
      const px = (e.x + MID[e.s][0]) * TILE, py = (e.y + MID[e.s][1]) * TILE, z = world.track.sideZ(e.x, e.y, e.s, e.p >= 6 ? 1 : 0) * 2 + 3;
      const far = (q, f) => { const m = MID[q.s], o = MID[otherSide(q.p, q.s)]; return [(q.x + m[0] + (o[0] - m[0]) * f) * TILE, (q.y + m[1] + (o[1] - m[1]) * f) * TILE]; };
      const back = far(e, 0.45), on = far(to, 0.6);
      const path = () => { ctx.beginPath(); ctx.moveTo(...toScreen(cam, back[0], back[1], z)); ctx.lineTo(...toScreen(cam, px, py, z)); ctx.lineTo(...toScreen(cam, on[0], on[1], z)); ctx.stroke(); };
      ctx.strokeStyle = 'rgba(20, 20, 20, 0.7)'; ctx.lineWidth = Math.max(3, 4 * cam.vis); path();
      ctx.strokeStyle = s.node.ends.some(q => world.claims.owner(q, 0)) ? '#ff7a5a' : '#ffd770'; ctx.lineWidth = Math.max(2, 2.2 * cam.vis); path();
    }
  }

  /** The track the selected train has claimed ahead (claims.js), a pale green line. */
  claimed(ctx, world, cam, t) {
    if (!t?.res.length) return;
    ctx.lineCap = 'round';
    for (const [style, width] of [['rgba(20, 20, 20, 0.6)', 7], ['#8cf07c', 4]]) {
      ctx.strokeStyle = style; ctx.lineWidth = Math.max(width * 0.6, width * cam.vis); ctx.beginPath();
      for (const k of t.res) { const [a, b] = pieceLine(world, cam, k); ctx.moveTo(...a); ctx.lineTo(...b); }
      ctx.stroke();
    }
  }

  /** A ring under the selected train's loco. */
  mark(ctx, world, cam, alpha, id) {
    const t = world.trains.list.get(id); if (!t) return;
    const loco = carsOf(world, t, (1 - alpha) * t.lastMove).find(c => c.loco), [x, y] = toScreen(cam, loco.X, loco.Y, loco.Z - RAIL);
    ctx.strokeStyle = '#ffd770'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(x, y, 22 * cam.vis, 11 * cam.vis, 0, 0, Math.PI * 2); ctx.stroke();
  }
}

/** Screen position of a switch's point, for tapping it: [{ s (switchList entry), x, y }]. */
export function switchSpots(world, cam) {
  return world.trains.switchList().map(s => {
    const e = s.node.ends[s.i], m = MID[e.s], z = world.track.sideZ(e.x, e.y, e.s, e.p >= 6 ? 1 : 0) * 2;
    const [x, y] = toScreen(cam, (e.x + m[0]) * TILE, (e.y + m[1]) * TILE, z);
    return { s, x, y };
  });
}
