// Smoke, steam and sparks over the frame (D2; drawing only, not in the simulation, so Math.random
// is fine here). Per loco:
// - smoke from the chimney while it runs (more the faster it goes; thinner with better firing), a puff now and then standing;
// - steam from the cylinder drain cocks, low at the front on both sides, while it pulls away;
// - a thin white feather from the safety valve while it stands at a station or a track end;
// - smoke from a wood workshop's chimney and sawdust under its pit saw while it has logs;
// - white puffs from a sawmill's engine and sawdust flying from its blade while it cuts;
// - dark smoke from the chimneys of a colliery that winds and a factory in blast;
// - smoke, dust and chaff of the farms' machines (render/farms/index.js puffs);
// - sparks where the crew of a repair train strikes a rail, dust from the ballast while the piece turns new (mending.js);
// - sparks at the wheels of every car while the train brakes hard (read from the speed falling
//   between simulation steps).
import { lightAt } from './light.js';
import { STOCK } from '../sim/data.js';
import { RUN_DT } from '../sim/clock.js';
import { toScreen, landAt } from './ghost.js';
import { STACKS } from '../models/bulk/layout.js';
import { MILL, millPose } from '../models/wood/mill.js';
import { PIT, PIT_R, pitPose } from '../models/wood/pit.js';
import { siteFrame, tripOf } from './woodwork.js';
import { WOOD_TYPES } from '../sim/rail/industries.js';
import { mendOf, TIMES } from './mending.js';
import { before } from './doorcut.js';
import { HIT } from '../models/life/crew.js';

const SPARK_DECEL = 0.9;            // m/s² of falling speed that strike sparks
const COLOURS = { smoke: [225, 225, 230], hearth: [206, 208, 218], soot: [96, 94, 98], steam: [250, 251, 255], valve: [252, 252, 255], dust: [226, 190, 122], earth: [158, 126, 92], chaff: [228, 204, 142] };

const gone = (p, c, k) => before(p, c.X + Math.cos(c.th) * k, c.Y + Math.sin(c.th) * k) < 15;      // under the roof: only the doorway's own depth from the back wall counts
const DRIFT = 16;                   // how fast (units a second) a full wind carries smoke and steam along
const BILLOW = ['smoke', 'hearth', 'soot', 'steam', 'valve', 'earth', 'chaff'];

export class Steam {
  constructor() { this.parts = []; this.seen = new Map(); this.wind = 0; this.toots = []; this.homes = null; this.mending = new Map(); }

  /** A whistle: the player's, for train id; those a train gives by itself are seen in watch(). len: seconds. */
  toot(id, len = 0.9) { this.toots.push({ id, left: len }); }

  /** Note each train's speed per simulation step: is it pulling away, is it braking hard? */
  watch(world) {
    for (const t of world.trains.list.values()) {
      const s = this.seen.get(t.id);
      if (!s) { this.seen.set(t.id, { tick: world.tick, v: t.v, acc: 0, wait: t.wait, turn: t.turn }); continue; }
      if (s.turn && !t.turn) this.toot(t.id, 0.3); else if (s.wait > 0 && t.wait === 0) this.toot(t.id); s.wait = t.wait; s.turn = t.turn;      // as core/soundmix.js hears it
      if (s.tick !== world.tick) { s.acc = (t.v - s.v) / (RUN_DT * Math.max(1, world.tick - s.tick)); s.tick = world.tick; s.v = t.v; }
    }
    for (const id of this.seen.keys()) if (!world.trains.list.has(id)) this.seen.delete(id);
  }

  /** Emit for every train (cars: from render/trains.js carsOf), move and draw all particles. */
  draw(ctx, world, cam, dt, carsFor, hour = null, farms = null) {
    const L = hour === null ? [1, 1, 1] : lightAt(hour).map(v => 0.12 + 0.88 * v);      // steam is lit by the hour too (light.js), sparks shine
    this.watch(world);
    const R = Math.random, tr = this.mending, thin = world.upgrades.has('firing') ? 0.6 : 1, add = p => this.parts.push({ age: 0, vx: 0, vy: 0, vz: 0, ...p });
    for (const t of world.trains.list.values()) {
      const cars = carsFor(t); if (!cars) continue;         // far off the screen
      if (cars.plane && gone(cars.plane, cars.find(c => c.loco), STOCK.locos[t.loco].chimney || 12)) continue;      // its chimney is inside a depot
      const loco = cars.find(c => c.loco), spec = STOCK.locos[t.loco], acc = this.seen.get(t.id)?.acc || 0;
      const fx = Math.cos(loco.th), fy = Math.sin(loco.th), k = spec.chimney || 12;
      const standing = t.v < 0.3, at = (d, side = 0, z = 0) => ({ X: loco.X + fx * d - fy * side, Y: loco.Y + fy * d + fx * side, Z: loco.Z + z });
      if (R() < dt * (standing ? 0.25 : 4 + t.v * 1.2) * thin) add({ kind: 'smoke', ...at(k, 0, 19), vz: 9, vx: 3, life: (1.6 + R()) * (thin < 1 ? 0.75 : 1), r: (2 + R() * 1.5) * (thin < 1 ? 0.7 : 1), grow: 4 * thin });
      if (!standing && t.v < 4 && acc > 0.05 && R() < dt * 30) for (const s of [-1, 1]) {
        add({ kind: 'steam', ...at(k * 0.75, s * 4.5, 3), vx: -fy * s * 14 + fx * 4, vy: fx * s * 14 + fy * 4, vz: 2, life: 0.45 + R() * 0.35, r: 1.2, grow: 9 });
      }
      if (standing && t.wait > 0 && R() < dt * 6) add({ kind: 'valve', ...at(k * 0.25, 0, 21), vz: 28, vx: 2, life: 0.5 + R() * 0.3, r: 0.8, grow: 2.5 });
      if (this.toots.some(o => o.id === t.id) && R() < dt * 45) add({ kind: 'valve', ...at(-k * 0.35, 0, 20), vz: 34 + R() * 8, vx: 1, life: 0.45 + R() * 0.35, r: 1, grow: 5 });      // the whistle, before the cab
      if (tr.has(t.id) || t.mending > 0) this.mended(world, t, cars, cam, dt, add, tr);
      if (acc < -SPARK_DECEL * world.upgrades.brake && t.v > 3) for (const c of cars) if (R() < dt * 25) {
        const cx = Math.cos(c.th), cy = Math.sin(c.th), d = (R() - 0.5) * c.len * 10, s = R() < 0.5 ? -1 : 1;
        add({ kind: 'spark', X: c.X + cx * d - cy * s * 3.5, Y: c.Y + cy * d + cx * s * 3.5, Z: c.Z - 0.5, vx: (R() - 0.5) * 30, vy: (R() - 0.5) * 30, vz: 6 + R() * 10, life: 0.15 + R() * 0.2, r: 0 });
      }
    }
    for (const site of world.map.sites.industries || []) {
      const ind = world.industries.get(site.id), trip = ind && WOOD_TYPES.includes(site.type) ? tripOf(world, ind) : 0;
      if (!(trip > 0) && (!STACKS[site.type]?.length || !(ind?.prog > 0))) continue;
      const at = siteFrame(site), [cx, cy] = at(0, 0), Z = landAt(world.map, cx, cy), [sx, sy] = toScreen(cam, cx, cy, Z);
      if (sx < -200 || sy < -200 || sx > cam.W + 200 || sy > cam.H + 200) continue;
      if (trip > 0) {
        const pit = site.type === 'workshop' && pitPose(trip), put = (x, y, z, p) => { const [X, Y] = at(x, y); add({ X, Y, Z: Z + z, ...p }); }, cut = !pit && millPose(trip).cut;
        if (pit) {
          if (R() < dt * 3) put(...PIT.chimney, { kind: 'smoke', vz: 11, vx: 4, life: 2 + R() * 1.2, r: 1.8 + R(), grow: 3 });
          if (pit.cut && R() < dt * 16) put(PIT.x + pit.saw[0], PIT.y + 1, PIT.top + PIT_R, { kind: 'dust', vx: (R() - 0.5) * 8, vy: (R() - 0.5) * 8, vz: 2, life: 0.4 + R() * 0.2, r: 0.6 });
          continue;
        }
        if (R() < dt * (cut ? 5 : 1.5)) put(...MILL.pipe, { kind: 'steam', vz: 14, vx: 4, life: 0.9 + R() * 0.7, r: 1.6, grow: 4 });
        if (cut && R() < dt * 40) { const [a, b] = at(1, 0), [c, d] = at(0, 0), v = 10 + R() * 12; put(MILL.saw.x + 3, MILL.saw.y, MILL.saw.z + 3 + R() * 2, { kind: 'dust', vx: (a - c) * v, vy: (b - d) * v, vz: 8 + R() * 10, life: 0.35 + R() * 0.3, r: 0.6 }); }
        continue;
      }
      for (const [x, y, z] of STACKS[site.type]) if (R() < dt * 4) { const [X, Y] = at(x, y); add({ kind: 'soot', X, Y, Z: Z + z, vz: 11, vx: 5, life: 2.4 + R() * 1.4, r: 2.4 + R() * 1.5, grow: 3.5 }); }
    }
    if (farms) for (const p of farms.puffs(dt, R)) add(p);
    if (this.homes) for (const p of this.homes(dt, R)) add(p);
    for (const o of this.toots) o.left -= dt; this.toots = this.toots.filter(o => o.left > 0); const gust = this.wind * DRIFT * dt;
    for (const p of this.parts) {
      p.age += dt; p.X += p.vx * dt; p.Y += p.vy * dt; if (p.kind !== 'spark' && p.kind !== 'dust') { const g = gust * Math.min(1, p.age * 1.5); p.X += g; p.Y -= g * 0.7; } p.Z += p.vz * dt; p.r += (p.grow || 0) * dt;
      if (p.kind === 'spark' || p.kind === 'dust') p.vz -= 60 * dt; else { p.vx *= 1 - 2 * dt; p.vy *= 1 - 2 * dt; }
    }
    this.parts = this.parts.filter(p => p.age < p.life);
    if (cam.vis > 1.5) this.billows(ctx, cam, L);
    for (const p of this.parts) {
      if (cam.vis > 1.5 && BILLOW.includes(p.kind)) continue;
      const [x, y] = toScreen(cam, p.X, p.Y, p.Z), f = 1 - p.age / p.life;
      if (p.kind === 'spark') {
        ctx.fillStyle = f > 0.5 ? '#fff2a8' : '#ff9a30';
        const s = Math.max(1, Math.round(cam.vis));
        ctx.fillRect(Math.round(x), Math.round(y), s, s);
        continue;
      }
      const [r, g, b] = COLOURS[p.kind], a = (p.kind === 'hearth' ? 0.42 : p.kind === 'smoke' || p.kind === 'soot' ? 0.55 : 0.75) * f;
      ctx.fillStyle = `rgba(${Math.round(r * L[0])}, ${Math.round(g * L[1])}, ${Math.round(b * L[2])}, ${a.toFixed(3)})`;
      ctx.beginPath(); ctx.arc(Math.round(x), Math.round(y), Math.max(0.6, p.r * cam.vis), 0, Math.PI * 2); ctx.fill();
    }
  }

  /** Zoomed in: clouds in flat tones and square pixels, lit from the upper left, that shrink away instead of turning into mist. */
  billows(ctx, cam, L) {
    const P = Math.max(1, Math.round(cam.vis / 2)), snap = v => Math.round(v / P) * P, list = [];
    for (const p of this.parts) {
      if (!BILLOW.includes(p.kind)) continue;
      p.turn ??= Math.random() * 6.28; const f = 1 - p.age / p.life, [x, y] = toScreen(cam, p.X, p.Y, p.Z), r = p.r * cam.vis * 0.8 * Math.min(1, f * 1.8);
      if (r >= P * 0.6 && x > -r * 2 && y > -r * 2 && x < cam.W + r * 2 && y < cam.H + r * 2) list.push({ x, y, r, turn: p.turn, c: COLOURS[p.kind] });
    }
    // first every puff's dark rim, so the cloud has one outline; then puff by puff, the oldest first, so that each billows out before those behind it
    const RIM = [[0.76, 1, 0]], ROUND = [[0.91, 0.85, 0.13], [1, 0.58, 0.34]], puff = (q, tones) => { for (const [tone, size, off] of tones) {
      const [r, g, b] = q.c.map((v, i) => Math.round(Math.min(255, v * (tone + (i === 2 && tone < 1 ? 0.05 : 0))) * L[i])); ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      for (const [d, k] of [[0, 1], [0.75, 0.55], [0.75, 0.5]]) {                         // a puff is a big lump with two small ones
        const a = q.turn + k * 21, R = q.r * k * size, X = snap(q.x + Math.cos(a) * q.r * d - off * q.r * k), Y = snap(q.y + Math.sin(a) * q.r * d - off * q.r * k * 1.1);
        for (let y = -snap(R); y <= R; y += P) { const h = snap(Math.sqrt(Math.max(0, R * R - y * y))); if (h) ctx.fillRect(X - h, Y + y, 2 * h, P); }
      }
    } };
    for (const q of list) puff(q, RIM); for (const q of list) puff(q, ROUND);
  }

  /** A repair crew at work: small sparks at each blow (not at 1x), dust under the rail that turns new. */
  mended(world, t, cars, cam, dt, add, last) {
    const m = t.mending > 0 && cam.vis >= 0.9 ? mendOf(world, t, 1, cars) : null, R = Math.random; if (!m || m.t === null) { last.delete(t.id); return; }
    const was = last.get(t.id), from = was && was.key === m.key && was.t <= m.t ? was.t : m.t; last.set(t.id, { key: m.key, t: m.t }); const T = TIMES, s = m.place, c = Math.cos(s.th), q = Math.sin(s.th);
    for (const [h, who] of m.hits) if (h > from && h <= m.t) {
      const p = m.men[who], X = p.X + Math.cos(p.th) * HIT, Y = p.Y + Math.sin(p.th) * HIT; if (cam.vis > 1.5) for (let i = 0; i < 6; i++) add({ kind: 'spark', X, Y, Z: s.Z + 1.6, vx: (R() - 0.5) * 34, vy: (R() - 0.5) * 34, vz: 9 + R() * 14, life: 0.12 + R() * 0.2, r: 0 });
      add({ kind: 'earth', X, Y, Z: s.Z, vz: 3, life: 0.5 + R() * 0.3, r: 0.8, grow: 2.5 });
    }
    if (m.t > T.fade - 0.04 && m.t > from && R() < 0.9) for (let i = 0; i < 2; i++) { const u = (R() - 0.5) * 14, v = (R() - 0.5) * 11; add({ kind: 'earth', X: s.X + c * u - q * v, Y: s.Y + q * u + c * v, Z: s.Z + s.k * u, vz: 3 + R() * 3, life: 0.5 + R() * 0.5, r: 0.9 + R() * 0.5, grow: 2.6 }); }
  }

  clear() { this.parts.length = 0; }
  /** How many particles of each kind are in the air (scenes check this). */
  counts() { const c = {}; for (const p of this.parts) c[p.kind] = (c[p.kind] || 0) + 1; return c; }
}
