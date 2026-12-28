// No false alert about trains that earn nothing, in whole games (PLAN §124.3, wrongworlds.js).
import test from 'node:test';
import { calm } from './wrongworlds.js';

for (const s of ['k4', 'h1']) test(`${s}: three years without a false alert`, () => calm(s));
