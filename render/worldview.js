// Draws the world for the camera: terrain chunks composited with depth into a frame
// in "level pixels", then shown crisply at the zoom's scale. Below 1/4 the map view
// shows under it and the frame fades out, so zooming out to the whole map is one glide.
import { Frame, doubled } from './frame.js';
import { Camera } from './camera.js';
import { ChunkCache } from './chunks.js';
import { MapView } from './mapview.js';
import { pick } from './ghost.js';
import { WATER_LUTS, waterFrame } from './water.js';
import { Animals } from './animals.js';
import { Light } from './light.js';

const ANIMAL_FPS = 10;     // animals move in steps of 1/10 s (pixel art; also caps redraws)

const SKY = 0xff5a4a3a;   // dark blue-grey behind the map (ABGR)
const XRAY = 0xffa8eaff;  // outline of things hidden behind the land (ABGR: warm light yellow)

export class WorldView {
  constructor(map, screen) {
    this.map = map; this.screen = screen;
    this.cam = new Camera(map, screen.W, screen.H);
    this.chunks = new ChunkCache(map);
    this.mapView = new MapView(map);
    this.frames = new Map();          // "w x h" -> { frame, canvas }
    this.light = new Light([XRAY]);
    this.hour = null;                 // the hour of the day (0..24) the world is lit for; null: always day
    this.dirty = true;
    this.last = { visible: 0, missing: 0 };
    // things drawn over the land each frame: { spr, X, Y, Z (world units), xray: bool }.
    // A stand-in for trains and other moving things until they arrive (C and D steps).
    this.sprites = [];
    this.extra = [];                      // stations, depots and trains (render/trains.js), set every frame
    this.ghost = null;                // a build plan drawn as track: { spr (origin at world 0,0,0), xray (ABGR) }
    this.level = 0;                   // the zoom level of the last frame (0 = full-size pixels)
    this.animals = new Animals(map);
    this.clock = () => performance.now() / 1000;     // animal time in seconds (scenes may fix it)
    this.waterClock = () => performance.now();       // water ripple time in ms (scenes may fix it)
    this.chunks.onArrive = () => { this.dirty = true; };
    this.shown = null;                // the frame as shown: { out, m (pixels a frame pixel) }
    map.onChange(() => { this.dirty = true; this.mapView.canvas = null; });
    this.offResize = screen.onResize((W, H) => { this.cam.resize(W, H); this.frames.clear(); this.shown = null; this.dirty = true; });
  }

  frameFor(w, h) {
    const key = `${w}x${h}`;
    let f = this.frames.get(key);
    if (!f) { f = { frame: new Frame(w, h), canvas: new OffscreenCanvas(w, h) }; this.frames.set(key, f); }
    return f;
  }

  draw() {
    const { ctx, W, H } = this.screen, cam = this.cam;
    const alpha = cam.frameAlpha;
    if (alpha <= 0 || (cam.isMap && !cam.zooming)) {   // only the map: no chunks needed, drop pending requests
      this.chunks.queue.clear(); this.last = { visible: 0, missing: 0 };
      this.mapView.draw(ctx, cam); cam.moved = false; this.dirty = true; return;
    }
    if (alpha < 1) this.mapView.draw(ctx, cam);         // fading: the map shows through and where chunks are missing
    const r = cam.frameRect(), f = this.frameFor(r.fw, r.fh);
    this.level = r.level;
    const wf = waterFrame(this.waterClock()), t = this.clock(), af = Math.floor(t * ANIMAL_FPS), lit = Light.stepOf(this.hour);
    if (this.dirty || !this.shown || lit !== this.lit || cam.moved || this.last.missing || this.sprites.length || this.extra.length || (this.last.water && wf !== this.waterF) || (this.last.animals && af !== this.animalF)) {
      f.frame.clear(alpha < 1 ? 0 : SKY);
      this.waterF = wf; this.lit = lit;
      this.last = this.chunks.compose(f.frame, r.ox, r.oy, r.level, WATER_LUTS[wf]);
      this.animalF = af;
      this.last.animals = r.level === 0 ? this.animals.draw(f.frame, r.ox, r.oy, af / ANIMAL_FPS) : 0;
      const ghost = () => {                               // a build plan: full size, or shrunk like the trains
        if (r.level === 0) f.frame.comp(this.ghost.spr, -r.ox, -r.oy, 0, this.ghost.xray);
        else f.frame.compScaled(this.ghost.spr, 0, 0, 0, 1 << r.level, r.ox, r.oy, this.ghost.xray);
      };
      if (this.ghost && lit < 0) ghost();
      const fine = r.scale === 2 && this.extra.some(s => s.fine);      // 2x: such sprites have a pixel for every pixel of the screen (PLAN §59)
      if (r.level === 0) for (const s of this.sprites.concat(this.extra)) {
        if (s.glass || (fine && s.fine)) continue;
        f.frame.comp(s.spr, s.X - s.Y - r.ox, (s.X + s.Y) / 2 - s.Z - r.oy, s.X + s.Y + s.Z, s.xray ? XRAY : null);
      } else for (const s of this.extra) {                // zoomed out: shrunk into level pixels (trains down to 1/4)
        if (!s.glass) f.frame.compScaled(s.spr, s.X - s.Y, (s.X + s.Y) / 2 - s.Z, s.X + s.Y + s.Z, 1 << r.level, r.ox, r.oy);
      }
      const m = fine ? 2 : 1, out = fine ? this.frameFor(r.fw * 2, r.fh * 2) : f, ox = r.ox * m, oy = r.oy * m, own = s => (fine ? doubled(s) : s);
      if (fine) {
        out.frame.double(f.frame);
        for (const s of this.extra) if (s.fine) out.frame.comp(s.fine, (s.X - s.Y) * 2 - ox, s.X + s.Y - s.Z * 2 - oy, s.X + s.Y + s.Z);
      }
      for (const s of this.extra) if (s.glass) {          // glass last: it tints what is behind it
        const x = s.X - s.Y, y = (s.X + s.Y) / 2 - s.Z, d = s.X + s.Y + s.Z;
        if (r.level === 0) out.frame.tint(own(s.spr), Math.round(x - r.ox) * m, Math.round(y - r.oy) * m, d, s.glass); else out.frame.tint(s.spr, x, y, d, s.glass, 1 << r.level, r.ox, r.oy);
      }
      this.light.grade(out.frame, lit, ox, oy, fine ? -1 : r.level);
      if (this.ghost && lit >= 0) { if (fine) out.frame.comp(doubled(this.ghost.spr), -ox, -oy, 0, this.ghost.xray); else ghost(); }                // after dark a plan is as bright as by day
      this.shown = { out, m };
      this.dirty = false; cam.moved = false;
      out.canvas.getContext('2d').putImageData(out.frame.img, 0, 0);
    }
    ctx.imageSmoothingEnabled = false;
    const { out, m } = this.shown, [sx, sy, sw, sh] = r.src.map(v => v * m);      // exact at rest, scaled while zooming
    ctx.globalAlpha = alpha;
    ctx.drawImage(out.canvas, sx, sy, sw, sh, 0, 0, W, H);
    ctx.globalAlpha = 1;
  }

  /** Show a ghost (or null); redraws only when it changes. */
  setGhost(g) { if (g !== this.ghost) { this.ghost = g; this.dirty = true; } }

  dispose() { this.chunks.dispose(); this.offResize?.(); this.frames.clear(); }

  /** Map view click: glide in to 1x, the clicked place ending in the middle. */
  mapClick(px, py) {
    const hit = pick(this.map, this.cam, px, py), [tx, ty] = hit ? [hit.X / 16, hit.Y / 16] : this.mapView.toTile(this.cam, px, py), X = tx * 16, Y = ty * 16;
    this.cam.fly(1, X - Y, (X + Y) / 2);
  }

  info() {
    const c = this.cam;
    return { zoom: c.z.name, cam: [Math.round(c.x), Math.round(c.y)], ...this.last, ...this.chunks.info() };
  }
}
