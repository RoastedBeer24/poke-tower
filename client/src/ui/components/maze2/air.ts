// 시공의 미궁 2.0: how effects lie in the world. Quads with four corners in space (standing towards the eye, lying along a way of flight, flat on the floor), marks that are worked out on the ground's own faces (so a warning runs over every slope and ledge), and motes that fly, fall and bounce.
import { TILT } from '../../scene/scene3';
import { VS, type Prog } from '../../scene/hd';
import type { Land } from '../../../game/games/maze2/land';
import { celAt, SIZE, type Cel, type Clip, type Sheet } from './sheet';

type V3 = [number, number, number];
export interface Mark { /** 1 disc that fills up, 2 fan, 3 bar, 4 running wave, 5 ground that stays (a field, a trap, a spring), 6 thin ring, 7 arrow head, 8 scorch */ k: number; x: number; y: number; z: number; r: number; a?: number; /** half the fan's angle, half the bar's width, how wide the wave is */ w?: number; /** 0-1, how far it has come */ p?: number; c: V3; al: number }
export const MARKS = 40, F = 14;
const QVS = `#version 300 es
in vec3 a;in vec2 t;in vec4 q;in vec3 e;uniform vec3 c;uniform vec4 k;uniform vec2 s;out vec2 u;out vec4 Q;out float G;
void main(){vec3 r=a-c;r.z/=k.y;float d=k.z+(-r.y*k.y-r.z*k.x),up=-r.y*k.x+r.z*k.y,n=max(1.,d-e.x);gl_Position=vec4(r.x*k.w/s.x,up*k.w/s.y,(1.0512821-205.12821/n)*d,d);u=t;Q=q;G=e.y;}`;
const QFS = `#version 300 es
precision highp float;in vec2 u;in vec4 Q;in float G;out vec4 o;uniform sampler2D m;
void main(){vec2 w=max(fwidth(u),vec2(1e-4)),e=floor(u+.5),p=e+clamp((u-e)/w,-.5,.5);vec4 c=texture(m,p/${SIZE}.);float M=max(c.a,max(c.r,max(c.g,c.b)));if(M<.012)discard;vec3 l=pow(c.rgb/M,vec3(2.2))*M;o=vec4(l*Q.rgb*G,c.a)*Q.a;}`;
const GFS = `#version 300 es
precision highp float;in vec3 W;in vec3 N;in vec2 u;flat in float K;out vec4 o;uniform vec4 d0[${MARKS}];uniform vec4 d1[${MARKS}];uniform vec4 d2[${MARKS}];uniform int num;uniform sampler2D mk;uniform vec2 sz;uniform float T;
float H(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float Q(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(H(i),H(i+vec2(1,0)),f.x),mix(H(i+vec2(0,1)),H(i+1.),f.x),f.y);}
void over(inout vec4 b,vec3 c,float a){b=b*(1.-a)+vec4(c*a,a);}
void main(){vec2 g=floor(W.xy)+.5;vec4 b=vec4(0.);bool flat_=N.z>.55;
/* what the ground has gone through: burnt grass, ice over water */
if(flat_){vec4 m=texture(mk,g/sz);float q=Q(g/7.)*.5+Q(g/3.)*.3;float f=smoothstep(.34,.6,m.r+q*.35-.12);if(m.r>.02&&f>0.){over(b,mix(vec3(.018,.014,.012),vec3(.07,.055,.045),Q(g/2.)),f*.86);float em=step(.86,Q(g/2.5+7.))*(.5+.5*sin(T*3.+g.x*.7+g.y))*m.b;b.rgb+=vec3(1.6,.42,.06)*em*f;}
float i=smoothstep(.36,.5,m.g+q*.25-.1);if(m.g>.02&&i>0.){float c=smoothstep(.035,.0,abs(Q(g/19.)-.5))+smoothstep(.03,0.,abs(Q(g/11.+30.)-.5))*.6;over(b,mix(vec3(.42,.66,.82),vec3(.82,.93,1.),clamp(c+Q(g/2.)*.18+Q(g/26.)*.35,0.,1.)),i*.9);}}
for(int j=0;j<num;j++){vec4 A=d0[j],B=d1[j],C=d2[j];vec2 v=g-A.xy;float R=A.w,k=B.x;if(abs(W.z-A.z)>(k==4.||k==5.?64.:52.)||!flat_&&k!=5.)continue;float d=length(v);if(d>R*(k==3.?1.05:1.)+6.)continue;float al=C.a,s=0.,t=0.;
if(k==1.){float e=R-d;if(e<0.)continue;s=smoothstep(2.4,.8,e);float in_=step(d,R*B.w);t=.2+.2*in_+smoothstep(3.,0.,abs(d-R*B.w))*.45;}
else if(k==2.){float a=atan(v.y,v.x)-B.y;a-=6.2831853*floor(a/6.2831853+.5);float e=min(R-d,(B.z-abs(a))*max(d,1.));if(e<0.)continue;s=smoothstep(2.4,.8,e);t=.2+.2*step(d,R*B.w)+smoothstep(3.,0.,abs(d-R*B.w))*.45;}
else if(k==3.){vec2 r=vec2(cos(B.y),sin(B.y));float x=dot(v,r),y=abs(dot(v,vec2(-r.y,r.x)));float e=min(min(x+2.,R-x),B.z-y);if(e<0.)continue;s=smoothstep(2.4,.8,e);t=.2+.2*step(x,R*B.w)+smoothstep(3.,0.,abs(x-R*B.w))*.45+.14*step(.5,fract((x-T*60.)/18.+y*.05));}
else if(k==4.){float X=R*B.w,e=X-d+(Q(vec2(atan(v.y,v.x)*7.,T*3.))-.5)*5.;if(e<0.||e>B.z)continue;float q=1.-e/B.z;t=q*q*.75;s=smoothstep(.82,.95,q);}
else if(k==5.){float e=R-d+(Q(g/9.)-.5)*9.;if(e<0.)continue;float q=Q(g/13.+vec2(T*.35,-T*.2)),r=smoothstep(.06,0.,abs(q-.5));t=.16+.3*r+smoothstep(7.,0.,e)*.4;s=0.;t*=.75+.25*sin(T*2.2+d*.06);}
else if(k==6.){float e=abs(d-R);if(e>1.5)continue;t=1.;if(B.z>0.&&fract(atan(v.y,v.x)/6.2831853*B.z+T*.12)>.62)continue;}
else if(k==7.){vec2 r=vec2(cos(B.y),sin(B.y));float x=dot(v,r)-R*.55,y=abs(dot(v,vec2(-r.y,r.x)));if(x<0.||x>R*.45||y>(R*.45-x)*.75)continue;t=1.;}
else if(k==8.){float e=1.-d/R+(Q(g/5.)-.5)*.5;if(e<0.)continue;over(b,C.rgb*.04,min(1.,e*2.2)*al);continue;}
over(b,C.rgb,min(1.,t*al));if(s>0.)over(b,mix(C.rgb,vec3(1.1),.75),s*al*.95);}
if(b.a<.004&&b.r<.004)discard;o=b;}`;

export interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; life: number; clip: Clip; k: number; k1: number; al: number; g: number; drag: number; /** 1 = it bounces, 2 = it stays where it falls, 0 = it is gone there */ land: number; add: number; spin: number; a: number; c: V3 }
export interface Pic { clip: Clip; x: number; y: number; z: number; t: number; /** up = towards the eye; way = along (a, tilt); flat = on the ground */ how: 'up' | 'way' | 'flat'; a: number; dz: number; k: number; al: number; glow: number; bias: number; /** goes with somebody */ on?: { x: number; y: number; z: number }; stop?: number; c: V3; /** stretched along its way */ kx: number; after: number }
export class Air {
  bits: Bit[] = []; pics: Pic[] = []; marks: Mark[] = []; private v = new Float32Array(F * 4 * 1024); private n = 0; private vao: WebGLVertexArrayObject; private buf: WebGLBuffer; private ib: WebGLBuffer; private pq: Prog; private pg: Prog; private mk: WebGLTexture; private ver = -1; private was: Uint8Array | null = null; private rs = 7;
  constructor(private gl: WebGL2RenderingContext, make: (v: string, f: string) => Prog, readonly sheet: Sheet, private land: Land) {
    this.pq = make(QVS, QFS); this.pg = make(VS, GFS); this.vao = gl.createVertexArray()!; this.buf = gl.createBuffer()!; this.ib = gl.createBuffer()!; gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); const at = (n: string, s: number, o: number) => { const i = gl.getAttribLocation(this.pq.p, n); if (i < 0) return; gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, s, gl.FLOAT, false, F * 4, o * 4); }; at('a', 3, 0); at('t', 2, 3); at('q', 4, 5); at('e', 3, 9);
    const I = new Uint32Array(6 * 6000); for (let i = 0; i < 6000; i++) I.set([0, 1, 2, 0, 2, 3].map(q => q + i * 4), i * 6); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW); gl.bindVertexArray(null);
    const t = this.mk = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, land.w, land.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, a, b);
  }
  dispose() { const gl = this.gl; gl.deleteTexture(this.mk); gl.deleteBuffer(this.buf); gl.deleteBuffer(this.ib); gl.deleteVertexArray(this.vao); gl.deleteProgram(this.pq.p); gl.deleteProgram(this.pg.p); this.sheet.dispose(); }
  rnd = () => { this.rs = (this.rs * 16807) % 2147483647; return this.rs / 2147483647; };
  /** what the ground has gone through goes to the graphics card whenever it changes, and fades in and out */
  private ground(dt: number) { const L = this.land, n = L.w * L.h, D = this.was ??= new Uint8Array(n * 4); let live = this.ver !== L.ver; this.ver = L.ver; const q = Math.max(1, Math.round(dt * 420)); const step = (i: number, to: number, v = q) => { const a = D[i]!; if (a === to) return; D[i] = a < to ? Math.min(to, a + v) : Math.max(to, a - v); live = true; }; for (const [c, m] of L.marks) { step(c * 4, m.k === 'burnt' ? 255 : 0); step(c * 4 + 1, m.k === 'ice' ? 255 : 0); if (m.k === 'burnt' && D[c * 4]! < 240) D[c * 4 + 2] = 255; } for (let c = 0; c < n; c++) { if (!L.marks.has(c) && (D[c * 4] || D[c * 4 + 1])) { step(c * 4, 0, Math.max(1, q >> 2)); step(c * 4 + 1, 0, Math.max(1, q >> 1)); } if (D[c * 4 + 2]) { D[c * 4 + 2] = Math.max(0, D[c * 4 + 2]! - Math.max(1, Math.round(dt * 45))); live = true; } }
    if (!live) return; const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.mk); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, L.w, L.h, gl.RGBA, gl.UNSIGNED_BYTE, D); }
  bit(o: Partial<Bit> & { clip: Clip; x: number; y: number; z: number }) { if (this.bits.length > 1100) return; this.bits.push({ vx: 0, vy: 0, vz: 0, t: 0, life: 0.6, k: 1, k1: 1, al: 1, g: 0, drag: 0, land: 0, add: 1, spin: 0, a: 0, c: [1, 1, 1], ...o }); }
  pic(o: Partial<Pic> & { clip: Clip; x: number; y: number; z: number }): Pic { const p: Pic = { t: 0, how: 'up', a: 0, dz: 0, k: 1, al: 1, glow: 1, bias: 12, c: [1, 1, 1], kx: 1, after: 0, ...o }; if (this.pics.length < 260) this.pics.push(p); return p; }
  step(dt: number) {
    for (const b of this.bits) { b.t += dt; const f = Math.exp(-b.drag * dt); b.vx *= f; b.vy *= f; b.vz = b.vz * f - b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.a += b.spin * dt; if (b.g > 0 && b.vz < 0) { const z = this.land.z(b.x, b.y); if (b.z < z + 1) { b.z = z + 1; if (b.land === 1) { b.vz *= -0.38; b.vx *= 0.6; b.vy *= 0.6; } else if (b.land === 2) { b.vz = b.vx = b.vy = 0; b.g = 0; b.spin = 0; } else b.t = b.life; } } }
    this.bits = this.bits.filter(b => b.t < b.life); for (const p of this.pics) if (p.after > 0) p.after -= dt; else p.t += dt; this.pics = this.pics.filter(p => p.clip.loop ? p.stop === undefined || p.t < p.stop : p.t < p.clip.secs && !(p.clip.cels.length && p.t * p.clip.fps >= p.clip.cels.length) && p.t < 6); this.ground(dt); this.sheet.work();
  }
  private put(P: V3[], c: Cel, col: V3, al: number, bias: number, gain: number) { if (al <= 0.01) return; if ((this.n + 1) * 4 * F > this.v.length) { if (this.n >= 5900) return; const v = new Float32Array(this.v.length * 2); v.set(this.v); this.v = v; } const o = this.n++ * 4 * F, u = [c.u, c.u + c.w, c.u + c.w, c.u], w = [c.v, c.v, c.v + c.h, c.v + c.h]; for (let i = 0; i < 4; i++) { const q = o + i * F, p = P[i]!; this.v[q] = p[0]; this.v[q + 1] = p[1]; this.v[q + 2] = p[2]; this.v[q + 3] = u[i]!; this.v[q + 4] = w[i]!; this.v[q + 5] = col[0]; this.v[q + 6] = col[1]; this.v[q + 7] = col[2]; this.v[q + 8] = al; this.v[q + 9] = bias; this.v[q + 10] = gain; } }
  /** a picture standing towards the eye, turned by a */
  up(c: Cel, x: number, y: number, z: number, k: number, al = 1, a = 0, bias = 12, col: V3 = [1, 1, 1], gain = 1) { const X0 = c.ox * k, X1 = (c.ox + c.w) * k, Z0 = -c.oy * k, Z1 = -(c.oy + c.h) * k, q = Math.cos(a), s = Math.sin(a), f = (u: number, v: number): V3 => [x + u * q + v * s, y, z - u * s + v * q]; this.put([f(X0, Z0), f(X1, Z0), f(X1, Z1), f(X0, Z1)], c, col, al, bias, gain); }
  /** a picture that lies along a way through the air: a over the ground, dz px up (as drawn) for each px onward; its other side is turned to the eye */
  way(c: Cel, x: number, y: number, z: number, a: number, dz: number, k: number, kx = 1, al = 1, bias = 10, col: V3 = [1, 1, 1], gain = 1) {
    const S = Math.sin(TILT), C = Math.cos(TILT), l = Math.hypot(1, dz / C), A = [Math.cos(a) / l, Math.sin(a) / l, dz / C / l]; let s = [C * A[2]! - S * A[1]!, S * A[0]!, -C * A[0]!]; const m = Math.hypot(...s) || 1; s = s.map(q => q / m); if (-s[1]! * S + s[2]! * C < 0) s = s.map(q => -q);
    const f = (u: number, v: number): V3 => [x + A[0]! * u * k * kx - s[0]! * v * k, y + A[1]! * u * k * kx - s[1]! * v * k, z + (A[2]! * u * k * kx - s[2]! * v * k) * C]; this.put([f(c.ox, c.oy), f(c.ox + c.w, c.oy), f(c.ox + c.w, c.oy + c.h), f(c.ox, c.oy + c.h)], c, col, al, bias, gain);
  }
  flat(c: Cel, x: number, y: number, z: number, a: number, k: number, al = 1, col: V3 = [1, 1, 1], gain = 1) { const q = Math.cos(a) * k, s = Math.sin(a) * k, f = (u: number, v: number): V3 => [x + u * q - v * s, y + u * s + v * q, z + 0.8]; this.put([f(c.ox, c.oy), f(c.ox + c.w, c.oy), f(c.ox + c.w, c.oy + c.h), f(c.ox, c.oy + c.h)], c, col, al, 4, gain); }
  /** marks on the ground, drawn over the land's own faces */
  floor(eye: (l: Prog['l']) => void, ground: () => void, T: number) {
    const gl = this.gl, l = this.pg.l, M = this.marks.slice(0, MARKS), D = [new Float32Array(MARKS * 4), new Float32Array(MARKS * 4), new Float32Array(MARKS * 4)]; M.forEach((m, i) => { D[0]!.set([m.x, m.y, m.z, m.r], i * 4); D[1]!.set([m.k, m.a ?? 0, m.w ?? 0, m.p ?? 1], i * 4); D[2]!.set([...m.c, m.al], i * 4); });
    gl.useProgram(this.pg.p); eye(l); gl.uniform1f(l.now!, 0); gl.uniform4f(l.me!, 0, 0, 0, 0); gl.uniform3f(l.off!, 0, 0, 0); gl.uniform1f(l.mir!, 0); gl.uniform1i(l.num!, M.length); const at = (n: string) => l[n] ?? l[n + '[0]'] ?? gl.getUniformLocation(this.pg.p, n); gl.uniform4fv(at('d0'), D[0]!); gl.uniform4fv(at('d1'), D[1]!); gl.uniform4fv(at('d2'), D[2]!); gl.uniform2f(l.sz!, this.land.W, this.land.H); gl.uniform1f(l.T!, T % 1000); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.mk); gl.uniform1i(l.mk!, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.depthFunc(gl.LEQUAL); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -2); ground(); gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.BLEND); gl.depthMask(true); this.marks.length = 0;
  }
  /** everything in the air */
  air(eye: (l: Prog['l']) => void) {
    for (const b of this.bits) { const c = celAt(b.clip, b.clip.loop ? b.t : b.t / b.life * b.clip.secs * 0.999); if (c) { const u = b.t / b.life; this.up(c, b.x, b.y, b.z, b.k + (b.k1 - b.k) * u, b.al * (b.clip.loop ? Math.min(1, (1 - u) * 3) : 1), b.a, 5, b.c, b.add); } }
    for (const p of this.pics) { if (p.after > 0) continue; const c = celAt(p.clip, p.t); if (!c) continue; const X = p.x + (p.on?.x ?? 0), Y = p.y + (p.on?.y ?? 0), Z = p.z + (p.on?.z ?? 0), al = p.al * (p.stop !== undefined ? Math.max(0, Math.min(1, (p.stop - p.t) * 8)) : 1); if (p.how === 'up') this.up(c, X, Y, Z, p.k, al, p.a, p.bias, p.c, p.glow); else if (p.how === 'flat') this.flat(c, X, Y, Z, p.a, p.k, al, p.c, p.glow); else this.way(c, X, Y, Z, p.a, p.dz, p.k, p.kx, al, p.bias, p.c, p.glow); }
    if (!this.n) return; const gl = this.gl; gl.useProgram(this.pq.p); eye(this.pq.l); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.sheet.tex); gl.uniform1i(this.pq.l.m!, 0); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, this.v.subarray(0, this.n * 4 * F), gl.DYNAMIC_DRAW); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.depthFunc(gl.LEQUAL); gl.drawElements(gl.TRIANGLES, this.n * 6, gl.UNSIGNED_INT, 0); gl.disable(gl.BLEND); this.n = 0;
  }
}
