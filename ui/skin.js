// The interface's look (PLAN §49, docs/style.md "The interface"): the frames of panels and buttons, painted here
// pixel by pixel in the world's colours and handed to ui/skin.css as CSS variables. One art pixel is 2 px.
// Buttons are enamel plates: light on the upper left, a lip below; pressed or chosen they sink and lose the lip.
import { toUrl, blank, RIM } from './pixelart.js';
import { ART } from './icons.js';

/** Faces of the plates: light edge, face, shade, lip, and the lettering on them. */
export const FACES = {
  btn: { h: '#5f86c4', f: '#2c4878', s: '#203661', l: '#101c36', ink: '#fbf4dc' },
  hover: { h: '#8fb0e0', f: '#3a5c94', s: '#2c4878', l: '#16264a', ink: '#ffffff' },
  on: { h: '#80601f', f: '#ddb954', s: '#fbeaa2', l: '#b38a33', ink: '#26140c' },
  go: { h: '#8fce96', f: '#2f6b41', s: '#205030', l: '#0f2a1c', ink: '#ffffff' },
  gohover: { h: '#b4e8b4', f: '#39794b', s: '#2f6b41', l: '#143726', ink: '#ffffff' },
  main: { h: '#fff3c2', f: '#ddb954', s: '#b38a33', l: '#6a4a14', ink: '#26140c' },
  bad: { h: '#e88a78', f: '#862726', s: '#6a1717', l: '#3d0d0d', ink: '#fff0e6' },
  warn: { h: '#e0b45a', f: '#6b4a18', s: '#4d3510', l: '#2c1e08', ink: '#fff0cc' },
  off: { h: '#5b5047', f: '#433a33', s: '#3a322c', l: '#2c2622', ink: '#a89a88' },
  dear: { h: '#8c5b45', f: '#4a2620', s: '#3f1f1a', l: '#26100c', ink: '#ffc2b0' },
};
const PLATE = ['.ooooooo.', 'ohhhhhhho', 'ohfffffso', 'ohfffffso', 'ohfffffso', 'ohfffffso', 'ohsssssso', 'olllllllo', '.ooooooo.'];
const SUNK = ['.........', '.ooooooo.', 'osssssss o', 'osfffffho', 'osfffffho', 'osfffffho', 'osfffffho', 'ohhhhhhho', '.ooooooo.'].map(r => r.replace(' ', ''));
const FLAT = ['.ooooooo.', 'ohhhhhhho', 'ohfffffho', 'ohfffffho', 'ohfffffho', 'ohfffffho', 'ohfffffho', 'ohhhhhhho', '.ooooooo.'];

export const PANEL = { o: RIM, a: '#fbeaa2', b: '#ddb954', c: '#b38a33', d: '#80601f', e: '#4d3510', n: '#150a06', p: '#2e1a11', w: '#fff3c2' };
/** A brass frame of rings, each ring [upper left, lower right], with a rivet in the corners. */
function frame(rings, middle, rivet = 0) {
  const n = rings.length * 2 + 3, g = blank(n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = Math.min(x, y, n - 1 - x, n - 1 - y); g[y][x] = k >= rings.length ? middle : rings[k][x + y < n || (y === k || x === k) ? 0 : 1]; }
  for (const [x, y] of [[0, 0], [n - 1, 0], [0, n - 1], [n - 1, n - 1]]) g[y][x] = '.';
  if (rivet) for (const x of [rivet, n - 1 - rivet]) for (const y of [rivet, n - 1 - rivet]) { g[y][x] = 'w'; g[y + 1][x] = g[y][x + 1] = 'd'; }
  return g;
}
/** Dark walnut boards, a tile that repeats: seams and a little grain. */
function boards(base, seam, light, w = 48, h = 24) {
  const g = Array.from({ length: h }, () => Array(w).fill(base));
  for (let y = 0; y < h; y += 12) for (let x = 0; x < w; x++) { g[y][x] = seam; g[y + 1][x] = light; }
  for (const [x, y] of [[13, 0], [37, 12]]) for (let k = 0; k < 12; k++) g[y + k][x] = seam;
  for (const [x, y, n] of [[3, 5, 7], [22, 4, 9], [40, 8, 5], [17, 9, 6], [5, 17, 9], [20, 20, 8], [28, 16, 5], [42, 21, 5]]) for (let k = 0; k < n; k++) g[y][x + k] = light;
  return g;
}
const KNOB = ['.oooooo.', 'oaaaabco', 'oabbbcdo', 'oabddcdo', 'oabddcdo', 'oabddcdo', 'oabddcdo', 'oabbbcdo', 'obccccdo', 'odddddeo', '.oooooo.'].map(r => [...r]);

/** Every CSS variable of the look: { '--btn': 'url(...)', ... }. */
export function skin() {
  const out = {}, big = { scale: 8 };      // painted large, so a browser that turns them into pixels first keeps them sharp
  const plate = (rows, c) => toUrl(rows.map(r => [...r]), { ...big, colours: { o: RIM, ...c } }), metal = (g, o = {}) => toUrl(g, { ...big, colours: { ...PANEL, ...o } });
  for (const [k, c] of Object.entries(FACES)) { out[`--${k}`] = plate(k === 'on' ? SUNK : k === 'off' || k === 'dear' ? FLAT : PLATE, c); out[`--${k}-ink`] = c.ink; }
  for (const [k, c] of [['btn', FACES.btn], ['go', FACES.go], ['main', { h: '#b38a33', f: '#cba545', s: '#80601f' }], ['bad', FACES.bad], ['warn', FACES.warn]]) out[`--${k}-down`] = plate(SUNK, c);
  out['--panel'] = metal(frame(['oo', 'ac', 'bd', 'ce', 'nn'], 'p', 2)); out['--tray'] = metal(frame(['oo', 'cd', 'nn'], 'p'));
  out['--inset'] = metal(frame(['nn', 'on'], 'o'), { o: '#0f0a0a', n: '#5a3c22' }); out['--sign'] = metal(frame(['oo', 'ac', 'nn'], 'p'), { p: '#1d2b46' });
  out['--boards'] = toUrl(boards('p', 's', 'l'), { colours: { p: '#2e1a11', s: '#1e100a', l: '#362015' } });
  out['--knob'] = metal(KNOB);
  const box = rows => rows.map(r => [...r]), empty = ['oooooooooooo', 'oddddddddddo', ...Array(8).fill('odkkkkkkkkco'), "occccccccccco".slice(0, 12), 'oooooooooooo'];
  const ticked = empty.map(r => [...r]); for (const [x, y] of [[2, 5], [3, 6], [4, 7], [5, 6], [6, 5], [7, 4], [8, 3]]) for (const d of [0, 1]) ticked[y + d][x] = 'a';
  out['--box'] = metal(box(empty), { k: '#0f0a0a' }); out['--ticked'] = metal(ticked, { k: '#1d3a26' });
  for (const k of ['good', 'warn', 'info', 'dear', 'lock', 'coin']) out[`--i-${k}`] = toUrl(ART[k]);
  return out;
}
/** Put the look on the page. */
export function applySkin(root = document.documentElement) { for (const [k, v] of Object.entries(skin())) root.style.setProperty(k, v); }
