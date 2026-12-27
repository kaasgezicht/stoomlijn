// News (G2a, PLAN §38): what happened in the world, for the player to read. Entries are facts, the words
// are in ui/strings.js: { n (number, 1, 2, ...), tick, kind, name, level (or 0), at: [x, y] }. Kinds: 'first' (the
// first train to serve a village), 'grew' (a village reached a level),
// 'goal' (a milestone, sim/goals.js; name: its id), 'stage' (one has opened, sim/stages.js; name: its id, level: 1 if its works are on the map). The newest KEEP stay and are saved.
export const KEEP = 30, NEWS = ['first', 'grew', 'goal', 'stage'];

export class News {
  /** @param {import('./world.js').World} world */
  constructor(world) { this.world = world; this.list = []; this.count = 0; }
  add(kind, name, at, level = 0) { this.list.push({ n: ++this.count, tick: this.world.tick, kind, name, level, at }); if (this.list.length > KEEP) this.list.shift(); }
  export() { return this.list.map(e => [e.n, e.tick, e.kind, e.name, e.level, ...e.at]); }
  import(o) {
    this.list = o.map(([n, tick, kind, name, level, x, y]) => {
      if (![n, tick, level, x, y].every(Number.isInteger) || !NEWS.includes(kind) || typeof name !== 'string') throw new Error('the news is damaged');
      return { n, tick, kind, name, level, at: [x, y] };
    });
    this.count = this.list.at(-1)?.n || 0;
  }
}
