// Every part of stations and depots in the detailed style (PLAN §76): name -> { body(S) -> voxel parts, turns, clip, soft, style, glass }.
//   turns: how many headings it is made at · floor: the height of what its shadow falls on (0) · clip [x0, x1]: it goes on in the next tile, so what lies past the edge is cut off
//   soft: { x: [..], y: [..] } planes where it meets another part, without an outline · style: of render/detail.js
import * as B from './building.js';
import * as F from './platform.js';
import * as G from './grand.js';
import * as SHED from './shed.js';
import * as BR from './footbridge.js';
import { SLANT } from './slant.js';
import { depotShed, engineShed } from './depot.js';

const ON = [-8, 8], both = { clip: ON }, L = { clip: [-99, 8] }, R = { clip: [-8, 99] }, deck = { soft: { y: ON } };
const set = (k, T) => ({ [`${k}endL`]: { body: S => B.endPart(S, -1, T), ...L }, [`${k}endR`]: { body: S => B.endPart(S, 1, T), ...R }, [`${k}bay`]: { body: S => B.bayPart(S, T), ...both }, [`${k}door`]: { body: S => B.doorPart(S, T), ...both } });
// what a station on track that slants over the grid has too (render/slant.js) can be turned by eighths
const EIGHTHS = /^station\.(slant\.|cap|roofCap|lamp|bench$|luggage|tubs|clock|house|shelter|village\.|town\.|(endL|endR|bay|door)$)/;
const named = (pre, o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [pre + k, { turns: EIGHTHS.test(pre + k) ? 8 : 4, ...v }]));

export const STATIONS = {
  ...named('station.', {
    platform: { body: F.platform, ...both, ...deck }, island: { body: F.island, ...both, ...deck },
    capL: { body: S => F.cap(S, -1) }, capR: { body: S => F.cap(S, 1) }, islandCapL: { body: S => F.cap(S, -1, -8) }, islandCapR: { body: S => F.cap(S, 1, -8) },
    roof: { body: F.roofSide, ...both, floor: F.FLOOR }, islandRoof: { body: F.roofIsland, ...both, floor: F.FLOOR }, roofCapL: { body: S => F.roofCap(S, -1, 5.2, 8.5) }, roofCapR: { body: S => F.roofCap(S, 1, 5.2, 8.5) }, islandRoofCapL: { body: S => F.roofCap(S, -1, -4.8, 4.8) }, islandRoofCapR: { body: S => F.roofCap(S, 1, -4.8, 4.8) },
    lamp: { body: F.lamp }, bench: { body: S => F.bench(S) }, benches: { body: S => F.bench(S, true) }, luggage: { body: S => F.luggage(S) }, tubs: { body: S => F.tubs(S) }, fence: { body: F.fence, ...both }, clock: { body: S => F.hungClock(S) },
    house: { body: B.stationHouse }, shelter: { body: B.shelter }, plinthWide: { body: B.plinthWide }, ...set('', B.SMALL), ...set('village.', B.VILLAGE), ...set('town.', B.TOWN), ...set('junction.', B.JUNCTION),
    'grand.endL': { body: S => G.hallEnd(S, -1), ...L }, 'grand.endR': { body: S => G.hallEnd(S, 1), ...R }, 'grand.bay': { body: G.hallBay, ...both }, 'grand.door': { body: G.hallDoor, ...both }, 'grand.tower': { body: S => G.clockTower(S) }, 'grand.towerL': { body: S => G.clockTower(S, [1]) }, 'grand.towerR': { body: S => G.clockTower(S, [-1]) },
    subway: { body: S => G.subway(S, -2.6, 2.6) }, subwaySide: { body: S => G.subway(S, 5, 7.6) },
    ...Object.fromEntries([['', ''], ['Seat', 'seat'], ['Kiosk', 'kiosk']].map(([n, k]) => [`concourse${n}`, { body: S => G.concourse(S, k), soft: { x: ON, y: ON } }])),
    ...Object.fromEntries(Object.entries(SLANT).map(([k, v]) => [`slant.${k}`, v])),
  }),
  ...named('shed.', { girder: { body: S => SHED.girder(S, false), ...both }, column: { body: S => SHED.girder(S, true), ...both },
    ...Object.fromEntries([1, 1.5, 2, 2.5, 3].flatMap(w => [[`rib.${w * 10}`, { body: S => SHED.rib(S, w), ...both }], [`glass.${w * 10}`, { body: S => SHED.glass(S, w), ...both, style: 'bare', glass: 64 }], [`screen.${w * 10}`, { body: S => SHED.screen(S, w), style: 'bare', glass: 64 }], [`bars.${w * 10}`, { body: S => SHED.bars(S, w) }]])) }),
  // the footbridge, R: stairs to the model's +x, L: to -x
  ...named('footbridge.', Object.fromEntries([['deck', BR.deck], ['side', BR.sideStairs], ['island', BR.islandStairs], ['ground', BR.groundStairs]].flatMap(([k, f]) => [['R', 1], ['L', -1]].map(([n, d]) => [`${k}.${n}`, { body: S => f(S, d), soft: { y: ON } }])))),
  'depot.shed': { body: depotShed, turns: 8 }, 'depot.engines': { body: engineShed, turns: 8 },
};
const BOARD = 'station.sign:';
/** The name board of a station, written out. */
export const boardOf = name => BOARD + F.nameLines(name).join(' ');
/** A part by its name; undefined if there is none. */
export const partOf = name => STATIONS[name] || (name.startsWith(BOARD) ? { body: S => F.nameBoard(S, name.slice(BOARD.length)), turns: 8 } : undefined);
