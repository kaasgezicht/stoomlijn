// What lives and moves beside the track, in the detailed style for 2x and 4x (PLAN §89): name -> { body(S), turns }.
// 'folk.7' a person standing, 'folk.7#0'.. walking; 'sheep.graze', 'rabbit.hop', 'duck.swim'; 'signal.path#0' (stop) to '#4' (go).
import { person, KINDS, WALK } from './people.js';
import { sheep, rabbit, duck, SHEEP, RABBIT, DUCK } from './animals.js';
import { semaphore, RISE } from './signal.js';

const LIFE = {};
for (let k = 0; k < KINDS; k++) { LIFE[`folk.${k}`] = { body: S => person(S, k), turns: 4 }; for (let i = 0; i < WALK; i++) LIFE[`folk.${k}#${i}`] = { body: S => person(S, k, i), turns: 4 }; }
for (const [name, f, poses] of [['sheep', sheep, SHEEP], ['rabbit', rabbit, RABBIT], ['duck', duck, DUCK]]) for (const p of poses) LIFE[`${name}.${p}`] = { body: S => f(S, p), turns: 8 };
for (const kind of ['block', 'path', 'oneway']) for (let i = 0; i < RISE; i++) LIFE[`signal.${kind}#${i}`] = { body: S => semaphore(S, kind, i / (RISE - 1)), turns: 8, floor: 0 };
export { LIFE, RISE, WALK, KINDS };
