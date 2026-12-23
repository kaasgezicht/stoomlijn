// Gallery view (?view=gallery): every atlas model on a plain ground, for check
// pictures. Tests can pass reference sprites (from the demo) to show side by side.
const BG = 0xff4f8a52;   // grass green (ABGR)

const cells = [];
function layout() {
  cells.length = 0;
  // row 1: stations, atlas and reference next to each other
  [['station.ashby', 0, 'atlas'], ['station.ashby', 0, 'demo'], ['station.merevale', 3, 'atlas'], ['station.merevale', 3, 'demo']]
    .forEach(([name, k, src], i) => cells.push({ name, k, src, x: 85 + i * 157, y: 78 }));
  // rows 2-5: loco and coach at 8 headings, atlas row then reference row
  [['loco.tank', 4], ['coach.demo', 1]].forEach(([name, step], r) => ['atlas', 'demo'].forEach((src, s) => {
    for (let i = 0; i < 8; i++) cells.push({ name, k: i * step, src, x: 62 + i * 76, y: 170 + (r * 2 + s) * 47 });
  }));
}

/** ref: optional { [name]: { [k]: sprite } } with reference sprites; missing ones are skipped. */
export function drawGallery(ctx, frame, atlas, ref = null) {
  if (!cells.length) layout();
  frame.clear(BG);
  for (const c of cells) {
    const spr = c.src === 'atlas' ? atlas.models[c.name][c.k * (atlas.phases[c.name] || 1)] : ref?.[c.name]?.[c.k];
    if (!spr) continue;
    frame.comp(spr, c.x - (spr.ox + spr.w / 2), c.y - (spr.oy + spr.h / 2), 0);
  }
  frame.present(ctx);
  ctx.font = '8px monospace';
  ctx.fillStyle = '#f1ead8';
  for (const c of cells) if (c.name.startsWith('station')) ctx.fillText(c.src, c.x - 12, 128);
  ctx.fillText('atlas', 2, 168); ctx.fillText('demo', 2, 215); ctx.fillText('atlas', 2, 262); ctx.fillText('demo', 2, 309);
}
