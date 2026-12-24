// The other half of long1.test.js: a game at the long pace, where money is tight.
import test from 'node:test';
import { company } from './autoplayer.js';

test('five years of a long game: slower, but never at a loss, and no train stands still for good', () => { company('a', 5, { pace: 'long', lines: 2 }); });
