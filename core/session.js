// The game being played: its world and view, and saving, loading, autosave,
// export and import. Swapping games replaces the world and view in place.
import { World } from '../sim/world.js';
import { SaveError } from '../sim/save.js';
import { WorldView } from '../render/worldview.js';
import { makeMap } from './worldgen.js';
import { pack, unpack } from './compress.js';
import { putSave, getSave, listSaves, deleteSave } from './storage.js';
import { VERSION } from './version.js';

export class Session {
  constructor(screen) {
    this.screen = screen;
    this.world = null; this.wv = null;
    this.id = null; this.name = ''; this.backdrop = false;
    this.lastAutosave = 0;
    this.onProgress = () => {};      // (fraction, stage) while a world is being made
  }

  /** Make a new world in the worker and show it. eco: { pace: 'normal' or 'long', rules (money.js), open: everything can be built from the start (stages.js) }. */
  async create(seed, size, gen, eco = {}, ready = null) {
    // ready: the New game preview's map for these very settings, finished or still being made
    const map = ready ? await ready(this.onProgress) : await makeMap(size, seed, gen, this.onProgress);
    return this.start(new World(seed, { size, gen, map, open: false, ...eco })).world;
  }

  /** Show a world. camera: { x, y, zoom } to restore, or null for the map centre. */
  start(world, { id = 'g' + Date.now().toString(36), name = '', camera = null, backdrop = false } = {}) {
    this.wv?.dispose();
    this.world = world; this.id = id; this.backdrop = backdrop;
    this.name = name || `${world.seed} · ${world.map.w}²`;
    this.wv = new WorldView(world.map, this.screen);
    if (camera && Number.isFinite(camera.x) && Number.isFinite(camera.y)) {
      const c = this.wv.cam;
      c.x = camera.x; c.y = camera.y; c.zoom = camera.zoom ?? 1;
      c.clamp(); c.snap();
    }
    this.lastAutosave = performance.now();
    return this;
  }

  camera() { const c = this.wv.cam, [x, y] = c.isMap && c.back ? c.back : [c.x, c.y]; return { x: Math.round(x), y: Math.round(y), zoom: c.zoom }; }

  saveData() {
    return this.world.toSave({ name: this.name, camera: this.camera(), savedAt: Date.now(), version: VERSION, gameId: this.id });
  }

  /** A small picture of the screen for the save list. */
  thumb() {
    const src = this.screen.canvas, h = 72, w = Math.round(h * src.width / src.height);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.drawImage(src, 0, 0, w, h);
    return c.toDataURL('image/jpeg', 0.7);
  }

  /** Save to the browser. slot 'auto' is the rolling autosave; otherwise this game's own slot. */
  async save(slot = this.id) {
    if (!this.world || this.backdrop) return null;
    const data = this.saveData(), bytes = await pack(data);
    const g = data.game;
    const meta = { name: this.name + (slot === 'auto' ? ' (autosave)' : ''), seed: g.seed, size: g.size, tick: g.tick,
      savedAt: data.meta.savedAt, version: VERSION, thumb: this.thumb(), kb: Math.ceil(bytes.length / 1024) };
    await putSave(slot, meta, bytes);
    if (slot === 'auto') this.lastAutosave = performance.now();
    return meta;
  }

  /** Autosave if it is due (minutes from settings; 0 = off). */
  async tickAutosave(minutes) {
    if (!minutes || this.backdrop || !this.world || this.saving) return;
    if (performance.now() - this.lastAutosave < minutes * 60000) return;
    this.saving = true;
    try { await this.save('auto'); } finally { this.saving = false; }
  }

  /** Load a stored save by id. Throws an Error with a reason the player can read. */
  async load(id) {
    const rec = await getSave(id);
    if (!rec) throw new SaveError('it is no longer there');
    return this.startFromData(await unpack(rec.data), id === 'auto' ? null : id);
  }

  /** Start a game from save data: its map is made in the worker first. */
  async startFromData(data, id = null) {
    const need = World.mapNeeds(data);               // checks the save before the slow part
    let map;
    try { map = await makeMap(need.size, need.seed, need.gen, this.onProgress); }
    catch (e) { throw new SaveError(`its world could not be made (${e.message})`); }
    const world = World.fromSave(data, map);
    const m = world.meta || {};
    this.start(world, { id: id || m.gameId || undefined, name: m.name, camera: m.camera });
    return world;
  }

  list() { return listSaves(); }
  remove(id) { return deleteSave(id); }

  /** The save as a downloadable file. */
  async exportFile() {
    const bytes = await pack(this.saveData());
    download(bytes, `${slug(this.name)}.stoom`);
  }

  /** Load a .stoom save or a .stoombug report from a File. */
  async importFile(file) {
    const obj = await unpack(new Uint8Array(await file.arrayBuffer()));
    if (obj && (obj.format === 'stoomlijn-bug' || obj.format === 'stoomlijn-perf')) {
      if (!obj.save) throw new SaveError(obj.format === 'stoomlijn-bug' ? 'this bug report has no game in it' : 'this measurement has no game in it');
      return this.startFromData(obj.save);
    }
    return this.startFromData(obj);
  }
}

export const slug = s => (s || 'stoomlijn').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'stoomlijn';

export function download(bytes, name) {
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }));
  const a = document.createElement('a');
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
