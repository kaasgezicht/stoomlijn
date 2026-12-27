// Without coal hardly a train runs dry on the open line (PLAN §125.2): the other three of the six worlds of §118.4 (coalworlds.js).
import test from 'node:test';
import { worlds } from './coalworlds.js';

test('no coal and nobody who buys: trains wait where coal will come, and go on when there is some', () => worlds(['g7', 'k4', 'h1']));
