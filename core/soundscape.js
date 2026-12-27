// What the land sounds like from where the player looks (PLAN §96): pure, no Web Audio. scapeOf gives the loops with their loudness and side,
// and the single calls with how many a minute; core/ambience.js plays them. Everything is read from the world, nothing is changed.
import { hearing, zoomOf, talkAt } from './soundmix.js';
import { TILE, FLAG, LEVEL_Z } from '../sim/map.js';
import { siteFrame, tripOf } from '../render/woodwork.js';
import { busy } from '../render/villagers.js';
import { flockOf, airy, birdAt, CELL } from '../render/birds.js';
import { Wear } from '../sim/track/wear.js';
import { strokesOf } from '../render/mending.js';
import { coverAt, iceAt } from '../render/snow.js';
import { isYard } from '../sim/rail/yardplan.js';
import { MINES } from '../sim/rail/industries.js';

const QUIET = { cloud: 0, dull: 0, rain: 0, snow: 0, fog: 0, wind: 0 }, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const VOICE = { cow: ['cow', 2.5, 0.5], sheep: ['sheep', 4, 0.4], hen: ['hen', 5, 0.3], duck: ['duck', 4, 0.35] };      // sound, calls a minute for one animal, loudness
const FLOCK = { rook: ['rook', 4, 0.3], gull: ['gull', 3, 0.3], goose: ['goose', 14, 0.35] };

/** The land around the middle of the view: { trees, river, lake: 0..1, riverSide, lakeSide: -1..1 }. */
export function landIn(map, cam) {
  let trees = 0, river = 0, lake = 0, riverSide = 0, lakeSide = 0, all = 0; const wide = Math.min(cam.W, 900) / cam.vis, high = Math.min(cam.H, 700) / cam.vis;
  for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) {
    const wx = cam.x + i / 7 * wide, wy = cam.y + j / 7 * high; let x = 0, y = 0, z = 0; for (let k = 0; k < 2; k++) { x = Math.floor((wy + z + wx / 2) / TILE); y = Math.floor((wy + z - wx / 2) / TILE); if (!map.inside(x, y)) break; z = map.corner(x, y) * LEVEL_Z; }
    if (!map.inside(x, y)) continue; const f = map.flagsAt(x, y), w = 1 / (1 + (i * i + j * j) / 6); all += w; if (f & FLAG.water) { if (f & FLAG.river) { river += w; riverSide += w * i / 3; } else { lake += w; lakeSide += w * i / 3; } } else if (f & FLAG.treeMask) trees += w;
  }
  all ||= 1; return { trees: trees / all, river: river / all, lake: lake / all, riverSide: river ? riverSide / river : 0, lakeSide: lake ? lakeSide / lake : 0 };
}

/**
 * view: { cam, hour (0..24), stage (step of the year), weather, t (seconds, for the birds), herd (animals about), engines (farm machines under way: X, Y, Z), speed, paused }, prev: what this gave
 * last time. Returns { loops: { name: { gain, pan } }, calls: [{ name, rate (a minute), gain, pan }], now: [the same, at once], bell, signals }.
 */
export function scapeOf(world, { cam, hour = 12, stage = 8, weather = QUIET, t = 0, herd = [], engines = [], paused = false, speed = 1 }, prev = null) {
  const map = world.map, loops = {}, calls = [], now = [], zoom = zoomOf(cam), w = { ...QUIET, ...weather };
  // several of a kind are one loop: louder, and between them
  const hum = (name, X, Y, Z, v) => { const h = hearing(cam, X, Y, Z), g = h.gain * v; if (g < 0.01) return; const l = loops[name] ||= { gain: 0, pan: 0 }, all = Math.hypot(l.gain, g); l.pan = (l.pan * l.gain ** 2 + h.pan * g * g) / (all * all); l.gain = Math.min(1, all); };
  const all = (name, v, pan = 0) => { if (v * zoom > 0.01) loops[name] = { gain: Math.min(1, v * zoom), pan }; }, call = (list, name, X, Y, Z, rate, v) => { const h = hearing(cam, X, Y, Z); if (h.gain * v > 0.015) list.push({ name, rate, gain: h.gain * v, pan: h.pan }); };
  const day = clamp(Math.min((hour - 4.6) * 1.4, (21 - hour) * 1.2), 0, 1), foul = clamp(w.rain * 1.3 + w.snow + w.fog * 0.6, 0, 1), cold = coverAt(stage), high = Math.max(0, Math.min(1, (zoom - 0.05) * 2));
  // the sky and the land; from high up more wind and fewer birds
  const land = landIn(map, cam); if (w.rain) all('rain', 0.75 * w.rain); all('wind', 0.1 + 0.55 * w.wind + 0.2 * w.snow + 0.12 * (1 - zoom)); if (land.river) all('stream', Math.min(0.18, land.river * 0.8), land.riverSide * 0.8); if (land.lake) all('lake', Math.min(0.45, land.lake * 0.9) * (1 - 0.95 * iceAt(stage)), land.lakeSide * 0.6);
  const warm = stage >= 5 && stage <= 13 ? 1 : 0; if (warm && hour !== null && (hour > 20 || hour < 4.5)) all('crickets', 0.16 * (1 - foul) * high);
  const wood = Math.min(1, land.trees * 2.2 + 0.12), spring = stage >= 2 && stage <= 9 ? 1 : 0.35, dawn = hour > 4.6 && hour < 8 ? 1.8 : 1, sing = day * (1 - 0.85 * foul) * (1 - 0.7 * cold) * wood * high, anywhere = (name, rate, v) => { if (rate * v > 0.05) calls.push({ name, rate, gain: v * zoom, pan: null }); };
  anywhere('tit', 7 * sing, 0.3); anywhere('robin', 6 * sing * dawn * Math.max(spring, 0.7), 0.26); anywhere('blackbird', 5 * sing * spring * dawn, 0.32); if (stage >= 3 && stage <= 6) anywhere('cuckoo', 1.6 * sing * Math.min(1, land.trees * 3), 0.2);
  if (day === 0) anywhere('owl', 2.2 * (1 - foul) * Math.min(1, land.trees * 3) * high, 0.26); if (w.rain > 0.75) anywhere('thunder', 1.3 * w.wind, 0.55);
  // beasts, and flocks in the air
  const kinds = new Map(); for (const a of herd) { const v = VOICE[a.kind]; if (!v) continue; const [x0, y0, x1, y1] = a.zone, k = `${a.kind}${x0},${y0}`, e = kinds.get(k); if (e) e.n++; else kinds.set(k, { v, n: 1, X: (x0 + x1) / 2, Y: (y0 + y1) / 2 }); }
  for (const { v, n, X, Y } of kinds.values()) call(calls, v[0], X, Y, landZ(map, X, Y), v[1] * Math.sqrt(n) * (day > 0.2 ? 1 : 0.12) * (1 - 0.5 * foul), v[2]);
  const up = airy(hour, w); if (up > 0.1) { const c = CELL * TILE, cx = Math.floor((cam.y + cam.x / 2) / c), cy = Math.floor((cam.y - cam.x / 2) / c); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { if (cx + i < 0 || cy + j < 0) continue; const f = flockOf(map, cx + i, cy + j, stage); if (!f) continue; const b = birdAt(f, 0, t), [name, rate, v] = FLOCK[f.kind]; call(calls, name, b.X, b.Y, landZ(map, b.X, b.Y) + 50, rate * up, v); } }
  // people: villages by day, crowds on platforms
  const about = busy(world.seed, world.tick), talk = talkAt(cam), toll = Math.floor(hour), rings = prev && prev.toll !== toll && [8, 12, 18].includes(toll);
  for (const v of map.sites.villages || []) {
    const X = v.cx * TILE, Y = v.cy * TILE, Z = landZ(map, X, Y), h = hearing(cam, X, Y, Z); if (h.gain < 0.03) continue; const big = Math.min(1, (v.built || 4) / 40);
    hum('crowd', X, Y, Z, talk * about * (0.08 + 0.25 * big)); call(calls, 'dog', X, Y, Z, 1.6, 0.22); call(calls, 'hammer', X, Y, Z, 5 * about, 0.1);
    if (rings && map.objectsIn(v.x, v.y, v.x + v.w - 1, v.y + v.h - 1).some(o => o.kind === 'church')) for (let k = 0; k < (toll === 12 ? 6 : 4); k++) now.push({ name: 'bell', gain: h.gain * 0.4, pan: h.pan, after: k * 1.7 });
  }
  for (const s of world.stations.list.values()) if (!isYard(s.cls)) { const half = s.len / 2, X = (s.x + (s.axis ? 0.5 : half)) * TILE, Y = (s.y + (s.axis ? half : 0.5)) * TILE; hum('crowd', X, Y, landZ(map, X, Y), talk * Math.min(0.5, 0.07 * Math.sqrt(world.passengers.standingAt(s.id)))); }
  if (!paused) for (const m of engines) hum('traction', m.X, m.Y, m.Z, 0.3);
  // works and yards, only while they move
  const yards = new Map(), signals = new Map(), carry = new Map(); for (const s of world.stations.list.values()) if (isYard(s.cls)) yards.set(s.ind, s);
  if (!paused) for (const site of map.sites.industries || []) {
    const ind = world.industries.get(site.id); if (!ind) continue; const pos = siteFrame(site), [X, Y] = pos(0, 0), Z = landZ(map, X, Y); if (hearing(cam, X, Y, Z).gain < 0.02) continue;
    if (site.type === 'sawmill') { const p = tripOf(world, ind); if (p > 0) hum('saw', X, Y, Z, p > 0.15 && p < 0.7 ? 0.3 : 0.1); } else if (site.type === 'workshop' && tripOf(world, ind) > 0) hum('handsaw', X, Y, Z, 0.35);
    if (MINES[site.type] && ind.prog > 0) hum('winding', X, Y, Z, 0.4); if (site.type === 'factory') { hum('furnace', X, Y, Z, ind.prog > 0 ? 0.5 : 0.1); if (ind.prog > 0) call(calls, 'hammer', X, Y, Z, 22, 0.16); }
    const s = yards.get(site.id); if (!s) continue; const k = s.cls === 'wood' && world.gantry.cranes.get(s.id), m = s.cls === 'bulk' && world.bulk.machines.get(s.id);
    if (k && k.moves[k.mi] && k.mt > 0) hum('crane', X, Y, Z, 0.3); if (k) { const was = prev?.carry?.get(s.id); carry.set(s.id, !!k.carry); if (was !== undefined && was !== !!k.carry) call(now, 'thud', X, Y, Z, 0, k.carry ? 0.2 : 0.45); }
    if (m?.f) hum('pour', X, Y, Z, 0.5);
  }
  // a signal's arm falls or rises
  for (const [key, g] of world.signals.list) { const X = (g.x + 0.5) * TILE, Y = (g.y + 0.5) * TILE, Z = landZ(map, X, Y); if (hearing(cam, X, Y, Z).gain < 0.12) continue; const go = !!world.signals.shows(g).go, was = prev?.signals?.get(key); signals.set(key, go); if (!paused && was !== undefined && was !== go) call(now, 'clank', X, Y, Z, 0, 0.25); }
  // a repair train at work: the crane's rattle, a blow for every stroke of the men, a moment ahead so that each falls when it is seen (render/mending.js); at 4x it would only be noise
  const mends = new Map(); if (!paused && speed < 4) for (const tr of world.trains.list.values()) {
    if (!(tr.mending > 0)) continue; const [x, y] = Wear.piece(world, world.repair.spot(tr)?.key ?? -1), X = (x + 0.5) * TILE, Y = (y + 0.5) * TILE; if (!(x >= 0)) continue; const Z = landZ(map, X, Y); if (hearing(cam, X, Y, Z).gain < 0.05) continue;
    const m = strokesOf(world, tr), was = prev?.mends?.get(tr.id), from = was && was.key === m.key && was.to >= m.t ? was.to : m.t, to = m.t + 0.35 * speed / world.repair.time; mends.set(tr.id, { key: m.key, to: m.short ? m.t : to }); if (m.short) continue;
    if (m.lifts) hum('derrick', X, Y, Z, 0.3); for (const [h] of m.hits) if (h > from && h <= to) { const s = hearing(cam, X, Y, Z); now.push({ name: 'spike', gain: s.gain * 0.45, pan: s.pan, after: (h - m.t) * world.repair.time / speed }); }
  }
  return { loops, calls, now, toll, signals, carry, mends };
}
function landZ(map, X, Y) { const x = clamp(Math.floor(X / TILE), 0, map.w - 1), y = clamp(Math.floor(Y / TILE), 0, map.h - 1); return map.corner(x, y) * LEVEL_Z; }
