// Every sound besides the trains', made by arithmetic (PLAN §96): name -> samples, -1..1. Pure and the same each time, so it is tested in
// Node; workers/sound.worker.js runs it once the first tap has woken the sound. A recording could take the place of any of them by its name.
export const RATE = 22050;
const TAU = Math.PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), secs = s => new Float32Array(Math.round(s * RATE));
export const dice = seed => { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/** White noise through a filter whose middle f(t) may move: 'low', 'band' or 'high'. */
function noise(out, seed, kind, f, q, amp) {
  const R = dice(seed); let lo = 0, ba = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE, w = 2 * Math.sin(Math.PI * Math.min(typeof f === 'function' ? f(t) : f, RATE / 6.5) / RATE), hi = R() * 2 - 1 - lo - ba / q; ba += w * hi; lo += w * ba;
    out[i] += (kind === 'low' ? lo : kind === 'high' ? hi : ba / Math.sqrt(q)) * (typeof amp === 'function' ? amp(t) : amp);
  }
  return out;
}
/** Pink noise: 3 dB less for every octave up (Paul Kellet's sum of one-pole filters), nothing below what a speaker can give. */
export function pink(out, seed) {
  const R = dice(seed); let a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0, low = 0; const cut = TAU * 30 / RATE;
  for (let i = 0; i < out.length; i++) {
    const w = R() * 2 - 1; a = 0.99886 * a + w * 0.0555179; b = 0.99332 * b + w * 0.0750759; c = 0.969 * c + w * 0.153852; d = 0.8665 * d + w * 0.3104856; e = 0.55 * e + w * 0.5329522; f = -0.7616 * f - w * 0.016898;
    const v = a + b + c + d + e + f + g + w * 0.5362; g = w * 0.115926; low += cut * (v - low); out[i] = v - low;
  }
  return out;
}
/** A gliding tone: f(t) Hz, amp(t), harmonics [strength of the 1st, 2nd, ...]; from, len in seconds. */
function tone(out, from, len, f, amp, harmonics = [1]) {
  let ph = 0; const a = Math.round(from * RATE), n = Math.min(out.length - a, Math.round(len * RATE));
  for (let i = 0; i < n; i++) { const t = i / RATE, hz = f(t); ph += hz / RATE; const v = amp(t); if (!v) continue; let s = 0; for (let k = 0; k < harmonics.length; k++) if (hz * (k + 1) < RATE * 0.45) s += harmonics[k] * Math.sin(TAU * ph * (k + 1)); out[a + i] += s * v; }
  return out;
}
/** Up in `a` seconds, down again at the end of len, bent by p. */
const hump = (len, a = 0.02, p = 1) => t => (t < 0 || t > len ? 0 : Math.min(1, t / a) * clamp((len - t) / (len - a), 0, 1) ** p);
/** An animal's throat: a buzz at f(t) whose harmonics are strong near the mouth's own notes, formants(t) = [[Hz, width, strength], ...]. */
function throat(len, f, formants, amp, breath = 0.05, seed = 1) {
  const out = secs(len), R = dice(seed), N = 40; let ph = 0, shake = 0, w = null;
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE; shake += (R() - 0.5 - shake) * 0.004; const hz = f(t) * (1 + shake * 1.5); ph += hz / RATE; const v = amp(t); if (v <= 0) continue;
    if (!w || i % 64 === 0) { const F = formants(t); w = Array.from({ length: N }, (_, k) => { const h = hz * (k + 1); if (h > RATE * 0.42) return 0; let g = 0.015; for (const [m, wide, s] of F) g += s * Math.exp(-(((h - m) / wide) ** 2)); return g / Math.sqrt(k + 1); }); }
    let s = 0; for (let k = 0; k < N; k++) if (w[k] > 0.002) s += w[k] * Math.sin(TAU * ph * (k + 1)); out[i] = (s + (R() - 0.5) * breath) * v;
  }
  return out;
}
/** Something struck: partials [[times f, strength, seconds to fade], ...], with a click of noise. */
function struck(out, from, f, partials, amp = 1, click = 0, seed = 3) {
  const R = dice(seed), a = Math.round(from * RATE); for (const [m, s, d] of partials) if (f * m < RATE * 0.45) for (let i = a; i < out.length; i++) { const t = (i - a) / RATE; if (t > d * 7) break; out[i] += Math.sin(TAU * f * m * t) * s * amp * Math.exp(-t / d); }
  for (let i = 0; i < 0.03 * RATE && a + i < out.length; i++) out[a + i] += (R() - 0.5) * click * Math.exp(-i / RATE / 0.006); return out;
}
const mix = (out, src, from, amp = 1) => { const a = Math.round(from * RATE); for (let i = 0; i < src.length && a + i < out.length; i++) out[a + i] += src[i] * amp; return out; };
/** The loudest point at `peak`. */
const level = (out, peak = 0.9) => { let m = 1e-9, mean = 0; for (const v of out) mean += v / out.length; for (let i = 0; i < out.length; i++) { out[i] -= mean; m = Math.max(m, Math.abs(out[i])); } for (let i = 0; i < out.length; i++) out[i] *= peak / m; return out; };
/** A loop of len seconds from make(len + fade): its end goes over into its start. What beats must beat a whole number of times in len. */
function loop(len, make, fade = 0.4) { const src = make(len + fade), n = Math.round(len * RATE), F = src.length - n, out = src.slice(0, n); for (let i = 0; i < F; i++) { const t = i / F; out[i] = src[i] * Math.sqrt(t) + src[n + i] * Math.sqrt(1 - t); } return level(out, 0.8); }
/** A sum of slow waves that fit in len, 0..1: gusts. */
const gust = (len, seed) => { const R = dice(seed), w = [1, 2, 3, 5].map(k => [k, R() * TAU, 1 / Math.sqrt(k)]); return t => clamp(0.5 + 0.22 * w.reduce((s, [k, p, a]) => s + a * Math.sin(TAU * k * t / len + p), 0), 0, 1); };

export const LOOPS = {
  rain: () => loop(5, L => { const out = noise(secs(L), 11, 'high', 1400, 0.8, 0.16), R = dice(12); noise(out, 13, 'band', 700, 0.7, 0.12); for (let k = 0; k < L * 60; k++) { const f = 1200 + R() * 2600, a = 0.05 + R() ** 3 * 0.25; tone(out, R() * (L - 0.05), 0.03, t => f * (1 + t * 6), hump(0.03, 0.002, 2), [a]); } return out; }),
  wind: () => loop(10, L => { const g = gust(10, 21); return noise(noise(secs(L), 22, 'band', t => 260 + 420 * g(t), 3.5, t => 0.25 + 0.75 * g(t) ** 1.5), 23, 'low', 190, 0.7, t => 0.3 + 0.4 * g(t)); }),
  stream: () => loop(14, L => { const g = gust(14, 31), out = pink(secs(L), 32); for (let i = 0; i < out.length; i++) out[i] *= 0.6 + 0.4 * g(i / RATE); return out; }),      // a river: soft pink noise that slowly rises and falls (PLAN §103)
  lake: () => loop(8, L => { const g = t => Math.max(0, Math.sin(TAU * t / 4)) ** 2 * 0.7 + Math.max(0, Math.sin(TAU * t / 8 * 3 + 2)) ** 3 * 0.4; return noise(noise(secs(L), 41, 'band', t => 380 + 300 * g(t), 0.8, t => 0.15 + 0.85 * g(t)), 42, 'high', 2500, 0.7, t => 0.08 * g(t)); }),
  crickets: () => loop(4, L => { const out = secs(L); for (const [f, every, at, a] of [[4300, 0.8, 0.1, 0.5], [4650, 1, 0.43, 0.32], [4080, 1.333333, 0.72, 0.26]]) for (let t0 = at; t0 < L - 0.2; t0 += every) for (let k = 0; k < 4; k++) tone(out, t0 + k * 0.042, 0.03, () => f, hump(0.03, 0.008), [a]); return out; }),
  crowd: () => loop(9, L => {      // many throats at once, none with words
    const out = noise(secs(L), 51, 'band', 420, 0.8, 0.02), R = dice(52), vowels = [[700, 1150], [480, 1800], [330, 2100], [420, 900], [600, 1500]];
    for (let k = 0; k < 70; k++) { const f0 = R() < 0.5 ? 95 + R() * 50 : 180 + R() * 70, len = 0.12 + R() * 0.24, [a, b] = vowels[Math.floor(R() * 5)], bend = (R() - 0.6) * 0.5; mix(out, throat(len, t => f0 * (1 + bend * t / len * 0.4), () => [[a, 130, 1], [b, 180, 0.4]], hump(len, 0.04), 0.03, 60 + k), R() * (L - len), 0.12 + R() * 0.2); } return out;
  }),
  saw: () => loop(3, L => { const out = noise(secs(L), 61, 'band', 2300, 2.5, t => 0.5 + 0.25 * Math.sin(TAU * 9 * t)); tone(out, 0, L, t => 412 + 5 * Math.sin(TAU * t), () => 0.12, [1, 0.7, 0.5, 0.6, 0.35, 0.3]); return noise(out, 62, 'band', 780, 2, 0.3); }),
  handsaw: () => loop(2.4, L => { const s = t => { const p = (t / 1.2) % 1; return p < 0.42 ? Math.sin(Math.PI * p / 0.42) : p > 0.5 && p < 0.92 ? -Math.sin(Math.PI * (p - 0.5) / 0.42) : 0; }; return noise(secs(L), 63, 'band', t => 1500 + (s(t) < 0 ? 700 : 200) * Math.abs(s(t)), 1.4, t => Math.abs(s(t)) ** 0.7 * (0.75 + 0.25 * Math.sin(TAU * 55 * t)) * (s(t) < 0 ? 0.55 : 1)); }, 0.2),
  furnace: () => loop(6, L => { const g = gust(6, 71); return noise(noise(noise(secs(L), 72, 'low', 130, 0.9, t => 0.8 + 0.3 * g(t)), 73, 'band', 480, 0.8, t => 0.16 + 0.14 * g(t)), 74, 'high', 3000, 0.8, t => (Math.sin(TAU * 3.5 * t) > 0.3 ? 0.025 : 0.008)); }),
  winding: () => loop(4, L => { const puff = t => Math.exp(-((t * 2.5) % 1) * 5) * ((t * 2.5) % 2 < 1 ? 1 : 0.75), out = noise(noise(secs(L), 81, 'band', 330, 1, t => puff(t)), 82, 'high', 2200, 0.8, t => 0.1 * puff(t)); return tone(out, 0, L, t => 84 + 3 * Math.sin(TAU * t * 2.5), () => 0.07, [1, 0.6, 0.4, 0.3]); }),
  crane: () => loop(2, L => { const out = secs(L), R = dice(92); for (let t = 0.02; t < L; t += 0.1) struck(out, t, 760 + R() * 90, [[1, 0.5, 0.018], [2.7, 0.35, 0.01], [4.1, 0.2, 0.006]], 0.7, 0.5, 90 + Math.round(t * 10)); return tone(noise(out, 91, 'band', 300, 1.5, 0.12), 0, L, () => 118, () => 0.07, [1, 0.7, 0.5, 0.3]); }, 0.1),
  pour: () => loop(3, L => { const out = noise(secs(L), 101, 'band', 620, 0.8, 0.16), R = dice(102); for (let k = 0; k < L * 130; k++) struck(out, R() * (L - 0.05), 380 + R() ** 2 * 2400, [[1, 1, 0.008 + R() * 0.012], [1.63, 0.6, 0.006]], 0.05 + R() ** 3 * 0.4, 0.15, k); return out; }),
  traction: () => loop(2, L => { const beat = t => Math.exp(-((t * 5) % 1) * 4.5) * [1, 0.7, 0.9, 0.7, 0.8][Math.floor(t * 5) % 5]; return tone(noise(secs(L), 111, 'band', 230, 0.9, t => beat(t)), 0, L, () => 62, t => 0.12 * beat(t) + 0.04, [1, 0.7, 0.5, 0.4, 0.3]); }, 0.1),
};

/** Birdsong: notes [start, seconds, from Hz, to Hz, loudness, trill Hz, trill depth]. */
const song = (len, notes) => { const out = secs(len); for (const [at, d, a, b, v = 1, r = 0, w = 0] of notes) tone(out, at, d, t => a + (b - a) * t / d + w * Math.sin(TAU * r * t), hump(d, Math.min(0.015, d / 3), 0.7), [v, v * 0.12]); return level(out, 0.7); };
const BELL = [[0.5, 0.45, 2.2], [1, 1, 1.5], [1.19, 0.55, 1.1], [1.5, 0.3, 0.8], [2, 0.6, 0.7], [2.52, 0.25, 0.4], [3.01, 0.2, 0.3], [4.1, 0.12, 0.2]];
export const SHOTS = {
  tit: () => song(1.5, [0, 1, 2].flatMap(k => [[0.05 + k * 0.42, 0.13, 5600, 5400], [0.22 + k * 0.42, 0.16, 4250, 4150, 0.8]])),
  robin: () => { const R = dice(202), n = []; for (let t = 0.02; t < 1.9;) { const d = 0.04 + R() * 0.12, a = 3000 + R() * 3200; n.push([t, d, a, a * (0.75 + R() * 0.5), 0.5 + R() * 0.5, 24, R() < 0.4 ? 260 : 0]); t += d + R() * 0.07; } return song(2.1, n); },
  blackbird: () => song(2.2, [[0.02, 0.2, 1900, 2300, 1], [0.26, 0.14, 2500, 2000, 0.9], [0.44, 0.3, 1750, 1820, 1, 7, 40], [0.8, 0.16, 2200, 2800, 0.9], [1, 0.28, 2350, 1950, 1], [1.36, 0.05, 4200, 5200, 0.35], [1.43, 0.06, 5000, 3900, 0.35], [1.52, 0.05, 4400, 5600, 0.3], [1.6, 0.1, 5200, 3600, 0.25]]),
  cuckoo: () => song(1.1, [[0.03, 0.2, 690, 680, 1], [0.42, 0.36, 548, 540, 0.9]]),
  owl: () => { const out = secs(3.4); for (const [at, d, v, r] of [[0.05, 0.6, 0.8, 0], [1.5, 0.12, 0.4, 0], [1.75, 1.5, 1, 13]]) tone(out, at, d, t => 415 - 30 * t / d, t => hump(d, 0.07)(t) * v * (r ? 0.7 + 0.3 * Math.sin(TAU * r * t) * Math.min(1, t * 2) : 1), [1, 0.1, 0.06]); return level(noise(out, 205, 'band', 420, 6, 0.004), 0.7); },
  rook: () => level(throat(0.42, t => 330 - 260 * t, () => [[1250, 350, 1], [1950, 300, 0.7], [700, 250, 0.4]], t => hump(0.42, 0.03, 0.6)(t) * (0.65 + 0.35 * Math.sin(TAU * 62 * t)), 0.5, 211), 0.75),
  gull: () => { const out = secs(1.9); for (const [at, d, v] of [[0.02, 0.62, 1], [0.75, 0.42, 0.85], [1.25, 0.34, 0.7]]) mix(out, throat(d, t => 640 + 420 * Math.sin(Math.PI * Math.min(1, t / d * 1.25)) ** 0.7, () => [[1500, 500, 1], [2700, 500, 0.6]], hump(d, 0.05, 0.6), 0.08, 212), at, v); return level(out, 0.7); },
  goose: () => { const out = secs(0.75); for (const [at, d, f] of [[0.01, 0.2, 400], [0.29, 0.34, 520]]) mix(out, throat(d, t => f * (1 + 0.12 * Math.sin(Math.PI * t / d)), () => [[1100, 260, 1], [1900, 300, 0.7]], hump(d, 0.02, 0.5), 0.15, 213), at); return level(out, 0.75); },
  cow: () => level(throat(2, t => 118 + 42 * Math.sin(Math.PI * Math.min(1, t / 1.7)) - (t > 1.5 ? (t - 1.5) * 60 : 0), t => { const o = clamp((t - 0.25) / 0.4, 0, 1); return [[260 + 330 * o, 130, 1], [750 + 300 * o, 200, 0.25 + 0.4 * o], [2300, 300, 0.08]]; }, hump(2, 0.25, 0.5), 0.05, 221), 0.8),
  sheep: () => level(throat(0.95, t => (225 - 25 * t) * (1 + 0.035 * Math.sin(TAU * 9 * t)), () => [[720, 170, 1], [1650, 260, 0.8], [2500, 300, 0.3]], t => hump(0.95, 0.05, 0.6)(t) * (0.6 + 0.4 * Math.sin(TAU * 9 * t)), 0.12, 222), 0.75),
  hen: () => { const out = secs(1.6); for (const [at, d, f] of [[0.02, 0.09, 420], [0.32, 0.08, 400], [0.6, 0.09, 430], [0.86, 0.45, 480]]) mix(out, throat(d, t => f * (1 + 0.5 * Math.sin(Math.PI * t / d)), () => [[1050, 260, 1], [2100, 350, 0.5]], hump(d, 0.012, 0.8), 0.2, 223), at, d > 0.2 ? 1 : 0.6); return level(out, 0.7); },
  duck: () => { const out = secs(0.95); for (let k = 0; k < 4; k++) mix(out, throat(0.15, t => 235 - 200 * t, () => [[950, 220, 1], [1500, 200, 0.9], [2600, 300, 0.4]], t => hump(0.15, 0.012, 0.7)(t) * (0.7 + 0.3 * Math.sin(TAU * 70 * t)), 0.3, 224 + k), 0.01 + k * 0.23, 1 - k * 0.17); return level(out, 0.7); },
  dog: () => { const out = secs(0.75); for (const [at, v] of [[0.01, 1], [0.36, 0.85]]) mix(out, throat(0.2, t => 300 + 230 * Math.sin(Math.PI * Math.min(1, t * 7)) - 500 * t, () => [[750, 220, 1], [1350, 260, 0.7]], hump(0.2, 0.012, 1), 0.35, 231), at, v); return level(out, 0.75); },
  bell: () => level(struck(secs(5), 0.005, 523, BELL, 0.5, 0.2), 0.8),
  hammer: () => level(struck(secs(0.8), 0.005, 1180, [[1, 1, 0.12], [2.76, 0.7, 0.07], [5.4, 0.4, 0.04]], 0.7, 1), 0.7),
  clank: () => { const out = secs(0.6); struck(out, 0.005, 640, [[1, 0.7, 0.05], [2.3, 0.6, 0.04], [3.9, 0.5, 0.03]], 0.8, 1); struck(out, 0.13, 520, [[1, 0.7, 0.07], [2.6, 0.5, 0.05], [4.4, 0.3, 0.03]], 0.6, 0.8, 4); return level(out, 0.7); },
  thud: () => { const out = noise(secs(0.8), 241, 'low', 260, 0.8, t => Math.exp(-t * 14)); tone(out, 0.003, 0.4, t => 92 - 70 * t, t => Math.exp(-t * 12), [0.9, 0.3]); for (const [at, f] of [[0.02, 340], [0.07, 270], [0.13, 390], [0.2, 300]]) struck(out, at, f, [[1, 0.35, 0.035], [2.1, 0.2, 0.02]], 1, 0.3, 5); return level(out, 0.85); },
  thunder: () => { const R = dice(251), rolls = Array.from({ length: 9 }, () => [R() * 3.6, 0.3 + R() * 0.7, 0.35 + R() * 0.9]), a = t => Math.min(1, t * 5) * (rolls.reduce((s, [at, v, d]) => s + (t > at ? v * Math.exp(-(t - at) / d) * Math.min(1, (t - at) * 14) : 0), 0) + 0.15) * clamp((6.4 - t) / 2.5, 0, 1); return level(noise(noise(secs(6.5), 252, 'low', t => 150 - 14 * t, 0.9, a), 253, 'band', 330, 0.8, t => 0.12 * a(t)), 0.9); },
  // a soft piano, one string for every octave
  ...Object.fromEntries([36, 48, 60, 72, 84].map(m => [`piano${m}`, () => {
    const f = 440 * 2 ** ((m - 69) / 12), len = m > 70 ? 2.2 : 3.2, out = secs(len), stiff = 0.00035 * (m / 60) ** 3, hold = 1.7 * 2 ** ((60 - m) / 22);
    for (let k = 1; k <= 14; k++) { const h = f * k * Math.sqrt(1 + stiff * k * k); if (h > RATE * 0.42) break; const v = Math.abs(Math.sin(Math.PI * k / 8.2)) / k ** (1.15 + (m - 36) / 90), d = hold / (1 + 0.35 * (k - 1)); for (const off of [-0.35, 0.3]) { const w = TAU * (h + off * (0.6 + k * 0.05)) / RATE; for (let i = 0; i < out.length; i++) { const t = i / RATE; out[i] += Math.sin(w * i + k) * v * (0.72 * Math.exp(-t / d * 2.4) + 0.28 * Math.exp(-t / d * 0.7)) * Math.min(1, t / 0.006); } } }
    noise(out, 260 + m, 'low', 900, 0.8, t => 0.12 * Math.exp(-t * 60)); for (let i = 0, F = 0.3 * RATE; i < F; i++) out[out.length - 1 - i] *= i / F; return level(out, 0.8);
  }])),
};
export const NAMES = [...Object.keys(LOOPS), ...Object.keys(SHOTS)];
export const isLoop = name => name in LOOPS;
export const make = name => (LOOPS[name] || SHOTS[name])();
