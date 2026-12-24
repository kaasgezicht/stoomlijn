// Where the light comes from at an hour, and its colours (PLAN §80): the sun rises to the right of the picture, stands in
// front of it at noon and sets to the left, as if we look north; at night a faint moon. Pure JS: tested in Node.
const RAD = Math.PI / 180, R = Math.SQRT1_2;
// hour: [bearing (degrees from the viewer, + to the right), height above the land (degrees), direct light r g b, light of the sky r g b, mist]
const KEYS = [
  [0, -62, 40, 0.12, 0.17, 0.26, 0.20, 0.245, 0.45, 0.1],
  [4.2, -62, 40, 0.12, 0.17, 0.26, 0.20, 0.245, 0.45, 0.35],
  [5.1, 98, 9, 0, 0, 0, 0.42, 0.42, 0.64, 0.75],
  [6.2, 88, 13, 0.62, 0.36, 0.18, 0.50, 0.49, 0.68, 0.9],
  [7.5, 74, 22, 0.62, 0.45, 0.24, 0.58, 0.60, 0.76, 0.6],
  [9.5, 48, 36, 0.48, 0.42, 0.28, 0.55, 0.61, 0.77, 0.12],
  [12, -32, 50, 0.46, 0.42, 0.29, 0.56, 0.62, 0.78, 0],
  [15, -66, 40, 0.49, 0.43, 0.29, 0.55, 0.61, 0.77, 0],
  [17.5, -86, 24, 0.64, 0.45, 0.2, 0.52, 0.53, 0.68, 0],
  [19, -98, 14, 0.68, 0.39, 0.13, 0.46, 0.43, 0.62, 0.1],
  [20.3, -106, 9, 0.16, 0.05, 0.04, 0.38, 0.36, 0.60, 0.2],
  [20.7, -106, 9, 0, 0, 0, 0.33, 0.34, 0.58, 0.2],
  [20.71, -62, 40, 0, 0, 0, 0.33, 0.34, 0.58, 0.2],
  [21.8, -62, 40, 0.12, 0.17, 0.26, 0.20, 0.245, 0.45, 0.1],
  [24, -62, 40, 0.12, 0.17, 0.26, 0.20, 0.245, 0.45, 0.1],
];

/** { dir: towards the light (world), sun, sky: colours, mist, day: 0 (night) to 1 } at hour h. */
export function skyAt(h) {
  h = ((h % 24) + 24) % 24;
  let i = 0; while (h >= KEYS[i + 1][0]) i++;
  const a = KEYS[i], b = KEYS[i + 1], t = (h - a[0]) / (b[0] - a[0]), v = a.map((x, k) => x + (b[k] - x) * t);
  // the way over from moon to sun and back is made while there is no direct light at all
  const from = h > 4.2 && h < 5.1 ? (t < 0.5 ? a : b) : null; if (from) { v[1] = from[1]; v[2] = from[2]; for (const k of [3, 4, 5]) v[k] = t < 0.5 ? a[k] * (1 - 2 * t) : 0; }
  const az = v[1] * RAD, up = v[2] * RAD, right = Math.sin(az) * Math.cos(up), front = Math.cos(az) * Math.cos(up);
  return { dir: [(right + front) * R, (front - right) * R, Math.sin(up)], sun: v.slice(3, 6), sky: v.slice(6, 9), mist: v[9], day: Math.min(1, Math.max(0, (v[6] - 0.2) / 0.32)) };
}

/** The same sky under the weather (sim/weather.js): clouds take the sun away, and a little of the light. */
export function under(sky, { dull, fog }) {
  const k = Math.min(1, dull * 1.25 + fog * 0.5), sun = sky.sun.map(v => v * (1 - k)), more = sky.sun.map(v => v * k * 0.36);
  return { ...sky, sun, sky: sky.sky.map((v, i) => (v + more[i]) * (1 - 0.13 * k)), mist: sky.mist * (1 - k) };
}
