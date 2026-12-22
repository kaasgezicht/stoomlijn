// The models of the style study (PLAN §68), each drawn for S pixels a world unit.
import { villa } from './villa.js';
import { stationFront } from './station.js';
import { expressLoco } from '../locos/express.js';

export const STUDY = { villa, station: stationFront, engine: S => expressLoco(0.08, S > 1) };
