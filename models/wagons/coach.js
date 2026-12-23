// The coaches (PLAN §20, §55, §74): four-wheeled ones in three kinds, 'third', 'first' and 'brake' (a brake third: the guard's
// compartment at the +x end with a lookout on each side and a tail lamp), 1.85 tiles over buffers; and long ones on bogies with
// a raised lantern roof, 'third' or 'first', 2.7 tiles, their doors at both ends. S: pixels a unit.
import { P, box, cylX, cylZ } from '../../render/voxel.js';
import { brighter } from '../locos/british.js';
import { both, side, every, panel, pipe } from '../locos/plates.js';
import { frame, guards, bogie, truss, wheels, wheelsSmall, bogieAxles } from './under.js';
import { sideOf, shell, roof, lampTop, torpedo, doorware, footboard, endware, EAVES } from './side.js';

const H = 13.5, AXLES = [-8, 8], LONG = 19.4, BOGIES = [-12.6, 12.6];
export const COACH_WHEELS = wheels(AXLES, { disc: true }), LONG_WHEELS = wheels(bogieAxles(BOGIES), { disc: true });
const span = (n, from, step) => Array.from({ length: n }, (_, i) => from + step * i);

/** The compartments of a kind: middles, their length, a door in each with a window either side. */
const PLAN = { third: { xs: span(5, -10.6, 5.3), len: 5.3, text: 'THIRD', no: '975' }, first: { xs: span(4, -9.9, 6.6), len: 6.6, text: 'FIRST', no: '249', blind: 0.25 }, brake: { xs: span(3, -10.6, 5.3), len: 5.3, text: 'THIRD', no: '1289' } };

export function coach(kind = 'third', S = 4) {
  const { xs, len, text, no, blind = 0 } = PLAN[kind], brake = kind === 'brake', first = kind === 'first', q = len / 2, lw = first ? 1.5 : 0.85, off = first ? 2.3 : 1.85, dw = first ? 2 : 1.65;
  const T = { w: 5, text }, N = { w: 4.6, text: no }, _ = { w: 3.2 }, sign = first ? [T, _, _, T] : brake ? [T, _, N] : [T, _, N, _, T];
  const guard = [7, 11.6], open = xs.flatMap(x => [{ x, w: dw, door: true, blind }, { x: x - off, w: lw, blind }, { x: x + off, w: lw, blind }]);
  if (brake) open.push({ x: guard[0] - 0.95, w: 1.35, door: true }, { x: guard[0] + 1.05, w: 1.35, door: true });
  const waist = [...xs.map((x, i) => ({ x, ...sign[i] })), ...(brake ? [{ x: guard[0], w: 5.05, text: 'GUARD' }] : first ? [{ x: 0, ...N }] : [])];
  const eaves = [...xs.map(x => ({ x, w: dw + 0.5, louvre: true })), ...xs.slice(1).map(x => ({ x: x - q, w: len - dw - 1  })), ...(brake ? [{ x: guard[0], w: 4, text: '' }] : [])];
  const low = [-H + 0.1, ...xs.slice(1).map(x => x - q), ...(brake ? [xs.at(-1) + q, guard[0], guard[0] + 2.4, H - 0.1] : [H - 0.1])];
  const face = sideOf(S, { open, waist, eaves, low, posts: brake ? [3.4, 4.5, 9.2] : [] }), eye = (X, Y, Z) => (brake && X > 0 && Math.abs(Math.abs(Y) - 2.2) < 1 && Z > 9.65 && Z < 12.85 ? (S > 1 && (Math.abs(Math.abs(Y) - 2.2) > 0.75 || Z < 9.9 || Z > 12.6) ? 'mahog' : 'glass') : null);
  return [
    ...frame(S, 13.6, { len: 1.5 }), ...guards(S, AXLES, { half: 2.9 }), ...shell(S, H, face, eye), ...roof(S, H, 17, xs.map(x => x - q).slice(1)),
    ...xs.flatMap(x => lampTop(S, x, 16.9)), ...(brake ? lampTop(S, guard[0], 16.9) : []), ...(first ? xs.slice(1).flatMap(x => [torpedo(S, x - q, 2.4, 16.35), torpedo(S, x - q, -2.4, 16.35)]).flat() : []),
    ...doorware(S, brake ? [...xs, guard[0] - 0.95] : xs, dw, xs.filter((_, i) => !sign[i].text && !first)), ...footboard(S, -12.9, 12.9, 4.6), ...endware(S, -H, -1), ...endware(S, H, 1),
    ...(S > 1 ? [cylX(0, 3, 0.8, -4, 3.6, 'castI'), ...[-3, 2.6].map(x => cylX(0, 3, 0.9, x - 0.15, x + 0.15, 'soot'))] : []),                                   // the gas holder
    ...(brake ? [
      ...both(s => [P([guard[1] - 1.75, side(s, 4.4, 5.6)[0], 8.6, guard[1] + 1.75, side(s, 4.4, 5.6)[1], 14.2], (X, Y, Z) => s * Y < 5.6 - Math.max(0, Z - 13.6) ** 2 - Math.max(0, 9.6 - Z) * 0.8,
        (X, Y, Z) => (S > 1 && s * Y > 5.35 ? panel(X, Z, guard[1] - 1.5, guard[1] + 1.5, 9.7, 13, 'chocV', 'chocD', 'lineG', S > 2 ? 0.25 : 0.4, 0.5) : Math.abs(X - guard[1]) > 1.5 && s * Y > 4.9 && s * Y < 5.4 && Z > 10 && Z < 12.8 ? 'glass' : 'chocV'))]),       // the lookouts: they see along the train
      box(H, H + 0.7, 1.6, 2.8, 8.2, 9.9, 'verm'), cylX(2.2, 9, 0.5, H + 0.6, H + 0.95, 'sigred')] : []),                 // tail lamp
  ];
}

/** The lantern along a long coach's roof: a glazed raised middle with its own little roof. */
const lantern = (S, L, top, step) => [box(-L, L, -2.15, 2.15, top - 0.6, top + 1.25, (X, Y, Z) => (Math.abs(X) > L - 0.3 ? 'chocV' : Math.abs(Y) > 1.9 && Z > top + 0.1 && Z < top + 1 && !every(X, step, step * 0.3) ? 'glass' : S > 1 && Z < top + 0.1 ? 'chocD' : 'creamV')),
  P([-L - 0.4, -2.75, top + 1.1, L + 0.4, 2.75, top + 1.95], (X, Y, Z) => Z < top + 1.95 - Y * Y * 0.09, (X, Y) => (Math.abs(Y) > 2.5 || Math.abs(X) > L + 0.15 ? 'chocV' : 'roofW'), (X, Y) => [0, Y * 0.18, 1])];

export function longCoach(kind = 'third', S = 4) {
  const first = kind === 'first', text = first ? 'FIRST' : 'THIRD', step = first ? 5.4 : 3.6, n = first ? 6 : 9, xs = span(n, -step * (n - 1) / 2, step), blind = first ? 0.4 : 0, doors = [-17.6, 17.6];
  const open = [...xs.map(x => ({ x, w: first ? 3.5 : 2.35, blind })), ...doors.map(x => ({ x, w: 1.5, door: true }))];
  const pair = first ? [xs[0], xs[5], 0] : [-14.4, -7.2, 0, 7.2, 14.4], waist = [...pair.map(x => ({ x, w: 5, text: x ? text : first ? '8322' : '1941' })), ...(first ? [-8.1, -4.1, 4.1, 8.1].map(x => ({ x, w: 3 })) : [-10.8, -3.6, 3.6, 10.8].map(x => ({ x, w: 2.2 }))), ...doors.map(x => ({ x, w: 2, text: '' }))];
  const eaves = [...xs.map(x => ({ x, w: step - 0.5 })), ...doors.map(x => ({ x, w: 1.9, louvre: true }))];
  const face = sideOf(S, { open, waist, eaves, low: [-19.3, -16.3, ...(first ? span(5, -10.8, 5.4) : span(4, -10.8, 7.2)), 16.3, 19.3] });
  // the ends: a gangway with its black bellows between two boarded parts
  const end = (X, Y, Z) => (Math.abs(Y) < 1.9 && Z < 13.2 ? 'coal' : null), TOP = 16.95;
  return [
    ...frame(S, 19.9, { len: 1.3 }), ...truss(S, 9, 3.6), ...BOGIES.flatMap(x => bogie(S, x)), ...shell(S, LONG, face, end), ...roof(S, LONG, TOP, xs.slice(1).map(x => x - step / 2)), ...lantern(S, LONG - 1.6, TOP, first ? 2.7 : 1.8),
    ...[-1, 1].flatMap(d => [P([Math.min(d * LONG, d * 20.3), -1.9, 5, Math.max(d * LONG, d * 20.3), 1.9, 13.3], (X, Y, Z) => Math.abs(Y) > 1.3 || Z > 12.7 || d * X < 19.9, (X) => (S > 1 && every(X, 0.5, 0.25) ? 'soot' : 'coal'))]),
    ...span(4, -12, 8).flatMap(x => lampTop(S, x, TOP + 1.85)), ...xs.slice(1).filter((_, i) => first || i % 2).flatMap(x => [2.9 + 0.4, -3.3].flatMap(y => torpedo(S, x - step / 2, y, 15.95))),
    ...doorware(S, doors, 1.5), ...doors.flatMap(x => footboard(S, x - 1.5, x + 1.5, false)), ...(S > 1 ? both(s => [cylX(s * 2.2, 2.8, 0.75, -3, 3, 'castI'), ...pipe([[-8, s * 1, 2], [8, s * 1, 2]], 0.15, 'castI')]) : [box(-5, 5, -2.4, 2.4, 2, 3.4, 'castI')]),
    ...both(s => (S > 2 ? pipe([[-LONG + 0.4, s * 3, EAVES + 1.3], [LONG - 0.4, s * 3, EAVES + 1.3]], 0.13, 'roofD') : [])),
  ];
}
export const coachSmall = (kind, ph = 0) => brighter([...coach(kind, 1), ...wheelsSmall(AXLES, ph)]);
export const longCoachSmall = (kind, ph = 0) => brighter([...longCoach(kind, 1), ...wheelsSmall(bogieAxles(BOGIES), ph)]);
