// Building rails on lands made for it: the short survey (PLAN §82.1) may never do worse than
// what was written down in railrecord.json: no fault more often, no new kind, nothing built less. R2 and
// R3 bring the numbers down (node tools/rails.js --record). The whole survey: node tools/rails.js.
import { readFileSync } from 'node:fs';
import { holds } from './railsurvey.js';

const record = JSON.parse(readFileSync(new URL('./railrecord.json', import.meta.url)));
for (const group of ['turns', 'pairs', 'chains', 'banks', 'stations', 'joints', 'layouts']) holds(group, record[group]);
