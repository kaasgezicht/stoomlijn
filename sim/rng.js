// Seeded random numbers for the simulation. Never use Math.random() in sim/.
// sfc32 generator; seeds are strings or numbers, hashed with cyrb128.
// fork(label) gives an independent stream, so adding a new user of random
// numbers does not shift the numbers every other system gets.

function cyrb128(str) {
  let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
  for (let i = 0; i < str.length; i++) {
    const k = str.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  h1 ^= h2 ^ h3 ^ h4; h2 ^= h1; h3 ^= h1; h4 ^= h1;
  return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0];
}

export class Rng {
  constructor(seed = 'stoomlijn') {
    this.seed = String(seed);
    this.s = cyrb128(this.seed);
    for (let i = 0; i < 12; i++) this.u32(); // warm up
  }

  /** Next unsigned 32-bit integer. */
  u32() {
    const s = this.s;
    let [a, b, c, d] = s;
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    s[0] = a >>> 0; s[1] = b >>> 0; s[2] = c >>> 0; s[3] = d >>> 0;
    return t >>> 0;
  }

  /** Float in [0, 1). */
  next() { return this.u32() / 4294967296; }
  /** Integer in [0, n). */
  int(n) { return Math.floor(this.next() * n); }
  /** Float in [lo, hi). */
  range(lo, hi) { return lo + this.next() * (hi - lo); }
  /** True with probability p. */
  chance(p) { return this.next() < p; }
  /** A random element of a non-empty array. */
  pick(arr) { return arr[this.int(arr.length)]; }

  /** Independent child stream; the same label always gives the same stream. */
  fork(label) { return new Rng(this.seed + '/' + label); }

  /** State for saves; restore with Rng.from(). */
  save() { return { seed: this.seed, s: [...this.s] }; }
  static from(st) { const r = new Rng(st.seed); r.s = [...st.s]; return r; }
}
