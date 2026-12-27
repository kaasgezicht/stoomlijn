// What migration 40 (sim/save.js, PLAN §118.3) gives a game from before v41 that had reached nothing yet, for tests that compare one with a new world.
// (Coal has calls of its own since v46, PLAN §125.)
export function asOld(w, tick = w.tick) {
  w.stages.import({ all: false, wares: true, crane: true, ore: 0, last: null, open: [['signals', tick]] }); for (const k in w.stores.kept) { w.stores.kept[k] = -1e9; if (k !== 'coal') w.stores.warned.add(k); } return w;
}
