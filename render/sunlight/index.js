// Improved lighting (experimental, PLAN §80), a switch in Settings: the finished frame with its depths goes to WebGL2, which
// gives every pixel sun or shadow for the hour, light of the sky, lamps nearby, reflections and mist. No WebGL2, or the
// graphics card takes it away: `ok` is false and the usual light (render/light.js) is used.
import { LAND, LAMPS, SHOW } from './shaders.js';
import { skyAt, under } from './sky.js';
import { NONE } from '../../sim/weather.js';
import { Around } from './around.js';
import { lampsOf, LAMP_SIZE, MAX_LAMPS } from './lamps.js';

const REGION = 512;                  // corners of land looked at around the view
const FINE = [34, 1], COARSE = [20, 2];      // places looked at on the way to the sun, and every how manieth neighbour for corners
const SLOW = 38, PATIENCE = 4;       // under so many frames a second for so many seconds: fewer places are looked at
const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i;      // no graphics card: far too slow for this

export class Sunlight {
  /** any: also on a slow software renderer (tests). */
  constructor(map, any = false) {
    this.map = map; this.ok = false; this.size = [0, 0]; this.steps = FINE; this.slow = 0; this.around = new Around(); this.wide = [0, 0];
    map.onChange(() => { this.fresh = false; this.landKey = ''; });
    this.canvas = new OffscreenCanvas(16, 16);
    this.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.ok = false; });
    this.canvas.addEventListener('webglcontextrestored', () => this.start());
    this.gl = this.canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, premultipliedAlpha: true, powerPreference: 'high-performance' });
    if (this.gl && !any) { const info = this.gl.getExtension('WEBGL_debug_renderer_info'); if (SOFTWARE.test(String(this.gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : this.gl.RENDERER)))) this.gl = null; }
    this.start();
  }

  start() {
    const gl = this.gl; if (!gl || gl.isContextLost()) return;
    const program = ([v, f]) => {
      const p = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const at = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const { name } = gl.getActiveUniform(p, i); at[name] = gl.getUniformLocation(p, name); }
      return { p, at };
    };
    try { this.land = program(LAND); this.lamps = program(LAMPS); this.show = program(SHOW); } catch (e) { console.warn('improved lighting is off:', e.message); return; }
    const tex = filter => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; };
    this.tex = { colour: tex(gl.NEAREST), depth: tex(gl.NEAREST), lamps: tex(gl.NEAREST), around: tex(gl.NEAREST), heights: tex(gl.LINEAR), land: tex(gl.LINEAR) };
    gl.bindTexture(gl.TEXTURE_2D, this.tex.land); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, REGION, REGION);
    const target = t => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return f; };
    this.into = { land: target(this.tex.land), lamps: target(this.tex.lamps) };
    this.none = gl.createVertexArray(); this.each = gl.createVertexArray(); this.buf = gl.createBuffer();
    gl.bindVertexArray(this.each); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, MAX_LAMPS * LAMP_SIZE * 4, gl.DYNAMIC_DRAW);
    for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, LAMP_SIZE * 4, i * 16); gl.vertexAttribDivisor(i, 1); }
    this.size = [0, 0]; this.wide = [0, 0]; this.fresh = false; this.landKey = ''; this.ok = true;
  }

  /** Told the frames a second and the seconds since: on a device that can't keep up it does with less, from then on. */
  pace(fps, dt) { this.slow = fps < SLOW ? this.slow + dt : 0; if (this.slow > PATIENCE) this.steps = COARSE; }

  use({ p, at }, textures, values) {
    const gl = this.gl; gl.useProgram(p); let i = 0;
    for (const [name, t] of Object.entries(textures)) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(at[name], i++); }
    for (const [name, v] of Object.entries(values)) if (at[name]) { if (typeof v === 'number') gl.uniform1f(at[name], v); else gl[`uniform${v.length}fv`](at[name], v); }
  }

  /** The shadows of the hills and the valleys around the middle (X, Y) of the view, when they or the sun changed. */
  hills(dir, X, Y, step) {
    const gl = this.gl, m = this.map, snap = (v, n) => Math.max(0, Math.min(Math.max(0, n + 1 - REGION), Math.round((v / 16 - REGION / 2) / 32) * 32)), from = [snap(X, m.w), snap(Y, m.h)], key = `${from},${step}`;
    this.from = from; if (key === this.landKey) return; this.landKey = key;
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    if (!this.fresh) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex.heights); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, m.w + 1, m.h + 1, 0, gl.RED, gl.UNSIGNED_BYTE, m.heights); this.fresh = true; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.into.land); gl.viewport(0, 0, REGION, REGION); gl.bindVertexArray(this.none);
    this.use(this.land, { uHeights: this.tex.heights }, { uFrom: from, uSun: dir }); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  resize(W, H) {
    const gl = this.gl; this.size = [W, H]; this.canvas.width = W; this.canvas.height = H; gl.activeTexture(gl.TEXTURE0);
    for (const [t, inner, format, type] of [[this.tex.colour, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], [this.tex.depth, gl.R32F, gl.RED, gl.FLOAT], [this.tex.lamps, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE]]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, inner, W, H, 0, format, type, null); }
  }

  /** Where the light comes from at an hour. */
  static dirAt(hour) { return skyAt(hour).dir; }

  /** What stands beside the picture, to the graphics card. */
  beside({ W, H, strips }) {
    const gl = this.gl; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex.around);
    if (this.wide[0] !== W || this.wide[1] !== H) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, W, H, 0, gl.RED, gl.FLOAT, null); this.wide = [W, H]; }
    for (const { frame, x, y } of strips) gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, frame.W, frame.H, gl.RED, gl.FLOAT, frame.FD);
  }

  /** Light `f` ({ frame, canvas }), whose corner lies at ox, oy in its own pixels of u world units, into its canvas; near: what stands beside it (around.js); scaled: shown at another size. hour and its
   *  step (render/light.js); time: seconds, wf: the water's frame. False: it can't, the caller shows the frame the usual way. */
  draw(f, light, step, hour, ox, oy, u, time, wf, weather = NONE, near = null, scaled = false) {
    if (!this.ok || this.gl.isContextLost()) return false;
    const gl = this.gl, { frame } = f, { W, H } = frame, sky = under(skyAt(hour), weather), mx = (ox + W / 2) * u, my = (oy + H / 2) * u;
    if (this.size[0] !== W || this.size[1] !== H) this.resize(W, H);
    const beat = Math.floor(time * 9), lamps = lampsOf(light, frame, step, ox, oy, u, (X, Y) => 0.86 + 0.14 * Math.sin(beat * 2.1 + Math.floor((X + Y) / 40)));
    this.hills(sky.dir, my + mx / 2, my - mx / 2, step);
    gl.activeTexture(gl.TEXTURE0); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.bindTexture(gl.TEXTURE_2D, this.tex.colour); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, frame.img.data);
    if (near) this.beside(near);
    gl.bindTexture(gl.TEXTURE_2D, this.tex.depth); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, H, gl.RED, gl.FLOAT, frame.FD);
    const all = { uSize: [W, H], uOrg: [ox, oy], uUnit: u };
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.into.lamps); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    if (lamps.count && sky.day < 1) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(this.each); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, lamps.data, 0, lamps.count * LAMP_SIZE);
      this.use(this.lamps, { uDepth: this.tex.depth }, all); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, lamps.count); gl.disable(gl.BLEND);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.bindVertexArray(this.none);
    this.use(this.show, { uDepth: this.tex.depth, uColour: this.tex.colour, uLand: this.tex.land, uLamps: this.tex.lamps, uHeights: this.tex.heights, uAround: this.tex.around },
      { ...all, uSmooth: scaled ? 1 : 0, uWide: near ? near.u : 1, uBeside: near ? [near.x, near.y, near.W, near.H] : [0, 0, 0, 0], uRegion: [...this.from, REGION, REGION], uSun: sky.dir, uSunC: sky.sun, uSkyC: sky.sky, uFog: weather.fog, uDull: weather.dull, uMood: [sky.mist, sky.day, wf, sky.day * 0.5 * (weather === NONE ? 1 : Math.min(1, weather.cloud * 1.6))], uDrift: [time * 7, time * 3] });
    gl.uniform2iv(this.show.at.uSteps, this.steps); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const g = f.canvas.getContext('2d'); g.setTransform(1, 0, 0, -1, 0, H); g.globalCompositeOperation = 'copy'; g.drawImage(this.canvas, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over';
    return true;
  }

  dispose() { this.ok = false; this.gl?.getExtension('WEBGL_lose_context')?.loseContext(); this.gl = null; }
}
