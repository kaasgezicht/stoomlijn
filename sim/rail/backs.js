// Where trains back up to let another one by (PLAN §132.1), so that the player hears of it: the first time at a place, and for as long as it keeps happening there
// (OFTEN times in a season): then another track, or fewer trains, would help. orders.js tells it; it only remembers, and is not saved, like the alerts of stuck.js.
import { TICKS_PER_MONTH } from '../clock.js';

export const OFTEN = 3, SEASON = TICKS_PER_MONTH * 3, AREA = 24, MOST = 60;       // times; steps; tiles that count as one place; places remembered

export class Backs {
  /** @param {import('../world.js').World} world */
  constructor(world) { this.world = world; this.places = []; this.next = 1; }       // { n, x, y, id (the train that backed up), other, times: [step, ...] }, the newest last
  /** Train tr backs up for train `other`, or only to let others by (0). */
  note(tr, other = 0) {
    const h = tr.path.at(-1), now = this.world.tick; let p = this.places.find(p => Math.hypot(p.x - h.x, p.y - h.y) <= AREA);
    if (!p) { this.places.push(p = { n: this.next++, x: h.x, y: h.y, id: 0, other: 0, times: [] }); if (this.places.length > MOST) this.places.shift(); }
    p.times = [...p.times.filter(t => now - t < SEASON), now]; Object.assign(p, { id: tr.id, other });
  }
  /** How often at place p in the last season. */
  count(p) { return p.times.filter(t => this.world.tick - t < SEASON).length; }
  /** The places where it keeps happening. */
  get often() { return this.places.filter(p => this.count(p) >= OFTEN); }
}
