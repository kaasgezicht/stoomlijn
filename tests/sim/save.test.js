// Saves: round trip, terrain edits, migration from old versions, clear errors, compression.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { asOld } from './oldgame.js';
import { World } from '../../sim/world.js';
import { readSave, SaveError, SAVE_VERSION } from '../../sim/save.js';
import { pack, unpack } from '../../core/compress.js';

function played() {
  const w = new World('round', { size: 64 });
  for (let i = 0; i < 1234; i++) w.step();
  w.rng.next(); w.rng.next();
  w.map.setCorner(10, 12, 20); w.map.setCorner(11, 12, 19); w.map.setGround(5, 5, 1);
  return w;
}

test('save -> JSON -> load gives the identical world, and it stays identical', () => {
  const a = played();
  const b = World.fromSave(JSON.parse(JSON.stringify(a.toSave({ name: 'x' }))));
  assert.equal(b.hash(), a.hash());
  assert.equal(b.map.hash(), a.map.hash());
  assert.equal(b.tick, 1234);
  for (let i = 0; i < 500; i++) { a.step(); b.step(); }
  assert.equal(b.hash(), a.hash());
  assert.equal(a.rng.next(), b.rng.next());
});

test('only edits are stored, and they survive a second round trip', () => {
  const a = played(), s = a.toSave();
  assert.equal(s.game.edits.corners.length, 4);       // two corners: [delta, value] each
  assert.equal(s.game.edits.ground.length, 2);
  const b = World.fromSave(JSON.parse(JSON.stringify(s)));
  const c = World.fromSave(JSON.parse(JSON.stringify(b.toSave())));
  assert.equal(c.map.corner(10, 12), 20);
  assert.equal(c.map.groundAt(5, 5), 1);
  assert.equal(c.hash(), a.hash());
});

test('a v1 save (A1-A3 snapshot) is converted', () => {
  const w = new World('old', { size: 64 });
  for (let i = 0; i < 50; i++) w.step();
  const v1 = JSON.parse(JSON.stringify(w.snapshot()));
  const s = readSave(v1);
  assert.equal(s.v, SAVE_VERSION);
  for (const i of w.industries.list.values()) i.prog = 0;        // a v1 snapshot knows nothing of the mines' winding
  assert.equal(World.fromSave(v1).hash(), asOld(w).hash());
});

test('broken saves give clear reasons, never a crash', () => {
  const good = played().toSave();
  const cases = [
    [null, /not a Stoomlijn save/],
    [{ hello: 1 }, /not a Stoomlijn save/],
    [{ ...good, v: 99 }, /newer version/],
    [{ ...good, v: 'x' }, /version number/],
    [{ ...good, game: { ...good.game, seed: '' } }, /seed/],
    [{ ...good, game: { ...good.game, size: 300 } }, /map size/],
    [{ ...good, game: { ...good.game, tick: -5 } }, /game time/],
    [{ ...good, game: { ...good.game, rng: { s: [1] } } }, /random state/],
    [{ ...good, game: { ...good.game, edits: { corners: [999999999, 3], ground: [] } } }, /terrain edits/],
    [{ ...good, game: { ...good.game, edits: { corners: [1], ground: [] } } }, /terrain edits/],
  ];
  for (const [s, re] of cases) assert.throws(() => World.fromSave(s), e => e instanceof SaveError && re.test(e.message), JSON.stringify(s)?.slice(0, 60));
});

test('compressed round trip, and junk bytes give a clear error', async () => {
  const s = played().toSave({ name: 'z' });
  const bytes = await pack(s);
  assert.ok(bytes.length < JSON.stringify(s).length);
  assert.deepEqual(await unpack(bytes), s);
  assert.deepEqual(await unpack(new TextEncoder().encode(JSON.stringify(s))), s);   // plain JSON works too
  await assert.rejects(unpack(new Uint8Array([0x1f, 0x8b, 1, 2, 3])), /damaged/);
  await assert.rejects(unpack(new TextEncoder().encode('not json')), /damaged/);
});
