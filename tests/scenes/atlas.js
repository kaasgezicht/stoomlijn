// Atlas scene: the baked sprites must match what the demo renders itself, pixel for
// pixel (allowing rare float differences), load in under a second, and show side by side.
export const query = '?view=gallery&speed=0';

const CASES = [
  ['loco.tank', [0, 4, 8, 12, 16, 20, 24, 28], 'build(loco())', k => k * 2 * Math.PI / 32],
  ['wagon.coach', [0, 4, 8, 12, 16, 20, 24, 28], 'build(coach())', k => k * 2 * Math.PI / 32],
  ['station.ashby', [0], "build(station({len:48,br:'brick',br2:'brickB',band:'stone',clock:true,name:'ASHBY',colM:'col',flower:'flowerR'}))", () => 0],
  ['station.merevale', [3], "build(station({len:40,br:'buff',br2:'buffB',band:'brick',clock:false,name:'MERE VALE',colM:'colR',flower:'flowerY'}))", () => -Math.PI / 2],
];

export async function run(page, { open, shot, expect }) {
  const ms = await page.evaluate(() => window.game.atlasReady.then(() => window.game.atlasMs));
  expect(ms < 1000, `atlas loads in under 1 s (took ${ms.toFixed(0)} ms)`);

  // reference sprites rendered by the demo's own code
  const demo = await open('demo/ashby.html');
  await demo.waitForFunction(() => typeof render === 'function');
  const ref = {};
  for (const [name, ks, expr, th] of CASES) {
    ref[name] = {};
    for (const k of ks) {
      ref[name][k] = await demo.evaluate(([expr, th]) => {
        // eslint-disable-next-line no-eval
        const s = render((0, eval)(expr), th);
        return { w: s.w, h: s.h, ox: s.ox, oy: s.oy, col: Array.from(s.col), dep: Array.from(s.dep, d => (d === -Infinity ? null : d)) };
      }, [expr, th(k)]);
    }
  }
  await demo.close();

  // compare with the atlas frames
  for (const [name, ks] of CASES) for (const k of ks) {
    const a = await page.evaluate(([n, k]) => { const a = window.game.atlas, s = a.models[n][k * (a.phases[n] || 1)]; return { w: s.w, h: s.h, ox: s.ox, oy: s.oy, col: Array.from(s.col) }; }, [name, k]);
    const r = ref[name][k];
    if (a.w !== r.w || a.h !== r.h || a.ox !== r.ox || a.oy !== r.oy) {
      expect(false, `${name}#${k}: size ${a.w}x${a.h}@${a.ox},${a.oy} vs demo ${r.w}x${r.h}@${r.ox},${r.oy}`);
      continue;
    }
    let diff = 0, used = 0;
    for (let i = 0; i < a.col.length; i++) { if (r.col[i] || a.col[i]) used++; if ((a.col[i] >>> 0) !== (r.col[i] >>> 0)) diff++; }
    expect(diff <= used * 0.005, `${name}#${k}: ${diff} of ${used} pixels differ from the demo`);
  }

  // side by side
  await page.evaluate(ref => {
    const out = {};
    for (const [n, byK] of Object.entries(ref)) {
      out[n] = {};
      for (const [k, s] of Object.entries(byK)) out[n][k] = { ...s, col: Uint32Array.from(s.col), dep: Float32Array.from(s.dep, d => (d === null ? -Infinity : d)) };
    }
    window.game.setGalleryRef(out);
  }, ref);
  await page.waitForTimeout(200);
  await shot();
}
