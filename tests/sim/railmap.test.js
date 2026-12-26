// The railway on the map view (Q2, PLAN §113): its lines follow the track, tunnels apart, with few points; made again only when the view or
// the track changes; plates never lie over a village's mark; a tap finds the station where its plate stands.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flatWorld, bigNetwork } from './layouts.js';
import { layPath } from '../../sim/track/lay.js';
import { MID, PIECES } from '../../sim/track/bits.js';
import { linesOf, aside, RailMap, middle } from '../../render/railmap.js';
import { toScreen } from '../../render/ghost.js';
import { Camera } from '../../render/camera.js';

/** A canvas that only counts. */
class Canvas { constructor(w, h) { this.width = w; this.height = h; this.ctx = pen(); } getContext() { return this.ctx; } }
const pen = () => ({ n: 0, rects: [], fillRect(...r) { this.n++; this.rects.push([this.fillStyle, ...r]); }, clearRect() { this.rects.length = 0; }, drawImage() { this.pics = (this.pics || 0) + 1; }, save() {}, restore() {}, setTransform() {} });
globalThis.OffscreenCanvas ||= Canvas;
const away = (p, a, b) => { const d = b.map((v, k) => v - a[k]), l = d.reduce((n, v) => n + v * v, 0) || 1, f = Math.max(0, Math.min(1, p.reduce((n, v, k) => n + (v - a[k]) * d[k], 0) / l)); return Math.hypot(...p.map((v, k) => v - a[k] - f * d[k])); };

test('the lines pass every joint of the track, with few points, on a large network', () => {
  const w = flatWorld('map', 256, 256); bigNetwork(w, 'lines', { W: 250, H: 250 }); let tiles = 0, pts = 0;
  for (const e of w.graph.edges.values()) {
    const ls = linesOf(w.track, e); tiles += e.pieces.length; pts += ls.reduce((n, l) => n + l.pts.length, 0); assert.equal(ls.length, 1); assert.equal(ls[0].tunnel, false);
    const L = ls[0].pts; for (const [x, y, p] of e.pieces) for (const s of PIECES[p].sides) {
      const at = [(x + MID[s][0]) * 16, (y + MID[s][1]) * 16, w.track.sideZ(x, y, s, 0) * 2 + 3]; assert.ok(L.some((q, i) => i && away(at, L[i - 1], q) < 6), `${x},${y} is on its line`);
    }
  }
  assert.ok(tiles > 2000 && pts < tiles / 3, `${pts} points for ${tiles} tiles`);
  w.map.sites = { villages: [], industries: [] }; const cam = new Camera(w.map, 1280, 800), m = new RailMap(); cam.toMap(); cam.snap(); m.draw(pen(), w, cam); const n = m.canvas.getContext('2d').rects.length; assert.ok(n < tiles, `${n} strokes for ${tiles} tiles, on a big screen`);
});

test('a tunnel is a run of its own, a bridge is not', () => {
  for (const [kind, type] of [['tunnel', 'tunnel'], ['bridge', 'trestle']]) {
    const w = flatWorld('span', 96, 96); layPath(w.track, { x: 10, y: 40, side: 2, h: 0, z: 16 }, '10S'); w.track.addSpan({ kind, type, x: 20, y: 40, side: 2, h: 0, z: 16, g: 0, n: 8 }); layPath(w.track, { x: 28, y: 40, side: 2, h: 0, z: 16 }, '10S');
    const ls = [...w.graph.edges.values()].flatMap(e => linesOf(w.track, e)), under = ls.filter(l => l.tunnel); assert.equal(under.length, kind === 'tunnel' ? 1 : 0);
    if (under.length) assert.deepEqual([under[0].pts[0][0], under[0].pts.at(-1)[0]].sort((a, b) => a - b), [320, 448]);
  }
});

test('up to date at once, and nothing made twice', () => {
  const w = flatWorld('new', 128, 128), cam = new Camera(w.map, 400, 700); w.map.sites = { villages: [{ x: 28, y: 36, w: 8, h: 8, name: 'A', level: 0 }], industries: [] };
  layPath(w.track, { x: 10, y: 40, side: 2, h: 0, z: 16 }, '60S'); cam.toMap(); cam.snap(); const m = new RailMap(), ctx = pen(), draw = () => { ctx.rects.length = 0; m.draw(ctx, w, cam); };
  draw(); draw(); assert.equal(m.times, 1, 'a view at rest'); const n = m.canvas.getContext('2d').rects.length;
  layPath(w.track, { x: 10, y: 60, side: 2, h: 0, z: 16 }, '60S'); draw(); assert.equal(m.times, 2); assert.ok(m.canvas.getContext('2d').rects.length > n * 1.5, 'new track is there');
  for (let x = 10; x < 70; x++) w.track.remove(x, 60, 0); draw(); assert.equal(m.canvas.getContext('2d').rects.length, n, 'and gone again');
  cam.x += 10; draw(); assert.equal(m.times, 4, 'another view');
  // the station lies right by the village: its plate stands beside the mark, and a tap there finds it
  const s = w.stations.add(30, 40, 4); assert.ok(s.id, s.why); draw(); const [b] = m.spots, v = toScreen(cam, 32 * 16, 40 * 16, w.map.corner(32, 40) * 8), own = toScreen(cam, ...middle(w, w.stations.list.get(s.id)));
  assert.ok(Math.hypot(b.x - own[0], b.y - own[1]) < 24 && (Math.abs(b.x - v[0]) >= b.w + 4 || Math.abs(b.y - v[1]) >= b.h + 4), 'beside it, close by'); assert.equal(m.stationAt(b.x + 5, b.y - 5), s.id); assert.equal(m.stationAt(b.x + 60, b.y), null);
  m.drop(); assert.equal(m.canvas, null);
});

test('a plate moves off a mark the shortest way, and stays when it is free', () => {
  for (const [x, y, to] of [[2, 1, [2, 9]], [9, 1, [12, 1]], [-9, 0, [-12, 0]], [0, -4, [0, -9]], [30, 0, [30, 0]]]) { const b = { x, y, w: 7, h: 4 }; aside(b, { x: 0, y: 0, w: 5, h: 5 }); assert.deepEqual([b.x, b.y], to); }
});
