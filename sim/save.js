// The save format: seed + what changed, versioned, with a migration chain so old
// saves keep loading after updates. Pure data in and out (JSON-safe objects);
// compression and storage live in core/.
//
// v1 (A1-A3): World.snapshot() = { v: 1, seed, tick, rng, size }   (never stored by the game, used in tests)
// v2 (A4):    { format, v: 2, game: { seed, size, tick, rng, edits }, meta: { name, camera, savedAt, version } }
// v3 (B1):    game.gen = world generator settings { v, shape, water, mountains, hills, rivers, lakes, canyons, forests (B2),
//             villages, industries (B3) }; sliders added later get their middle value (params.js ADDED)
// v4 (C1):    game.track = Track.export(): [index delta, bits, zE, zS, ...] per tile with track
// v5 (C2):    game.edits.flags = tile flags changed by building (trees and rocks cleared), like corners
// v6 (C3):    game.spans = Track.exportSpans(): bridges and tunnels [{ id, kind, type, x, y, side, h, n, z, g }]
// v8 (D1): stations get a class, track lanes, an industry and a 'renamed' mark: [id, name, cls, axis, x, y, len, side, tracks, ind, own]
// v9 (FT1): game.money = Money.export() { pace, cash, loan, month, last, total, trains }; game.pax = Passengers.export()
//          { waiting, riders }. Older games start with the starting cash, no loan, at the Normal pace
// v10 (wood): game.wood = { industries: [[id, stock, level, served]], gantry: { cranes, loads } }; game.pax.carried
// v11 (§25): game.wood adds delivered (t of logs), bulk (Bulk.export()), upkeep { iron, stages }; industries add ore, prog;
//          trains add coal, wear, broke, limp, auto, work; loads add the cargo
// v12 (§26): game.wood.stores = Stores.export() instead of upkeep; loads and yards of ore are iron; game.money.rules
// v18 (§22.6): game.pax.boarding: [[train, station, off, on, tick, doors]]
// v17 (§26.5.7): orders are [id, mode, lane, via]; trains add any, cut
// v13 (§26.5): trains have orders, at, calling, depotRun, turns, lost (Orders.export())
// v23 (§37): game.villages = Villages.export(): [[id, level, [x, y, rot, kind, look, z, ...]]] of those that changed
// v51 (§132.1): trains add red (the step since which one stands at a red signal; 0: it doesn't)
// v50 (§129): stations may lie on slanting track (axis 2, 3; sim/rail/lie.js) and then add half (only when 1)
// v49 (§122.5): trains add inside (how much of one is in a depot while it goes in, below 0 while it comes out; 0: all on the line)
// v48 (§124): books add dry (months in a row without income) and told
// v47 (§126): trains add gave (whom they turned back for: [id, version, times, step])
// v45 (§122): rail.trains.stored: the trains in storage, as those on the line, and out (it waits to come out); trains add depotTo (the depot chosen), home (where the track office took it from)
// v44 (§123): only coaches, long timber wagons and big hoppers; riders without first class: [n, from, t, stops, village or null]
// v36 (§92): drive adds turn (it stops to change direction), pass (the signal it may pass at red: its key, or 0), sight (it goes on sight)
// v35 (§67): trains add drive ({ reg, brake, since, guard }: driven by hand) or null
// v34 (§57): game.guide = Guide.export() (older games: off)
// v33 (§56): game.goals = Goals.export() (old: just migrated), game.upgrades: the kinds bought; books.months rows add rewards
// v32 (§55): bulk machines add bay (which hopper of the wagon)
// v31 (§54): rail.roster: the engines whose plans are bought, [kind]
// v30 (§48): depots add shed (0 or 1); trains care, hurt, rescue ({ way, go } or null), gang, sent; rail.office (the track office)
// v29 (§47): game.rail.lineside = Lineside.export(); trains add water, served (the place beside the track they called at)
// v28 (§44): trains add pull (drawing forward at a yard station: tiles to go, -1: given up)
// v27 (§41): industries add idle (days since a train last took goods)
// v26 (§40): game.books = Books.export()
// v25 (§39): game.pax: waiting [id, n, acc, wait, seq, [[village, n]]], riders [n, f, from, t, stops, village or null]
// v24 (§38): game.villages = { list (as v23), points: [[id, growth points]] }; game.news = News.export()
// v7 (D1-D2): game.rail = { stations: Stations.export(), trains: Trains.export() } (stations, depots, trains, switches)
import { normGen, PRESETS } from './gen/params.js';
import { MONEY, STOCK, STORES } from './data.js';
import { KINDS } from './money.js';
import { swapWagons } from './rail/oldwagons.js';

export const FORMAT = 'stoomlijn-save';
export const SAVE_VERSION = 51;
export const SIZES = [256, 512, 1024, 2048];          // offered in the menu; saves accept any multiple of 16 up to 2048

/** A save that can't be used, with a message for the player. */
export class SaveError extends Error {}

const MIGRATIONS = {
  // v50 -> v51 (§132.1): whoever stands at a red signal counts from now
  50: s => { const r = s.game.rail, old = t => ({ ...t, red: 0 }); return { ...s, v: 51, game: { ...s.game, rail: { ...r, trains: { ...r.trains, trains: r.trains.trains.map(old), stored: r.trains.stored.map(old) } } } }; },
  // v49 -> v50 (§129): no station stands on slanting track yet
  49: s => ({ ...s, v: 50 }),
  // v48 -> v49 (§122.5): no train is halfway through a depot's door
  48: s => { const r = s.game.rail, old = t => ({ ...t, inside: 0 }); return { ...s, v: 49, game: { ...s.game, rail: { ...r, trains: { ...r.trains, trains: r.trains.trains.map(old), stored: r.trains.stored.map(old) } } } }; },
  // v47 -> v48 (§124): how many months in a row nothing came in (told of at the next month's end); stations at a works that the player didn't rename are called what the works is called now
  47: s => {
    const g = s.game, { stations, ...rest } = g.rail.stations, NOW = { Colliery: 'Coal Mine', 'Ironstone Pits': 'Iron Mine', 'Wood Yard': 'Wood Workshop', Ironworks: 'Factory' }, at = i => 4 + KINDS.indexOf(i);
    let dry = 0; if (g.rail.trains.trains.some(t => t.orders.length)) for (const e of [...g.books.months].reverse()) { if (e[at('fares')] + e[at('freight')] > 0) break; dry++; }
    const named = q => (q[9] >= 0 && !q[10] ? [q[0], q[1].replace(/(Colliery|Ironstone Pits|Wood Yard|Ironworks)(?=( \d+)?$)/, k => NOW[k]), ...q.slice(2)] : q);
    return { ...s, v: 48, game: { ...g, books: { ...g.books, dry, told: false }, rail: { ...g.rail, stations: { ...rest, stations: stations.map(named) } } } };
  },
  // v46 -> v47 (§126): no train has turned back for another yet
  46: s => { const r = s.game.rail, old = t => ({ ...t, gave: [] }); return { ...s, v: 47, game: { ...s.game, rail: { ...r, trains: { ...r.trains, trains: r.trains.trains.map(old), stored: r.trains.stored.map(old) } } } }; },
  // v45 -> v46 (§125): coal is no longer bought by itself; trains learn what their ways take from now on
  45: s => {
    const g = s.game, r = g.rail, old = t => ({ ...t, nocoal: 0, from: '', burnt: 0, hauls: {} }), { autoCoal, ...stores } = g.wood.stores;
    return { ...s, v: 46, game: { ...g, wood: { ...g.wood, stores: { ...stores, warned: stores.warned.filter(k => k !== 'coal') }, coaling: { told: [false, false, false] } }, rail: { ...r, trains: { ...r.trains, trains: r.trains.trains.map(old), stored: r.trains.stored.map(old) } } } };
  },
  // v44 -> v45 (§122): nothing is stored yet; trains that stand in a depot stay as they stand
  44: s => { const r = s.game.rail; return { ...s, v: 45, game: { ...s.game, rail: { ...r, trains: { ...r.trains, stored: [], trains: r.trains.trains.map(t => ({ ...t, depotTo: 0, home: 0 })) } } } }; },
  // v43 -> v44 (§123): the wagons that left the game become those that stay; what needs the world follows on loading (game.swap: oldwagons.js)
  43: s => {
    const g = s.game, loads = new Map(g.wood.gantry.loads), swap = [], trains = g.rail.trains.trains.map(t => {
      const q = swapWagons(t.wagons, loads.get(t.id)); if (q.same) return t;
      loads.set(t.id, q.loads); swap.push({ id: t.id, to: q.to, grown: q.grown, spill: q.spill, back: q.back }); return { ...t, wagons: q.wagons };
    });
    return { ...s, v: 44, game: { ...g, swap, rail: { ...g.rail, trains: { ...g.rail.trains, trains } }, wood: { ...g.wood, gantry: { ...g.wood.gantry, loads: [...loads] } },
      pax: { ...g.pax, riders: g.pax.riders.map(([id, gs]) => [id, gs.map(([n, , ...rest]) => [n, ...rest])]) } } };
  },
  // v42 -> v43 (§118.7): more milestones; those reached already count, without their reward
  42: s => ({ ...s, v: 43, game: { ...s.game, goals: { ...s.game.goals, old: true } } }),
  // v41 -> v42 (§118.3): the introductions of new things: none for what is open already
  41: s => ({ ...s, v: 42, game: { ...s.game, intro: { on: null, base: 0, queue: [], told: [], fresh: [], rest: 0, end: null } } }),
  // v40 -> v41 (§118.3, §118.4): game.stages: an older game keeps all it could use: signals, every engine and wagon, coal stages; wood after 200 passengers, iron and
  // coal together after 200 t of logs, or where such a station stands. All its stores may be sold
  40: s => {
    const g = s.game, cls = (g.rail.stations.stations || []).map(q => q[2]), open = ['signals'], st = g.wood.stores; if ((g.pax.carried || 0) >= 200 || cls.includes('wood')) open.push('wood'); if ((g.wood.delivered || 0) >= 200 || cls.includes('bulk')) open.push('iron', 'coal');
    return { ...s, v: 41, game: { ...g, stages: { all: false, wares: true, crane: true, ore: 0, last: null, open: open.map(k => [k, g.tick]) }, wood: { ...g.wood, stores: { ...st, kept: { wood: -1e9, iron: -1e9, coal: -1e9 }, warned: [] } } } };
  },
  // v38 -> v39 (§112): trains add stop (where the plan has it stop to set back: [x, y, p, s, tiles into it] or null) and legs ([tiles since the last station, those
  // with the engine at the back, how many legs were mostly so]); game.facing.told: the player has heard that this is slower
  // v39 -> v40: the stores keep their months, and what was bought and sold
  39: s => { const st = s.game.wood.stores, none = () => ({ wood: 0, iron: 0, coal: 0 }), more = b => ({ ...b, bought: none(), sold: none() }); return { ...s, v: 40, game: { ...s.game, wood: { ...s.game.wood, stores: { ...st, month: more(st.month), last: more(st.last), months: [] } } } }; },
  38: s => ({ ...s, v: 39, game: { ...s.game, facing: { told: false }, rail: { ...s.game.rail, trains: { ...s.game.rail.trains, trains: s.game.rail.trains.trains.map(t => ({ ...t, stop: null, legs: [0, 0, 0] })) } } } }),
  // v37 -> v38 (§105): the second train's lesson: over in a game that already has two trains
  37: s => ({ ...s, v: 38, game: { ...s.game, lesson: { on: false, over: s.game.rail.trains.trains.length > 1, used: [] } } }),
  // v36 -> v37 (§97): no places of the player's own yet (game.places = Bookmarks.export(): [[name, x, y]])
  36: s => ({ ...s, v: 37, game: { ...s.game, places: [] } }),
  // v35 -> v36: the driver was not turning or passing a signal
  35: s => ({ ...s, v: 36, game: { ...s.game, rail: { ...s.game.rail, trains: { ...s.game.rail.trains, trains: s.game.rail.trains.trains.map(t => ({ ...t, drive: t.drive ? { ...t.drive, turn: false, pass: 0, sight: false } : null })) } } } }),
  // v34 -> v35: no train is driven by hand
  34: s => ({ ...s, v: 35, game: { ...s.game, rail: { ...s.game.rail, trains: { ...s.game.rail.trains, trains: s.game.rail.trains.trains.map(t => ({ ...t, drive: null })) } } } }),
  33: s => ({ ...s, v: 34, game: { ...s.game, guide: { on: false, plan: null } } }),
  // v32 -> v33: milestones reached already count, without their reward; who could build the larger stations still can
  32: s => {
    const g = s.game, n = g.pax.carried || 0, cls = (g.rail.stations.stations || []).map(q => q[2]), grand = n >= 6000 || cls.includes('grand');
    return { ...s, v: 33, game: { ...g, books: { ...g.books, months: g.books.months.map(r => (r.length === 12 ? [...r, 0] : r)) }, goals: { done: [], places: g.villages.points.map(p => p[0]), tonnes: 0, old: true },
      upgrades: [...(grand ? ['grand'] : []), ...(grand || n >= 1000 || cls.includes('junction') ? ['junction'] : [])] } };
  },
  31: s => ({ ...s, v: 32, game: { ...s.game, wood: { ...s.game.wood, bulk: (s.game.wood.bulk || []).map(([id, m]) => [id, { ...m, bay: 0 }]) } } }),
  // v29 -> v30: plain depots, nothing serviced, no crew on its way
  30: s => ({ ...s, v: 31, game: { ...s.game, rail: { ...s.game.rail, roster: [] } } }),
  29: s => ({ ...s, v: 30, game: { ...s.game, rail: { ...s.game.rail, stations: { ...s.game.rail.stations, depots: s.game.rail.stations.depots.map(d => [...d, 0]) }, trains: { ...s.game.rail.trains, trains: s.game.rail.trains.trains.map(t => ({ ...t, care: 0, hurt: 0, rescue: null, gang: true, sent: 0 })) }, office: { built: false, on: true, stage: 1, least: 5, keep: 20, mended: 0, later: [] } } } }),
  // v28 -> v29: nothing beside the track, every tank full
  28: s => ({ ...s, v: 29, game: { ...s.game, rail: { ...s.game.rail, lineside: [1, []], trains: { ...s.game.rail.trains, trains: s.game.rail.trains.trains.map(t => ({ ...t, water: STOCK.locos[t.loco].water, served: 0 })) } } } }),
  // v27 -> v28: no train is drawing forward
  27: s => ({ ...s, v: 28, game: { ...s.game, rail: { ...s.game.rail, trains: { ...s.game.rail.trains, trains: s.game.rail.trains.trains.map(t => ({ ...t, pull: 0 })) } } } }),
  // v1 -> v2: wrap the snapshot, no terrain edits yet
  1: s => ({ format: FORMAT, v: 2, game: { seed: s.seed, size: s.size ?? 256, tick: s.tick, rng: s.rng, edits: { corners: [], ground: [] } }, meta: {} }),
  // v2 -> v3: those worlds came from the A3 test map (generator v1)
  2: s => ({ ...s, v: 3, game: { ...s.game, gen: { v: 1, ...PRESETS.continent } } }),
  // v3 -> v4: no track yet
  3: s => ({ ...s, v: 4, game: { ...s.game, track: [] } }),
  // v4 -> v5: no flag edits yet
  4: s => ({ ...s, v: 5, game: { ...s.game, edits: { ...s.game.edits, flags: [] } } }),
  // v5 -> v6: no bridges or tunnels yet
  5: s => ({ ...s, v: 6, game: { ...s.game, spans: [] } }),
  // v6 -> v7: no stations, depots or trains yet
  6: s => ({ ...s, v: 7, game: { ...s.game, rail: { stations: { next: 1, named: 0, stations: [], depots: [] }, trains: { next: 1, switches: [], trains: [] } } } }),
  // v7 -> v8: every station was a one-track station of class 'station', named by the game
  7: s => ({ ...s, v: 8, game: { ...s.game, rail: { ...s.game.rail, stations: { ...s.game.rail.stations,
    stations: s.game.rail.stations.stations.map(([id, name, axis, x, y, len, side]) => [id, name, 'station', axis, x, y, len, side, [0], -1, 0]) } } } }),
  // v8 -> v9: money and passengers start now
  // v9 -> v10: the sawmills and workshops start fresh (world.industries), no cranes or loads yet
  9: s => ({ ...s, v: 10, game: { ...s.game, pax: { carried: 0, ...s.game.pax }, wood: { industries: [], gantry: { cranes: [], loads: [] } } } }),
  // v10 -> v11: full bunkers, new engines, the starting iron
  10: s => ({ ...s, v: 11, game: { ...s.game, wood: { ...s.game.wood, delivered: 0, bulk: [], upkeep: { iron: STORES.start.iron, stages: [] } },
    rail: { ...s.game.rail, trains: { ...s.game.rail.trains, trains: s.game.rail.trains.trains.map(t => ({ ...t, coal: STOCK.locos[t.loco].bunker, wear: 0, broke: 0, limp: 0, auto: true, work: '' })) } } } }),
  // v26 -> v27: every industry counts as just collected from
  26: s => ({ ...s, v: 27, game: { ...s.game, wood: { ...s.game.wood, industries: s.game.wood.industries.map(i => [i[0], i[1], i[2], i[3], i[4] ?? 0, i[5] ?? 0, 0]) } } }),
  // v25 -> v26: the books over time begin now
  25: s => ({ ...s, v: 26, game: { ...s.game, books: { months: [], stations: [], trains: [] } } }),
  // v24 -> v25: the people of older games go anywhere
  24: s => ({ ...s, v: 25, game: { ...s.game, pax: { ...s.game.pax, waiting: s.game.pax.waiting.map(q => [...q.slice(0, 4), 0, []]), riders: s.game.pax.riders.map(([id, gs]) => [id, gs.map(g => [...g.slice(0, 5), null])]) } } }),
  // v23 -> v24: no village has earned growth points yet, no news
  23: s => ({ ...s, v: 24, game: { ...s.game, villages: { list: s.game.villages, points: [] }, news: [] } }),
  // v22 -> v23: every village is as the generator made it
  22: s => ({ ...s, v: 23, game: { ...s.game, villages: [] } }),
  // v21 -> v22: no station has a rating yet (it starts with its next train), nobody has waited
  21: s => ({ ...s, v: 22, game: { ...s.game, pax: { ...s.game.pax, waiting: s.game.pax.waiting.map(([id, n, acc]) => [id, n, acc, 0]), ratings: [] } } }),
  // v20 -> v21: no station is a terminus with a concourse yet
  20: s => ({ ...s, v: 21, game: { ...s.game, rail: { ...s.game.rail, stations: { ...s.game.rail.stations, stations: s.game.rail.stations.stations.map(r => [...r.slice(0, 11), Array.isArray(r[11]) ? [...r[11], 0] : r[11], 0]) } } } }),
  // v19 -> v20: no building has footbridge stairs beside it yet (they come when the station changes)
  19: s => ({ ...s, v: 20, game: { ...s.game, rail: { ...s.game.rail, stations: { ...s.game.rail.stations, stations: s.game.rail.stations.stations.map(r => [...r.slice(0, 11), Array.isArray(r[11]) ? [...r[11], 0] : r[11]]) } } } }),
  // v18 -> v19: where a station's building stands is worked out on loading
  18: s => ({ ...s, v: 19, game: { ...s.game, rail: { ...s.game.rail, stations: { ...s.game.rail.stations, stations: s.game.rail.stations.stations.map(r => [...r.slice(0, 11), null]) } } } }),
  // v17 -> v18: nobody is in a doorway
  17: s => ({ ...s, v: 18, game: { ...s.game, pax: { ...s.game.pax, boarding: [] } } }),
  // v16 -> v17: stops may name a platform, via points between them
  16: s => ({ ...s, v: 17, game: { ...s.game, rail: { ...s.game.rail, trains: { ...s.game.rail.trains, trains: s.game.rail.trains.trains.map(t => ({ ...t, any: false, cut: false, orders: (t.orders || []).map(([id, mode]) => [id, mode, null, null]) })) } } } }),
  // v15 -> v16: which train a train waits for
  15: s => ({ ...s, v: 16, game: { ...s.game, rail: { ...s.game.rail, trains: { ...s.game.rail.trains, trains: s.game.rail.trains.trains.map(t => ({ ...t, behind: 0, atRed: false })) } } } }),
  // v14 -> v15: no signals, nothing claimed yet
  14: s => ({ ...s, v: 15, game: { ...s.game, signals: [], rail: { ...s.game.rail, trains: { ...s.game.rail.trains, trains: s.game.rail.trains.trains.map(t => ({ ...t, res: [] })) } } } }),
  // v13 -> v14: the track is as new, no repair jobs
  13: s => ({ ...s, v: 14, game: { ...s.game, wear: [], rail: { ...s.game.rail, trains: { ...s.game.rail.trains,
    trains: s.game.rail.trains.trains.map(t => ({ ...t, job: [], mending: 0 })) } } } }),
  // v12 -> v13: no train has a route yet
  12: s => ({ ...s, v: 13, game: { ...s.game, rail: { ...s.game.rail, trains: { ...s.game.rail.trains,
    trains: s.game.rail.trains.trains.map(t => ({ ...t, orders: [], at: 0, calling: false, depotRun: '', turns: null, lost: 0 })) } } } }),
  // v11 -> v12: the iron and the coal of the depots go into the stores; the books of coal and iron become the market's
  11: s => {
    const w = s.game.wood, up = w.upkeep, m = s.game.money, zero = () => ({ wood: 0, iron: 0, coal: 0 }), flow = () => ({ in: zero(), out: zero() });
    const books = b => ({ ...b, market: (b.coal || 0) + (b.iron || 0) }), { upkeep, ...rest } = w;
    const loads = w.gantry.loads.map(([id, l]) => [id, l.map(([t, from, tick, k]) => [t, from, tick, k === 'ore' ? 'iron' : k || ''])]);
    return { ...s, v: 12, game: { ...s.game, money: { ...m, month: books(m.month), last: books(m.last), total: books(m.total) },
      wood: { ...rest, bulk: w.bulk.map(([id, m]) => [id, { ...m, got: 0, kind: '' }]), gantry: { ...w.gantry, loads }, stores: { have: { ...STORES.start, iron: up.iron, coal: STORES.start.coal + up.stages.reduce((a, x) => a + x[1], 0) }, level: { wood: 1, iron: 1, coal: 1 }, autoCoal: true, month: flow(), last: flow() } } } };
  },
  8: s => ({ ...s, v: 9, game: { ...s.game, money: { pace: 'normal', cash: MONEY.start, loan: 0, month: {}, last: {}, total: {}, trains: [] }, pax: { waiting: [], riders: [] } } }),
};

/** Bring any known older save up to SAVE_VERSION. */
export function migrate(s) {
  let v = s.v;
  while (v < SAVE_VERSION) {
    const m = MIGRATIONS[v];
    if (!m) throw new SaveError(`it is from version ${v}, which can no longer be converted`);
    s = m(s); v = s.v;
  }
  return s;
}

/** Check a parsed save, convert it if old, and return it. Throws SaveError with a clear reason. */
export function readSave(s) {
  if (!s || typeof s !== 'object') throw new SaveError('the file is not a Stoomlijn save');
  if (s.v === 1 && s.seed !== undefined && !s.format) s = { ...s, format: FORMAT };   // bare v1 snapshot
  if (s.format !== FORMAT) throw new SaveError('the file is not a Stoomlijn save');
  if (!Number.isInteger(s.v) || s.v < 1) throw new SaveError('its version number is missing');
  if (s.v > SAVE_VERSION) throw new SaveError(`it was made by a newer version of the game (save v${s.v}, this game reads up to v${SAVE_VERSION}); reload to update`);
  s = migrate(s);
  const g = s.game;
  if (!g || typeof g.seed !== 'string' || !g.seed) throw new SaveError('its world seed is missing');
  if (!Number.isInteger(g.size) || g.size % 16 || g.size < 16 || g.size > 2048) throw new SaveError(`its map size (${g.size}) is not one the game knows`);
  if (!Number.isInteger(g.tick) || g.tick < 0) throw new SaveError('its game time is damaged');
  if (!g.rng || !Array.isArray(g.rng.s) || g.rng.s.length !== 4) throw new SaveError('its random state is damaged');
  if (!g.edits || !Array.isArray(g.edits.corners) || !Array.isArray(g.edits.ground) || !Array.isArray(g.edits.flags)) throw new SaveError('its terrain edits are damaged');
  if (!Array.isArray(g.track)) throw new SaveError('its track is damaged');
  if (!g.villages || !Array.isArray(g.villages.list) || !Array.isArray(g.villages.points) || !Array.isArray(g.news) || !Array.isArray(g.places) || !g.books || !['months', 'stations', 'trains'].every(k => Array.isArray(g.books[k]))) throw new SaveError('its villages are damaged');
  if (!Array.isArray(g.spans)) throw new SaveError('its bridges and tunnels are damaged');
  if (!g.rail || !g.rail.stations || !g.rail.trains) throw new SaveError('its stations and trains are damaged');
  if (!g.wood || !Array.isArray(g.wood.industries) || !g.wood.gantry || !Array.isArray(g.wood.gantry.cranes) || !Array.isArray(g.wood.bulk) || !g.wood.stores) throw new SaveError('its industries are damaged');
  if (!g.money || !Array.isArray(g.money.trains) || !g.pax || !Array.isArray(g.pax.waiting) || !Array.isArray(g.pax.riders) || !Array.isArray(g.pax.ratings)) throw new SaveError('its money or passengers are damaged');
  try { g.gen = normGen(g.gen); } catch (e) { throw new SaveError(e.message); }
  s.meta = s.meta || {};
  return s;
}
