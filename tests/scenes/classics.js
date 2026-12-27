// Our four Victorian engines redrawn (PLAN §73): the tank engine, the 4-4-0, the goods 0-6-0 and the heavy 2-8-0, as in the scene engines.
import { sheets } from './engines.js';
export { query, device, wander } from './engines.js';
export const run = sheets(['tank', 'mixed', 'goods', 'heavy'], 7, ['mixed', 'goods', 'heavy', 'tank']);
