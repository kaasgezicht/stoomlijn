// node tools/oldsave.js: keeps a save of the game as it is now for tests/sim/oldsaves.test.js, as tests/sim/saves/v<SAVE_VERSION>.json.gz.
// Run it before raising SAVE_VERSION: the test then checks for ever that such a save loads and plays on. (v2 to v36 were made in
// step M2b by running the game as it was at the commit that brought each version.) The automatic player builds a village line, a
// wood line and coal and iron lines with money to spare, adds a track, and the world runs for 30 days with goods and people on board.
import { gzipSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { World } from '../sim/world.js';
import { SAVE_VERSION } from '../sim/save.js';
import { AutoPlayer } from '../tests/sim/autoplayer.js';

const w = new World('d1', { size: 256 }), a = new AutoPlayer(w), made = [];
const rich = () => { w.money.cash = 4e5; Object.assign(w.stores.have, { wood: 500, iron: 600, coal: 500 }); w.passengers.carried = Math.max(1500, w.passengers.carried); w.industries.wood = 300; };
rich(); made.push(a.expand()); rich(); made.push(a.wood());
for (let k = 0; k < 2; k++) { rich(); made.push(a.works()); }
rich(); const s = w.stations.list.get(a.lines[0].stations[0]); made.push([1, -1].some(d => !w.builder.addTracks(s.id, d, 1, true).why));
if (made.some(m => !m)) throw new Error(`not all could be built: ${made.map(Boolean)}`);
for (let i = 0; i < 9000; i++) w.step();
const z = gzipSync(JSON.stringify(w.toSave({ name: `v${SAVE_VERSION}` })), { level: 9 });
writeFileSync(new URL(`../tests/sim/saves/v${SAVE_VERSION}.json.gz`, import.meta.url), z);
console.log(`v${SAVE_VERSION}: ${(z.length / 1024).toFixed(1)} KB, ${w.trains.list.size} trains, ${w.stations.list.size} stations`);
