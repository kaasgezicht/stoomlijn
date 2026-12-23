// Every look a tree or bush can have (PLAN §81): kind, shape, age and turn, numbered, so that a chunk's list, the sprites of
// render/trees.js and those of render/finemake.js all mean the same. Few enough to keep them all, enough that neighbours differ:
// six of each tree, each turned its own way (making twice as many slowed the workers' start for little).
import { grow } from './plants.js';

const TURNS = [0.3, 2.4], ONE = [0], AGES = [0, 1, 2];
export const LOOKS = [];
const from = {};
const add = (name, kind, ages, shapes, look = {}, turns = TURNS) => { from[name] = { first: LOOKS.length, ages: ages.length, each: shapes * turns.length }; for (const age of ages) for (let v = 0; v < shapes; v++) for (const th of turns) LOOKS.push({ kind, v: v + age * 7, age, th: turns === ONE ? v * 2.1 + age : th, look }); };

for (const kind of ['oak', 'beech', 'birch', 'poplar', 'willow', 'chestnut', 'pine', 'spruce', 'larch', 'apple']) add(kind, kind, AGES, 2, {}, ONE);
add('golden', 'birch', AGES, 2, { leaf: 'golden' }, ONE);
add('bloom', 'apple', AGES, 1, { bloom: true });
add('may', 'thorn', AGES, 1); add('thorn', 'thorn', AGES, 1, { bloom: false });
add('dead', 'dead', AGES, 1);
for (const kind of ['bramble', 'gorse', 'fern', 'reed']) add(kind, kind, [1], 2);
add('sapling', 'sapling', [0], 1); add('youngBirch', 'sapling', [0], 1, { leaf: 'birch' });
add('stump', 'stump', [1], 2, {}, [0]); add('log', 'log', [1], 1, {}, [0.4, 1.9]);
add('hedgeX', 'hedge', [1], 2, {}, [0]); add('hedgeY', 'hedge', [1], 2, {}, [Math.PI / 2]);
export const NAMES = Object.keys(from);

/** The number of a look by name: age 0..2 (where the kind has ages), u 0..1 picks the shape and turn. */
export function lookOf(name, u, age = 0) { const f = from[name]; return f.first + Math.min(f.ages - 1, age) * f.each + Math.min(f.each - 1, Math.floor(u * f.each)); }
export const nameOf = id => NAMES.findLast(n => from[n].first <= id);
export const plantOf = id => { const l = LOOKS[id]; return grow(l.kind, l.v, l.age, l.look); };
