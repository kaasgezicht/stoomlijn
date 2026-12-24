// The models of the style study (PLAN §68), each drawn for S pixels a world unit.
import { villa } from './villa.js';
import { stationFront } from './station.js';
import { dr01 } from '../locos/dr01.js';

export const STUDY = { villa, station: stationFront, engine: dr01 };
