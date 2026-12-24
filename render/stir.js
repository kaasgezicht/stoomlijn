// Wind in the trees at 2x and 4x (PLAN §94): where a gust passes, the leaves show the pixel beside them, one or two further with the wind. The
// layer of trees itself stays as it is (render/greenery.js); this works on the finished land, only where a crown is seen. Pure JS.
import { rough } from './snow.js';

const LOW = 9;                                    // units above the land under which nothing stirs: trunks, low bushes

/** Which pixels are crowns: under, the depths before the trees were drawn; layer, the trees' own; now, the finished depths. S pixels a unit. */
export function crowns(under, layer, now, W, S) {
  const by = S > 2 ? 2 : 1, list = [], tree = k => layer[k] > -1e6 && layer[k] === now[k];
  for (let k = now.length - 1; k >= by; k--) if (tree(k) && now[k] - under[k] > LOW * 3 && k % W >= by && tree(k - by)) list.push(k);      // (depth D = X + Y + Z: behind the same pixel, 3 more a unit of height)
  return { list: Int32Array.from(list), n: list.length, by };
}

/** Let them stir in frame FB (its corner at ox, oy in its own pixels, S a unit) in wind 0..1 at t seconds. */
export function stir(FB, W, { list, by }, ox, oy, S, wind, t) {
  const far = t * (14 + 34 * wind), from = 1 - wind * 0.62, s = 1 / S;
  for (let q = 0; q < list.length; q++) {            // from the last to the first, so that the pixel taken is still the old one
    const k = list[q], y = k / W | 0, x = (k - y * W + ox) * s, v = (y + oy) * s;
    if (rough(x * 0.7 - far, v * 0.7) > from && rough(x * 5 - far * 2, v * 6 + 91) > 0.4) FB[k] = FB[k - by];
  }
}
