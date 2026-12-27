// Saves of every version (step M2b): each file in saves/ was written by the game as it was then (tools/oldsave.js makes the next one).
// Each must load with all its track, stations and trains, go on running, and be the same world after saving again.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { existsSync, readFileSync } from 'node:fs';
import { World } from '../../sim/world.js';
import { visitAll } from '../../sim/rail/allstops.js';
import { SAVE_VERSION } from '../../sim/save.js';

const at = v => new URL(`saves/v${v}.json.gz`, import.meta.url), read = v => JSON.parse(gunzipSync(readFileSync(at(v))));

test('there is a real save of every version', () => {
  for (let v = 2; v <= SAVE_VERSION; v++) { assert.ok(existsSync(at(v)), `no save of v${v}: make it with tools/oldsave.js, from the game as it was at that version`); assert.equal(read(v).v, v); }
});

for (let v = 2; v <= SAVE_VERSION; v++) if (existsSync(at(v))) test(`a save of v${v} loads whole and plays on`, () => {
  const s = read(v), g = s.game, w = World.fromSave(structuredClone(s)), T = w.trains.list, trains = g.rail?.trains.trains || [];
  assert.equal(w.tick, g.tick); assert.deepEqual(w.track.export(), g.track || []); assert.equal(w.track.spans.size, g.spans?.length || 0);
  assert.equal(T.size, trains.length); assert.equal(w.stations.list.size, g.rail?.stations.stations.length || 0);
  if (g.money) assert.equal(w.money.cash, g.money.cash);
  const people = [...w.passengers.riders?.values?.() || []].flat().length, load = (g.pax?.riders || []).flatMap(r => r[1]).length; assert.equal(people, load, 'everyone still on board');
  const went = new Set(), called = new Set(), twin = World.fromSave(structuredClone(s));
  for (const q of [w, twin]) for (const t of q.trains.list.values()) if (q.orders.idle(t)) assert.ok(visitAll(q, t).n, 'a train without stops gets all that suit it (PLAN §119)');
  for (let i = 0; i < 2500; i++) { w.step(); if (i < 300) twin.step(); if (i === 299) assert.equal(twin.hash(), w.hash(), 'the same twice'); for (const t of T.values()) { if (t.v > 0) went.add(t.id); if (t.station) called.add(t.id); } }
  const own = [...T.values()].filter(t => !t.drive); assert.equal(own.filter(t => went.has(t.id)).length, own.length, 'every train runs'); assert.equal(own.filter(t => called.has(t.id)).length, own.length, 'and calls at a station');
  assert.ok(own.every(t => !t.lost)); assert.equal(w.stuck.list.length, 0); assert.ok(Number.isFinite(w.money.cash));
  const again = World.fromSave(JSON.parse(JSON.stringify(w.toSave()))); assert.equal(again.hash(), w.hash());
});
