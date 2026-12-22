// The nameboards on the platforms (F2c, PLAN §35): white boards with the station's name in the pixel font,
// made as sprites when first seen (a name can be anything the player types). A board runs along the
// platform and is read from the front or, as it is lettered on both sides, from the back.
import { FONT, textWidth, glyphAt } from './font.js';
import { C } from './voxel.js';

const EDGE = 3, HIGH = 9, LOW = 3;                        // px beside the text, the board's height, its underside above the rails (world units)
const WHITE = C('#f4f1e6'), INK = C('#1b1b22'), RIM = C('#2a2d36');

/** A name as the font writes it: capitals, no accents, unknown signs as spaces. */
export const plain = name => [...String(name).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()].map(c => (FONT[c] ? c : ' ')).join('').replace(/ +/g, ' ').trim();

/** The text of a board at most `max` world units wide: the whole name, or as many words as fit with the next one's initial, or letters: { text, w (the board's width) }. */
export function boardText(name, max) {
  const fits = t => textWidth(t) + 2 * EDGE <= max, words = plain(name).split(' ');
  let text = words.join(' ');
  for (let n = words.length - 1; n > 0 && !fits(text); n--) { const some = words.slice(0, n).join(' '), more = `${some} ${words[n][0]}.`; text = fits(more) ? more : some; }
  while (text.length > 1 && !fits(text)) text = text.slice(0, -1).trim();
  return { text, w: textWidth(text) + 2 * EDGE };
}

const made = new Map();
/** The board as a sprite along axis (0: x, 1: y), its middle on the ground at the origin. Read from left to right on the screen; blank: without the letters (zoomed out they'd be a mess). */
export function boardSprite(text, axis, blank = false) {
  const key = `${axis}${blank ? '-' : ' '}${text}`; if (made.has(key)) return made.get(key);
  const w = textWidth(text) + 2 * EDGE, half = w >> 1, top = LOW + HIGH, rise = (half >> 1) + 1, h = top + 2 * rise, oy = -top - rise, col = new Uint32Array(w * h), dep = new Float32Array(w * h).fill(-Infinity);
  const fall = i => Math.floor((axis ? half - i : i - half) / 2), put = (i, y, c, d) => { const k = (y - oy) * w + i; col[k] = c; dep[k] = d; };      // along x the board falls to the right, along y it rises
  for (let i = 0; i < w; i++) for (let row = 0; row < HIGH; row++) put(i, fall(i) - top + row, i === 0 || i === w - 1 || row === 0 || row === HIGH - 1 ? RIM : WHITE, (axis ? half - i : i - half) + top - row);
  let at = EDGE;                                           // each letter upright, a step lower or higher than the one before: slanted ones can't be read
  if (!blank) for (const ch of text) {
    const n = textWidth(ch), y = fall(at + (n >> 1)) - top + 2;
    for (let i = 0; i < n; i++) for (let row = 0; row < 5; row++) if (glyphAt(ch, i, row)) put(at + i, y + row, INK, (axis ? half - at - i : at + i - half) + top - row);
    at += n + 1;
  }
  const s = { w, h, ox: -half, oy, col, dep }; made.set(key, s); if (made.size > 400) made.delete(made.keys().next().value);
  return s;
}
