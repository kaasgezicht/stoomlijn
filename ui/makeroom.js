// A panel never hides what it is about (PLAN §118.10): what was tapped and lies under the panel that opened slides out from under it, the shortest
// way and just far enough, and a train that is followed runs in the middle of what the panel leaves free. Mostly for phones, where a panel is as wide as the screen.
const NEAR = 44, MS = 280;                                  // CSS pixels: how far from the panel it should lie, if there is room; how long the map slides
const ease = t => 1 - (1 - t) ** 3;

/**
 * How far to move a point (x, y) that lies under or close to `panel`, so that it is seen: [dx, dy], [0, 0] if it is in the open.
 * panel: { left, top, bottom }, it hangs at the right; low: where the build bar begins. All in CSS pixels.
 */
export function outOf(panel, low, x, y) {
  if (x < panel.left - NEAR || y > panel.bottom + NEAR || y < panel.top) return [0, 0];
  const below = low - panel.bottom, beside = panel.left, dy = panel.bottom + Math.min(NEAR, below / 2) - y, dx = beside - Math.min(NEAR, beside / 2) - x;
  const down = below > 24, left = beside > NEAR * 2;      // is there room at all?
  if (left && (!down || Math.abs(dx) < Math.abs(dy))) return [Math.min(0, dx), 0];
  return down ? [0, Math.max(0, dy)] : [0, 0];
}

/** The map making room for the panel `el()`; getCam: the camera. */
export function createRoom({ el, getCam }) {
  let slide = null, off = [0, 0], was = 0;
  const css = cam => cam.W / (document.getElementById('game').clientWidth || cam.W);
  const need = (x, y) => { const p = el(); if (!p || p.hidden || !p.offsetHeight) return [0, 0]; const b = document.getElementById('build'); return outOf(p.getBoundingClientRect(), b.offsetHeight ? b.getBoundingClientRect().top : innerHeight, x, y); };
  return {
    /** Something at (px, py), pixels of the canvas, was tapped and its panel is open. */
    see(px, py) { const cam = getCam(), k = css(cam), [x, y] = need(px / k, py / k); slide = x || y ? { x: x * k, y: y * k, t: 0, done: 0 } : null; if (slide) cam.stopGlide(); },
    /** The player moves the map: leave it to them. */
    stop() { slide = null; },
    /** Per frame. */
    update(now) {
      const cam = getCam(), dt = Math.min(100, now - was); was = now; if (!slide || !cam) return;
      slide.t = Math.min(1, slide.t + dt / MS); const e = ease(slide.t), d = e - slide.done; slide.done = e; cam.pan(-slide.x * d, -slide.y * d); if (slide.t >= 1) slide = null;
    },
    /** Where a followed train should be, from the middle of the screen, in world pixels: it goes there softly as panels open and close. */
    aside(cam) { const k = css(cam), to = need(cam.W / 2 / k, cam.H / 2 / k); off = off.map((v, i) => (Math.abs(to[i] - v) < 0.5 ? to[i] : v + (to[i] - v) * 0.12)); slide = null; return [off[0] * k / cam.vis, off[1] * k / cam.vis]; },
  };
}
