// A small WebGL2 drawing for the Game Corner's tables (몬스터볼 룰렛, 메타몽 주사위): solid things with a colour a corner, one lamp that throws shadows, polish on wood and brass. The maps' engine (ui/scene) is made for
// a map's cells; this one is for a few things on a table seen close up. Every solid here is a table's own (bowl, dice, cup, chips); Pokemon and balls are the game's own pictures on flat cards.
import type { V3 } from '../../../game/games/tableMotion';

/** Three columns and a place. */
export interface Place { p: V3; m?: [V3, V3, V3]; k?: number }
/** `tint`: colour the thing is mixed towards and how much */
export interface Thing { mesh: Mesh; at: Place; /** glass: laid over what is behind it, no shadow, hides nothing (put these last) */ veil?: boolean; tint?: [number, number, number, number] }
export interface View { eye: V3; look: V3; fov: number }
export interface Mesh { vao: WebGLVertexArrayObject; n: number }
const F = 12;

/** Corners gathered into triangles: place, way it faces, picture place (-1 = none), colour, polish 0-1 (-1 = shown as it is, no light on it: a picture with its own). */
export class Build {
  v: number[] = [];
  tri(a: number[], b: number[], c: number[]) { this.v.push(...a, ...b, ...c); }
  static at(p: V3, n: V3, col: V3, shine = 0, uv: [number, number] = [-1, -1]) { return [...p, ...n, ...uv, ...col, shine]; }
  quad(P: [V3, V3, V3, V3], N: [V3, V3, V3, V3] | V3, col: V3, shine = 0, uv?: [number, number][]) {
    const n = (i: number) => (Array.isArray(N[0]) ? (N as V3[])[i]! : (N as V3)), at = (i: number) => Build.at(P[i]!, n(i), col, shine, uv?.[i]);
    this.tri(at(0), at(1), at(2)); this.tri(at(0), at(2), at(3));
  }
  /** a flat piece, facing by its corners' order */
  flat(P: [V3, V3, V3, V3], col: V3, shine = 0, uv?: [number, number][]) { this.quad(P, norm(cross(sub(P[1], P[0]), sub(P[2], P[0]))), col, shine, uv); }
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, col: V3, shine = 0) {
    const a: V3 = [x0, y0, z0], b: V3 = [x1, y0, z0], c: V3 = [x1, y1, z0], d: V3 = [x0, y1, z0], e: V3 = [x0, y0, z1], f: V3 = [x1, y0, z1], g: V3 = [x1, y1, z1], h: V3 = [x0, y1, z1];
    this.flat([e, f, g, h], col, shine); this.flat([d, c, b, a], col, shine); this.flat([a, b, f, e], col, shine); this.flat([c, d, h, g], col, shine); this.flat([b, c, g, f], col, shine); this.flat([d, a, e, h], col, shine);
  }
  /** A line of [radius, height] turned round the upright axis, seen from the side its left hand is on (going up = outside); corners between steep pieces stay sharp. `paint(piece, turn 0-1)` = colour and polish. */
  lathe(line: [number, number][], paint: (i: number, u: number) => [V3, number], n = 96) {
    const N = line.slice(1).map(([r, z], i) => { const [q, y] = line[i]!, l = Math.hypot(r - q, z - y) || 1; return [(z - y) / l, -(r - q) / l] as const; });
    const soft = (i: number, j: number) => { const a = N[i]!, b = N[j]; if (!b || a[0] * b[0] + a[1] * b[1] < 0.75) return a; const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y); return [x / l, y / l] as const; };
    for (let i = 0; i < N.length; i++) for (let k = 0; k < n; k++) {
      const [r0, z0] = line[i]!, [r1, z1] = line[i + 1]!, a = k / n * Math.PI * 2, b = (k + 1) / n * Math.PI * 2, n0 = soft(i, i - 1), n1 = soft(i, i + 1), [col, sh] = paint(i, (k + 0.5) / n);
      const P = (r: number, z: number, t: number): V3 => [Math.cos(t) * r, Math.sin(t) * r, z], M = (m: readonly [number, number], t: number): V3 => [Math.cos(t) * m[0], Math.sin(t) * m[0], m[1]];
      this.quad([P(r0, z0, a), P(r0, z0, b), P(r1, z1, b), P(r1, z1, a)], [M(n0, a), M(n0, b), M(n1, b), M(n1, a)], col, sh);
    }
  }
}
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const norm = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** '#rrggbb' as 0-1 */
export const rgb = (h: string): V3 => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255) as V3;

// ---- 4x4, column after column ----
type M4 = Float32Array;
const mul = (a: M4, b: M4): M4 => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r]! += a[k * 4 + r]! * b[c * 4 + k]!; return o; };
const lookAt = (e: V3, t: V3): M4 => { const f = norm(sub(t, e)), s = norm(cross(f, Math.abs(f[2]) > 0.98 ? [0, 1, 0] : [0, 0, 1])), u = cross(s, f), d = (a: V3) => -(a[0] * e[0] + a[1] * e[1] + a[2] * e[2]); return Float32Array.from([s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0, d(s), d(u), -d(f), 1]); };
const persp = (fov: number, asp: number, n: number, f: number): M4 => { const t = 1 / Math.tan(fov / 2); return Float32Array.from([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); };
const ortho = (r: number, n: number, f: number): M4 => Float32Array.from([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, 2 / (n - f), 0, 0, 0, (f + n) / (n - f), 1]);
const placeM = ({ p, m = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], k = 1 }: Place): M4 => Float32Array.from([m[0][0] * k, m[0][1] * k, m[0][2] * k, 0, m[1][0] * k, m[1][1] * k, m[1][2] * k, 0, m[2][0] * k, m[2][1] * k, m[2][2] * k, 0, p[0], p[1], p[2], 1]);

const VS = `#version 300 es
layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec2 aU;layout(location=3) in vec4 aC;
uniform mat4 vp,lp,mo;out vec3 P,N;out vec2 U;out vec4 C,L;
void main(){vec4 w=mo*vec4(aP,1.);P=w.xyz;N=mat3(mo)*aN;U=aU;C=aC;L=lp*(w+vec4(normalize(N)*.012,0.));gl_Position=vp*w;}`;
const FS = `#version 300 es
precision highp float;precision highp sampler2DShadow;
in vec3 P,N;in vec2 U;in vec4 C,L;uniform sampler2D tex;uniform sampler2DShadow sh;uniform vec3 eye,sun;uniform vec4 tint;uniform float far;out vec4 o;
void main(){
 vec3 b=C.rgb;float a=1.;if(U.x>=0.){vec4 t=texture(tex,U);a=t.a;if(a<.06)discard;b*=t.rgb;}
 b=mix(b,tint.rgb,tint.a);if(C.a<0.){o=vec4(b,a);return;}
 b=pow(b,vec3(2.2));
 vec3 n=normalize(N),v=normalize(eye-P);if(dot(n,v)<0.)n=-n;
 vec3 q=L.xyz/L.w*.5+.5;float s=0.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)s+=texture(sh,vec3(q.xy+vec2(i,j)*.0011,q.z-.0016));s/=9.;s=mix(s,1.,smoothstep(.44,.5,max(abs(q.x-.5),abs(q.y-.5))));
 float d=max(dot(n,sun),0.)*s,g=C.a;vec3 h=normalize(sun+v),r=reflect(-v,n);
 vec3 c=b*(vec3(2.35,2.1,1.75)*d+mix(vec3(.17,.17,.24),vec3(.46,.5,.6),n.z*.5+.5));
 float fr=pow(1.-max(dot(n,v),0.),4.);
 vec3 room=mix(vec3(.05,.045,.06),vec3(.75,.66,.52),smoothstep(-.1,.9,r.z))+vec3(1.1,1.,.85)*smoothstep(.93,.985,dot(r,normalize(vec3(-.35,.5,.8))));
 c+=room*g*mix(.12,1.,fr)*mix(vec3(1.),b*2.2,step(.75,g))*mix(.55,1.,s);
 c+=vec3(1.,.93,.8)*pow(max(dot(n,h),0.),mix(12.,110.,g))*g*s*1.5;
 c*=mix(1.,.34,smoothstep(far*.55,far*1.5,length(P.xy)));   /* the lamp lights the middle of the table */
 c=c*(1.+c*.12)/(1.+c*.62);o=vec4(pow(c,vec3(1./2.2)),a);}`;
const SV = `#version 300 es
layout(location=0) in vec3 aP;layout(location=2) in vec2 aU;uniform mat4 lp,mo;out vec2 U;void main(){U=aU;gl_Position=lp*mo*vec4(aP,1.);}`;
const SF = `#version 300 es
precision mediump float;in vec2 U;uniform sampler2D tex;void main(){if(U.x>=0.&&texture(tex,U).a<.5)discard;}`;
const SM = 1024;

export class Table3D {
  readonly gl: WebGL2RenderingContext;
  private p: WebGLProgram; private s: WebGLProgram; private u: Record<string, WebGLUniformLocation | null> = {}; private su: Record<string, WebGLUniformLocation | null> = {};
  private depth: WebGLTexture; private fbo: WebGLFramebuffer; private tex: WebGLTexture;
  /** the place of the lamp's middle and how far its light and its shadows reach (table units) */
  reach = 1.6; sun: V3 = norm([-0.42, 0.34, 1]);
  /** nothing behind the things (a chip's little picture) */
  clear = false;
  constructor(readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, powerPreference: 'low-power' }); if (!gl) throw new Error('webgl2');
    this.gl = gl;
    const make = (v: string, f: string, into: Record<string, WebGLUniformLocation | null>) => {
      const p = gl.createProgram()!; for (const [t, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) { const s = gl.createShader(t)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(String(gl.getShaderInfoLog(s))); gl.attachShader(p, s); }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(String(gl.getProgramInfoLog(p)));
      for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number; i < n; i++) { const a = gl.getActiveUniform(p, i)!; into[a.name] = gl.getUniformLocation(p, a.name); }
      return p;
    };
    this.p = make(VS, FS, this.u); this.s = make(SV, SF, this.su);
    this.depth = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.depth); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SM, SM);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.fbo = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.depth, 0); gl.drawBuffers([gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.tex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); /* a picture's soft edge */
  }
  /** The pictures the cards and the wheel's ring show (one sheet; shrunk smoothly, enlarged in whole pixels). */
  sheet(cv: HTMLCanvasElement, soft = false) { const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, soft ? gl.LINEAR : gl.NEAREST); const x = gl.getExtension('EXT_texture_filter_anisotropic'); if (x) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 8); }
  mesh(b: Build): Mesh {
    const gl = this.gl, vao = gl.createVertexArray()!, buf = gl.createBuffer()!; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, Float32Array.from(b.v), gl.STATIC_DRAW);
    for (const [i, n, o] of [[0, 3, 0], [1, 3, 3], [2, 2, 6], [3, 4, 8]] as const) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, F * 4, o * 4); }
    gl.bindVertexArray(null); return { vao, n: b.v.length / F };
  }
  draw(things: Thing[], v: View) {
    const gl = this.gl, { width: w, height: h } = this.canvas; if (!w || !h || gl.isContextLost()) return;
    const at = things.map(t => placeM(t.at)), R = this.reach * 1.15, S = this.sun, lp = mul(ortho(R, 0.5, 9), lookAt([S[0] * 4.5, S[1] * 4.5, S[2] * 4.5], [0, 0, 0]));
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.viewport(0, 0, SM, SM); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(this.s); gl.uniformMatrix4fv(this.su.lp!, false, lp); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.uniform1i(this.su.tex!, 0);
    things.forEach((t, i) => { if (t.veil) return; gl.uniformMatrix4fv(this.su.mo!, false, at[i]!); gl.bindVertexArray(t.mesh.vao); gl.drawArrays(gl.TRIANGLES, 0, t.mesh.n); });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.colorMask(true, true, true, true); gl.clearColor(0, 0, 0, this.clear ? 0 : 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.colorMask(true, true, true, this.clear); gl.useProgram(this.p);
    gl.uniformMatrix4fv(this.u.vp!, false, mul(persp(v.fov, w / h, 0.1, 20), lookAt(v.eye, v.look))); gl.uniformMatrix4fv(this.u.lp!, false, lp); gl.uniform3fv(this.u.eye!, v.eye); gl.uniform3fv(this.u.sun!, S); gl.uniform1f(this.u.far!, this.clear ? 1e3 : this.reach);
    gl.uniform1i(this.u.tex!, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.depth); gl.uniform1i(this.u.sh!, 1); gl.activeTexture(gl.TEXTURE0);
    things.forEach((t, i) => { gl.uniformMatrix4fv(this.u.mo!, false, at[i]!); gl.uniform4fv(this.u.tint!, t.tint ?? [0, 0, 0, 0]); if (t.veil) { gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); } gl.bindVertexArray(t.mesh.vao); gl.drawArrays(gl.TRIANGLES, 0, t.mesh.n); if (t.veil) { gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); } });
    gl.bindVertexArray(null);
  }
  /** where a place on the table is seen: 0-1 across and down */
  static seen(p: V3, v: View, asp: number): [number, number] { const m = mul(persp(v.fov, asp, 0.1, 20), lookAt(v.eye, v.look)), at = (r: number) => m[r]! * p[0] + m[4 + r]! * p[1] + m[8 + r]! * p[2] + m[12 + r]!, w = at(3); return [at(0) / w * 0.5 + 0.5, 0.5 - at(1) / w * 0.5]; }
  free() { this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}
