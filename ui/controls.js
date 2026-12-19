// Camera controls: drag to pan (any mouse button for now; left becomes the build
// tool later), wheel to zoom at the cursor, arrows/WASD to pan, + and - to zoom,
// M for the map view, touch drag and pinch. Edge panning is optional (off by default).
export function attachControls(canvas, cam, { onMapClick, edgePan = false } = {}) {
  const keys = { left: 0, right: 0, up: 0, down: 0 };
  const ptrs = new Map();
  let pinch0 = 0, dragged = 0, mouse = null;
  const toCanvas = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) * cam.W / r.width, (e.clientY - r.top) * cam.H / r.height]; };

  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, toCanvas(e)); dragged = 0;
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); }
  });
  canvas.addEventListener('pointermove', e => {
    const p = toCanvas(e);
    mouse = p;
    const old = ptrs.get(e.pointerId);
    if (!old) return;
    ptrs.set(e.pointerId, p);
    if (ptrs.size === 1) { cam.pan(old[0] - p[0], old[1] - p[1]); dragged += Math.abs(old[0] - p[0]) + Math.abs(old[1] - p[1]); }
    else if (ptrs.size === 2 && pinch0) {
      const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (d > pinch0 * 1.5) { cam.step(-1, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch0 = d; }
      else if (d < pinch0 / 1.5) { cam.step(1, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch0 = d; }
    }
  });
  const up = e => {
    const p = ptrs.get(e.pointerId);
    ptrs.delete(e.pointerId);
    if (ptrs.size < 2) pinch0 = 0;
    if (p && dragged < 4 && cam.isMap && onMapClick) onMapClick(p[0], p[1]);
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', () => { mouse = null; });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    const [px, py] = toCanvas(e);
    cam.step(e.deltaY > 0 ? 1 : -1, px, py);
  }, { passive: false });

  const map = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down' };
  addEventListener('keydown', e => {
    if (e.target.closest?.('input,textarea')) return;
    const k = map[e.key] || map[e.key.toLowerCase?.()];
    if (k) { keys[k] = 1; e.preventDefault(); }
    else if (e.key === '+' || e.key === '=') cam.step(-1);
    else if (e.key === '-') cam.step(1);
    else if (e.key === 'm' || e.key === 'M') cam.step(cam.isMap ? -3 : 99);
  });
  addEventListener('keyup', e => { const k = map[e.key] || map[e.key.toLowerCase?.()]; if (k) keys[k] = 0; });
  addEventListener('blur', () => { keys.left = keys.right = keys.up = keys.down = 0; });

  return {
    keys,
    /** Call once per frame. */
    update(dt) {
      cam.update(dt, keys);
      if (edgePan && mouse && !ptrs.size) {
        const m = 6, sp = 500 * dt;
        const ex = (mouse[0] > cam.W - m) - (mouse[0] < m), ey = (mouse[1] > cam.H - m) - (mouse[1] < m);
        if (ex || ey) cam.pan(ex * sp, ey * sp);
      }
    },
  };
}
