// Water animation: the chunk images keep a code per water pixel (terrainfx.js) and the
// compositor colours it from one of these tables, a new one a few times a second.
// Still water shimmers in place, rivers carry streaks downstream, foam rolls and falls.
import { C } from './voxel.js';
import { WATER } from './sunlight/lamps.js';
import { W_STILL, W_FLOW, W_FOAM } from './terrainfx.js';

export const FRAMES = 8, FRAME_MS = 160;
const BLUES = ['#2e5f8a', '#3b78a6', '#4f92c0', '#5d9dc8', '#79b5dc', '#b8e0f2'].map(C);
const FOAM = ['#7fb3d3', '#a9d2e8', '#d6ecf6', '#ffffff'].map(C);

function table(t) {
  const lut = new Uint32Array(256);
  for (let code = 64; code < 256; code++) {
    const kind = code >> 6, shade = (code >> 3) & 7, phase = code & 7;
    if (kind === W_STILL) lut[code] = BLUES[Math.min(5, shade + (((phase + t) & 7) === 0 ? 1 : 0))];
    else if (kind === W_FLOW) { const p = (phase - t) & 7; lut[code] = BLUES[Math.min(5, shade + (p === 0 ? 2 : p === 1 ? 1 : 0))]; }
    else if (kind === W_FOAM) lut[code] = FOAM[Math.min(3, (((phase + t) & 3) < 2 ? 2 : 1) + (shade >= 3 ? 1 : 0))];
  }
  return lut;
}

/** The colour tables, one per animation frame. */
export const WATER_LUTS = Array.from({ length: FRAMES }, (_, t) => table(t));
/** The same, marked in their alpha so that the improved lighting knows them (render/sunlight/). */
export const MARKED_LUTS = WATER_LUTS.map(l => l.map(c => (c ? (c & 0xffffff | WATER << 24) >>> 0 : 0)));
/** All brightnesses of water in one row, from deep blue to white foam, and for each picture and code its place there in tenths (render/fineland.js). */
export const WATER_RAMP = [...BLUES, ...FOAM];
export const WATER_LEVELS = WATER_LUTS.map(l => Uint8Array.from(l, c => (c ? WATER_RAMP.indexOf(c) * 10 + 5 : 0)));
/** Which frame to show at a time in ms. */
export const waterFrame = ms => Math.floor(ms / FRAME_MS) % FRAMES;
