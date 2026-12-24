// Long games with the automatic player (PLAN §99): villages, second trains, wood, coal and iron, for years. Nothing may get stuck and stay so.
import test from 'node:test';
import { company } from './autoplayer.js';

test('five years at the normal pace: a company of all trades earns, and no train stands still for good', () => { company('s1', 5, { lines: 3, fair: true }); });
