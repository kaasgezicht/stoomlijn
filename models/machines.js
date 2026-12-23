// Every machine of the works and yards and what stands beside the track (PLAN §78): name -> { body(S, ph) -> voxel parts, phases (1), still, clip, low }.
//   phases: in how many steps it moves · still: it stays where it is, so it is kept in the still picture of 2x and 4x with its shadow; the rest is
//   drawn each frame · clip [x0, x1]: it goes on in the next tile, cut off there · low: shadows of the others fall on it
// All have four headings and are made on the device for 2x and 4x (render/finemake.js); what moves is baked for 1x too (models/index.js).
import { gantryBridge, trolley, grab, runway } from './wood/crane.js';
import { carriage as logCarriage, trunk, saw } from './wood/mill.js';
import { pitTrunk, boards, pitSaw, sawyer, MEN } from './wood/pit.js';
import { gallery, carriage, tube, feeder, pit, doors } from './bulk/loading.js';
import { windingWheel, cage, tub, TIPS } from './bulk/mine.js';
import { conveyor, belt, pile, skipCar, flame, tapping } from './bulk/furnace.js';
import { waterTower, waterArm, coalStage, coalChute } from './lineside/places.js';

const ON = [-8, 8], still = { still: true }, kinds = (name, f) => Object.fromEntries([['coal', 'coal'], ['iron', 'ore']].map(([k, m]) => [`${name}.${k}`, f(m)]));
const n = (phases, body) => ({ phases, body });

export const MACHINES = {
  'gantry.bridge1': { body: S => gantryBridge(S, 1) }, 'gantry.bridge2': { body: S => gantryBridge(S, 2) }, 'gantry.trolley': n(8, trolley), 'gantry.grab': n(8, grab),
  'gantry.rail': { body: S => runway(S), clip: ON, low: true, ...still }, 'gantry.railEnd': { body: S => runway(S, true), clip: [-8, 99], low: true, ...still },
  'mill.carriage': { body: logCarriage }, 'mill.trunk': { body: trunk }, 'mill.saw': n(4, saw),
  'pit.trunk': { body: pitTrunk }, 'pit.boards': { body: boards }, 'pit.saw': { body: pitSaw }, 'pit.top': n(MEN, (S, ph) => sawyer(S, ph, true)), 'pit.low': n(MEN, (S, ph) => sawyer(S, ph, false)),
  ...kinds('bulk.gallery', m => ({ body: S => gallery(S, m), clip: ON, ...still })), 'bulk.carriage': { body: carriage }, ...Object.fromEntries([0, 1, 2].map(k => [`bulk.tube${k}`, { body: S => tube(S, k) }])),
  'bulk.feeder': { body: feeder, ...still }, 'bulk.pit': { body: pit, clip: ON, low: true, ...still }, 'bulk.doors': n(8, doors),
  'mine.wheel': n(8, windingWheel), 'mine.cage': { body: cage }, 'mine.tub': n(TIPS, (S, ph) => tub(S, null, ph)), ...kinds('mine.tub', m => n(TIPS, (S, ph) => tub(S, m, ph))),
  'works.conveyor': { body: conveyor, ...still }, ...kinds('works.belt', m => n(8, (S, ph) => belt(S, m, ph))), ...kinds('works.pile', m => ({ ...n(8, (S, ph) => pile(S, m, ph)), ...still })),
  'works.skip': { body: S => skipCar(S, null) }, ...kinds('works.skip', m => ({ body: S => skipCar(S, m) })), 'works.flame': n(8, flame), 'works.tap': n(4, tapping),
  'line.water': { body: waterTower, ...still }, 'line.water.arm': n(16, (S, ph) => waterArm(S, ph * 16 / 15)), 'line.coal': { body: coalStage, ...still }, 'line.coal.chute': n(10, (S, ph) => coalChute(S, ph * 10 / 9)), 'line.coal.run': n(4, (S, ph) => coalChute(S, 1, ph)),
};
/** The name of a machine's picture at phase ph (0..1). */
export const stepOf = (name, ph = 0) => { const p = MACHINES[name].phases || 1; return p > 1 ? `${name}#${Math.floor((ph - Math.floor(ph)) * p + 1e-6) % p}` : name; };
const known = new Map();
/** One picture of a machine ('mine.wheel#3') as render/finemake.js wants it; undefined if there is none. */
export function machineOf(name) {
  if (known.has(name)) return known.get(name);
  const [key, k] = name.split('#'), d = MACHINES[key], ph = d && k !== undefined ? +k / d.phases : 0, o = d && { body: S => d.body(S, ph), turns: 4, clip: d.clip }; known.set(name, o); return o;
}
