// The attacks' ground (warnings that fill up, rings, pools, whirls, rays) worked out by the graphics card: what components/legend/scene.ts and looks.ts paint pixel by pixel without one, line for line the same. A warning can cover
// the whole picture and a raid shows twenty of them at once: painted by the processor that was up to 70 ms a picture. A new pattern or shape is written in both places (tests/pen.test.ts compares the lists).
export const PATCH = ['circle', 'cone', 'line', 'aim', 'field', 'crescent', 'wave', 'pool', 'zone', 'vortex', 'trail', 'tide', 'breath', 'beam', 'pillar', 'gather', 'warn'] as const;
export type PatchKind = (typeof PATCH)[number];
export const TEXS = ['crack', 'water', 'psy', 'ice', 'leaf', 'volt', 'wind', 'rune', 'bubble', 'star', 'hex', 'scale'] as const;
export const /** gaps / safe places the card is told of; an attack with more is painted the old way */ LIST = 10, /** warnings one 'warn' patch holds */ WARNS = 24;
/** One of them: where it stands, the box it may touch (world pixels), its numbers (see the shader), colours, gaps or safe places, the clock. */
export interface Patch { k: PatchKind; x: number; y: number; box: readonly [number, number, number, number]; n: readonly number[]; tex?: string; c?: readonly number[]; ramp?: readonly number[]; list?: readonly (readonly [number, number, number])[]; /** ('warn') eight numbers each: x, y, how far it is, kind (0 circle, 1 cone, 2 bar, 3 bar filled from its middle, 4 where a blade will fly), then r / r, way, half / cos, sin, length, half its width */ warns?: readonly number[]; T: number }
export const PATCH_VS = `#version 300 es
uniform vec4 B; uniform vec2 S; uniform vec2 D; out vec2 W; void main() { vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)), p = B.xy + q * B.zw; W = p; vec2 X = p + D; gl_Position = vec4(X.x / S.x * 2. - 1., 1. - X.y / S.y * 2., 0., 1.); }`;
export const PATCH_FS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
in vec2 W; out vec4 o; uniform sampler2D M; uniform int K; uniform int X; uniform vec2 O; uniform vec4 N[3]; uniform vec3 C[3]; uniform vec3 R[8]; uniform int RN; uniform vec3 Z[${LIST}]; uniform int ZN; uniform float T; uniform float A; uniform vec4 H[${WARNS * 2}]; uniform int HN;
const float PI = 3.141592653589793, TAU = 6.283185307179586; const vec3 GAP = vec3(.7215686, 1., .8470588), WHITE = vec3(1.);
float nz(float x, float y) { vec4 q = texelFetch(M, ivec2(int(x) & 127, int(y) & 127), 0); return (q.r * 65280. + q.b * 255.) / 32767. - 1.; }
float ck(float x, float y) { return texelFetch(M, ivec2(int(x) & 127, int(y) & 127), 0).g * 25.5; }
vec3 at(float t) { return R[clamp(int(floor(t * float(RN))), 0, RN - 1)]; }
float wrap(float a) { return mod(a + PI, TAU) - PI; }
float tf(float x, float y) {
  if (X == 0) return step(ck(x * 1.4, y * 1.4), 1.6);
  if (X == 1) return abs(nz(x * 1.5 + T * 14., y * 1.5) - nz(x * 1.5 - T * 11. + 40., y * 1.5 + 50.)) < .035 ? 1. : 0.;
  if (X == 2) return (int(x + y * .6 + T * 26.) & 7) < 1 ? 1. : 0.;
  if (X == 3) return step(ck(x * 2. + 30., y * 2.), 1.2);
  if (X == 4) { float u = mod(x + y, 14.), v = mod(x - y + 1400., 18.); return (abs(v - 9.) < .8 && u > 3.) || (abs(abs(v - 9.) - (u - 4.) * .7) < .7 && u > 4. && u < 9.) ? 1. : 0.; }
  if (X == 5) { float k = abs(mod(y + T * 50., 12.) - 6.); return abs(mod(x + k * 1.2, 22.) - 8.) < .9 ? 1. : 0.; }
  if (X == 6) { float w = y + sin(x * .07 + T * 5.) * 4.; return mod(w, 9.) < 1. && nz(x * 1.2 - T * 60., y) > .46 ? 1. : 0.; }
  if (X == 7) { float u = mod(x, 16.) - 8., v = mod(y, 16.) - 8., d = length(vec2(u, v)); return abs(d - 5.) < .6 || (abs(u) < .6 && d < 5. && (int(T * 4.) & 1) == 0) || (abs(v) < .6 && d < 5.) ? 1. : 0.; }
  if (X == 8) { float d = length(vec2(mod(x, 13.) - 6., mod(y + T * 12., 13.) - 6.)); return abs(d - 3.4) < .7 ? 1. : 0.; }
  if (X == 9) { float u = abs(mod(x + float(int(y / 15.) * 7), 15.) - 7.), v = abs(mod(y, 15.) - 7.); return (u < .8 && v < 3.) || (v < .8 && u < 3.) ? 1. : 0.; }
  if (X == 10) { float h = float(int(y / 9.) & 1); return mod(x + h * 5., 10.) < 1. || mod(y, 9.) < 1. ? 1. : 0.; }
  float h = float(int(y / 6.) & 1); return abs(length(vec2(mod(x + h * 5., 10.) - 5., mod(y, 6.))) - 5.) < .75 ? 1. : 0.;
}
void put(vec3 c, float a) { a *= A; o = vec4(c * a, a); }
// a warning's pixel: rim, the bright front of what has filled, the pattern behind it, the pale rest (sd = how far inside, u = when it is filled). C: rim, bright, fill. N[0].x = how far it is
void tell(float sd, float u) { float k = N[0].x; if (sd > 0.) discard; if (sd > -1.2) put(C[0], .95); else if (u >= k) put(C[2], .15); else if (u > k - .05) put(C[1], .6); else if (tf(W.x, W.y) > .5) put(C[1], .5 + .35 * k); else put(C[2], .3 + .18 * k); }
bool gap(float q, float d) { for (int i = 0; i < ZN; i++) { float m = abs(wrap(q - Z[i].x)) - Z[i].y; if (m < 0.) { if (m > -2.2 / d) { put(GAP, .9 * N[2].w); return true; } discard; } } return false; }
void main() {
  vec2 p = W - O; float x = W.x, y = W.y, d = length(p); vec4 n = N[1]; o = vec4(0.);
  if (K == 0) { float r = n.x; if (d > r) discard; if (N[2].z > 0. && distance(W, N[2].xy) < r) discard; float sd = d - r; if (n.y > 0. && distance(W, n.zw) < r) sd = min(sd, -2.); tell(sd, d / r); return; } // n: r, is there one before, where; N[2]: the one after
  if (K == 1) { float r = n.x; tell(max(d - r, (abs(wrap(atan(p.y, p.x) - n.y)) - n.z) * d), d / r); return; } // r, way, half
  if (K == 2 || K == 3) { float u = p.x * n.x + p.y * n.y, v = abs(-p.x * n.y + p.y * n.x), L = n.z, w = n.w; if (u < 0. || u > L || v > w) discard; if (K == 3) { if ((int(u - T * 90.) & 15) >= 9) discard; put(C[0], .7); return; } tell(v - w, N[2].x > .5 ? v / w : u / min(L, 330.)); return; } // cos, sin, length, half its width; N[2].x: a lane
  if (K == 4) { float e = length(p / n.xy); if (e > 1.) discard; float m = 1e9; for (int i = 0; i < ZN; i++) m = min(m, distance(W, Z[i].xy) - Z[i].z); if (m < 0.) { if (m > -2.) put(GAP, .95); else if (m > -5. && (int(T * 5.) & 1) == 1) put(vec3(.3607843, .9411765, .6901961), .5); else discard; return; } tell(-5., 1. - e); return; }
  if (K == 5) { float R0 = n.x; if (d > R0 || d < 14.) discard; float a = abs(wrap(atan(p.y, p.x) - n.y)); if (a > n.z) discard; float q = d / R0, k = N[0].x; if ((a - n.z) * d > -1.2) put(C[0], .85 * (1. - q)); else put(q < k && tf(x, y) > .5 ? C[1] : C[2], (q < k ? .38 : .16) * (1.15 - q)); return; }
  if (K == 6) { float v = (d - n.x) / (n.y / 2.); if (abs(v) > 1.3) discard; if (gap(atan(p.y, p.x), d)) return; float k = abs(v + (nz(x * 2. + T * 20., y * 2.) - .5) * .8); if (k > 1.05) discard; put(k < .22 ? WHITE : at(clamp(1.02 - k * .62, 0., 1.)), k < .7 ? .95 : .55); return; } // radius, width
  if (K == 7) { float r = n.x; d += (nz(x * 3. + n.z * 13., y * 3.) - .5) * 8.; if (d > r) discard; if (d > r - 1.5) { put(C[0], .85); return; } float q = n.w > .5 ? nz(x * 1.6 + T * 9., y * 1.6 + T * 5.) : nz(x * 2., y * 2.), v = q * .7 + (1. - d / max(1., n.y)) * .25; if (tf(x, y) > .5) put(C[1], n.w > .5 ? .9 : .6); else put(at(clamp(v + .1, 0., 1.)), n.w > .5 ? .9 : .6); return; } // now, whole, its number, does it flow
  if (K == 8) { if (d > n.x) discard; if (d > n.x - 1.4) put(C[1], .85); else if (tf(x, y) > .5) put(C[0], .55); else put(C[2], .32 + .08 * sin(T * 6.)); return; }
  if (K == 9) { float r = n.x, k = n.z, e = d / r; if (e > 1.) discard; float v = fract(atan(p.y, p.x) * 3. / TAU + log(e + .06) * 1.9 * n.w + T * 1.5), f = k * (1. - e) * 1.15; if (d < n.y) put(v < .3 ? at(.95) : v < .55 ? at(.6) : at(.12), k * .95); else if (v < .14) put(at(.9), min(.9, f * 1.1)); else if (v < .42) put(at(.5), min(.7, f * .75)); else discard; return; } // reach, core, strength, way round
  if (K == 10) { float u = p.x * n.x + p.y * n.y, v = abs(-p.x * n.y + p.y * n.x) / n.w; if (u < -2. || u > n.z + 2.) discard; v += (nz(x * 2. - n.x * T * 90., y * 2. - n.y * T * 90.) - .5) * .35; if (v > 1.) discard; put(at(v < .3 ? .98 : clamp(1. - v * .62, 0., 1.)), N[2].x * (v < .7 ? .9 : .6)); return; }
  if (K == 11) { float h = n.w, u = W.x * n.x + W.y * n.y - n.z, v = -W.x * n.y + W.y * n.x; if (u > h || u < -h * 2.4) discard; for (int i = 0; i < ZN; i++) if (abs(v - Z[i].x) < Z[i].y) discard; float q = nz(v * 2. + T * 30., u * 3.); if (u < -h) { if (q <= .55) discard; put(at(.8), .4 * (1. + (u + h) / (h * 1.4))); return; } float e = (u + h) / (h * 2.); put(e > .88 ? WHITE : at(clamp(.35 + e * .5 + (q - .5) * .4, 0., 1.)), .92); return; }
  if (K == 12) { float r = n.x; if (d > r * n.w || d < 8.) discard; float a = abs(wrap(atan(p.y, p.x) - n.y)); if (a > n.z) discard; float q = nz(x * 2. - cos(n.y) * T * 150., y * 2. - sin(n.y) * T * 150.); put(at(clamp(1. - d / r * .5 + (q - .5) * .7 - (a / n.z) * .15, 0., 1.)), (.75 - .4 * (d / r)) * (q > .36 ? 1. : .55)); return; }
  if (K == 13) { vec4 e4 = N[2]; if (e4.w > 0.) { float q = e4.x * n.x + e4.y * n.y, k = e4.w - (p.x * n.x + p.y * n.y - e4.z), t = k <= 0. ? 0. : min(1., 2. * k / (e4.w + sqrt(max(0., e4.w * e4.w - 4. * q * k)))); p -= e4.xy * t * t; } // (it starts at the mouth and sinks to the ground's line: legend/outOf.ts)
    float u = p.x * n.x + p.y * n.y, v = -p.x * n.y + p.y * n.x, w = n.w; if (u < (e4.w > 0. ? e4.z : 8.) || u > n.z) discard; float u1 = u - e4.z; float q = nz(u * .9 - T * 300., v * 2. + 20.), e = (abs(v) + (q - .5) * w * .55) / (w * min(1., .45 + u1 / 46.)); if (e > 1.) discard; put(e < .34 ? WHITE : at(clamp(1.04 - e * .6 + (q - .5) * .25, 0., 1.)), 1.); return; }
  if (K == 14) { float w = n.x, v = abs(p.x) / max(1., w), up = -p.y / 230.; if (v > 1. || (p.y > 0. && p.y > sqrt(max(0., 1. - v * v)) * n.y * .4)) discard; float q = v + (nz(x * 2., y * .8 + T * 220.) - .5) * .7 + up * .35; if (q > 1.) discard; put(q < .3 ? WHITE : at(clamp(1.02 - q * .62, 0., 1.)), 1.); return; }
  if (K == 15) { float k = N[0].x, e = abs(d - n.x); if (e > 5. * k + 1.) discard; float q = atan(p.y, p.x); for (int i = 0; i < ZN; i++) if (abs(wrap(q - Z[i].x)) < Z[i].y) discard; put(e < 1. ? C[1] : C[0], .7 * k); return; }
  // every warning of the moment in ONE shape: overlapping ones share one white rim (dark on both its sides), the ground inside is red, brighter where it has filled
  if (K == 16) { float s = 1e9, k0 = 0., F = 0., I = 0., fade = 0.; for (int i = 0; i < HN; i++) { vec4 a = H[i * 2], b = H[i * 2 + 1]; vec2 q = W - a.xy; int t = int(a.w + .5); float sd, u, l = length(q), f = 1.;
      if (t == 0) { sd = l - b.x; u = l / b.x; } else if (t == 1 || t == 4) { sd = max(l - b.x, (abs(wrap(atan(q.y, q.x) - b.y)) - b.z) * l); u = l / b.x; if (t == 4) f = max(0., 1. - u); } else { float x1 = q.x * b.x + q.y * b.y, v = abs(-q.x * b.y + q.y * b.x); sd = max(v - b.w, max(-x1, x1 - b.z)); u = t == 3 ? v / b.w : x1 / min(b.z, 330.); }
      s = min(s, sd); if (sd < 2.) fade = max(fade, f); if (sd < 0.) { k0 = max(k0, a.z); if (u < a.z) { F = max(F, f); if (u > a.z - .06) I = max(I, f); } } }
    if (s > 1.4) discard; if (s > 0.) { put(vec3(.08, .03, .06), .75 * fade); return; } if (s > -1.7) { put(k0 > .82 && (int(T * 14.) & 1) == 0 ? vec3(1., .92, .55) : WHITE, .98 * (.35 + .65 * fade)); return; } if (s > -2.7) { put(vec3(.3, .02, .03), .7 * fade); return; }
    if (I > 0.) put(vec3(1., .72, .5), .75 * I); else if (F > 0.) put(vec3(1., .2, .13), (.42 + .2 * k0) * F); else put(vec3(1., .16, .13), .24 * max(fade, .5)); return; }
  discard;
}`;
