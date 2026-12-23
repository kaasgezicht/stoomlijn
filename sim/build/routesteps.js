// The Route tool's plan from start to end (PLAN §4.2): the search (route.js) leg by leg through the
// waypoints on a cut-out of the world, then the heights (heights.js) over the whole run, as steps
// for planPieces, so the ghost, price, reasons and Build come as for the other tools. The search
// part runs in a worker on the page (workers/route.worker.js); routeSteps does it all at once.
import { SIDE_FOR, headOnGround } from './pieces.js';
import { searchRoute, MAX_REACH } from './route.js';
import { cutRoute, routeBox, RouteMap } from './routemap.js';

export { RouteMap, cutRoute };
import { settleHeights } from './settle.js';

/** Searches again round a spot its earthworks can't build, this many times in all. */
export const RETRIES = 3;

/** Keep the next search away from the tiles round spot { x, y }: most of all from those right beside it, and more each time one fails. */
export function shunAround(shun, { x, y }, w, r = 4) {
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const t = (y + dy) * w + x + dx; shun.set(t, (shun.get(t) || 0) + (Math.max(Math.abs(dx), Math.abs(dy)) <= 1 ? 4 : 1)); }
}

/** The heads a route may start from: the given one (a ring, a branch) or eight on open ground. */
export function routeStarts(track, start) {
  return start.ground ? SIDE_FOR.map((_, h) => ({ ...headOnGround(track.map, start.x, start.y, h), ground: true })) : [start];
}

/** The goal for a tap on tile (x, y): on a station the end of its track nearest to `from`, where a line can join. */
export function routeGoal(world, x, y, from) {
  const s = world.stations.stationAt(x, y);
  if (s) {
    const lane = s.tracks.map(o => world.stations.tiles(s, o)).find(ts => ts.some(t => t[0] === x && t[1] === y)) || world.stations.tiles(s), d = ([a, b]) => Math.hypot(a - from.x, b - from.y);
    [x, y] = d(lane[0]) <= d(lane.at(-1)) ? lane[0] : lane.at(-1);
  }
  return { x, y, track: !!(world.track.bitsAt(x, y) & 63) };
}

/** Why the route can't be searched as asked (too far between two points), or null. */
export function routeTooFar(start, points) {
  let a = start;
  for (const b of points) { if (Math.hypot(b.x - a.x, b.y - a.y) > MAX_REACH) return 'route-far'; a = b; }
  return null;
}

/** The box (tiles) a search through start and points needs. */
export function routeArea(start, points) {
  let box = null, a = start;
  for (const b of points) {
    const r = routeBox(a.x, a.y, b.x, b.y);
    box = box ? [Math.min(box[0], r[0]), Math.min(box[1], r[1]), Math.max(box[2], r[2]), Math.max(box[3], r[3])] : r;
    a = b;
  }
  return box;
}

/**
 * The search, leg by leg: from starts through points [{ x, y, track? }] (the last is the goal).
 * cross: may it cross other lines? Returns { moves, start, joined, error, nodes }.
 */
export function routeLegs(rm, starts, points, pref, onProgress = null, shun = null, cross = true) {
  const moves = [], avoid = new Set();
  let heads = starts, start = null, joined = false, nodes = 0;
  for (let k = 0; k < points.length; k++) {
    const last = k === points.length - 1, goal = last ? points[k] : { x: points[k].x, y: points[k].y, track: false };
    const r = searchRoute(rm, heads, goal, pref, { avoid, shun, cross, onProgress: onProgress && (f => onProgress((k + f) / points.length)) });
    nodes += r.nodes;
    if (r.error) return { moves: [], start: null, joined: false, error: r.error, nodes };
    start = start || r.start;
    for (const m of r.moves) { moves.push(m); avoid.add(m.y * rm.W + m.x); }
    heads = [r.end]; joined = r.joined;
  }
  return { moves, start, joined, error: null, nodes };
}

/** From the found pieces to the plan: { head, steps, joined, error, profile }. */
export function finishRoute(track, legs, pref) {
  if (legs.error) return { head: null, steps: [], joined: false, error: legs.error, profile: null };
  const head = { x: legs.start.x, y: legs.start.y, side: legs.start.side, h: legs.start.h, z: legs.start.z };
  if (legs.start.ground) head.ground = true;
  const hz = settleHeights(track, legs.moves, head, pref, legs.joined);
  if (hz.error) return { head, steps: [], joined: legs.joined, error: hz.error, profile: null, bad: hz.at ? { x: hz.at.x, y: hz.at.y } : null };      // no heights work there: round it
  return { head, steps: hz.steps, joined: legs.joined, error: null, profile: hz.profile, bad: hz.bad || null };
}

/**
 * All at once (tests, small routes): start is a head (ring, branch) or { x, y, ground: true };
 * goal { x, y, track }; waypoints [{ x, y }] in between.
 */
export function routeSteps(track, start, goal, pref = 'cheapest', waypoints = []) {
  const points = [...waypoints, goal], far = routeTooFar(start, points);
  if (far) return { head: null, steps: [], joined: false, error: far, profile: null };
  const rm = new RouteMap(cutRoute(track, ...routeArea(start, points))), shun = new Map(), starts = routeStarts(track, start);
  let r = null;
  for (let k = 0; k < RETRIES && (!r || r.bad); k++) {
    r = finishRoute(track, routeLegs(rm, starts, points, pref, null, shun), pref);
    if (r.bad) shunAround(shun, r.bad, track.map.w);
  }
  return r;
}
