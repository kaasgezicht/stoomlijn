// Quiet parlour music for one piano (PLAN §96), composed by rule from a number: the same number gives the same piece. A tune of two eight-bar
// strains, A A' B A', over chords of the time, a little figure that comes back, the tune ending on the home note. Pure.
import { dice } from './synth.js';

const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10];
// each strain: a chord a bar (1 = on the home note), the first ending open, the second closed
const A = [[1, 1, 4, 1, 6, 2, 5, 5], [1, 5, 6, 3, 4, 1, 2, 5], [1, 6, 2, 5, 1, 4, 5, 5], [1, 3, 4, 1, 4, 1, 2, 5]], CLOSE = [4, 5, 1, 1], B = [[4, 4, 1, 1, 2, 2, 5, 5], [6, 3, 4, 1, 6, 2, 5, 5], [5, 5, 1, 1, 4, 2, 5, 5]];
// rhythms of the tune in a bar, in beats
const FIGURES = { 3: [[2, 1], [1, 1, 1], [1.5, 0.5, 1], [1, 0.5, 0.5, 1], [0.5, 0.5, 1, 1]], 4: [[2, 1, 1], [1.5, 0.5, 2], [1, 1, 2], [1, 0.5, 0.5, 1, 1], [2, 2]] };

/** The piece: { beat (seconds a beat), meter, key, minor, length (seconds), notes: [{ t, d, m (midi), v }] }. calm: slower and softer, for the night. */
export function compose(seed, calm = false) {
  const R = dice(seed * 7919 + 13), pick = a => a[Math.floor(R() * a.length)], meter = R() < 0.6 ? 3 : 4, minor = R() < 0.25, scale = minor ? MINOR : MAJOR, key = 60 + pick([-5, -3, -1, 0, 2, 3, 5]), beat = 60 / ((calm ? 72 : 92) + R() * 16), broken = R() < 0.5;
  const at = d => key + 12 * Math.floor(d / 7) + scale[((d % 7) + 7) % 7], notes = [], sharp = (m, c) => (minor && c === 5 && ((m - key) % 12 + 12) % 12 === 10 ? m + 1 : m);      // the leading note of a minor key
  const add = (t, d, m, v) => notes.push({ t: t * beat, d: d * beat, m, v: v * (calm ? 0.8 : 1) });
  const figure = [pick(FIGURES[meter]), pick(FIGURES[meter])], lead = [0, 1, 2, 3, 4].map(() => pick([-1, 1, 1, 2, -2]));
  /** The tune over chords, starting near the scale step `from`; the same figure in bars 1, 3, 5. */
  const melody = (chords, from, closed, high) => {
    let d = from; return chords.map((c, bar) => {
      const last = bar === chords.length - 1, before = closed && bar === chords.length - 2, rhythm = last || before ? (before && !last ? [meter - 1, 1] : [meter]) : figure[bar % 2], tones = [c - 1, c + 1, c + 3], near = x => { let best = 0, off = 99; for (const q of tones) for (const o of [-7, 0, 7, 14]) { const e = Math.abs(q + o - x) + (q + o > high + 5 ? 9 : 0) + (q + o < -3 ? 9 : 0); if (e < off) { off = e; best = q + o; } } return best; };
      if (closed && last) { d = Math.round(d / 7) * 7; return [[d, meter]]; }
      return rhythm.map((len, i) => { if (i === 0) d = near(d + (bar % 4 === 0 && bar ? 0 : lead[bar % 5])); else if (len >= 1 && i === rhythm.length - 1) d = near(d + Math.sign(lead[(bar + i) % 5])); else d += Math.sign(lead[(bar % 2) + i] || 1); d = Math.max(-3, Math.min(high + 5, d)); return [d, len]; });
    });
  };
  const chordsA = pick(A), chordsB = pick(B), one = melody(chordsA, 4, false, 7), two = one.slice(0, 4).concat(melody([...CLOSE], 4, true, 7)), three = melody(chordsB, 7, false, 9), again = [...chordsA.slice(0, 4), ...CLOSE];
  let bar = 0;
  const play = (tune, chords, v) => tune.forEach((line, i) => {
    const t0 = bar * meter, c = chords[i], slow = i % 4 === 3 ? 0.92 : 1, bass = sharp(at(c - 1), c) - 24, tones = [c - 1, c + 1, c + 3].map(q => { let m = sharp(at(q), c); while (m > key + 1) m -= 12; while (m < key - 13) m += 12; return m; }).sort((a, b) => a - b); let t = t0;
    for (const [d, len] of line) { add(t + 0.015, len * 0.98, sharp(at(d), c), (0.62 + (t === t0 ? 0.1 : 0) + R() * 0.06) * v * slow); t += len; }
    add(t0, meter * 0.95, bass, 0.42 * v);
    if (broken) for (let k = 1; k < meter * 2; k++) add(t0 + k / 2, 0.9, tones[[0, 1, 2, 1][(k - 1) % 4]], 0.2 * v); else for (let k = 1; k < meter; k++) if (meter === 3 || k !== 2) for (const m of tones) add(t0 + k, 0.7, m, 0.19 * v); else add(t0 + k, 0.9, sharp(at(c + 3), c) - 24, 0.28 * v);
    bar++;
  });
  play(one, chordsA, 0.85); play(two, again, 0.95); play(three, chordsB, 1); play(two, again, 0.85);
  const end = bar * meter; for (const [k, m] of [key - 24, key - 12, key - 12 + scale[2], key - 5, key].entries()) add(end + k * 0.09, meter, m, 0.4);
  notes.sort((a, b) => a.t - b.t); return { beat, meter, key, minor, length: (end + meter + 1) * beat, notes };
}
