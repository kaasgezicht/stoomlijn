// Stations and depots on the screen (PLAN §76): their parts stand still, so at 2x and 4x the world view keeps them with the
// land in its still picture. Each part is drawn as fine as there is a sprite of it: at 4x its own, else that for 2x, else
// the 1x one enlarged (made at once, render/atlas.js). First the platforms, then every shadow, then what stands on them.
import { inShade } from './light.js';
import { rowsOf } from './buildings.js';
import { white, snowNow } from './snow.js';
import { FLOOR } from '../models/stations/base.js';

const LOW = [-9, 2], TALL = [-12, 5];          // how far below and above its floor the ground a part throws its shadow on may lie

/** A part as the world view takes it: { part: true, S (pixels a unit of its sprite), spr, ground, ... }. vis: the zoom. */
export function stationPart(atlas, o, vis) {
  const under = o.low || o.glass ? 0 : snowNow();      // (platforms are swept)
  const S = vis > 2 ? 4 : vis > 1 ? 2 : 1, m = S > 1 ? atlas.close.part(o.name, o.th, S) : null;
  if (m) return { ...o, part: true, S: m.S, spr: white(m.spr, under), ground: m.ground, m };
  const spr = atlas.sprite(o.name, o.th); return { ...o, part: true, S: 1, spr: white(spr, under), ground: spr.ground, m: spr };
}

/** What the still picture shows of them, as a number: it changes when a part comes, goes or gets finer. */
export function signature(parts) {
  let h = 0; for (const p of parts) if (p.part && !p.glass) { h = (Math.imul(h, 31) + p.S * 7 + p.X * 131 + p.Y * 8209 + p.Z * 17 + p.spr.w * 3 + p.spr.h * 65537) | 0; for (let i = p.name.length - 1; i > 7; i -= 2) h = (Math.imul(h, 33) + p.name.charCodeAt(i)) | 0; }
  return h;
}

/** Draw all but their glass into a frame of S pixels a unit, its origin at world pixel (ox, oy); mask: a byte a pixel for the shadows. */
export function drawParts(frame, parts, S, ox, oy, mask) {
  const all = parts.filter(p => p.part && !p.glass).map(p => ({ p, x: Math.round((p.X - p.Y - ox) * S), y: Math.round(((p.X + p.Y) / 2 - p.Z - oy) * S), d: p.X + p.Y + p.Z, u: S / p.S }));
  if (!all.length) return;
  const lay = ({ p, x, y, d, u }) => { const s = p.spr; if (x + (s.ox + s.w) * u <= 0 || y + (s.oy + s.h) * u <= 0 || x + s.ox * u >= frame.W || y + s.oy * u >= frame.H) return; if (u > 1) frame.compUp(s, x, y, d, u); else frame.lay(s, p.m.rows ||= rowsOf(s), x, y, d); };
  for (const q of all) if (q.p.low) lay(q);
  for (const { p, x, y, u } of all) if (p.ground?.w) frame.shadow(p.ground, x, y, p.Z + (p.name.endsWith('oof') ? FLOOR : 0), S, oy, inShade, mask, u, p.low ? LOW : TALL);
  for (const q of all.filter(q => !q.p.low).sort((a, b) => b.d - a.d)) lay(q);      // the nearest first: what they hide is not drawn
}
