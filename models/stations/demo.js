// The demo's country station: building, platform, canopy, name sign and furniture, as one model.
// Kept as the A2 reference model; step D1 replaces it with modular station tiles.
// Origin: middle of the platform edge line; the track runs along x at y = 0, the building is at -y.
// o: { len, br, br2, band, clock, name, colM, flower }
import { P, box, cylZ, sph, cone, prismX, hash3 } from '../../render/voxel.js';
import { brick, archWindow, chimneyStack, pyramid } from '../kit.js';
import { textWidth, glyphAt } from '../../render/font.js';

export function demoStation(o) {
  const h = o.len / 2, pr = [], y0 = -40, y1 = -18.5, yc = (y0 + y1) / 2, zt = 24;
  // platform: flagstones with a coping edge, brick face
  pr.push(box(-41, 41, -18.6, -5.4, 0, 4, (x, y, z) => z > 3.5
    ? (y > -7.4 ? 'coping' : (((Math.floor((x + 100) / 4) + Math.floor((y + 100) / 3)) & 1) ? 'flag1' : 'flag2')) : o.br2));
  const bk = (u, z) => brick(u, z, o.br, o.br2);
  const xs = o.len > 44 ? [-17, -9.5, 9.5, 17] : [-14, -7.5, 7.5, 14];
  const wall = (x, y, z) => {
    let u, f;
    if (y > y1 - 0.8) { u = x; f = 0; } else if (Math.abs(x) > h - 0.8) { u = y; f = 1; } else return o.br;
    if (z > zt - 1.4) return 'stone';
    if (z >= 18.7 && z <= 19.7) return o.band;
    if (z < 2.2) return 'stone';
    const qz = (Math.floor(z / 2) & 1) ? 2.4 : 1.4;                                   // quoins
    if (f === 0 && Math.abs(x) > h - qz) return 'stone';
    if (f === 1 && (y > y1 - qz || y < y0 + qz)) return 'stone';
    if (f === 0) {
      if (Math.abs(x) <= 3.3) {                                                         // entrance
        if (Math.abs(x) <= 2.3 && z <= 13.5) return 'door';
        if (z > 13.5 && x * x + (z - 13.5) ** 2 <= 5.3) return 'glass';
        if (z <= 13.5 || x * x + (z - 13.5) ** 2 <= 10.5) return 'stone';
      }
      for (const c of xs) { const w = archWindow(u, z, c); if (w) return w; }
    } else { const w = archWindow(u, z, yc); if (w) return w; }
    return bk(u, z);
  };
  pr.push(box(-h, h, y0, y1, 0, zt, wall));
  // gables with a round window, then the slate roof with a ridge and cresting
  pr.push(prismX(-h, h, y0, y1, zt, zt + 11, (x, y, z) => {
    if (Math.abs(x) > h - 0.8) { const d = (y - yc) ** 2 + (z - (zt + 4.6)) ** 2; if (d <= 2.6) return 'glass'; if (d <= 5.6) return 'stone'; }
    return bk(y, z);
  }));
  const rh = 12.2, ry0 = y0 - 1.8, ry1 = y1 + 1.8, rhw = (ry1 - ry0) / 2, top = y => zt + rh * (1 - Math.abs(y - yc) / rhw);
  pr.push(P([-h - 1.6, ry0, zt - 0.2, h + 1.6, ry1, zt + rh], (x, y, z) => { const t = top(y); return z <= t && z > t - 1.5; },
    (x, y, z) => { if (Math.abs(x) > h + 0.7) return 'cream'; if (Math.abs(y - yc) < 1) return 'ridge'; return (Math.floor(Math.abs(y - yc) / 1.5) & 1) ? 'slate' : 'slateB'; }));
  pr.push(P([-h + 2, yc - 0.4, zt + rh - 0.3, h - 2, yc + 0.4, zt + rh + 1.6], (x) => ((x + 100) % 2) < 0.9, 'black'));
  for (const cx of [-(h - 7), h - 7]) pr.push(...chimneyStack(cx, yc, zt, bk));
  if (o.clock) {                                                                        // clock tower with a verdigris spire
    const cz = zt + 9.5;
    pr.push(box(-3.4, 3.4, yc - 3.4, yc + 3.4, zt + 6, cz + 8, (x, y, z) => {
      let u = null; if (y > yc + 2.9) u = x; else if (x > 2.9) u = -(y - yc);
      if (u !== null) { const dz = z - (cz + 4), d = u * u + dz * dz;
        if (d <= 4.4) { if ((Math.abs(u) < 0.45 && dz > 0 && dz < 1.9) || (Math.abs(dz) < 0.45 && u > 0 && u < 1.5)) return 'black'; return 'white'; }
        if (d <= 6.8) return 'brass'; }
      return 'cream';
    }));
    pr.push(pyramid(0, yc, 4.2, cz + 8, cz + 14, 'verdi'));
    pr.push(cylZ(0, yc, 0.35, cz + 14, cz + 19, 'black'), box(-2.3, 2.3, yc - 0.3, yc + 0.3, cz + 17.3, cz + 18, 'black'), sph(0, yc, cz + 14.6, 0.8, 'brass'));
  } else {                                                                              // louvred lantern
    pr.push(box(-2.6, 2.6, yc - 2.6, yc + 2.6, zt + 9, zt + 14.5, (x, y, z) => (Math.floor(z * 1.4) & 1) && Math.abs(x) < 2.2 ? 'black' : 'cream'));
    pr.push(pyramid(0, yc, 3.4, zt + 14.5, zt + 18.5, 'slate'), sph(0, yc, zt + 18.6, 0.8, 'brass'));
  }
  // canopy: narrow, sloping back to the building, with a cream valance
  const ct = y => zt - 0.6 - (y - y1) * 0.3, zv = ct(-12) - 1.2, vd = 2.6;
  pr.push(P([-39, -18.6, zv - 0.2, 39, -12, zt], (x, y, z) => z <= ct(y) && z >= ct(y) - 1.2, (x) => (Math.floor((x + 100) / 1.6) & 1) ? 'canopy' : 'canopyB'));
  pr.push(P([-39, -12.8, zv - vd, 39, -12, zv], (x, y, z) => { const u = ((x + 100) % 2) / 2; return z >= zv - vd + Math.abs(u - 0.5) * 3.4; }, 'cream'));
  for (const sg of [-1, 1]) pr.push(P([sg > 0 ? 38.2 : -39, -18.6, zv - vd, sg > 0 ? 39 : -38.2, -12, zt],
    (x, y, z) => { const u = ((y + 100) % 2) / 2, b = ct(y) - 1.2; return z <= b && z >= b - vd + Math.abs(u - 0.5) * 3.4; }, 'cream'));
  for (const cx of [-30, -15, 15, 30]) {                                                // cast-iron columns and brackets
    pr.push(cylZ(cx, -13.4, 0.65, 4, zv, o.colM), box(cx - 1, cx + 1, -14.4, -12.4, 4, 5, o.colM), box(cx - 1.1, cx + 1.1, -14.5, -12.3, zv - 1.3, zv - 0.4, 'brass'));
    pr.push(P([cx - 4, -13.8, zv - 4, cx + 4, -13, zv], (x, y, z) => { const dx = Math.abs(x - cx); return z >= zv - 3.6 + dx * 0.85 && (dx - 4) ** 2 + (z - zv + 4.2) ** 2 > 7; }, o.colM));
  }
  // name sign hung from the canopy
  const gx = 1.9, gz = 1.5, tw = textWidth(o.name) * gx, bw = tw + 3.6, bh = 5 * gz + 3.2;
  pr.push(P([-bw / 2, -13.2, zv - bh, bw / 2, -12.1, zv], null, (x, y, z) => {
    const lx = x + tw / 2, lz = (zv - 1.6) - z;
    if (lx >= 0 && lx < tw && lz >= 0 && lz < 5 * gz && glyphAt(o.name, Math.floor(lx / gx), Math.floor(lz / gz))) return 'cream';
    if (Math.abs(x) > bw / 2 - 0.7 || z < zv - bh + 0.7 || z > zv - 0.6) return 'cream';
    return 'board';
  }));
  for (const sg of [-1, 1]) pr.push(cylZ(sg * (bw / 2 - 2), -12.6, 0.25, zv - 0.6, zv + 1.4, 'black'));
  // lamps, benches, churns, luggage, flower tubs
  for (const lx of [-38.5, -21, 21, 38.5]) { const ly = -9; pr.push(cylZ(lx, ly, 0.45, 4, 16, 'black'), box(lx - 1.1, lx + 1.1, ly - 1.1, ly + 1.1, 16, 18.6, 'lamp'), cone(lx, ly, 18.6, 20.2, 1.7, 0.2, 'black'), box(lx - 0.7, lx + 0.7, ly - 0.7, ly + 0.7, 15.4, 16, 'black'), cylZ(lx, ly, 0.8, 4, 5.2, 'black')); }
  const bench = (bx, yA, d) => [box(bx - 3.6, bx + 3.6, yA, yA + d, 6.2, 7, 'wood'), box(bx - 3.6, bx + 3.6, yA - 0.7, yA, 7, 10.2, 'wood'),
    box(bx - 3.4, bx - 2.8, yA + 0.2, yA + d - 0.2, 4, 6.2, 'black'), box(bx + 2.8, bx + 3.4, yA + 0.2, yA + d - 0.2, 4, 6.2, 'black')];
  for (const bx of [-28, 8]) pr.push(...bench(bx, -17.6, 2.3));
  for (const bx of [-14, 28]) pr.push(...bench(bx, -12.4, 2.2));
  for (const [x, y] of [[32.6, -12.4], [34.8, -11.6], [33.9, -14.2]]) pr.push(cylZ(x, y, 1.05, 4, 7.3, 'iron'), cylZ(x, y, 0.7, 7.3, 8, 'iron'));
  pr.push(box(-34, -30.6, -12.6, -10, 4, 6.6, 'choc'), box(-33.6, -31, -12.2, -10.4, 6.6, 8.4, 'red'), box(-32.6, -32, -12.7, -9.9, 4, 6.7, 'brass'));
  for (const fx of [-39.5, 39.5 - 2.6]) pr.push(box(fx, fx + 2.6, -17.4, -14.8, 4, 6.3, 'wood'), sph(fx + 1.3, -16.1, 7.2, 1.9, (x, y, z) => hash3(x * 2, y * 2, z * 2) > 0.55 ? o.flower : 'leaf'));
  return pr;
}
