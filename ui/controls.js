// Camera controls. Mouse: drag to pan (any button for now; left becomes the build tool
// later), wheel to zoom at the cursor. Keys: arrows/WASD pan, + and - zoom, M map view.
// Touch: drag to pan, pinch to zoom freely from 4x out to the whole map (stays where it is let go). A drag that is
// released while moving keeps gliding and slows down. Edge panning is optional.
// getCam() returns the camera of whichever game is running (games can be swapped).
// Tools (ui/build.js): onTap(px, py) for a click or tap without a drag, onHover(px, py | null)
// for the mouse over the world, and toolDrag(px, py, phase, pointerType) -> true when a left mouse
// drag (or a one-finger drag, if the tool takes touch: Draw) is the tool's, not a pan. A second
// finger cancels the tool's drag ('cancel') and pans and zooms. onPan() when a drag moves the map.
export function attachControls(canvas, getCam, { onMapClick, onTap, onHover, toolDrag, keyTaken, onPan, settings = {}, blocked = () => false } = {}) {
  const keys = { left: 0, right: 0, up: 0, down: 0 };
  const ptrs = new Map();
  let pinch0 = 0, pinchRaw = 1, dragged = 0, mouse = null, wheelAcc = 0, toolOwns = false;
  const hist = [];                                   // recent drag moves: [time, dx, dy]
  const toCanvas = e => { const r = canvas.getBoundingClientRect(), cam = getCam(); return [(e.clientX - r.left) * cam.W / r.width, (e.clientY - r.top) * cam.H / r.height]; };
  const two = () => { const [a, b] = [...ptrs.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]), cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2 }; };

  canvas.addEventListener('pointerdown', e => {
    const cam = getCam(); if (!cam) return;
    canvas.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, toCanvas(e)); dragged = 0; hist.length = 0;
    cam.stopGlide();
    if (toolOwns && ptrs.size === 2) { toolOwns = false; toolDrag(...toCanvas(e), 'cancel', e.pointerType); }
    toolOwns = ptrs.size === 1 && (e.pointerType !== 'mouse' || e.button === 0) && !cam.isMap && !!toolDrag?.(...toCanvas(e), 'start', e.pointerType);
    if (ptrs.size === 2) { const t = two(); pinch0 = t.d; pinchRaw = 1; cam.pinchStart(t.cx, t.cy); }
  });
  canvas.addEventListener('pointermove', e => {
    const cam = getCam(); if (!cam) return;
    const p = toCanvas(e);
    mouse = p;
    const old = ptrs.get(e.pointerId);
    if (!old) { if (e.pointerType === 'mouse' && !cam.isMap) onHover?.(...p); return; }
    ptrs.set(e.pointerId, p);
    if (toolOwns) { dragged += Math.abs(old[0] - p[0]) + Math.abs(old[1] - p[1]); toolDrag(...p, 'move'); onHover?.(...p); return; }
    if (ptrs.size === 1 && !pinch0) {
      const dx = old[0] - p[0], dy = old[1] - p[1];
      cam.pan(dx, dy); dragged += Math.abs(dx) + Math.abs(dy);
      if (dragged >= 4) onPan?.();
      hist.push([e.timeStamp, dx, dy]);              // when the finger moved, not when a slow frame got round to it
      while (hist.length > 1 && e.timeStamp - hist[0][0] > 100) hist.shift();
    } else if (ptrs.size === 2 && pinch0) {
      const t = two();
      pinchRaw = t.d / pinch0;
      cam.pinchMove(pinchRaw, t.cx, t.cy);
    }
  });
  const up = e => {
    const cam = getCam(); if (!cam) return;
    const p = ptrs.get(e.pointerId);
    ptrs.delete(e.pointerId);
    if (pinch0) {                                    // pinch over: settle, ignore the remaining finger
      if (ptrs.size < 2) { cam.pinchEnd(); if (!ptrs.size) pinch0 = 0; }
      return;
    }
    if (!p) return;
    if (toolOwns) { toolOwns = false; toolDrag(p[0], p[1], e.type === 'pointercancel' ? 'cancel' : 'end', e.pointerType); return; }
    if (dragged < 4 && cam.isMap && onMapClick) { onMapClick(p[0], p[1]); return; }
    if (dragged < 4 && !cam.isMap && onTap && e.type === 'pointerup') { onTap(p[0], p[1]); return; }
    // glide: average speed over the last 100 ms, if the finger was still moving
    const now = e.timeStamp;
    if (hist.length && now - hist[hist.length - 1][0] < 60) {
      const span = Math.max(16, now - hist[0][0]) / 1000;
      cam.fling(hist.reduce((s, h) => s + h[1], 0) / span, hist.reduce((s, h) => s + h[2], 0) / span);
    }
    hist.length = 0;
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', () => { mouse = null; onHover?.(null, null); });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    const cam = getCam(); if (!cam) return;
    const [px, py] = toCanvas(e);
    if (e.ctrlKey) { cam.zoomBy(Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.01)), px, py); return; }   // touchpad pinch: free
    // mouse wheels send ~100 per notch, touchpads many small steps: collect them
    wheelAcc += e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
    if (Math.abs(wheelAcc) >= 60) { cam.step(wheelAcc > 0 ? 1 : -1, px, py); wheelAcc = 0; }
  }, { passive: false });

  const map = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down' };
  addEventListener('keydown', e => {
    const cam = getCam();
    if (!cam || blocked() || e.target.closest?.('input,textarea,select') || keyTaken?.(e)) return;
    const k = map[e.key] || map[e.key.toLowerCase?.()];
    if (k) { keys[k] = 1; cam.stopGlide(); e.preventDefault(); }
    else if (e.key === '+' || e.key === '=') cam.step(-1);
    else if (e.key === '-') cam.step(1);
    else if (e.key === 'm' || e.key === 'M') cam.step(cam.isMap ? 1 - cam.zoom : 99);
  });
  addEventListener('keyup', e => { const k = map[e.key] || map[e.key.toLowerCase?.()]; if (k) keys[k] = 0; });
  addEventListener('blur', () => { keys.left = keys.right = keys.up = keys.down = 0; });

  return {
    keys,
    /** Call once per frame. */
    update(dt) {
      const cam = getCam(); if (!cam) return;
      cam.update(dt, keys);
      if (settings.edgePan && mouse && !ptrs.size && !blocked()) {
        const m = 6, sp = 500 * dt;
        const ex = (mouse[0] > cam.W - m) - (mouse[0] < m), ey = (mouse[1] > cam.H - m) - (mouse[1] < m);
        if (ex || ey) cam.pan(ex * sp, ey * sp);
      }
    },
  };
}
