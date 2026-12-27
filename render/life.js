// People, animals and signals at 2x and 4x (PLAN §89): which sprite of models/life/ shows someone, made by the worker like the machines.
// Until the right one is there the nearest shows: a walker standing, an arm at another height, then the 1x sprite enlarged.
import { WALK, RISE } from '../models/life/index.js';

const NOTHING = { x0: 0, nx: 0, nz: 0, on: new Uint8Array(0) }, NO_GEAR = () => [];
/** The finest of a list of names (the best first) for a heading; S: 2 or 4. Only the first is asked for at once, the others after it if `all`. */
export function finestOf(close, names, th, S, all = false) {
  let best = null; names.forEach((n, i) => { if (best && !all) return; const m = close.part(n, th, S, i ? 0.6 : 0); if (m && !best) best = m; }); return best;
}
/** An entry of the world view's `extra`: spr the 1x sprite, m the finer one or null. */
export function lively(spr, m, X, Y, Z) {
  if (!m) return { spr, X, Y, Z };
  return { spr, made: m.S === 4 ? { spr: m.spr, th: 0, shade: NOTHING } : null, fine: m.S === 4 ? null : m.spr, gear: NO_GEAR, X, Y, Z, cast: { ground: m.ground, S: m.S, X, Y, Z } };
}
export const sizeOf = res => (res > 2 ? 4 : res > 1 ? 2 : 1);

/** Someone (render/people.js): { k, spr (1x), step (0..1 of a walk, or null), th }, at (X, Y, Z). */
export function someone(close, p, X, Y, Z, res) {
  const S = sizeOf(res), stand = `folk.${p.k}`; if (S === 1) return { spr: p.spr, X, Y, Z };
  return lively(p.spr, finestOf(close, p.step === null ? [stand] : [`${stand}#${Math.floor(p.step * WALK) % WALK}`, stand], p.th, S), X, Y, Z);
}
/** A signal, its arm at `go` (0..1); back: of one for both directions the other arm, else null. */
export function semaphoreAt(atlas, kind, th, go, X, Y, Z, res, back = null) {
  if (back !== null) {
    const S = sizeOf(res), q = v => Math.min(3, Math.floor(v * 3 + 0.01)), spr = atlas.sprite(`signal.${kind}2`, th, (q(go) * 4 + q(back) + 0.5) / 16); if (S === 1) return { spr, X, Y, Z };
    const n = v => Math.round(v * (RISE - 1)), e = v => (v > 0.5 ? 4 : 0), l = [[n(go), n(back)], [e(go), e(back)], [4 - e(go), e(back)], [e(go), 4 - e(back)]];
    return lively(spr, finestOf(atlas.close, l.map(i => `signal.${kind}2#${i.join('')}`), th, S, true), X, Y, Z);
  }
  const S = sizeOf(res), spr = atlas.sprite(`signal.${kind}`, th, go > 0.99 ? 0.8 : go * 0.75); if (S === 1) return { spr, X, Y, Z };
  const n = Math.round(go * (RISE - 1)); return lively(spr, finestOf(atlas.close, [n, n > 1 ? 4 : 0, n > 1 ? 0 : 4].map(i => `signal.${kind}#${i}`), th, S, true), X, Y, Z);
}
