// Placeholder scene for step A1: an isometric plateau with a loop of track and
// a marker running on it, drawn between simulation steps with `alpha`.
// Replaced by the real renderer in A2/A3. Rendering may use Math.random(); sim/ may not.
const TW = 16, TH = 8;           // half a tile diamond in px (tiles are 32x16)
const N = 14;                    // plateau size in tiles
const OX = 320, OY = 70;         // screen position of tile (0,0)

const iso = (x, y, z = 0) => [OX + (x - y) * TW, OY + (x + y) * TH - z];

let ground = null;               // pre-drawn plateau, made once

function drawGround(W, H) {
  const c = new OffscreenCanvas(W, H), g = c.getContext('2d');
  const grass = ['#6f9a3c', '#77a443', '#6a9338'];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const [sx, sy] = iso(x, y);
    g.fillStyle = grass[(x * 7 + y * 13) % 3];
    g.beginPath();
    g.moveTo(sx, sy); g.lineTo(sx + TW, sy + TH); g.lineTo(sx, sy + 2 * TH); g.lineTo(sx - TW, sy + TH);
    g.fill();
  }
  // earth sides of the plateau
  const [lx, ly] = iso(0, N), [bx, by] = iso(N, N), [rx, ry] = iso(N, 0);
  g.fillStyle = '#8a5a34';
  g.beginPath(); g.moveTo(lx, ly); g.lineTo(bx, by); g.lineTo(bx, by + 14); g.lineTo(lx, ly + 14); g.fill();
  g.fillStyle = '#6e4428';
  g.beginPath(); g.moveTo(bx, by); g.lineTo(rx, ry); g.lineTo(rx, ry + 14); g.lineTo(bx, by + 14); g.fill();
  // loop of track: sleepers then two rails
  const R = 40 / (2 * Math.PI), C = N / 2;
  for (let a = 0; a < Math.PI * 2; a += (Math.PI * 2) / 40) {
    for (let r = -0.3; r <= 0.3; r += 0.05) {
      const [sx, sy] = iso(C + Math.cos(a) * (R + r), C + Math.sin(a) * (R + r));
      g.fillStyle = '#5b3a22'; g.fillRect(Math.round(sx), Math.round(sy), 1, 1);
    }
  }
  for (const r of [-0.18, 0.18]) for (let a = 0; a < Math.PI * 2; a += 0.004) {
    const [sx, sy] = iso(C + Math.cos(a) * (R + r), C + Math.sin(a) * (R + r));
    g.fillStyle = '#9aa0a6'; g.fillRect(Math.round(sx), Math.round(sy), 1, 1);
  }
  return c;
}

const puffs = [];

export function drawBoot(ctx, W, H, world, alpha, realDt) {
  if (!ground) ground = drawGround(W, H);
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#9cc8e6'); sky.addColorStop(1, '#d9ecf2');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  ctx.drawImage(ground, 0, 0);

  const m = world.marker;
  const d = m.prevD + (m.d - m.prevD) * alpha;        // smooth between steps
  const a = (d / m.loop) * Math.PI * 2, R = m.loop / (2 * Math.PI), C = N / 2;
  const [sx, sy] = iso(C + Math.cos(a) * R, C + Math.sin(a) * R);
  const px = Math.round(sx), py = Math.round(sy);     // snap only when drawing

  if (realDt > 0 && Math.random() < 0.25) puffs.push({ x: px, y: py - 13, t: 0 });
  for (let i = puffs.length - 1; i >= 0; i--) {
    const p = puffs[i];
    p.t += realDt; p.y -= realDt * 9; p.x += realDt * 4;
    if (p.t > 1.6) { puffs.splice(i, 1); continue; }
    const r = 1.5 + p.t * 2.5;
    ctx.fillStyle = `rgba(240,240,240,${0.8 - p.t / 2})`;
    ctx.fillRect(Math.round(p.x - r), Math.round(p.y - r), Math.round(r * 2), Math.round(r * 2));
  }
  // marker: a tiny engine block until the real trains arrive
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(px - 6, py - 1, 12, 3);
  ctx.fillStyle = '#7a1f1f'; ctx.fillRect(px - 5, py - 8, 10, 7);
  ctx.fillStyle = '#2b2b2b'; ctx.fillRect(px - 5, py - 2, 10, 2); ctx.fillRect(px + 1, py - 13, 3, 5);
  ctx.fillStyle = '#d8b04a'; ctx.fillRect(px - 4, py - 7, 2, 1);
}
