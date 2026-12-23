// What a sensible railway builder thinks of each answer the tools give (PLAN §82.1). A case is `built`
// (as asked), refused `right`ly, or `wrong`: refused, or built otherwise than asked, where it should
// have worked. A wrong one carries the name of its fault (FAULTS; the step that has to mend it); a
// refusal is also asked whether its sentence is the true reason and says what to do (SAYS).
import { FLAG } from '../../sim/map.js';
import { PRICES } from '../../sim/data.js';
import { piecesOn } from '../../sim/build/plan.js';
import { TURN, RISE, WAY } from './railplayer.js';

/** The faults, by the step that mends them. */
export const FAULTS = {
  'turn-side': ['R2', 'A turn to one side only: the grid has no piece for the other from this point'],
  'slope-turn': ['R2', 'A slope chosen for a turn is dropped without a word: the turn lies level'],
  'slope-diagonal': ['R2', 'No slope on a straight along a diagonal'],
  'slope-joint': ['R2', 'No switch or crossing on track that slopes (the tool should level off, or say so)'],
  'height-near': ['R2', 'Track that comes in a quarter or so too high or low can\'t meet: nothing evens it out'],
  'half-way': ['R2', 'Half-way over a slanting crossing the plan is red until one more piece'],
  'untrue': ['R2', 'Any trouble while laying is shown as "That turn isn\'t possible"'],
  'water-ahead': ['R3', 'Track stops at water; a bridge must be thought of and chosen'],
  'bank-low': ['R3', 'From a bank less than a level above the water no bridge starts'],
  'bank-high': ['R3', 'No bridge when the far bank is lower, or more than a level higher'],
  'bank-earth': ['R3', 'Beside water the earthworks reach into it: refused, no retaining wall'],
  'span-slope': ['R3', 'A slanting bridge or tunnel can\'t slope'],
  'water-wide': ['R3', 'Water wider than the longest bridge: no piers'],
  'station-slope': ['R3', 'No station on a slope: the ground isn\'t levelled for it'],
  'station-short': ['R3', 'Too short a straight isn\'t made longer for a station'],
  'yard-height': ['R3', 'Track along a yard is refused unless it happens to come in at the yard\'s height'],
  'line-water': ['R3', 'Draw puts a curve over water, where only a straight bridge can be, and gives up'],
  'line-house': ['R3', 'Draw gives up at a village house; the Pieces tool takes it down for a price'],
  'line-land': ['R2', 'Draw or Route finds no way over land'],
  'line-join': ['R2', 'Draw doesn\'t join track that it ends on'],
  'line-red': ['R3', 'Draw or Route gives a line that can\'t be built'],
};

/** Refusals: is the sentence true, and does it say what to do? */
export const SAYS = {
  turn: [true, true], 'layout-slope': [true, true], lay: [false, false], water: [false, false], grade: [true, true], 'earth-water': [true, false], 'earth-built': [true, false], 'earth-track': [true, false], earth: [true, false],
  'span-nothing': [false, false], 'span-hill': [true, true], 'span-long': [true, false], 'tunnel-nothing': [true, false], 'tunnel-air': [true, true], 'tunnel-long': [true, false],
  'type-long': [true, true], 'type-high': [true, true], built: [true, false], landmark: [true, true], industry: [true, true], edge: [true, true], exists: [true, true], angle: [true, true], height: [true, true], clearance: [true, true],
  'draw-none': [true, true], 'draw-height': [true, true], 'draw-join': [true, true], 'draw-self': [true, true], 'draw-far': [true, true], 'draw-short': [true, true], 'route-none': [false, false], 'route-long': [true, true], 'route-far': [true, true],
  notStraight: [false, false], notLevel: [true, false], tooShort: [true, true], noTrack: [true, true], taken: [true, true], noAnchor: [true, false], yardRowTrack: [true, true],
};

const built = { verdict: 'built', fault: null }, right = { verdict: 'right', fault: null }, wrong = fault => ({ verdict: 'wrong', fault });
export { built, right, wrong };

/** Did the head turn and climb as the buttons promised? */
export const turned = (r, entry) => (r.after.h - r.before.h + 8) % 8 === (TURN[entry] + 8) % 8;
export const climbed = (r, slope) => Math.sign(r.after.z - r.before.z) === Math.sign(RISE[slope]);

/** Tiles of water ahead of a head before land comes (0: none within `reach`), and is there land at all? */
export function waterAhead(map, h, { reach = 2, far = 60 } = {}) {
  const [dx, dy] = WAY[h.h]; let x = h.x, y = h.y, k = 0, n = 0;
  const wet = () => map.inside(x, y) && map.flagsAt(x, y) & FLAG.water;
  while (k < reach && !wet()) { x += dx; y += dy; k++; }
  if (!wet()) return { n: 0, land: true };
  while (n < far && wet()) { x += dx; y += dy; n++; }
  return { n, land: map.inside(x, y) };
}
/** The longest bridge this company builds (pieces); a slanting one has two for each tile of the way. */
export const longestBridge = map => PRICES.bridges[map.steel ? 'steel' : 'viaduct'].maxLen;

/** Is every track on the tile of a refused piece two quarters or more above or below it? Then it is too steep to meet. */
function farOff(world, r) {
  return r.check.reasons.filter(q => q.code === 'grade').every(({ x, y }) => {
    const mine = r.plan.pieces.filter(q => q.x === x && q.y === y), t = mine.at(-1), all = [...mine.slice(0, -1), ...piecesOn(world.track, x, y)], mid = q => (q.za + q.zb) / 2;
    return all.length > 0 && all.every(q => Math.abs(mid(q) - mid(t)) >= 2);
  });
}

/** A piece of track pressed at the end of a line (r: RailPlayer.press). */
export function judgeTrack(world, r, entry, slope) {
  if (r.state === 'ok') {
    if (!turned(r, entry)) return wrong('untrue');
    if (r.notes?.some(n => ['joint', 'even', 'along'].includes(n)) && !climbed(r, slope)) return built;       // at other track the height keeps to that, and the status line says so
    return climbed(r, slope) ? built : wrong(TURN[entry] ? 'slope-turn' : 'slope-diagonal');
  }
  const c = r.codes, m = world.map;
  if (c.includes('angle')) { const n = r.next?.(); return n ? wrong('half-way') : right; }
  if (c.includes('edge') || c.includes('landmark') || c.includes('industry') || c.includes('built') || c.includes('exists') || c.includes('span') || c.includes('station')) return right;
  if (c.includes('lay')) return /^no piece/.test(r.raw) ? wrong('turn-side') : wrong('untrue');
  if (c.includes('water')) { const w = waterAhead(m, r.before, { reach: 3 }); return w.n && !w.land ? right : wrong('water-ahead'); }
  if (c.includes('grade') && farOff(world, r)) return right;
  if (c.includes('grade')) return r.before.h % 2 && !TURN[entry] && slope ? wrong('slope-diagonal') : wrong('slope-joint');
  if (c.includes('earth-water')) return wrong('bank-earth');
  return right;                                              // other track, buildings, too much earth, a height that doesn't meet
}

/** A bridge pressed where water lies ahead, or a tunnel at a hill. deck: levels of the line above the water; bank: levels of the far bank above the near one. */
export function judgeBridge(world, r, { n, deck, bank, type, slope = '' }) {
  if (r.state === 'ok') return built;
  const c = r.codes, long = type ? PRICES.bridges[type].maxLen : longestBridge(world.map);
  if (c.includes('type-long') || c.includes('type-high')) return right;
  if (type && n + 1 > long) return right;                    // the player's own type is too short: it says so
  if (n + 1 > long) return wrong('water-wide');
  if (deck < 1) return wrong('bank-low');
  if (slope && (c.includes('span-long') || c.includes('span-hill') || c.includes('span-nothing'))) return Math.abs(bank) > 1 ? wrong('bank-high') : right;   // a slope that misses the other side
  return c.includes('earth-water') ? wrong('bank-earth') : wrong('bank-high');
}
