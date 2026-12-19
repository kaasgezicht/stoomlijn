// The game canvas: a fixed internal resolution, scaled up crisply.
// Scales to the largest whole multiple that fits; smaller windows scale down smoothly.
export const W = 640, H = 360;

export function createScreen(canvas) {
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  function fit() {
    const k = Math.min(innerWidth / W, innerHeight / H);
    const s = k >= 1 ? Math.floor(k) : k;
    canvas.style.width = `${Math.round(W * s)}px`;
    canvas.style.height = `${Math.round(H * s)}px`;
  }
  addEventListener('resize', fit);
  fit();
  return { canvas, ctx, W, H };
}
