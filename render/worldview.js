// Draws the world for the camera: terrain chunks composited with depth into a frame
// in "level pixels", then shown crisply at the zoom's scale. Below 1/4 the map view
// shows under it and the frame fades out, so zooming out to the whole map is one glide.
import { Frame } from './frame.js';
import { Camera } from './camera.js';
import { ChunkCache } from './chunks.js';
import { MapView } from './mapview.js';
import { pick, landAt } from './ghost.js';
import { WATER_LUTS, MARKED_LUTS, waterFrame } from './water.js';
import { Animals } from './animals.js';
import { Farms } from './farms/index.js';
import { Light, STEPS, inShade } from './light.js';
import { Sunlight } from './sunlight/index.js';
import { AS_IS } from './sunlight/lamps.js';
import { FineLand } from './fineland.js';
import { FineTrack } from './finetrack.js';
import { RailLines } from './raillines.js';
import { stageOf } from './season.js';
import { setSnow } from './snow.js';
import { fieldsAt } from './farms/patch.js';
import { Greenery } from './greenery.js';
import { smaller } from './lod.js';
import { Buildings } from './buildings.js';
import { drawLive } from './live.js';
import { darkOf } from './finemake.js';
import { drawParts, signature } from './stationparts.js';
import { PALETTE } from '../models/palette.js';
import { NONE } from '../sim/weather.js';
import { Fade, partFor, covers, show } from './fade.js';
import { Fog, fogColour } from './fog.js';
import { stir, crowns } from './stir.js';

const ANIMAL_FPS = 10;     // animals move in steps of 1/10 s (pixel art; also caps redraws)

const BETWEEN = [50, 5, 250];      // while the view zooms a picture serves on, only scaled: for so many ms, or so many times what it took to make, but no longer than this; or until it no longer covers the screen
const FRAMES = 6;          // sizes of frames kept
const SKY = 0xff5a4a3a;   // dark blue-grey behind the map (ABGR)
const XRAY = 0xffa8eaff;  // outline of things hidden behind the land (ABGR: warm light yellow)

export class WorldView {
  constructor(map, screen) {
    this.map = map; this.screen = screen;
    this.cam = new Camera(map, screen.W, screen.H);
    this.chunks = new ChunkCache(map);
    this.mapView = new MapView(map);
    this.fine = new FineLand();       // the land at 2x and 4x
    this.track = new FineTrack(map);
    this.lines = new RailLines(map, this.track);      // rails behind trees and buildings, while building
    this.mask = new Uint8Array(0);    // the shadows' own, where there is no finer track
    this.built = new Buildings(map);  // houses at 2x and 4x
    this.green = new Greenery(this.chunks, this.built.sprites);      // trees
    this.built.sprites.onArrive = () => { this.came = true; }; this.fade = new Fade(); this.madeAt = this.serves = 0;
    this.still = null;                // at 2x and 4x: the picture without what moves, kept while the view stands still
    this.frames = new Map();          // "w x h" -> { frame, canvas }
    this.light = new Light([XRAY]);
    this.hour = null;                 // the hour of the day (0..24) the world is lit for; null: always day
    this.weather = NONE;              // the weather shown (sim/weather.js)
    this.fog = new Fog(map);
    this.better = false;              // the improved lighting is wanted (Settings, PLAN §80)
    this.anyGL = false;               // even without a graphics card (tests)
    this.sun = null;                  // and what does it, from the first time it is
    this.dirty = true;
    this.last = { visible: 0, missing: 0 };
    // things drawn over the land each frame: { spr, X, Y, Z (world units), xray: bool }.
    // A stand-in for trains and other moving things until they arrive (C and D steps).
    this.sprites = [];
    this.extra = [];                      // stations, depots and trains (render/trains.js), set every frame
    this.ghost = null;                // a build plan drawn as track: { spr (origin at world 0,0,0), xray (ABGR) }
    this.level = 0;                   // the zoom level of the last frame (0 = full-size pixels)
    this.animals = new Animals(map);
    this.farms = new Farms(map);      // fields and machines at work, for the tick
    this.tick = 0; this.when = null;  // (scenes may fix it)
    this.clock = () => performance.now() / 1000;     // animal time in seconds (scenes may fix it)
    this.waterClock = () => performance.now();       // water ripple time in ms (scenes may fix it)
    this.chunks.onArrive = () => { this.came = true; };
    this.turn = 0; this.shown = null;                // the frame as shown: { out, m (pixels a frame pixel) }
    map.onChange(() => { this.dirty = true; this.mapView.canvas = null; });
    this.offResize = screen.onResize((W, H) => { this.cam.resize(W, H); this.frames.clear(); this.shown = null; this.fade.on = false; this.dirty = true; });
  }

  /** Is the improved lighting at work? Turning it on or off draws the land anew, without or with its shadows. */
  get sunny() { return this.better && !!this.sun?.ok; }
  prepare() {
    if (this.better && !this.sun) this.sun = new Sunlight(this.map, this.anyGL);
    if (this.chunks.sunless !== this.sunny) { this.chunks.setSunless(this.sunny); this.still = null; this.dirty = true; }
    return this.sunny;
  }

  frameFor(w, h) {
    const key = `${w}x${h}`;
    let f = this.frames.get(key);
    if (!f) { f = { lit: false, frame: new Frame(w, h), canvas: new OffscreenCanvas(w, h) }; } this.frames.delete(key); this.frames.set(key, f);      // the last used at the end
    for (const k of this.frames.keys()) { if (this.frames.size <= FRAMES) break; if (this.frames.get(k) !== this.shown?.out) this.frames.delete(k); else break; }
    f.frame.sunless = this.sunny; return f;
  }

  draw() {
    const { ctx, W, H } = this.screen, cam = this.cam; this.prepare();
    const alpha = cam.frameAlpha, year = stageOf(this.when ?? this.tick); if (year !== this.year) { this.year = year; this.chunks.setSeason(year); this.green.setSeason(year); fieldsAt(year); setSnow(year); this.animals.stage = year; this.mapView.setSeason(year); this.still = null; this.dirty = true; }
    if (alpha <= 0 || (cam.isMap && !cam.zooming)) {   // only the map: no chunks needed, drop pending requests
      this.chunks.queue.clear(); this.last = { visible: 0, missing: 0 };
      this.mapView.draw(ctx, cam); cam.moved = false; this.dirty = true; return;
    }
    if (alpha < 1) this.mapView.draw(ctx, cam);         // fading: the map shows through and where chunks are missing
    const r = cam.frameRect(), real = performance.now(), last = this.rect, same = this.shown && last.scale === r.scale;
    if (same && !this.dirty && (cam.anim || cam.pinch) && real - this.madeAt < this.serves) { const src = partFor(cam, last); if (covers(src, last)) { last.src = src; this.present(ctx, alpha, real); return; } }
    if (this.shown && !same && cam.zooming) this.fade.keep(this.shown, last, real);
    if (this.came) this.dirty = true; this.came = false; const f = this.frameFor(r.fw, r.fh);
    this.level = r.level; const now = this.when ?? this.tick, sunny = this.sunny, moved = sunny && now !== this.sunAt;      // clouds drift and the sun goes round
    const wf = waterFrame(this.waterClock()), t = this.clock(), af = Math.floor(t * (r.level ? 4 : ANIMAL_FPS)) / (r.level ? 4 : ANIMAL_FPS), lit = this.light.under(this.hour, this.weather.dull), blow = this.beat(t, r.scale), k = 1 << r.level, farmed = this.farms.update(now, [r.ox * k, r.oy * k, (r.ox + r.fw) * k, (r.oy + r.fh) * k], r.scale > 1 ? r.scale : 1 / k);
    this.animals.hour = this.hour;
    if (this.dirty || farmed || moved || !this.shown || lit !== this.lit || this.light.dull !== this.dull || blow !== this.blow || cam.moved || this.last.missing || this.last.waiting || this.sprites.length || this.extra.length || (this.last.water && wf !== this.waterF) || (this.last.animals && af !== this.animalF)) {
      this.waterF = wf; this.lit = lit; this.dull = this.light.dull; this.blow = blow; this.rect = r; this.sunAt = now;
      const close = r.scale > 1, key = [r.ox, r.oy, r.fw, r.fh, r.scale, this.last.water ? wf : 0, close ? signature(this.extra) : 0, this.farms.sig].join();
      r.kept = close && !this.dirty && !this.last.missing && !this.last.waiting && this.still?.key === key;
      r.key = key;
      if (!r.kept) {
        if (!close) f.frame.code = null; else f.frame.code ||= new Uint8Array(r.fw * r.fh);
        f.frame.clear(alpha < 1 ? 0 : SKY);
        if (close) { const near = this.chunks.visible(r.ox, r.oy, r.ox + r.fw, r.oy + r.fh); this.built.ask(near, r.scale, r.oy + r.fh / 2 + (r.ox + r.fw / 2) / 2, r.oy + r.fh / 2 - (r.ox + r.fw / 2) / 2); this.green.ask(near, r.scale); }
        this.chunks.brief = cam.zooming && !cam.calm && cam.vis < r.scale - 1e-9;
        this.last = this.chunks.compose(f.frame, r.ox, r.oy, r.level, (sunny ? MARKED_LUTS : WATER_LUTS)[wf], close ? (cx, cy) => this.bareReady(cx, cy) : null, r.scale);
        if (this.last.holes) this.mapView.under(f.frame, r.ox, r.oy, k); else this.mapView.ready();
        if (!close) this.farms.lay(f.frame, r.ox, r.oy);
        this.last.animals = close ? this.animals.near(r.ox, r.oy, r.fw, r.fh) : this.animals.draw(f.frame, r.ox, r.oy, af, 1, null, null, k);
        r.key = close && [r.ox, r.oy, r.fw, r.fh, r.scale, this.last.water ? wf : 0, signature(this.extra), this.farms.sig].join();
      }
      this.animalF = af; this.ahead(r);
      const { out, m } = r.scale > 1 ? this.close(f, r, lit) : this.far(f, r, lit);
      this.shown = { out, m };
      this.dirty = false; cam.moved = false;
      if (!out.lit) out.canvas.getContext('2d').putImageData(out.frame.img, 0, 0);
      this.madeAt = performance.now(); if (cam.vis < r.scale - 1e-9 && same) cam.easier(this.madeAt - real); this.serves = Math.max(BETWEEN[0], Math.min(BETWEEN[2], (this.madeAt - real) * BETWEEN[1]));
    }
    else this.rect = r; this.present(ctx, alpha, real);
  }

  /** The picture on the screen: exact at rest, scaled while zooming; over it the one before, while that fades. */
  present(ctx, alpha, now) { const { out, m } = this.shown, { W, H } = this.screen; show(ctx, out.canvas, this.rect.src.map(v => v * m), W, H, alpha); this.fade.draw(ctx, this.cam, now, alpha); }

  /** At 1x and 2x: now and then ask for the next size of the buildings and trees in the middle of the view, once all of this one is there. */
  ahead(r) {
    const land = this.chunks.info(); if (!this.cam.calm || land.queued || land.busy) { this.built.sprites.hurry(); return; }      // the land first, also that beside the view
    if (r.level || r.scale > 2 || this.last.missing || this.last.waiting || this.turn++ % 8) return;
    const { x, y, W, H, vis } = this.cam, w = W / vis / 4, h = H / vis / 4, near = this.chunks.visible(x - w, y - h, x + w, y + h);
    if (r.scale === 1) this.built.sprites.frame(); this.green.ahead(near, r.scale * 2); this.built.ahead(near, r.scale * 2, y + x / 2, y - x / 2);
    for (const [cx, cy] of near) if (this.chunks.carriesTrack(cx, cy)) this.chunks.works(cx, cy, r.scale * 2, 1e6); this.chunks.pump();
  }

  /** 1x and further out: everything in the pixels of the chunk images. Returns the frame and its pixels a pixel of `f`. */
  far(f, r, lit) {
    const { frame } = f, L = r.level, k = 1 << L, G = this.ghost;
    const ghost = () => {                               // a build plan: full size, or shrunk like the trains
      if (L === 0) frame.comp(G.spr, -r.ox, -r.oy, 0, G.xray); else frame.compScaled(G.spr, 0, 0, 0, k, r.ox, r.oy, G.xray);
    };
    const joined = s => frame.compScaled(s.spr, s.X - s.Y, (s.X + s.Y) / 2 - s.Z, s.X + s.Y + s.Z, k, r.ox, r.oy);      // parts of one building: no seams between them
    const small = s => frame.comp(smaller(s.spr, k), (s.X - s.Y) / k - r.ox, ((s.X + s.Y) / 2 - s.Z) / k - r.oy, s.X + s.Y + s.Z);
    if (L === 0 && this.extra.some(s => s.part)) drawParts(frame, this.extra, 1, r.ox, r.oy, this.blank(frame));
    if (L) for (const s of this.extra) if (s.part && !s.glass) joined(s);
    if (this.lines.on) this.last.waiting = this.lines.find(frame, 1 / k, r.ox, r.oy, this.chunks.visible(r.ox * k, r.oy * k, (r.ox + r.fw) * k, (r.oy + r.fh) * k));
    if (G && lit < 0 && !this.sunny) ghost();
    if (L === 0) for (const s of this.sprites.concat(this.extra)) {
      if (!s.part) frame.comp(s.spr, s.X - s.Y - r.ox, (s.X + s.Y) / 2 - s.Z - r.oy, s.X + s.Y + s.Z, s.xray ? XRAY : null);
    } else for (const s of this.extra) {                // zoomed out: shrunk into level pixels (trains down to 1/4)
      if (!s.part && !s.glass) small(s);
    }
    const keep = lit >= 0 ? this.light.shiner(lit) : null;      // lamps shine through it
    for (const s of this.extra) if (s.glass) {          // glass last: it tints what is behind it
      const x = s.X - s.Y, y = (s.X + s.Y) / 2 - s.Z, d = s.X + s.Y + s.Z;
      if (L === 0) frame.tint(s.spr, x - r.ox, y - r.oy, d, s.glass, keep); else frame.tint(s.spr, x, y, d, s.glass, keep, k, r.ox, r.oy);
    }
    this.finish(f, lit, r.ox, r.oy, L, G && ghost);
    return { out: f, m: 1 };
  }

  /** The light of the hour over a finished frame, and the plan that is being drawn on top, as bright as by day. */
  finish(f, lit, ox, oy, level, ghost) {
    const { frame } = f, h = this.hour ?? 12; f.lit = false;
    const lines = asIs => { if (this.lines.on) this.lines.paint(frame, asIs); };
    if (this.sunny) {
      lines(true);
      if (ghost) { const was = frame.FB.slice(), FB = frame.FB; ghost(); for (let k = 0; k < FB.length; k++) if (FB[k] !== was[k]) FB[k] = (FB[k] & 0xffffff | AS_IS << 24) >>> 0; }
      const u = 2 ** level, near = this.sun.around.look(this.chunks, this.extra, this.rect, Sunlight.dirAt(h), u, this.sun.steps); this.last.beside = near.missing;
      f.lit = this.sun.draw(f, this.light, Math.floor(h * STEPS), h, ox, oy, u, (this.when ?? this.tick) / 10, this.waterF, this.weather, near, Math.abs(this.cam.vis - this.rect.scale) > 1e-9);
      if (f.lit) return;
    }
    this.light.grade(frame, lit, ox, oy, level);
    if (this.weather.fog > 0.02 && !this.fog.flat) this.fog.draw(frame, this.weather.fog, ox, oy, 2 ** level, fogColour(h, this.weather.dull), this.clock());
    lines(false);
    if (ghost && lit >= 0 && !this.sunny) ghost();
  }

  /** A number that changes when wind in the trees or drifting fog asks for a new picture. */
  beat(t, scale) { const { fog, wind } = this.weather; return fog > 0.02 && (this.sunny || !this.fog.flat) ? Math.floor(t * 4) : scale > 1 && this.mover?.n ? Math.floor(t * (3 + wind * 4)) : 0; }

  /** Is there open water at a point of the screen (rain draws rings there)? */
  wetAt(px, py) {
    const r = this.rect, { out, m } = this.shown || {}; if (!out || !r) return false; const { W, H, FD } = out.frame, x = Math.floor((r.src[0] + px / this.screen.W * r.src[2]) * m), y = Math.floor((r.src[1] + py / this.screen.H * r.src[3]) * m); if (x < 0 || y < 0 || x >= W || y >= H) return false;
    const u = 2 ** r.level / m, D = FD[y * W + x], sx = (x + r.ox * m) * u, sy = (y + r.oy * m) * u, Z = (D - 2 * sy) / 3, X = (D - Z + sx) / 32, Y = (D - Z - sx) / 32; if (!(D > -1e6) || !this.map.inside(Math.floor(X), Math.floor(Y))) return false;
    return (this.map.flagsAt(Math.floor(X), Math.floor(Y)) & 1) === 1 && Z < this.map.corner(Math.floor(X), Math.floor(Y)) * 8 + 5;
  }

  /** Can a chunk be shown without its buildings and trees, for their finer sprites? */
  bareReady(cx, cy) { return this.green.ready(cx, cy) && (!this.built.thingsIn(cx, cy).length || this.built.ready(cx, cy)) && (this.green.any(cx, cy) || this.built.ready(cx, cy) || this.chunks.carriesTrack(cx, cy)); }

  /** An empty mask as large as a frame. */
  blank({ W, H }) { if (this.mask.length !== W * H) this.mask = new Uint8Array(W * H); else this.mask.fill(0); return this.mask; }

  /** What stands still at 2x and 4x: land, track, buildings and stations with their shadows; kept from the second picture of the same view on. */
  ground(f, frame, r) {
    const m = r.scale, S = this.still, { track } = this;
    if (r.kept && S.FB) { frame.FB.set(S.FB); frame.FD.set(S.FD); track.mask.set(S.mask); return; }
    frame.enlarge(f.frame, m); this.fine.draw(frame, f.frame, m, r.ox, r.oy, this.waterF, this.sunny, this.year); this.last.waiting = this.built.waiting + this.green.waiting + this.chunks.layWorks(frame, m, r.ox, r.oy, this.last.bare);
    this.last.waiting += track.draw(frame, m, r.ox, r.oy, this.chunks.visible(r.ox, r.oy, r.ox + r.fw, r.oy + r.fh));
    this.built.draw(frame, m, r.ox, r.oy, this.last.bare, track.mask); if (this.under?.length !== frame.FD.length) this.under = frame.FD.slice(); else this.under.set(frame.FD); this.green.draw(frame, m, r.ox, r.oy, this.last.bare);
    drawParts(frame, this.extra, m, r.ox, r.oy, track.mask); this.farms.lay(frame, r.ox * m, r.oy * m, 'still'); this.last.waiting += this.farms.waiting;
    if (this.lines.on) this.last.waiting += this.lines.find(frame, m, r.ox * m, r.oy * m, this.chunks.visible(r.ox, r.oy, r.ox + r.fw, r.oy + r.fh));
    const seat = [r.ox, r.oy, r.fw, r.fh, m, this.green.drawn, signature(this.extra)].join(); if (this.mover?.seat !== seat) this.mover = null;
    if (S?.key !== r.key) { this.still = { key: r.key }; return; }
    if (S.FB?.length === frame.FB.length) { S.FB.set(frame.FB); S.FD.set(frame.FD); } else { S.FB = frame.FB.slice(); S.FD = frame.FD.slice(); }
    S.mask = track.mask.slice(); if (this.green.layer && !this.mover) this.mover = { seat, ...crowns(this.under, this.green.layer.FD, frame.FD, frame.W, m) };
  }

  /** 2x and 4x: the land enlarged to the pixels of the screen, then every sprite as fine as there is one, to the pixel
   *  (PLAN §59, §69): engines with their running gear drawn for this very moment; at 4x
   *  with bodies made by a worker; and finer track. */
  close(f, r, lit) {
    const m = r.scale, out = this.frameFor(r.fw * m, r.fh * m), { frame } = out, ox = r.ox * m, oy = r.oy * m, G = this.ghost;
    const at = s => [(s.X - s.Y) * m - ox, ((s.X + s.Y) / 2 - s.Z) * m - oy, s.X + s.Y + s.Z], ghost = () => frame.compUp(G.spr, -ox, -oy, 0, m, G.xray);
    this.ground(f, frame, r); if (this.mover && this.weather.wind > 0.1) stir(frame.FB, frame.W, this.mover, ox, oy, m, this.weather.wind, this.clock());
    this.farms.lay(frame, ox, oy, 'busy'); const mends = this.extra.filter(s => s.mends); if (mends.length) this.track.mend(frame, m, r.ox, r.oy, mends.map(s => s.mends));
    const done = this.track.mask;         // shadows on the ground: of trains at 4x, of machines at 2x too
    if (this.last.animals) this.animals.draw(frame, r.ox, r.oy, this.animalF, m, this.built.sprites, done);
    for (const s of this.extra) if (s.cast) { const g = s.cast; if (g.ground.w) frame.shadow(g.ground, (g.X - g.Y) * m - ox, ((g.X + g.Y) / 2 - g.Z) * m - oy, g.Z, m, r.oy, inShade, done, m / g.S, g.over); }
    if (m === 4) {
      for (const s of this.extra) if (s.made && s.cast === undefined) { const g = s.Z - 1.5; frame.shadow(s.made.ground, (s.X - s.Y) * m - ox, ((s.X + s.Y) / 2 - g) * m - oy, g, m, r.oy, inShade, done); }
    }
    if (G && lit < 0 && !this.sunny) ghost();
    for (const s of this.sprites.concat(this.extra)) {
      if (s.part) continue;
      const [x, y, d] = at(s);
      if (s.live) { s.live(frame, x, y, d, m); continue; }
      const q = s.made || s.fine;
      if (s.made) frame.comp(s.made.spr, x, y, d); else if (s.fine) frame.compUp(s.fine, x, y, d, m / 2);
      if (q) drawLive(frame, s.gear(), q.th, x, y, d, m, PALETTE, darkOf(q.shade), s.cut); else frame.compUp(s.spr, x, y, d, m, s.xray ? XRAY : null);
    }
    const keep = lit >= 0 ? this.light.shiner(lit) : null;
    for (const s of this.extra) if (s.glass) { if (s.S === m) frame.tint(s.spr, ...at(s), s.glass, keep); else frame.tintUp(s.spr, ...at(s), s.glass, m / s.S, keep); }
    this.finish(out, lit, ox, oy, m === 4 ? -2 : -1, G && ghost);
    return { out, m };
  }

  /** Show a ghost (or null); redraws only when it changes. */
  setGhost(g) { if (g !== this.ghost) { this.ghost = g; this.dirty = true; } }

  /** Show the rails behind trees and buildings as lines, or not. */
  setLines(on) { if (on !== this.lines.on) { this.lines.on = on; this.dirty = true; } }

  dispose() { this.chunks.dispose(); this.sun?.dispose(); this.built.dispose(); this.offResize?.(); this.frames.clear(); }

  /** Map view click: glide in to 1x, the clicked place ending in the middle. */
  mapClick(px, py) {
    const hit = pick(this.map, this.cam, px, py), [tx, ty] = hit ? [hit.X / 16, hit.Y / 16] : this.mapView.toTile(this.cam, px, py), X = tx * 16, Y = ty * 16;
    this.cam.fly(1, X - Y, (X + Y) / 2);
  }

  /** From the map to the middle of tile (x, y), at full size. */
  goTo(x, y) { const X = x * 16, Y = y * 16; this.cam.fly(1, X - Y, (X + Y) / 2 - landAt(this.map, X, Y)); }

  info() {
    const c = this.cam;
    return { zoom: c.z.name, cam: [Math.round(c.x), Math.round(c.y)], ...this.last, ...this.chunks.info() };
  }
}
