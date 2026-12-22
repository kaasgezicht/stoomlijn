// The grand station (F2c, PLAN §2.2, §2.5, §35): a tall red-brick hall with arched windows, a clock tower
// at its end, an iron and glass train shed over the platforms, subway stairs; and the concourse of any
// terminus. One tile along x per part, as the other station parts (building.js); 16 units per tile.
// The shed is put together from spans (render/stations.js): a rib and its glass per tile, girders and
// columns along the sides, a glazed screen at both ends. The glass (`shed.glass`, `shed.screen`) is
// drawn see-through, so the trains under it stay in view.
import { P, box, cylZ, sph } from '../../render/voxel.js';
import { brick, archWindow, pyramid } from '../kit.js';

const D = 5, H = 24, RIDGE = 7;                      // half depth, wall height and roof rise of the hall
const red = (u, z) => brick(u, z, 'brick', 'brickB');

/** The hall's walls: tall arched windows at the x centres `wins`, stone plinth, sill band, cornice and pilasters at `pil`. */
const wall = (wins, pil) => (X, Y, Z) => {
  if (Z < 1.6 || Z > H - 1.4 || (Z > 4.6 && Z < 5.2)) return 'stone';
  if (Math.abs(Y) > D - 0.6) {
    for (const c of pil) if (Math.abs(X - c) < 0.8) return 'stone';
    for (const c of wins) { const w = archWindow(X, Z, c, 6, 16); if (w) return w; }
  }
  return red(X + Y, Z);
};
const roofMat = (X, Y, Z) => (Z > H + 0.6 + RIDGE - 0.8 ? 'verdi' : (Math.floor(Z * 0.8) & 1) ? 'slate' : 'slateB');
const roof = (x0, x1) => P([x0, -D - 0.7, H + 0.6, x1, D + 0.7, H + 0.6 + RIDGE], (X, Y, Z) => Z - H - 0.6 <= RIDGE * (1 - Math.abs(Y) / (D + 0.7)), roofMat);
const cornice = (x0, x1) => box(x0, x1, -D - 0.5, D + 0.5, H - 0.6, H + 0.8, 'stone');

export const hallBay = () => [box(-8, 8, -D, D, 0, H, wall([-4, 4], [-8, 0, 8])), cornice(-8, 8), roof(-8, 8)];

/** An end with a stepped gable and a round window. dir -1: closed at -x. */
export function hallEnd(dir) {
  const e = 6.4, [x0, x1] = dir < 0 ? [-e, 8] : [-8, e], g = dir * e, [g0, g1] = dir < 0 ? [g - 0.4, g + 1.2] : [g - 1.2, g + 0.4];
  const w = wall([-dir * 1], [g, -dir * 8]);
  return [
    box(x0, x1, -D, D, 0, H, (X, Y, Z) => (Math.abs(X - g) < 0.6 && Z > 5.2 && Z < H - 1.4 ? archWindow(Y, Z, 0, 6, 16) || red(Y, Z) : w(X, Y, Z))), cornice(x0 - (dir < 0 ? 0.4 : 0), x1 + (dir > 0 ? 0.4 : 0)), roof(x0, x1),
    P([g0, -D - 0.8, H, g1, D + 0.8, H + RIDGE + 2.6], (X, Y, Z) => Z - H <= RIDGE + 2.6 - Math.floor(Math.abs(Y) / 1.4) * 1.9, (X, Y, Z) => (Y * Y + (Z - H - 3.6) ** 2 < 2.4 ? 'glass' : Z - H > RIDGE + 1.8 - Math.floor(Math.abs(Y) / 1.4) * 1.9 ? 'stone' : red(Y, Z))),
  ];
}

/** The entrance: a great arch with a fan window over the doors, under a stone-edged gable. */
export function hallDoor() {
  const gh = 8, gz = H + 0.8, front = (X, Y, Z) => {
    if (Math.abs(Y) > D - 0.6) {
      const r = Math.hypot(X, Z - 12);
      if (Z < 9.4 && Math.abs(X) < 5) return Math.abs(X) < 0.4 || Math.abs(Math.abs(X) - 3.2) < 0.4 ? 'stone' : 'door';
      if (Z >= 9.4 && Z < 10.4 && Math.abs(X) < 5) return 'stone';
      if (Z >= 10.4 && (r < 5.2 || (Z < 12 && Math.abs(X) < 5.2))) return Z > 12 && Math.abs((Math.atan2(X, Z - 12) * 6 / Math.PI + 9.5) % 1 - 0.5) < 0.12 ? 'white' : 'glass';
      if ((Z < 12 && Math.abs(X) < 6.6) || r < 6.6) return 'stone';
    }
    return wall([], [-8, 8])(X, Y, Z);
  };
  return [
    box(-8, 8, -D, D, 0, H, front), cornice(-8, 8), roof(-8, 8),
    P([-gh, -D - 1, H, gh, D + 1, gz + 6], (X, Y, Z) => Math.abs(Y) > D - 1 && Z - gz <= 6 * (1 - Math.abs(X) / gh), (X, Y, Z) => (Z - gz > 6 * (1 - Math.abs(X) / gh) - 1.2 || Z < gz ? 'stone' : red(X, Z))),
  ];
}

/** The clock tower: a dial on every side, a belfry with louvres and a green copper spire. */
export function clockTower() {
  const h = 5.6, dial = 40, top = 47;
  const face = (X, Y, Z) => {
    const u = Math.abs(X) > h - 0.6 ? Y : X, a = Math.abs(u);
    if (Z < 1.6 || a > h - 1.2 || [6, 24, 33].some(z => Z > z && Z < z + 0.9)) return 'stone';
    if (Z > 34) { const d = u * u + (Z - dial) ** 2; if (d < 13) return (a < 0.4 && Z > dial && Z < dial + 3) || (Math.abs(Z - dial) < 0.4 && a < 2.2 && (u > 0) === (Math.abs(X) > h - 0.6 ? X < 0 : Y < 0)) || (d > 9.5 && d < 11) ? 'black' : 'white'; if (d < 18) return 'brass'; return 'stone'; }
    if (Z > 25 && Z < 32) return a < 2.6 ? ((Math.floor(Z) & 1) ? 'black' : 'choc') : red(u, Z);
    return a < 1.1 && ((Z > 9 && Z < 14) || (Z > 17 && Z < 22)) ? 'glass' : red(u, Z);
  };
  return [
    box(-h, h, -h, h, 0, top, face), box(-h - 0.7, h + 0.7, -h - 0.7, h + 0.7, top, top + 1.4, 'stone'),
    pyramid(0, 0, h, top + 1.4, top + 15, 'verdi'), cylZ(0, 0, 0.35, top + 14, top + 19, 'black'), sph(0, 0, top + 16, 0.9, 'brass'),
    ...[-1, 1].flatMap(a => [-1, 1].map(b => pyramid(a * (h - 0.6), b * (h - 0.6), 1, top + 1.4, top + 5, 'stone'))),
    // joined to the hall's end wall on both sides, so it can stand at either end
    box(-8, 8, -D + 1, D - 1, 0, H - 2, (X, Y, Z) => (Z > H - 3 || Z < 1.6 ? 'stone' : red(X + Y, Z))),
  ];
}

const SPRING = 23;                                     // where the arches start: clear of the engines' chimneys
const rise = w => 3 + w * 3;
/** Height of the arch at y for a span of w tiles. */
const arch = (y, w) => SPRING + rise(w) * Math.sqrt(Math.max(0, 1 - (y / (w * 8)) ** 2));
/** A tile of the shed over a span w tiles across, its middle at y = 0: the rib at -x, thin purlins, the smoke vent at the crown. */
export const shedRib = w => {
  const h = w * 8, top = SPRING + rise(w);
  return [
    P([-8, -h, SPRING, -7, h, top + 0.5], (X, Y, Z) => { const t = arch(Y, w); return Z <= t + 0.5 && Z > t - 1.2 - 1.6 * Math.abs(Y / h) ** 3; }, 'col'),
    ...[-0.62, 0.62].map(f => box(-8, 8, f * h - 0.3, f * h + 0.3, arch(f * h, w), arch(f * h, w) + 0.6, 'col')),
    box(-8, 8, -1.4, 1.4, top + 1, top + 1.8, 'roof'), box(-8, 8, -1.2, -0.7, top - 0.2, top + 1, 'col'), box(-8, 8, 0.7, 1.2, top - 0.2, top + 1, 'col'),
  ];
};
export const shedGlass = w => [P([-8, -w * 8, SPRING, 8, w * 8, SPRING + rise(w)], (X, Y, Z) => { const t = arch(Y, w); return Z <= t && Z > t - 1.4; }, 'pane')];
/** The screen closing an end: glass in the arch above the trains; its bars. */
export const shedScreen = w => [P([-8, -w * 8, SPRING - 1.4, -7, w * 8, SPRING + rise(w)], (X, Y, Z) => Z <= arch(Y, w), 'pane')];
export const shedBars = w => {
  const h = w * 8;
  return [P([-8, -h, SPRING - 1.6, -7, h, SPRING + rise(w) + 0.8], (X, Y, Z) => { const t = arch(Y, w); return Z <= t + 0.8 && (Z > t - 1.2 || Z < SPRING - 0.4 || Math.abs(((Y + 400) % 4) - 2) < 0.35); }, (X, Y, Z) => (Z > arch(Y, w) - 0.2 ? 'cream' : 'col'))];
};
/** The gutter girder between two spans or along an outer side, with or without its column. */
export const shedGirder = column => [
  box(-8, 8, -1, 1, SPRING - 2.6, SPRING + 0.4, 'col'),
  ...(column ? [cylZ(-7.5, 0, 0.7, -1.5, SPRING - 1.4, 'col'), box(-8, -6.4, -1, 1, 3.4, 4.6, 'brass'),
    P([-8, -0.4, SPRING - 5, -3.4, 0.4, SPRING - 1.4], (X, Y, Z) => Math.abs((X + 7.5) - (Z - SPRING + 5)) < 0.7, 'col')] : []),
];

/** Stairs down to the subway in a platform tile: a dark opening with steps inside iron railings; y0..y1 across. */
export function subway(y0, y1) {
  const ym = (y0 + y1) / 2, rail = (a, b, c, d) => P([a, c, 3.4, b, d, 6.6], (X, Y, Z) => Z > 6 || (Math.floor((X + Y + 100)) % 2 === 0), 'col');
  return [
    box(-6, 6, y0, y1, 3.2, 3.6, X => (X < -4 ? 'stone' : Math.floor(X + 100) % 2 ? 'iron' : 'black')),
    rail(-6, 6, y0 - 0.5, y0), rail(-6, 6, y1, y1 + 0.5), rail(5.4, 6.4, y0, y1), box(-6.4, -5.6, y1 - 0.4, y1 + 0.5, 3.4, 7.4, 'col'), box(-6.4, -5.6, y0 - 0.5, y0 + 0.4, 3.4, 7.4, 'col'),
    cylZ(6, ym, 0.35, 3.4, 11, 'black'), box(5.6, 6.4, ym - 2, ym + 2, 9.4, 11.6, 'board'),
  ];
}

/** A concourse tile at platform height: flagstones; kind '' | 'seat' (bench and luggage) | 'kiosk' (a bookstall). */
export function concourse(kind = '') {
  return [
    box(-8, 8, -8, 8, -1, 3.4, (X, Y, Z) => (Z > 2.9 ? (((Math.floor((X + 100) / 4) + Math.floor((Y + 100) / 4)) & 1) ? 'flag1' : 'flag2') : 'stone')),
    ...(kind === 'seat' ? [box(-1, 6, 3, 4.6, 4.8, 5.4, 'wood'), box(-1, 6, 4.4, 4.8, 5.4, 7.6, 'wood'), box(-0.6, 0, 3.2, 4.4, 3.4, 4.8, 'black'), box(5, 5.6, 3.2, 4.4, 3.4, 4.8, 'black'), box(-6, -3.4, 2.6, 4.6, 3.4, 5.4, 'choc'), box(-5.6, -3.8, 2.8, 4.4, 5.4, 6.8, 'red')] : []),
    ...(kind === 'kiosk' ? [box(-5, 5, 0.5, 5.5, 3.4, 10.4, (X, Y, Z) => (Z > 6.4 && Z < 9.4 && Math.abs(X) < 4.2 && (Y < 1.1 || Y > 4.9) ? (Math.floor(X + Z + 100) % 3 ? 'cream' : 'red') : 'green')), box(-5.8, 5.8, -0.6, 6.4, 10.4, 11.4, X => (Math.floor((X + 100) / 1.6) % 2 ? 'white' : 'red'))] : []),
  ];
}
/** Brickwork under a building or concourse whose platform lies up to 3 quarter levels above its ground. */
export const plinth = () => [box(-8, 8, -5.4, 5.4, -7, 0, (X, Y, Z) => (Z > -0.8 ? 'stone' : red(X + Y, Z)))];
/** The same under a whole tile. */
export const plinthWide = () => [box(-8, 8, -8, 8, -8, -1, (X, Y, Z) => red(X + Y, Z))];
