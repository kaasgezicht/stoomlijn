// What lives and moves beside the track, in the detailed style for 2x and 4x (PLAN §89): name -> { body(S), turns }.
// 'folk.7' a person standing, 'folk.7#0'.. walking; 'sheep.graze', 'rabbit.hop', 'duck.swim', 'cow0.lie', 'stag.graze', 'hen1.peck'; 'signal.path#0' (stop) to '#4' (go), 'signal.path2#04' for both directions.
import { person, KINDS, WALK } from './people.js';
import { sheep, rabbit, duck, SHEEP, RABBIT, DUCK } from './animals.js';
import { cow, deer, hen, COW, DEER, HEN } from './grazers.js';
import { crewman, POSES, MEN } from './crew.js';
import { semaphore, RISE } from './signal.js';

const LIFE = {};
for (let k = 0; k < KINDS; k++) { LIFE[`folk.${k}`] = { body: S => person(S, k), turns: 4 }; for (let i = 0; i < WALK; i++) LIFE[`folk.${k}#${i}`] = { body: S => person(S, k, i), turns: 4 }; }
for (const [name, f, poses] of [['sheep', sheep, SHEEP], ['rabbit', rabbit, RABBIT], ['duck', duck, DUCK], ['cow0', (S, p) => cow(S, p, 0), COW], ['cow1', (S, p) => cow(S, p, 1), COW], ['stag', (S, p) => deer(S, p, true), DEER], ['doe', (S, p) => deer(S, p, false), DEER], ['hen0', (S, p) => hen(S, p, 0), HEN], ['hen1', (S, p) => hen(S, p, 1), HEN]]) for (const p of poses) LIFE[`${name}.${p}`] = { body: S => f(S, p), turns: 8 };
for (let m = 0; m < MEN; m++) for (const p of POSES) LIFE[`crew${m}.${p}`] = { body: S => crewman(S, m, p), turns: 8 };      // the repair crew (crew.js)
for (const kind of ['block', 'path', 'oneway']) for (let i = 0; i < RISE; i++) LIFE[`signal.${kind}#${i}`] = { body: S => semaphore(S, kind, i / (RISE - 1)), turns: 8, floor: 0 };
for (const kind of ['block', 'path']) for (let i = 0; i < RISE; i++) for (let j = 0; j < RISE; j++) LIFE[`signal.${kind}2#${i}${j}`] = { body: S => semaphore(S, kind, i / (RISE - 1), j / (RISE - 1)), turns: 8, floor: 0 };      // for both directions, its two arms
export { LIFE, RISE, WALK, KINDS };
