// The outline of every model at every size (PLAN §87): 4, 2, 1, 1/2 and 1/4 pixels a world unit, in world units from its foot.
//   node tools/sizes.js [name part] [--all]   the largest differences, by kind (--all: every model)
//   PART=1/4: only the first quarter, to run four side by side
import { fileURLToPath } from 'node:url';
globalThis.ImageData ??= class { constructor(w, h) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4); } };
const { phasesOf } = await import('../render/lodmake.js');
const { smaller } = await import('../render/lod.js');
const { PALETTE } = await import('../models/palette.js');
const { MODELS } = await import('../models/index.js');
const { DETAILED } = await import('../models/detailed.js');
const { MACHINES } = await import('../models/machines.js');
const { makeSprite, darkOf, siteName } = await import('../render/finemake.js');
const { drawJib, jibSprite } = await import('../render/jib.js');
const { REST } = await import('../models/locos/cranetank.js');
const { drawLive } = await import('../render/live.js');
const { Frame } = await import('../render/frame.js');
const { LOOKS } = await import('../models/scenery/looks.js');
const { KINDS } = await import('../render/objects.js');
const { RECIPES } = await import('../models/sites/index.js');

export const SIZES = [4, 2, 1, 0.5, 0.25];
const WIDE = 260, HIGH = 240, FOOT = 170;                    // world units of the frame it is drawn in; its origin
/** Bounds [left, top, right, bottom] of what is drawn in a frame of S pixels a unit. */
export function boundsOf(f, S) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const { W, H, FD } = f;
  for (let k = 0; k < W * H; k++) if (FD[k] > -Infinity) { const x = k % W, y = (k / W) | 0; if (x < x0) x0 = x; if (x + 1 > x1) x1 = x + 1; if (y < y0) y0 = y; if (y + 1 > y1) y1 = y + 1; }
  return [x0 / S - WIDE / 2, y0 / S - FOOT, x1 / S - WIDE / 2, y1 / S - FOOT];
}
/** A frame with one model in it as the game shows it at S pixels a unit; its 1x sprite: one(). */
export function shown(S, one, fine, lod = false) {
  const f = new Frame(WIDE * S, HIGH * S); f.clear(0);
  if (S > 1) fine(f, S, WIDE / 2 * S, FOOT * S); else if (S === 1) f.comp(one(), WIDE / 2, FOOT, 0); else if (lod) f.comp(smaller(one(), 1 / S), WIDE / 2 * S, FOOT * S, 0); else f.compScaled(one(), WIDE / 2, FOOT, 0, 1 / S, 0, 0);
  return f;
}
const TURN = 2 * Math.PI;
/** All there is: [{ name, kind, th, one, fine }]. */
export function* everything(headings = [0, 8, 20], stock = true) {
  if (stock) for (const name of Object.keys(DETAILED)) for (const k of headings) {
    const th = k / 64 * TURN, [base, no] = name.split('#'), M = MODELS[base];
    yield { name, kind: base.split('.')[0], th, one: () => phasesOf(base, M, th)[no || 0], lod: true,
      fine: (f, S, x, y) => { const m = makeSprite(name, k * (S / 2), S); f.comp(m.spr, x, y, 0); drawLive(f, DETAILED[name].gear(0), m.th, x, y, 0, S, PALETTE, darkOf(m.shade)); } };
    // the crane on an engine, at rest and stretched to the side
    if (DETAILED[name].jib) for (const [say, pose] of [['rest', REST], ['out', { turn: 1, out: 1, down: 1, wound: 0 }]]) yield { name: `${name} jib ${say}`, kind: 'jib', th, lod: true, one: () => jibSprite(name, pose, th), fine: (f, S, x, y) => drawJib(f, name, pose, th, x, y, 0, S) };
  }
  const plain = (name, kind, k) => ({ name, kind, th: k, one: () => makeSprite(name, k, 1).spr, fine: (f, S, x, y) => f.comp(makeSprite(name, k, S).spr, x, y, 0) });
  for (const [n, d] of Object.entries(MACHINES)) for (const k of headings.length > 1 ? [0, 1] : [0]) yield plain(d.phases > 1 ? `${n}#0` : n, 'machine', k);
  for (const n of ['depot.shed', 'depot.engines']) for (const k of headings.length > 1 ? [0, 1] : [0]) yield plain(n, 'depot', k);
  for (const k of Object.keys(KINDS)) if (RECIPES[k]) for (const r of headings.length > 1 ? [0, 1] : [0]) yield plain(siteName(k, 0, 0), 'building', r);
  for (let i = 0; i < LOOKS.length; i += 3) yield plain(`~${i}`, 'tree', 0);
}
/** How far a model's outline at each size lies off that at 4x, less what one pixel's edge can make: { size: most }. */
export const offBy = (q, sizes = SIZES) => { const b = sizes.map(S => boundsOf(shown(S, q.one, q.fine, q.lod), S)); return { b, off: b.map(v => Math.max(...v.map((x, i) => Math.abs(x - b[0][i])))) }; };

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const want = process.argv[2]?.startsWith('--') ? '' : process.argv[2] || '', all = process.argv.includes('--all'), rows = {}, kinds = {};
  const [part, of] = (process.env.PART || '1/1').split('/').map(Number); let at = 0;
  for (const q of everything()) { if (!q.name.includes(want) || at++ % of !== part - 1) continue; try { const { off } = offBy(q); const r = rows[q.name] ||= off.map(() => 0); off.forEach((v, i) => { r[i] = Math.max(r[i], v); }); (kinds[q.name] = q.kind); } catch (e) { console.log(q.name, e.message); } }
  const list = Object.entries(rows).sort((a, b) => b[1][2] - a[1][2] || b[1][1] - a[1][1]); console.log(`${list.length} models; off at 2x, 1x, 1/2, 1/4 (world units, against 4x)`);
  for (const [n, r] of all ? list : list.slice(0, 40)) console.log(n.padEnd(26), kinds[n].padEnd(9), r.slice(1).map(v => v.toFixed(2).padStart(6)).join(' '));
}
