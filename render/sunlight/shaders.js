// The shaders of the improved lighting (PLAN §80). They work on the finished frame, one result a frame pixel and never a
// blend of two, so pixels stay crisp; soft edges are dithered in dots of 4 x 4.
// A pixel's place in the world follows from its depth D = X + Y + Z: sx = X - Y, sy = (X + Y) / 2 - Z.
const HEAD = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D uDepth; uniform vec2 uSize, uOrg; uniform float uUnit;       // frame size, its corner (its own pixels), world units a pixel
float depth(ivec2 p) { return texelFetch(uDepth, clamp(p, ivec2(0), ivec2(uSize) - 1), 0).r; }
vec3 place(vec2 p, float D) { vec2 s = (p + 0.5 + uOrg) * uUnit; float Z = (D - 2.0 * s.y) / 3.0; return vec3((D - Z + s.x) * 0.5, (D - Z - s.x) * 0.5, Z); }
vec3 slope(ivec2 p, ivec2 d, vec3 P) {                    // along the side where the surface goes on
  float D = P.x + P.y + P.z, a = depth(p + d), b = depth(p - d);
  return abs(a - D) < abs(b - D) ? place(vec2(p + d), a) - P : P - place(vec2(p - d), b);
}
vec3 normalBy(ivec2 p, vec3 P, int r) { vec3 n = cross(slope(p, ivec2(0, r), P), slope(p, ivec2(r, 0), P)); float l = length(n); return l < 1e-4 ? vec3(0, 0, 1) : n / l * (n.x + n.y + n.z < 0.0 ? -1.0 : 1.0); }
vec3 normalAt(ivec2 p, vec3 P) { return normalBy(p, P, uUnit < 0.4 ? 2 : 1); }
`;
const QUAD = `#version 300 es
void main() { gl_Position = vec4(vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2.0 - 1.0, 0, 1); }`;

/** Per corner of the land: up to which height it lies in the shadow of hills, how deep in a valley it lies, and how it slopes there (levels a tile, east and south). */
export const LAND = [QUAD, `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D uHeights; uniform vec2 uFrom; uniform vec3 uSun; out vec4 o;
float at(vec2 c) { ivec2 m = textureSize(uHeights, 0) - 1; vec2 i = floor(c), f = c - i; ivec2 p = ivec2(i);
  #define T(x, y) texelFetch(uHeights, clamp(p + ivec2(x, y), ivec2(0), m), 0).r
  return mix(mix(T(0, 0), T(1, 0), f.x), mix(T(0, 1), T(1, 1), f.x), f.y) * 255.0; }
void main() {
  vec2 c = floor(gl_FragCoord.xy) + uFrom, d = uSun.xy / length(uSun.xy); float rise = uSun.z / length(uSun.xy) * 2.0, h = 0.0, around = 0.0, own = at(c);
  for (float t = 0.6; t < 26.0; t += 0.6 + t * 0.02) h = max(h, at(c + d * t) - rise * t);
  for (int i = 0; i < 16; i++) { float a = float(i) * 0.3927, r = i % 2 == 0 ? 5.0 : 11.0; around += at(c + vec2(cos(a), sin(a)) * r); }
  o = vec4(h / 40.0, clamp((around / 16.0 - own) / 6.0, 0.0, 1.0), vec2(at(c + vec2(1, 0)) - at(c - vec2(1, 0)), at(c + vec2(0, 1)) - at(c - vec2(0, 1))) / 16.0 + 0.5);
}`];

/** One lamp: a square around it, its light on whatever lies there; alpha: its halo. Added up. */
export const LAMPS = [`#version 300 es
uniform vec2 uSize, uOrg; uniform float uUnit; layout(location = 0) in vec4 aAt; layout(location = 1) in vec4 aCol; flat out vec4 vAt, vCol;
void main() { vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0, s = vec2(aAt.x - aAt.y, (aAt.x + aAt.y) * 0.5 - aAt.z) / uUnit - uOrg + q * aAt.w * 1.3 / uUnit;
  vAt = aAt; vCol = aCol; gl_Position = vec4(s / uSize * 2.0 - 1.0, 0, 1); }`, HEAD + `
flat in vec4 vAt, vCol; out vec4 o;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy); float D = depth(p); if (D < -1e6) discard;
  vec3 P = place(vec2(p), D), to = vAt.xyz - P; float d = length(to), k = max(0.0, 1.0 - d / vAt.w), n = max(0.0, dot(normalAt(p, P), to / max(d, 1.0)));
  vec2 s = (vec2(p) + 0.5 + uOrg) * uUnit - vec2(vAt.x - vAt.y - 0.0, (vAt.x + vAt.y) * 0.5 - vAt.z - 2.0); float glow = max(0.0, 1.0 - length(s) / vCol.w);
  vec3 c = vCol.rgb * (k * k * (0.3 + 0.7 * n) * 0.8);
  o = vec4(c * 0.45, glow * glow * max(vCol.r, vCol.g) * 0.3);
}`];

/** The picture itself. */
export const SHOW = [QUAD, HEAD + `
uniform sampler2D uColour, uLand, uLamps, uHeights; uniform vec4 uRegion; uniform vec3 uSun, uSunC, uSkyC; uniform vec4 uMood;      // mist, day, water's frame, clouds
uniform sampler2D uAround; uniform vec4 uBeside;      // the depths outside the picture (around.js): its corner and size, in its own pixels
uniform float uWide, uFog, uDull; uniform vec2 uDrift; uniform ivec2 uSteps;             // places looked at on the way to the sun; every how manieth neighbour
out vec4 o;
const vec3 OLD = vec3(-0.47076, 0.21398, 0.85593);        // the light everything was drawn in (render/voxel.js LG)
float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float soft(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float cloud(vec2 p) { return soft(p) * 0.6 + soft(p * 2.3 + 7.0) * 0.28 + mix(0.5, soft(p * 5.1 + 3.0), clamp((1.0 / uUnit - 0.4) / 0.6, 0.0, 1.0)) * 0.12; }      // (the smallest lumps not from afar)
const int EVEN[16] = int[](0, 13, 6, 11, 7, 10, 1, 12, 9, 4, 15, 2, 14, 3, 8, 5);      // (render/voxel.js even)
float even(ivec2 p) { ivec2 q = p & 3; return (float(EVEN[q.y * 4 + q.x]) + 0.5) / 16.0; }
float dots;
uniform float uSmooth;      // the picture is shown at another size than it is made: no steps and dots, which would become stripes
float part(float v, float n) { return uSmooth > 0.5 ? v : floor(v * n + dots * 0.999) / n; }
bool ground(vec3 P) { vec2 s = vec2(textureSize(uHeights, 0)); return abs(texture(uHeights, (P.xy / 16.0 + 0.5) / s).r * 255.0 - P.z / 8.0) < 0.36; }      // the land itself, not what stands on it
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy); vec4 c = texelFetch(uColour, p, 0); int mark = int(c.a * 255.0 + 0.5); float D = depth(p);
  if (mark == 0) { o = vec4(0); return; }
  if (D < -1e6) { o = vec4(c.rgb * (uSkyC + uSunC * 0.5), 1); return; }
  dots = even(p + ivec2(uOrg)); vec4 lamp = texelFetch(uLamps, p, 0);
  if (mark == 253) { o = vec4(c.rgb, 1); return; }
  bool water = mark == 252; vec3 P = place(vec2(p), D), n = water ? vec3(0, 0, 1) : normalAt(p, P); vec2 at = (P.xy / 16.0 - uRegion.xy + 0.5) / uRegion.zw; vec4 land = texture(uLand, at);

  // 1. does the sun reach it? first the hills, then whatever stands near, along a ray through the depths of the picture
  float hill = land.r * 40.0 - P.z / 8.0, lit = 1.0; bool soil = !water && ground(P); vec3 face = n; if (soil && uUnit < 1.0) face = normalBy(p, P, int(1.0 / uUnit + 0.5)); soil = soil && face.z > 0.5;      // (the land's depths are one a unit)
  if (soil) { n = normalize(mix(face, normalize(vec3((0.5 - land.ba) * 5.2, 1)), smoothstep(0.5, 0.76, face.z))); hill = floor(clamp((hill - 0.45) / 0.9, 0.0, 1.0) * 5.0 + 0.5) / 5.0; }      // land bends over its corners (render/landblend.js); a step of one level throws no shadow
  else hill = hill > 0.55 ? 1.0 : 0.0;
  float facing = dot(n, uSun);
  if (hill < 1.0 && facing > 0.0 && uSunC.r + uSunC.b > 0.02) {
    vec3 Q = P + n * (0.6 + uUnit * 0.5); vec2 q = vec2(Q.x - Q.y, (Q.x + Q.y) * 0.5 - Q.z) / uUnit - uOrg, step = vec2(uSun.x - uSun.y, (uSun.x + uSun.y) * 0.5 - uSun.z) / uUnit;
    float d0 = Q.x + Q.y + Q.z, dd = uSun.x + uSun.y + uSun.z, far = min(46.0 / uSun.z, 110.0), t = 0.8 * uUnit + 0.6;
    for (int i = 0; i < uSteps.x && t < far; i++) {
      float s = t + (dots - 0.5) * t * 0.05; vec2 r = q + step * s; float e; vec3 at;
      if (r.x < 0.0 || r.y < 0.0 || r.x >= uSize.x || r.y >= uSize.y) {      // on beside the picture
        vec2 w = floor((r + uOrg) * uUnit / uWide - uBeside.xy); if (w.x < 0.0 || w.y < 0.0 || w.x >= uBeside.z || w.y >= uBeside.w) break;
        e = texelFetch(uAround, ivec2(w), 0).r; vec2 c = (w + 0.5 + uBeside.xy) * uWide; float Z = (e - 2.0 * c.y) / 3.0; at = vec3((e - Z + c.x) * 0.5, (e - Z - c.x) * 0.5, Z);
      } else { e = depth(ivec2(r)); at = place(floor(r), e); }
      float behind = e - (d0 + dd * s);
      if (behind > 0.8 && behind < 34.0 && !(soil && ground(at))) { lit = 0.0; break; }
      t += max(0.7 * uUnit + 0.25, t * 0.075) * (uSteps.y > 1 ? 1.8 : 1.0);
    }
  }
  lit = (lit > dots ? 1.0 : 0.0) * (1.0 - hill);
  if (uMood.w > 0.0) lit *= 1.0 - uMood.w * part(clamp((cloud((P.xy + uDrift) / 520.0) - 0.6) * 7.0, 0.0, 1.0), 5.0);      // clouds take a part of it, in five steps

  // 2. less light of the sky in corners and close to what stands there
  float shut = 0.0;
  if (!water) for (int i = 0; i < 8; i += uSteps.y) {
    float a = (float(i) + dots * 0.9) * 0.7854, r = (i & 1) == 0 ? 2.2 : 5.5; ivec2 k = p + ivec2(round(vec2(cos(a), sin(a) * 0.8) * max(r / uUnit, 1.0)));
    vec3 v = place(vec2(k), depth(k)) - P; float l = length(v); shut += clamp(dot(face, v) / max(l, 0.1) - (soil ? 0.3 : 0.12), 0.0, 1.0) * clamp(1.6 - l / 9.0, 0.0, 1.0);
  }
  float open = 1.0 - min(0.5, part(max(0.0, shut * 0.2 * float(uSteps.y) - 0.03), 6.0));

  // 3. the colour: what the old light gave is taken out for a part, then sky, sun and lamps are put in
  float was = 0.3 + 0.8 * max(0.0, dot(n, OLD)); vec3 base = c.rgb * mix(1.0, 0.985 / was, water ? 0.0 : 0.34);
  float sun = water ? 0.9 : min(1.22, max(0.0, facing) / max(uSun.z, 0.34));
  vec3 light = uSkyC * open * (0.9 + 0.1 * n.z) + uSunC * lit * sun;
  float glow = lamp.a, much = max(lamp.r, max(lamp.g, lamp.b)); vec3 near = much > 0.0 ? lamp.rgb / much * part(1.0 - exp(-much * 2.6), 10.0) : vec3(0);
  float dark = 1.0 - uMood.y * 0.88;
  light += near * 1.02 * dark;
  vec3 col = base * light;

  // 4. water mirrors what stands behind it, broken by the ripples
  if (water) {
    float wob = floor((hash(vec2(floor((P.x + P.y) * 0.5), uMood.z)) - 0.5) * 2.6); vec3 sky = uSkyC * vec3(0.62, 0.78, 0.95) + uSunC * vec3(0.35, 0.26, 0.2); vec3 m = c.rgb * 0.45 + sky * 0.22; float seen = 0.0;
    for (int i = 1; i < 26; i++) {
      float t = float(i) * max(1.3, uUnit) ; ivec2 k = p + ivec2(wob / uUnit * min(1.0, t * 0.1), -round(2.0 * t / uUnit)); if (k.y < 0) break;
      if (k.x < 0 || k.x >= int(uSize.x)) continue; float e = depth(k) - (D - t); vec4 w = texelFetch(uColour, k, 0);
      if (e > -1.0 && e < 16.0 && int(w.a * 255.0 + 0.5) != 252) { m = w.rgb * (uSkyC + uSunC * 0.55) * vec3(0.62, 0.74, 0.86); if (int(w.a * 255.0 + 0.5) == 253) m = w.rgb * 0.9; seen = 1.0; break; }
    }
    col = mix(col, seen > 0.0 ? m : m * (0.75 + 0.25 * light), seen > 0.0 ? 0.62 : 0.3);
  }

  // 5. mist in the low land in the morning, then the halos of lamps
  if (uFog > 0.0) {                  // fog lies by height above the land
    float high = (P.z - texture(uHeights, (P.xy / 16.0 + 0.5) / vec2(textureSize(uHeights, 0))).r * 2040.0) / 34.0, thick = high >= 1.0 ? 0.1 : 1.0 - max(0.0, high) * 0.9;
    float v = uFog * thick * (0.45 + 0.6 * soft((P.xy + uDrift * 0.8) / vec2(150.0, 110.0))); col = mix(col, uSkyC * 1.12 + uSunC * 0.5, part(min(0.86, v), 10.0));
  }
  if (uMood.x > 0.0) {
    float low = clamp(land.g * 2.2 + (water ? 0.35 : 0.0), 0.0, 1.0), v = low * uMood.x * (0.35 + 1.1 * soft((P.xy + uDrift * 0.6) / vec2(130.0, 90.0))) ;
    v = part(min(0.62, v * 0.7), 8.0); col = mix(col, uSkyC * 1.05 + uSunC * 0.55, v);
  }
  if (glow > 0.0) col += (much > 0.0 ? lamp.rgb / much : vec3(1.0, 0.8, 0.5)) * part(min(0.6, glow), 8.0) * dark;
  col = mix(vec3(dot(col, vec3(0.3, 0.55, 0.15))), col, (0.94 + 0.1 * uMood.y) * (1.0 - 0.42 * uDull));        // night takes a little of the colour
  col /= 1.0 + max(0.0, max(col.r, max(col.g, col.b)) - 0.78) * 0.55;       // and nothing burns out
  o = vec4(col, 1);
}`];
