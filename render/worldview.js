// Draws the world for the camera: terrain chunks composited with depth into a frame
// in "level pixels", then shown crisply at the zoom's scale. The map view replaces
// it when zoomed all the way out.
import { Frame } from './frame.js';
import { Camera } from './camera.js';
import { ChunkCache } from './chunks.js';
import { MapView } from './mapview.js';
import { WATER_LUTS, waterFrame } from './water.js';
import { Animals } from './animals.js';

const ANIMAL_FPS = 10;     // animals move in steps of 1/10 s (pixel art; also caps redraws)

const SKY = 0xff5a4a3a;   // dark blue-grey behind the map (ABGR)
const XRAY = 0xffa8eaff;  // outline of things hidden behind the land (ABGR: warm light yellow)

export class WorldView {
  constructor(map, screen) {
    this.map = map; this.screen = screen;
    this.cam = new Camera(map, screen.W, screen.H);
    this.chunks = new ChunkCache(map);
    this.mapView = new MapView(map, screen.W, screen.H);
    this.frames = new Map();          // "w x h" -> { frame, canvas }
    this.dirty = true;
    this.last = { visible: 0, missing: 0 };
    // things drawn over the land each frame: { spr, X, Y, Z (world units), xray: bool }.
    // A stand-in for trains and other moving things until they arrive (C and D steps).
    this.sprites = [];
    this.ghost = null;                // a build plan drawn as track: { spr (origin at world 0,0,0), xray (ABGR) }
    this.level = 0;                   // the zoom level of the last frame (0 = full-size pixels)
    this.animals = new Animals(map);
    this.clock = () => performance.now() / 1000;     // animal time in seconds (scenes may fix it)
    this.waterClock = () => performance.now();       // water ripple time in ms (scenes may fix it)
    this.chunks.onArrive = () => { this.dirty = true; };
    map.onChange(() => { this.dirty = true; this.mapView.canvas = null; });
    this.offResize = screen.onResize((W, H) => { this.cam.resize(W, H); this.mapView.resize(W, H); this.frames.clear(); this.dirty = true; });
  }

  frameFor(w, h) {
    const key = `${w}x${h}`;
    let f = this.frames.get(key);
    if (!f) { f = { frame: new Frame(w, h), canvas: new OffscreenCanvas(w, h) }; this.frames.set(key, f); }
    return f;
  }

  draw() {
    const { ctx, W, H } = this.screen, cam = this.cam;
    if (cam.isMap) {                   // no chunks needed: drop pending requests
      this.chunks.queue.clear(); this.last = { visible: 0, missing: 0 };
      this.mapView.draw(ctx, cam); cam.moved = false; this.dirty = true; return;
    }
    const r = cam.frameRect(), f = this.frameFor(r.fw, r.fh);
    this.level = r.level;
    const wf = waterFrame(this.waterClock()), t = this.clock(), af = Math.floor(t * ANIMAL_FPS);
    if (this.dirty || cam.moved || this.last.missing || this.sprites.length || (this.last.water && wf !== this.waterF) || (this.last.animals && af !== this.animalF)) {
      f.frame.clear(SKY);
      this.waterF = wf;
      this.last = this.chunks.compose(f.frame, r.ox, r.oy, r.level, WATER_LUTS[wf]);
      this.animalF = af;
      this.last.animals = r.level === 0 ? this.animals.draw(f.frame, r.ox, r.oy, af / ANIMAL_FPS) : 0;
      if (r.level === 0 && this.ghost) f.frame.comp(this.ghost.spr, -r.ox, -r.oy, 0, this.ghost.xray);
      if (r.level === 0) for (const s of this.sprites) {      // sprites have full-size pixels only
        f.frame.comp(s.spr, s.X - s.Y - r.ox, (s.X + s.Y) / 2 - s.Z - r.oy, s.X + s.Y + s.Z, s.xray ? XRAY : null);
      }
      this.dirty = false; cam.moved = false;
      f.canvas.getContext('2d').putImageData(f.frame.img, 0, 0);
    }
    ctx.imageSmoothingEnabled = false;
    const [sx, sy, sw, sh] = r.src;                       // exact at rest, scaled while zooming
    ctx.drawImage(f.canvas, sx, sy, sw, sh, 0, 0, W, H);
  }

  /** Show a ghost (or null); redraws only when it changes. */
  setGhost(g) { if (g !== this.ghost) { this.ghost = g; this.dirty = true; } }

  dispose() { this.chunks.dispose(); this.offResize?.(); this.frames.clear(); }

  /** Map view click: jump there at 1x. */
  mapClick(px, py) {
    const [tx, ty] = this.mapView.toTile(px, py);
    this.cam.lookAtTile(tx, ty, 1);
  }

  info() {
    const c = this.cam;
    return { zoom: c.z.name, cam: [Math.round(c.x), Math.round(c.y)], ...this.last, ...this.chunks.info() };
  }
}
