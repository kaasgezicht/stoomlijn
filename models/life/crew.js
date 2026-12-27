// The two men of a repair train (S3b, PLAN §118.9), for 2x and 4x: in shirt sleeves and braces, one with a cap, one with a bowler. They face +x, their feet at
// z = 0. What they hold is met HIT before them: the hammer strikes a rail's head there, and hands hold a rail there at any height of REACH steps.
//   crew0.stand, .lean (on the shovel), .walk0 to 3, .swing0 (on the rail) to 5 (behind the head), .reach0 (on the ground) to 7 (over the head)
import { box, cylZ, sph } from '../../render/voxel.js';
import { pipe } from '../locos/plates.js';
import { MEASURE } from '../../render/measures.js';

export const HIT = 3.7, SWING = 6, REACH = 8, STEPS = 4, MEN = 2, LOW = MEASURE.RAIL_UP, HIGH = 9.2;
/** How high the hands are at a step of reach: the middle of the rail they hold. */
export const handsAt = i => LOW - 0.5 + (HIGH - LOW) * i / (REACH - 1);
export const POSES = ['stand', 'lean', ...Array.from({ length: STEPS }, (_, i) => `walk${i}`), ...Array.from({ length: SWING }, (_, i) => `swing${i}`), ...Array.from({ length: REACH }, (_, i) => `reach${i}`)];
const mid = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f);
// the hammer's head and the hands on its shaft, from the blow to behind the head
const BLOW = [[[HIT, 0, LOW + 0.45], [0.9, 0, 3.5]], [[HIT + 0.9, 0, 6], [1.6, 0, 5.2]], [[2.6, 0, 11.2], [1.1, 0, 7.8]], [[-2.2, 0, 10.8], [0.5, 0, 9.4]]];
const blow = i => { const f = i / (SWING - 1) * 3, k = Math.min(2, Math.floor(f)); return [0, 1].map(j => mid(BLOW[k][j], BLOW[k + 1][j], f - k)); };

/** Man m (0, 1) in a pose, for S pixels a unit. */
export function crewman(S, m, pose) {
  const fine = S > 2, kind = pose.replace(/\d+$/, ''), i = +(pose.match(/\d+$/)?.[0] || 0), a = kind === 'walk' ? i / STEPS * 2 * Math.PI : null, sw = a === null ? 0 : Math.sin(a);
  const [head, hand] = kind === 'swing' ? blow(i) : [null, null], hz = kind === 'reach' ? handsAt(i) : 0, bent = kind === 'swing' ? Math.max(0, 1 - i / 2.5) : kind === 'reach' ? Math.max(0, 1 - i / 4) : 0;
  const lean = kind === 'swing' ? 1.5 * bent - 0.35 * (i / (SWING - 1)) : kind === 'reach' ? 0.3 + 1.6 * bent : kind === 'lean' ? 0.7 : 0.15, hip = [0, 0, 4.5 - bent * 1.1], neck = [lean, 0, hip[2] + 2.9 - bent * 0.7], z = neck[2] + 0.95;
  const shirt = m ? 'coat3' : 'linen', legs = m ? 'trousers1' : 'trousers0', skin = 'skin', out = [], tube = fine ? 0.42 : 0.5;
  for (const y of [-0.6, 0.6]) {                                                                                  // legs, apart while he works
    const f = a === null ? (kind === 'stand' || kind === 'lean' ? 0.1 : y * 1.7) : sw * Math.sign(y) * 1.5, lift = a === null ? 0 : Math.max(0, Math.cos(a) * Math.sign(y)) * 0.5, w = a === null && kind !== 'stand' ? y * 1.5 : y;
    out.push(...pipe([[0, y, hip[2] + 0.1], [f * 0.5 + 0.2 + bent * 0.9, (y + w) / 2, 2.3 + lift * 0.6], [f, w, 0.6 + lift]], fine ? 0.56 : 0.62, legs), box(f - 0.5, f + 1, w - 0.42, w + 0.42, lift, 0.6 + lift, 'soot'));
  }
  out.push(...pipe([[hip[0], 0, hip[2]], mid(hip, neck, 0.5), [neck[0], 0, neck[2] - 0.7]], 1.08, (X, Y, Z) => (Z < hip[2] + 0.35 ? legs : S > 1 && Math.abs(Math.abs(Y) - 0.55) < (fine ? 0.16 : 0.26) ? 'mahogD' : shirt)));      // his braces over the shirt
  const sh = s => [neck[0], s * 1.15, neck[2] - 0.55], arm = (s, h, col = shirt) => { const p = sh(s), el = mid(p, h, 0.5); el[2] -= 0.5; el[1] += s * 0.35; out.push(...pipe([p, el], tube + 0.06, col), ...pipe([el, h], tube, skin), sph(...h, 0.45, skin)); };
  if (kind === 'swing') {
    const d = mid(hand, head, 0.32); arm(1, [hand[0], 0.25, hand[2]]); arm(-1, [d[0], -0.2, d[2]]); const end = mid(hand, head, -0.12), l = Math.hypot(head[0] - hand[0], head[2] - hand[2]), n = [-(head[2] - hand[2]) / l, (head[0] - hand[0]) / l];
    out.push(...pipe([end, head], fine ? 0.17 : 0.27, 'barkD'), ...pipe([[head[0] - n[0] * 0.75, 0, head[2] - n[1] * 0.75], [head[0] + n[0] * 0.75, 0, head[2] + n[1] * 0.75]], fine ? 0.38 : 0.45, 'rivet'));
  } else if (kind === 'reach') for (const s of [1, -1]) arm(s, [HIT - 0.45, s * 1.25, hz]);
  else if (kind === 'lean') { out.push(...pipe([[1.9, 0, 5.3], [1.9, 0, 1.4]], fine ? 0.17 : 0.27, 'barkD'), box(1.72, 2.05, -0.6, 0.6, 0, 1.6, 'castI'), box(1.7, 2.1, -0.5, 0.5, 5.2, 5.5, 'barkD')); for (const s of [1, -1]) arm(s, [1.9, s * 0.3, 5.7]); }
  else for (const s of [1, -1]) arm(s, [0.45 - s * sw * 1.2, s * 1.4, hip[2] + 0.1]);
  out.push(sph(neck[0] + 0.05, 0, z, 0.86, skin), sph(neck[0] - 0.22, 0, z + 0.05, 0.84, `hair${m}`)); if (fine) for (const y of [-0.32, 0.32]) out.push(box(neck[0] + 0.71, neck[0] + 0.97, y - 0.12, y + 0.12, z + 0.02, z + 0.27, 'hatBand'));
  const x = neck[0] - 0.12; if (m) out.push(cylZ(x, 0, 1.12, z + 0.5, z + 0.72, 'hat1'), sph(x, 0, z + 0.75, 0.82, 'hat1')); else out.push(cylZ(x, 0, 1.02, z + 0.45, z + 0.95, 'coat1'), box(x + 0.6, x + 1.4, -0.55, 0.55, z + 0.45, z + 0.65, 'hatBand'));
  return out;
}

// ---- as pixel art, for 1x: h hat, s skin, c shirt, b braces, t trousers, w wood, i iron; facing right ----
const PIX = {
  stand: ['....hhh....', '....hhhh...', '....sss....', '...ccbcc...', '...ccbcc...', '...scbcs...', '....ttt....', '....t.t....', '....t.t....'],
  walk: ['....hhh....', '....hhhh...', '....sss....', '...ccbcc...', '...ccbcc...', '...scbcs...', '....ttt....', '...tt.t....', '...t...t...'],
  up: ['..ii.......', '...www.....', '....hswh...', '....hhhs...', '....sssc...', '...ccbcc...', '...ccbc....', '....ttt....', '...tt.t....', '...t...t...'],
  down: ['....hhh....', '....hhhh...', '....sss....', '...ccbcc...', '...ccbccs..', '....cc..ww.', '....ttt..i.', '...tt.t..i.', '...t...t...'],
  lean: ['....hhh....', '....hhhh...', '....sss....', '...ccbccs..', '...ccbc.w..', '....cbc.w..', '....ttt.w..', '....t.t.i..', '....t.t.i..'],
  high: ['.....s.s...', '....hhhcc..', '....hhhc...', '....sssc...', '...ccbcc...', '...ccbc....', '....cbc....', '....ttt....', '....t.t....', '....t.t....'],
  low: ['...........', '....hhh....', '....hhhh...', '....sss....', '...ccbccss.', '...ccbcc...', '....ttt....', '...tt.t....', '...t...t...'],
};
export const CREW_PIX = PIX, CREW_COLOURS = [{ h: '#26262c', s: '#e3ae86', c: '#e3d8c4', b: '#5a3a26', t: '#4a4a52', w: '#7a5a3a', i: '#5c606c' }, { h: '#3a2a1e', s: '#e3ae86', c: '#3a5a42', b: '#4a3020', t: '#3a3026', w: '#7a5a3a', i: '#5c606c' }];
/** Which of them stands for a pose at 1x. */
export const pixOf = pose => { const kind = pose.replace(/\d+$/, ''), i = +(pose.match(/\d+$/)?.[0] || 0); return kind === 'swing' ? (i > 2 ? 'up' : 'down') : kind === 'reach' ? (i > 3 ? 'high' : 'low') : kind === 'walk' ? (i % 2 ? 'walk' : 'stand') : kind; };
