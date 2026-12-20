// Draws the world for the camera: terrain chunks composited with depth into a frame
// in "level pixels", then shown crisply at the zoom's scale. The map view replaces
// it when zoomed all the way out.
import { Frame } from './frame.js';
import { Camera } from './camera.js';
import { ChunkCache } from './chunks.js';
import { MapView } from './mapview.js';

const SKY = 0xff5a4a3a;   // dark blue-grey behind the map (ABGR)

export class WorldView {
  constructor(map, screen) {
    this.map = map; this.screen = screen;
    this.cam = new Camera(map, screen.W, screen.H);
    this.chunks = new ChunkCache(map);
    this.mapView = new MapView(map, screen.W, screen.H);
    this.frames = new Map();          // "w x h" -> { frame, canvas }
    this.dirty = true;
    this.last = { visible: 0, missing: 0 };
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
    if (this.dirty || cam.moved || this.last.missing) {
      f.frame.clear(SKY);
      this.last = this.chunks.compose(f.frame, r.ox, r.oy, r.level);
      this.dirty = false; cam.moved = false;
      f.canvas.getContext('2d').putImageData(f.frame.img, 0, 0);
    }
    ctx.imageSmoothingEnabled = false;
    const [sx, sy, sw, sh] = r.src;                       // exact at rest, scaled while zooming
    ctx.drawImage(f.canvas, sx, sy, sw, sh, 0, 0, W, H);
  }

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
