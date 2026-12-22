// The game canvas. Its resolution follows the window: every game pixel is a whole
// number of device pixels (crisp on phones too), chosen from both sides so a phone
// keeps the same pixel size when it turns. Portrait and landscape both fill the screen.
//   Pixel 9a (1080x2424 device px)  -> 3x  -> about 360x730 portrait, 780x330 landscape
//   1920x1080 desktop               -> 3x  -> 640x360;  2880x1800 laptop -> 4x -> 720x450
const LONG = 600, SHORT = 280;     // at least this many game px along the long and short side

/** Game resolution and scale for a window of cssW x cssH at device pixel ratio dpr. */
export function pickSize(cssW, cssH, dpr) {
  const dw = Math.round(cssW * dpr), dh = Math.round(cssH * dpr);
  const k = Math.max(1, Math.min(Math.floor(Math.max(dw, dh) / LONG), Math.floor(Math.min(dw, dh) / SHORT)));
  // even sizes, so the 2x zoom frame (half size) is whole
  return { W: Math.floor(dw / k / 2) * 2, H: Math.floor(dh / k / 2) * 2, k };
}

export function createScreen(canvas) {
  const ctx = canvas.getContext('2d');
  const s = { canvas, ctx, W: 0, H: 0, k: 1, listeners: [],
    /** Call f(W, H) on every size change; returns a function that stops it. */
    onResize(f) { s.listeners.push(f); return () => { s.listeners = s.listeners.filter(g => g !== f); }; } };

  function fit() {
    const vv = window.visualViewport, dpr = window.devicePixelRatio || 1;
    const cw = vv ? vv.width : innerWidth, ch = vv ? vv.height : innerHeight;
    const { W, H, k } = pickSize(cw, ch, dpr);
    document.documentElement.style.setProperty('--vh', `${Math.min(innerHeight, ch)}px`);      // what a phone really shows: 100vh runs on behind the browser's own bars
    canvas.style.width = `${(W * k) / dpr}px`;
    canvas.style.height = `${(H * k) / dpr}px`;
    if (W === s.W && H === s.H) return;
    canvas.width = W; canvas.height = H;
    ctx.imageSmoothingEnabled = false;
    Object.assign(s, { W, H, k });
    for (const f of s.listeners) f(W, H);
  }
  addEventListener('resize', fit);
  addEventListener('orientationchange', () => setTimeout(fit, 100));
  window.visualViewport?.addEventListener('resize', fit);
  fit();
  return s;
}
