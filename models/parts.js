// What is made with a few headings from a recipe of its own: parts of stations and depots (models/stations/), machines (models/machines.js).
import { partOf as stationPartOf } from './stations/index.js';
import { machineOf } from './machines.js';

/** { body(S), turns, clip, soft, style, glass, floor } of a part by its name; undefined if there is none. */
export const partOf = name => machineOf(name) || stationPartOf(name);
