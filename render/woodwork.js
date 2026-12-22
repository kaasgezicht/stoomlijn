// The sawmill and the wood workshop at work (PLAN §42, §43), as sprites for the depth compositor. Drawing only: what moves follows
// from the clock and the yard's stock. Sawmill: the log carriage, its trunk and the saw. Workshop: the saw pit with its two sawyers,
// and the day's boards.
import { TILE } from '../sim/map.js';
import { TICKS_PER_DAY } from '../sim/clock.js';
import { MILL, TRIP, millPose } from '../models/wood/mill.js';
import { PIT, PIT_R, BOARD_H, pitPose } from '../models/wood/pit.js';
import { landAt } from './ghost.js';
import { SPR } from './people.js';
import { hash } from './voxel.js';

const TRIPS = TICKS_PER_DAY / TRIP, MEN = SPR.filter((_, k) => hash(k * 31 + 7, 1) >= 0.5), trips = new WeakMap();
/** An industry's work in this third of a day: { n, run (trunks sawn in it: 0, 1, or 2 when well stocked), done (trunks earlier today) }. A trunk begun is finished. */
export function shiftOf(world, ind, alpha = 0) {
  let all = trips.get(world); if (!all) trips.set(world, all = new Map());
  const n = Math.floor((world.tick + alpha) / TRIP), on = all.get(ind.id); if (on?.n === n) return on;
  const run = world.industries.busy(ind), k = n % TRIPS, now = { n, run, done: on?.n === n - 1 ? (k ? on.done + on.run : 0) : run * k };
  all.set(ind.id, now); return now;
}
/** How far a sawmill or workshop is with its trunk (0..1; 0: it stands still). */
export function tripOf(world, ind, alpha = 0) { const { n, run } = shiftOf(world, ind, alpha), f = ((world.tick + alpha) / TRIP - n) * run; return f - Math.floor(f); }

/** World point of a site-frame point (models/bulk/layout.js) of an industry site. */
export function siteFrame(site) {
  const cx = (site.x + site.w / 2) * TILE, cy = (site.y + site.h / 2) * TILE;
  return site.rot ? (x, y) => [cx + y, cy - x] : (x, y) => [cx + x, cy + y];
}
/** { pos, Z } of a site that is worth drawing, or null. */
function place(world, site, near) { const pos = siteFrame(site), [cx, cy] = pos(0, 0), Z = landAt(world.map, cx, cy); return near(cx, cy, Z) ? { pos, Z } : null; }

/** The log carriage, its trunk and the saw. */
export function millSprites(world, site, ind, alpha, th, add, near) {
  const w = place(world, site, near); if (!w) return;
  const p = tripOf(world, ind, alpha), q = millPose(p), put = (name, x, y, z, ph = 0) => add(name, th, ...w.pos(x, y), w.Z + z, ph);
  put('mill.carriage', q.x, MILL.y, 0.9); if (q.log) put('mill.trunk', q.log[0], q.log[1], q.log[2] + 0.9);
  put('mill.saw', MILL.saw.x, MILL.saw.y, MILL.saw.z, p > 0 ? Math.floor((world.tick + alpha) * 1.7 % 4) / 4 : 0);
}

/** The trunk over the pit, the saw with a man above and one below, the boards sawn today. raw(spr, X, Y, Z): a person. */
export function workshopSprites(world, site, ind, alpha, th, add, near, raw) {
  const w = place(world, site, near); if (!w) return;
  const { run, done, n } = shiftOf(world, ind, alpha), f = ((world.tick + alpha) / TRIP - n) * run, q = pitPose(f - Math.floor(f), 20 / Math.max(1, run)), put = (name, x, y, z) => add(name, th, ...w.pos(x, y), w.Z + z, 0);
  if (q.log) put('pit.trunk', ...q.log);
  const layers = done + Math.floor(f); for (let k = 0; k < layers; k++) put('pit.boards', PIT.stack.x, PIT.stack.y, k * BOARD_H);
  if (q.boards) put('pit.boards', q.boards[0], q.boards[1], Math.max(q.boards[2] * (1 - (q.boards[0] - PIT.x) / (PIT.stack.x - PIT.x)), layers * BOARD_H));
  if (!q.saw) return;
  const x = PIT.x + q.saw[0], mid = PIT.top + PIT_R, who = j => MEN[(site.id * 5 + j) % MEN.length].stand[j % 2];
  put('pit.saw', x, PIT.y, mid + q.saw[1]);
  raw(who(0), ...w.pos(x - 2.5, PIT.y + 1.8), w.Z + PIT.top + 2 * PIT_R); raw(who(1), ...w.pos(x + 2.5, PIT.y + 1), w.Z - 2);
}
