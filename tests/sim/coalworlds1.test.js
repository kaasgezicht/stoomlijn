// Without coal hardly a train runs dry on the open line (PLAN §125.2): three of the six worlds of §118.4 (coalworlds.js).
import test from 'node:test';
import { worlds } from './coalworlds.js';

test('no coal and nobody who buys: trains wait where coal will come, and go on when there is some', () => worlds(['d1', 's1', 'b2']));
