// The HD look (owner's idea 2026-12: maps as pixel 3D, the people stay sprites; on by default since 2026-12-29): the tilted world lit by a real sun, moon and lamps, with shadows, light shafts, bloom and a soft foreground and
// background. A map in HD_MAPS has its own file (public/scenes/hd/<key>_<level>.bin, tools/pixtown/hd/pack.mjs). Off = 설정 「빛과 입체 그래픽」, 가벼운 모드, `?hd=0`, or a machine too slow for it (Town.tsx).
// A frame: shadows from the sun -> the world into a multisampled HDR picture -> ambient occlusion, shafts, bloom, blur -> the screen.
import { TILT, SHEET, Scene3, adoptScene, dropScene, loadScene, sceneNow, type SceneData, type Stand } from './scene3';
import type { HdSky } from './hdSky';
import { FLOATS, pose, type Beast, type Model } from './mon3d';

const T = 16, STRIDE = 44;
/** Lamplight (owner's report 2026-12-29: a lamp far off stayed dark until one came near). Every lamp whose light reaches into the view is lit; the ground is cut into cells and a pixel only asks the lamps its own cell lists, so many cost
 *  no more than few. MAXL lamps a frame, IN_CELL a cell, cells of CELL px, GRID x GRID of them. */
const MAXL = 128, IN_CELL = 12, CELL = 32, GRID = 48, REACH = 2.5;
/** the room something takes up: x0 y0 z0 x1 y1 z1 */
type Room = [number, number, number, number, number, number];
interface Piece { from: number; n: number; b: Room }
interface HdHead { /** the sea lies round it */ open?: boolean; aw: number; ah: number; n: number; img: number; groups: { from: number; n: number; tall: number; /** its faces by where they lie, the nearest to us first (`sorted`) */ parts?: Piece[] }[]; models: { from: number; n: number; tall: number; /** its most seen faces, 88% of what shows (tools/pixtown/hd/order.mjs) */ low?: number; at: [number, number, number, number][]; /** how far it reaches from its place at any turn, up to where */ reach?: [number, number, number] }[]; lights: number[][]; fx: (string | number)[][]; doors: SceneData['head']['doors']; view: [number, number, number, number]; sky: [number, number, number]; haze?: number[] }
export interface HdData extends SceneData { hd: HdHead; buf: Float32Array }
export const HD_MAPS = new Set(['mauville', 'asdal/forest', 'asdal/beach', 'asdal/desert', 'asdal/volcano', 'asdal/swamp', 'asdal/snowfield', 'asdal/flowerhill', 'asdal/moonwood', 'asdal/island', 'asdal/skypillar',
  'asdal/underground', 'asdal/ruins', 'asdal/icecave', 'asdal/newmauville', 'asdal/crater_top', 'asdal/crater_mid', 'asdal/crater_low', 'asdal/seafloor', 'asdal/trench', 'asdal/sunkship', ...[1, 2, 3, 4].flatMap(t => [0, 1, 2, 3, 4, 5, 6].map(m => `asdal/shaft_${t}${m}`)),
  'asdal/home_farm', 'asdal/home_cabin', 'asdal/home_1f', 'asdal/home_1f2', 'asdal/home_2f', 'asdal/home_green', 'asdal/home_barn', 'asdal/home_mush', 'asdal/home_mill', 'towerlobby', 'mart', 'house1', 'bikeshop', 'corner', 'asdal/smithy', 'asdal/fishhouse']);
declare const __HD_MARKS__: Record<string, string>;
const MARKS: Record<string, string> = typeof __HD_MARKS__ === 'undefined' ? {} : __HD_MARKS__;
/** Places with the sea all round them: it runs out into the haze (as the clouds round the sky pillar do), never into the dark. */
const OPEN_SEA = new Set(['asdal/island', 'asdal/beach']);
const fileOf = (key: string, mark: string, level: number) => `${key.replace(/\//g, '_')}${mark.includes(':') ? '_' + mark.split(':')[0] : ''}_${level}`;
const urlOf = (file: string) => `${import.meta.env.BASE_URL}scenes/hd/${file}.bin?v=${MARKS[file] ?? ''}${import.meta.env.DEV ? Date.now() : ''}`;
/** Drawings kept in memory, the latest last: one weighs 10-20 MB, so only the last few stay (the browser keeps the files). */
const KEEP = 4, kept: string[] = [];
const asked = new Map<string, Promise<HdData>>();
/** an HD file, over the plain drawing of the same place */
async function readHd(plain: SceneData, file: string): Promise<HdData> {
  const r = await fetch(urlOf(file));
  if (!r.ok || !r.body) throw new Error('hd ' + file);
  const buf = await new Response(r.body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer(), n = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as HdHead;
  const o = 4 + n, vl = h.n * 4 * STRIDE, url = URL.createObjectURL(new Blob([new Uint8Array(buf, o + vl, h.img)], { type: 'image/webp' })), im = new Image();
  im.src = url; await im.decode(); URL.revokeObjectURL(url);
  const verts = sorted(h, new Float32Array(buf.slice(o, o + vl)));
  return { ...plain, head: { ...plain.head, aw: h.aw, ah: h.ah, n: h.n, tall: 0, lights: h.lights, fx: h.fx, doors: h.doors }, img: im, hd: h, buf: verts } as HdData;
}
const PART = 128, F11 = 11;
/** The room n faces from `from` take up (what sways, turns or floats has more of it). */
function roomOf(buf: Float32Array, from: number, n: number): Room {
  const b: Room = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; let pad = 3;
  for (let i = from * 4 * F11, e = (from + n) * 4 * F11; i < e; i += F11) { for (let j = 0; j < 3; j++) { const v = buf[i + j]!; if (v < b[j]!) b[j] = v; if (v > b[j + 3]!) b[j + 3] = v; } const k = buf[i + 8]!; if (k > 12.5) pad = Math.max(pad, 70); else if (k > 0.5) pad = Math.max(pad, 14); }
  return b.map((v, i) => (i < 3 ? v - pad : v + pad)) as Room;
}
/** A map is one body of tens of thousands of faces, and only a corner of it is ever in the picture: its faces are put in order by where they lie (squares of 8 cells, the ones nearest to us first: what they hide is then never worked out),
 *  so that a frame draws the squares it sees. The same for the places of its models. What lies in one square keeps its order. */
export function sorted(h: HdHead, buf: Float32Array): Float32Array {
  for (const g of h.groups) {
    const key = new Map<number, number[]>();
    for (let q = g.from; q < g.from + g.n; q++) { const o = q * 44, x = (buf[o]! + buf[o + 22]!) / 2, y = (buf[o + 1]! + buf[o + 23]!) / 2, k = -Math.floor(y / PART) * 1000 + Math.floor(x / PART); let l = key.get(k); if (!l) key.set(k, l = []); l.push(q); }
    const out = new Float32Array(g.n * 44); let at = 0; g.parts = [];
    for (const k of [...key.keys()].sort((a, b) => a - b)) { const l = key.get(k)!; for (let i = 0; i < l.length; i++) out.set(buf.subarray(l[i]! * 44, l[i]! * 44 + 44), (at + i) * 44); g.parts.push({ from: g.from + at, n: l.length, b: [0, 0, 0, 0, 0, 0] }); at += l.length; }
    buf.set(out, g.from * 44); for (const p of g.parts) p.b = roomOf(buf, p.from, p.n);
  }
  for (const m of h.models) { const b = roomOf(buf, m.from, m.n); m.reach = [Math.hypot(Math.max(-b[0], b[3]), Math.max(-b[1], b[4])), b[2], b[5]]; m.at.sort((p, q) => q[1] - p[1]); }
  return buf;
}
/** a map's HD drawing (rejects when it can't be had; asked for again the next time); as = its name when it is one of several (a room in another wallpaper: scene3.ts `variantName`) */
export function loadHd(key: string, mark: string, level: number, as = key): Promise<HdData> {
  const name = `${as}|hd${level}`, was = asked.get(name); if (was) return was;
  const p = (async () => {
    const d = await readHd(await loadScene(key, mark, as), fileOf(key, mark, level)); if (OPEN_SEA.has(key)) d.hd.open = true;
    adoptScene(name, d); touch(name);
    return d;
  })();
  asked.set(name, p);
  p.catch(e => { console.warn(e); setTimeout(() => asked.delete(name), 20000); });   // (offline, say: not asked again every frame)
  return p;
}
function touch(name: string) {
  if (kept[kept.length - 1] === name) return;
  const i = kept.indexOf(name); if (i >= 0) kept.splice(i, 1);
  kept.push(name);
  while (kept.length > KEEP) { const old = kept.shift()!; dropScene(old); asked.delete(old); }
}
/** the HD drawing of a map, once it is in (asks for it the first time) */
export function hdNow(key: string, mark: string, level: number, as = key): HdData | null {
  const name = `${as}|hd${level}`, d = sceneNow(name) as HdData | null;
  if (d) touch(name); else if (!asked.has(name)) void loadHd(key, mark, level, as).catch(() => undefined);
  return d;
}

// ---------------- buildings that stand where they are put (tools/pixtown/prefab.mjs): each has a drawing of its own, HD too (scenes/hd/prefab_<id>_2.bin). They are small and few, so all that were asked for stay.
const homesIn = new Map<string, HdData | null>();
/** A building's HD drawing, once it is in (null until then). One that has only a plain drawing (an old piece of furniture) is stood as the solids that one is made of, lit like the rest. */
export function prefabHdNow(id: string, mark: string): HdData | null {
  const was = homesIn.get(id); if (was !== undefined) return was;
  homesIn.set(id, null);
  void (async () => {
    const key = 'prefab/' + id, plain = await loadScene(key, mark), file = fileOf(key, mark, 2);
    const d = (MARKS[file] || import.meta.env.DEV ? await readHd(plain, file).catch(() => null) : null) ?? fromPlain(plain);
    homesIn.set(id, { ...d, head: { ...d.head, shade: [] /* (the painted shadows are for the plain drawing: here the sun throws them) */ } });
  })().catch(e => { console.warn(e); setTimeout(() => homesIn.delete(id), 20000); });
  return null;
}
/** a plain drawing's quads as the HD drawing reads them: its faces' own directions in the place of the light painted on them */
function fromPlain(d: SceneData): HdData {
  const v = new DataView(d.verts), n = d.head.n, buf = new Float32Array(n * 44), at = (i: number, o: number) => v.getInt16(i * 16 + o, true) / 8;
  for (let q = 0; q < n; q++) {
    const P = [0, 1, 2, 3].map(k => [at(q * 4 + k, 0), at(q * 4 + k, 2), at(q * 4 + k, 4)]), sub = (a: number[], b: number[]) => a.map((c, i) => c - b[i]!), cross = (a: number[], b: number[]) => [a[1]! * b[2]! - a[2]! * b[1]!, a[2]! * b[0]! - a[0]! * b[2]!, a[0]! * b[1]! - a[1]! * b[0]!];
    const K = v.getUint8(q * 64 + 11), card = (K === 1) || (K > 2 && K < 6); let N = cross(sub(P[1]!, P[0]!), sub(P[3]!, P[0]!)); if (Math.hypot(...N) < 0.01) N = cross(sub(P[2]!, P[1]!), sub(P[3]!, P[2]!)); N = norm(N); if (N[1]! * 0.74 + N[2]! * 0.67 < -0.02) N = N.map(c => -c); if (card) N = [0, 0.8, 0.6];
    for (let k = 0; k < 4; k++) buf.set([...P[k]!, v.getUint16((q * 4 + k) * 16 + 6, true) / 8, v.getUint16((q * 4 + k) * 16 + 8, true) / 8, ...N, K, at(q * 4 + k, 12), at(q * 4 + k, 14)], (q * 4 + k) * 11);
  }
  const h = d.head; return { ...d, buf, hd: { aw: h.aw, ah: h.ah, n, img: 0, groups: [{ from: 0, n, tall: 1 }], models: [], lights: h.lights ?? [], fx: h.fx ?? [], doors: h.doors, view: h.view, sky: h.sky } };
}

// ---------------- the farm's crops and dug soil (tools/pixtown/crops.mjs): all their bodies in one file, asked for when the first one is to be drawn, each mesh drawn many times over
interface CropFile { head: { aw: number; ah: number; n: number; img: number; at: Record<string, [number, number]> }; buf: Float32Array; img: HTMLImageElement }
let crops: CropFile | null | undefined;
/** many small bodies in one file (tools/pixtown/crops.mjs, party/lib.mjs) */
export type Kit = CropFile;
export async function readKit(file: string): Promise<CropFile> {
    const r = await fetch(urlOf(file));
    if (!r.ok || !r.body) throw new Error('hd ' + file);
    const b = await new Response(r.body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer(), n = new DataView(b).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))) as CropFile['head'];
    const o = 4 + n, vl = head.n * 4 * STRIDE, url = URL.createObjectURL(new Blob([new Uint8Array(b, o + vl, head.img)], { type: 'image/webp' })), img = new Image();
    img.src = url; await img.decode(); URL.revokeObjectURL(url);
    return { head, buf: new Float32Array(b.slice(o, o + vl)), img };
}
function cropsNow(): CropFile | null {
  if (crops !== undefined) return crops;
  crops = null;
  void readKit('crops_2').then(k => { crops = k; }, e => { console.warn(e); setTimeout(() => { crops = undefined; }, 20000); });
  return null;
}
/** a stage of 포켓몬 파티: the HD drawing alone, nothing plain under it (its ground is level: whatever stands says how high) */
export async function loadStage(file: string): Promise<HdData> {
  const d = await readHd({ head: { gx: 0, gy: 0, gw: 1, gh: 1, spin: undefined } as unknown as SceneData['head'], z: new Int16Array(2), verts: new ArrayBuffer(0), img: new Image() }, file);
  return { ...d, head: { ...d.head, view: d.hd.view, sky: d.hd.sky } };
}

const DAYLIGHT = [1, 0.93, 0.78];
// ---------------- shaders
const WORLD = `
in vec3 a;in vec2 t;in vec3 n;in vec3 h;in vec4 i;in vec4 j;in vec4 e;uniform float now;uniform vec4 me;uniform vec3 off;uniform float mir;out vec2 u;out vec3 W;out vec3 N;flat out float K;flat out float Y;
/* h: kind, foot x, foot z; i: a model's place and turn (all 0 for the scene's own quads); off, mir: where a building of its own drawing is put, and its width when it is turned round (left for right) */
vec3 world(out vec2 f,out float cd){vec3 p=a;f=h.yz;N=n;K=h.x;Y=1.;vec3 b=a;float iw=i.w;if(iw>50.){iw=0.;b.x=-b.x;N.x=-N.x;}/* a plant turned left for right */float c=cos(iw),s=sin(iw);
if(e.x>0.){/* a thing that moves by itself (thing()): j = how it is turned, e = its size, its height, how it shines */p=vec3(b.xy*e.x,b.z*e.y);p+=2.*cross(j.xyz,cross(j.xyz,p)+j.w*p);N+=2.*cross(j.xyz,cross(j.xyz,N)+j.w*N);p+=i.xyz;Y=1.+e.z;f=vec2(i.x,i.z);}
else if(i.x!=0.){p=vec3(b.x*c-b.y*s,b.x*s+b.y*c,b.z)+i.xyz;Y=.84+.3*fract(sin(i.x*12.9898+i.y*78.233)*4375.85);N=vec3(N.x*c-N.y*s,N.x*s+N.y*c,N.z);f=vec2(i.x,i.z);}
if(mir>0.){p.x=mir-p.x;f.x=mir-f.x;N.x=-N.x;}p+=off;f+=off.xz;
cd=(K>.5&&K<1.5)||(K>2.5&&K<5.5)?1.:0.;
float H=max(0.,p.z-f.y),g=pow(max(0.,sin(now*.42-f.x*.011-p.y*.004)),3.),w=sin(now*1.7+f.x*.09+p.y*.05)*.55+sin(now*.83+f.x*.031)*.45;
if(now>0.&&K>2.5&&K<3.5)p.x+=pow(H/56.,1.4)*(w*.9+g*2.4);
if(now>0.&&K>11.5&&K<12.5){p.z+=sin(now*1.25+i.x*.07)*1.3+sin(now*.7+i.y*.1)*.7;p.x+=sin(now*.9+i.x*.05)*.6;p.y+=(a.x*.02)*sin(now*.8+i.y*.06);p.z+=a.x*.035*sin(now*1.1+i.x*.09);}/* afloat */
else if(K>12.5){/* the works of a mill: they turn about the upright through their foot point (13 slowly, 14 at work) */float q=now*(K>13.5?.3:.17),e=cos(q),j=sin(q);vec2 v=a.xy-h.yz;v=vec2(v.x*e-v.y*j,v.x*j+v.y*e)+h.yz;p.xy=v;N.xy=vec2(n.x*e-n.y*j,n.x*j+n.y*e);if(mir>0.){p.x=mir-p.x;N.x=-N.x;}p.xy+=off.xy;}
else if(now>0.&&K>10.5&&K<11.5){/* a crop: it nods in the wind and gives way to whoever walks by */float q=sin(now*1.9+i.x*.21+i.y*.13)*.35;p.x+=pow(H/20.,1.4)*(w*.75+q+g*1.5);vec2 v=vec2(f.x-me.x,(i.y-me.y)*1.3);float r=length(v);if(me.z>.5&&r<14.)p.x+=(v.x<0.?-1.:1.)*(1.-r/14.)*min(H,14.)*.3;}
else if(now>0.&&K>9.5){float q=a.x*1.7+a.z*.9;p.x+=pow(H/56.,1.3)*(w*.9+g*2.4)+sin(now*2.3+q)*.28*min(1.,H/12.);p.z+=sin(now*1.9+q*1.3)*.22*min(1.,H/12.);}
if(now>0.&&K>3.5&&K<4.5){p.x+=pow(min(H,24.)/13.,1.2)*(w*.8+g*2.2);vec2 v=vec2(f.x-me.x,(p.y-me.y)*1.3);float r=length(v);if(me.z>.5&&r<15.)p.x+=(v.x<0.?-1.:1.)*(1.-r/15.)*min(H,16.)*.34;}
if(now>0.&&K>4.5&&K<5.5)p.z+=sin(now*1.25+f.x*.07)*1.3+sin(now*.7+p.y*.1)*.7;
return p;}`;
export const VS = `#version 300 es
${WORLD}
uniform vec3 c;uniform vec4 k;uniform vec2 s;out float F;out float Z;
void main(){vec2 f;float cd;vec3 p=world(f,cd);W=p;vec3 r=p-c;r.z/=k.y;float d=k.z+(-r.y*k.y-r.z*k.x),up=-r.y*k.x+r.z*k.y;gl_Position=vec4(r.x*k.w/s.x,up*k.w/s.y,d*1.0512821-205.12821,d);Z=p.z-f.y;
if(cd>.5){vec3 e=vec3(f.x,p.y,f.y)-c;e.z/=k.y;float g=k.z+(-e.y*k.y-e.z*k.x),v=-e.y*k.x+e.z*k.y,dd=d-fract(f.x*.07317)-(K>2.5&&K<3.5?5.:0.),zn=1.0512821-205.12821/dd;gl_Position=vec4((e.x+p.x-f.x)*k.w/s.x,(v+p.z-f.y)*k.w/s.y,zn*g,g);d=g;}
F=d/k.z;u=t;}`;
/* smooth noise out of a picture (noiseTex): one look-up instead of four sines; G = the slope of a rippled face (two numbers, about -1 to 1) */
const NOISE = `uniform sampler2D nt;float H(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float Q(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return texture(nt,(i+f+.5)/256.).r;}
vec2 G(vec2 p){return texture(nt,p/256.).gb*2.-1.;}`;
const FS = (fine: boolean) => `#version 300 es
${fine ? '#define SSR\n#define WB 9' : '#define WB 1'}
precision highp float;precision highp sampler2DShadow;in vec2 u;in vec3 W;in vec3 N;in float F;in float Z;flat in float K;flat in float Y;out vec4 o;
uniform sampler2D m;uniform vec2 z;uniform sampler2DShadow sm;uniform mat4 lm;uniform float now,cut,al,cloud,night,dim,flat1,who,se;uniform vec4 tint,haze,vw;uniform vec3 sunD,sunC,skyC,gndC;layout(std140) uniform Lamps{vec4 lp[${MAXL}];vec4 lc[${MAXL}];};uniform highp usampler2D cell;uniform vec3 grid;uniform vec4 k;uniform vec3 k0,pc;uniform float surf,mirror,dip;uniform vec2 s;uniform sampler2D pv,pd;
${NOISE}
float bayer(vec2 p){ivec2 q=ivec2(mod(p,4.));int v=(q.x^q.y)*2+q.y;v=((q.x^q.y)&1)*8+(q.y&1)*4+(((q.x^q.y)>>1)&1)*2+((q.y>>1)&1);return (float(v)+.5)/16.-.5;}
float shade(vec3 p){vec4 q=lm*vec4(p,1.);vec3 s=q.xyz*.5+.5;if(s.x<0.||s.y<0.||s.x>1.||s.y>1.)return 1.;float e=1.1/float(textureSize(sm,0).x);${fine ? 'float r=0.;for(int i=0;i<4;i++)r+=texture(sm,s+vec3(float(i&1)*2.-1.,float(i>>1)*2.-1.,0.)*e);return r*.25;' : 'return (texture(sm,s+vec3(-e*.7,e*.5,0.))+texture(sm,s+vec3(e*.7,-e*.5,0.)))*.5;'}}
void main(){vec2 w=max(fwidth(u),vec2(1e-4)),uu=u;if(dip>.5)uu.x+=floor(sin(floor(Z)*1.25+now*2.7)*min(1.3,-Z*.35)+.5);/* what is under the water wavers */vec2 e=floor(uu+.5),p=e+clamp((uu-e)/w,-.5,.5);vec4 c=texture(m,p/z);float A=floor(texelFetch(m,ivec2(floor(u)),0).a*255.+.5),a=1.;
if(cut>.5){a=clamp((c.a-.5)/max(fwidth(c.a),.001)+.5,0.,1.);if(a<.02||c.a<.12)discard;/* a phone's filtering is coarse: next to nothing divided by next to nothing gave a blazing pixel on every leaf's edge */c.rgb=min(c.rgb/c.a,vec3(1.));}else{a=c.a;c.rgb=min(c.rgb/max(c.a,.02),vec3(1.));}
bool lab=cut>.5&&K<.5&&A>183.&&A<243.,wet=lab||(K>1.5&&K<2.5)||(K>6.5&&K<7.5);float spec=0.,deep=0.,foam=0.,flow=0.;vec3 nn=dot(N,N)>1e-6?normalize(N):vec3(0.,0.,1.);bool leaf=K>9.5&&K<11.5,lava=false;
/* water: the texel's alpha tells how far the bank is and whether it runs (tools/pixtown/hd/water.mjs). Its face is a moving slope (G) that bends the bed under it, mirrors the sky and the bank and breaks the light. */
if(wet){a=1.;vec2 g=floor(W.xy)+.5,gg=g*vec2(1.,1.5),sl;float cd=242.-A,run=lab?mod(cd,2.):0.,d=lab?floor(cd*.5):28.;deep=smoothstep(2.,20.,d);flow=run;
if(run>.5)sl=G(vec2(gg.x*3.1,(gg.y-now*46.)*1.05))*.75+G(vec2(gg.x*5.3+40.,(gg.y-now*66.)*1.9))*.55;
else sl=G(gg*.62+now*vec2(1.9,-1.3))*.62+G(gg*1.55+vec2(70.,20.)+now*vec2(-3.4,2.6))*.5+G(gg*3.7+vec2(20.,90.)+now*vec2(6.1,4.4))*.3;
if(lab){/* the bed, soft (its bands run into one another) and moved by the slope */vec3 m0=vec3(0.);float mw=0.;vec2 sh0=sl*(1.2+2.2*deep);for(int i=0;i<WB;i++){vec2 q=vec2(ivec2(i%3-1,i/3-1))*vec2(3.4)*(WB>1?1.:0.)+sh0;vec4 t=texelFetch(m,ivec2(clamp(floor(u+q),vec2(0.),z-1.)),0);float ta=floor(t.a*255.+.5);if(ta>183.&&ta<243.){m0+=t.rgb/t.a;mw+=1.;}}if(mw>0.)c.rgb=m0/mw;}
float sw=dot(sl,vec2(.7,.7));c.rgb*=1.+sw*(.10+.07*deep);
/* light through the ripples on a shallow bed: soft, a breath of it */if(lab&&now>0.&&run<.5){float w=1.-smoothstep(.0,.16,abs(Q(gg/13.+now*vec2(.16,-.11))-Q(gg/11.+vec2(5.,9.)+now*vec2(-.13,.12))));c.rgb*=1.+.22*w*w*(1.-smoothstep(4.,18.,d));}
if(run>.5){float st=Q(vec2(g.x/3.2+Q(g/21.)*2.,(g.y-now*30.)/30.)),s2=Q(vec2(g.x/5.+9.,(g.y-now*21.)/15.));foam=smoothstep(.70,.96,st*.62+s2*.46)*.42;}
if(lab){/* the shore: a wet line that comes and goes, a thin broken wash behind it, and where the sea is open (surf) low waves that run in and lie down */
float n1=Q(g/9.+vec2(now*.22,-now*.15)),n2=Q(g/4.+vec2(-now*.3,now*.2)),e=d+(n1-.5)*4.,br=sin(now*.8+Q(g/47.)*9.)*.5+.5;
foam=max(foam,(1.-smoothstep(.4,1.7,e))*(.5+.3*n2));foam=max(foam,(1.-smoothstep(.0,1.1,abs(e-2.8-2.*br)))*smoothstep(.40,.62,n2)*(run>.5?.25:.38));
if(surf>0.&&run<.5){float ph=fract(now*.075+Q(g/62.)*1.3),at=mix(21.,2.5,ph),w=d-at+(n1-.5)*5.;foam=max(foam,surf*(1.-smoothstep(0.,1.5,abs(w)))*smoothstep(.34,.66,n2)*smoothstep(0.,.25,ph)*(1.-smoothstep(.82,1.,ph))*.62);c.rgb*=1.+surf*.10*smoothstep(5.,0.,abs(w+3.))*sin(ph*3.14);}}
nn=normalize(vec3(sl*(run>.5?.34:.22)*mix(.45,1.,deep),1.));spec=mix(.45,1.,deep);}
/* falling water that is a picture's own (a fountain's): strands, white at the foot */
if(K>5.9&&K<6.5&&now>0.){float l=floor(W.x)+floor(W.y*.6),s=now*58.,v=Q(vec2(l*.40,(Z+s)/17.)),q=Q(vec2(l*.15+9.,(Z+s*.72)/38.)),f=floor((v*.6+q*.4)*16.)/16.;c.rgb=f<.38?vec3(.17,.42,.55):f<.5?vec3(.27,.57,.70):f<.62?vec3(.45,.74,.83):f<.72?vec3(.72,.91,.95):vec3(.96,1.,1.);a=1.;}
/* a fall: the stream's own water goes over the edge, tears into strands on the way down and spreads out below. c = side distance, white, cover */
if(K>5.5&&K<5.9){float fr=step(5.7,K),e=c.r*31.9,wh=c.g,cv=c.b,l=floor(u.x),y=floor(u.y),mol=step(abs(abs(K-5.75)-.1),.02),s=now*(46.+fr*16.)*(1.-mol*.62),L=l+(Q(vec2(l*.2,(y-s*.5)/40.))-.5)*5.;
float v=Q(vec2(L*.34+fr*31.,(y-s)/21.)),q=Q(vec2(L*.12+9.,(y-s*.8)/46.)),f=v*.5+q*.3+Q(vec2(l*.8+fr*7.,(y-s*1.1)/15.))*.2,n=Q(vec2(l*.45+3.,(y-s)/7.)),lit=floor((f+(wh-.4)*.72)*14.)/14.;
if(e<.6+n*(1.6+wh*3.4))discard;if(cv<.999&&f*.7+n*.3<.94-cv*.6)discard;if(fr>.5&&(f<.55||cv<.99))discard;
c.rgb=lit<.3?vec3(.13,.46,.60):lit<.42?vec3(.20,.57,.70):lit<.55?vec3(.36,.72,.82):lit<.68?vec3(.62,.88,.93):lit<.8?vec3(.84,.97,.98):vec3(.98,1.,1.);if(fr>.5)c.rgb=mix(c.rgb,vec3(1.),.2);if(e<2.4+n*3.)c.rgb=mix(c.rgb,vec3(.93,1.,1.),.55*step(.2,wh));if(mol>.5){lava=true;c.rgb=lit<.34?vec3(.42,.08,.06):lit<.46?vec3(.74,.17,.06):lit<.6?vec3(.96,.36,.08):lit<.74?vec3(1.,.60,.16):vec3(1.,.86,.42);if(e<2.+n*2.)c.rgb=vec3(.40,.09,.07);}a=1.;}
/* molten rock: dark plates drift on it, fire between them; it is its own light */
if(K>7.5&&K<8.5||K<.5&&cut>.5&&who<.5&&A>177.&&A<183.){lava=true;a=1.;if(now>0.){vec2 g=floor(W.xy);float x=Q(vec2(g.x/21.+now*.05,(g.y-now*3.6)/13.)),y=Q(vec2(g.x/14.-now*.04+5.,(g.y-now*2.6)/9.+9.)),r=abs(x-y)+(Q(g/4.+vec2(0.,-now*.6))-.5)*.05;vec3 h=r<.03?vec3(1.,.84,.36):r<.075?vec3(1.,.56,.13):r<.15?vec3(.92,.29,.06):r<.25?vec3(.60,.13,.06):vec3(.36,.09,.08);c.rgb=mix(h,c.rgb,.12);}}
/* light is worked out once a pixel of the drawing: shadows and lamplight keep the picture's grain */
vec3 P=floor(W+nn*.05)+.5;float card=(K>.5&&K<1.5)||(K>2.5&&K<5.5)?1.:0.;if(card>.5)P.y=W.y+2.5;
float dl=dot(nn,sunD),by=bayer(floor(W.xy+vec2(0.,W.z)));if(K>10.5&&leaf)dl=dl*.82+.18;else if(leaf)dl=dl*.62+.38;else if(card>.5)dl=dl*.4+.55;dl=max(0.,dl);
float sh=dl>0.||leaf?shade(P+nn*(1.3+1.6*(1.-abs(dot(nn,sunD))))+sunD*(card>.5?3.:leaf?4.:.6)):0.;
if(cloud>0.){vec2 g=floor(W.xy)*vec2(1.,1.35)+vec2(now*11.,now*4.);float q=Q(g/210.)*.62+Q(g/90.)*.28+Q(g/38.)*.10;sh*=1.-min(1.,cloud*3.2)*smoothstep(.53,.62,q);}
sh=mix(sh,floor(sh*4.+.5)/4.,.6);if(K>5.5&&K<5.9)sh=.55+sh*.2;float s0=dl*sh;
vec3 L=mix(gndC,skyC,nn.z*.5+.5)*(leaf?.92:1.)+sunC*max(0.,s0);
if(leaf)L+=sunC*sh*.22*max(0.,dot(normalize(vec3(sunD.xy,0.)),vec3(0.,-1.,0.)));
vec3 V=vec3(0.,k.y,k.x),R=reflect(-V,nn),sp=vec3(0.);
if(grid.z>0.){ivec2 gc=clamp(ivec2(floor((P.xy-grid.xy)/${CELL}.)),ivec2(0),ivec2(${GRID - 1}));for(int j=0;j<${IN_CELL / 4};j++){uvec4 four=texelFetch(cell,ivec2(gc.x*${IN_CELL / 4}+j,gc.y),0);for(int i=0;i<4;i++){int id=int(four.x)-1;four=four.yzwx;if(id>=0){vec3 q=lp[id].xyz-P;float D=length(q*vec3(1.,1.,.9)),r=lp[id].w;if(D<r){float at=1.-D/r;at*=at;vec3 l=q/max(D,1.);float nl=card>.5?.8:max(0.,dot(nn,l))*.8+.2;at*=nl;at=mix(at,floor(at*12.+.5+by*.45)/12.,.5);L+=lc[id].rgb*at*lc[id].w;if(spec>0.&&lc[id].w>1.6)sp+=lc[id].rgb*lc[id].w*pow(max(0.,dot(R,l)),70.)*(1.-D/r)*.6;}}}}}
if(lava)L=vec3(1.55);if(!leaf&&Y>1.2)L=max(L,vec3(.95));vec3 b=pow(c.rgb,vec3(2.2))*(leaf||Y>1.2?Y:1.);vec3 q=b*mix(L,vec3(1.),flat1)*dim;
if(spec>0.){/* what the face mirrors: the sky, paler toward the horizon, and at the finer settings the bank and what stands on it (the frame before, looked along the ray) */
vec3 vw=normalize(vec3(k0.x-P.x,k0.y-P.y,k0.z-P.z/k.y)),rv=reflect(-vw,nn);float co=max(0.,dot(vw,nn)),fr=(.05+.95*pow(1.-co,2.6))*spec;vec3 sky=mix(haze.rgb*.62+skyC*.8,skyC*vec3(1.35,1.7,1.9),clamp(rv.z*1.15,0.,1.));sky*=1.-.35*night;
#ifdef SSR
vec3 rm=reflect(-vw,normalize(vec3(nn.xy*(flow>.5?.28:.6),nn.z)));/* (a picture in the water breaks up less than the light on it) */if(mirror>0.&&rm.z>.05){vec3 dir=vec3(rm.xy,rm.z*k.y);float t=2.5+by,tw=0.;for(int i=0;i<18;i++){vec3 q3=P+dir*t,r3=q3-pc;r3.z/=k.y;float dd=k.z+(-r3.y*k.y-r3.z*k.x);vec2 uvp=vec2(r3.x*k.w/s.x,(-r3.y*k.x+r3.z*k.y)*k.w/s.y)/dd*.5+.5;if(uvp.y>.995||uvp.x<.002||uvp.x>.998)break;float ds=205.12821/(1.0512821-(texture(pd,uvp).r*2.-1.)),df=dd-ds;if(df>.6&&df<4.+t*.35){float f=mirror*(1.-smoothstep(90.,190.,t))*smoothstep(1.,.9,uvp.y);sky=mix(sky,min(texture(pv,uvp).rgb,vec3(3.)),f);fr=mix(fr,fr*1.7+.07*spec,f);break;}t=t*1.17+1.4;}}
#endif
q=mix(q,sky,min(.62,fr));/* sun or moon on the ripples: single glints, more the farther from the bank */vec3 hs=normalize(vec3(sunD.x*.55,-.55,.78));q+=min(sunC*pow(max(0.,dot(rv,hs)),420.)*sh*spec*3.2*step(.5,H(floor(W.xy/vec2(2.,1.))+floor(now*5.))),vec3(.75,.7,.62));
q+=min(sp,vec3(.55,.36,.2));q=mix(q,vec3(.86,.93,.95)*(L*.8+skyC*.4),foam);}
if(cut>.5&&A>249.&&A<251.6&&K<.5){float id=H(floor(W.xz/18.)+floor(W.y/30.));if(b.r>b.b)q=mix(q,vec3(dot(b,vec3(.33)))*vec3(.5,.72,.95)*L,.62*(1.-night));q=mix(q,b*vec3(1.9,1.12,.5)*1.5+vec3(.55,.27,.06),night*(id>.22?1.:.12));q+=skyC*.05;}
if(cut>.5&&A>244.&&A<249.&&K<.5||A>244.&&A<249.&&leaf){float l=dot(b,vec3(.33));q=mix(mix(vec3(l),b,.8)*(L*.72+skyC*.5),b*(leaf?vec3(1.55,1.5,1.35):vec3(3.9,3.4,2.7)),min(1.,night*1.3));}
/* a window seen from inside: the sky in it, bright by day, dark by night; 252 = leaves in the season's colour, 253 = where snow lies in the winter (tools/pixtown/indoor.mjs PANE) */if(cut>.5&&A>251.6&&A<254.6&&K<.5){if(A<253.6){float l=dot(b,vec3(.33));bool lf=A<252.6||b.g>b.b*1.02;if(se>2.5)b=A>252.6||l>.2?mix(vec3(.62,.7,.8),vec3(.9),min(1.,l*2.)):b*vec3(.75,.8,.95);else if(lf&&se>1.5)b=l*vec3(2.,1.02,.34);else if(lf&&se<.5)b*=vec3(1.12,1.12,.8);}q=mix(b*vec3(1.5,1.45,1.35),b*vec3(.05,.085,.2)+vec3(.002,.004,.014),night);}
if(leaf&&night>.05){/* pale flowers under a lamp at night don't blaze */float l=max(q.r,max(q.g,q.b));q*=mix(1.,1./(1.+max(0.,l-.3)*1.7),min(1.,night*1.4));}
if(!(q.r>=0.&&q.r<200.&&q.g>=0.&&q.g<200.&&q.b>=0.&&q.b<200.))q=b*.4;/* one broken pixel would be smeared into a pale patch by the glow */if(who>.5)q=min(q,b*1.12+.015);/* a face never burns out in the sun or under a lamp */q=mix(q,tint.rgb,tint.a);q=mix(q,haze.rgb,clamp((F-1.16)*.62,0.,haze.a));if(vw.z>vw.x){/* a sea, clouds: they fade away before the picture ends */float m=min(min(W.x-vw.x,vw.z-W.x)*.8,W.y-vw.y)/120.;if(m<1.)q=mix(q,haze.rgb*.8,floor((1.-smoothstep(.05,1.,m+(Q(W.xy/40.)-.5)*.3))*12.+.5)/12.);}o=vec4(q,cut>.5?a:a*al);if(cut>.5&&al<1.)o.a=al;if(dip>.5){o.rgb*=vec3(.62,.86,.95);o.a*=clamp(.74+Z*.055,.18,.74);}if(!(o.r>=0.&&o.r<250.&&o.g>=0.&&o.g<250.&&o.b>=0.&&o.b<250.))o.rgb=vec3(.02);o.a=o.a>=0.?min(o.a,1.):0.;}`;
const SVS = `#version 300 es
${WORLD}
uniform mat4 lm;void main(){vec2 f;float cd;vec3 p=world(f,cd);W=p;u=t;gl_Position=lm*vec4(p,1.);}`;
const SFS = `#version 300 es
precision highp float;in vec2 u;in vec3 W;in vec3 N;flat in float K;uniform sampler2D m;uniform vec2 z;void main(){if(K>3.5&&K<4.5)discard;if(texelFetch(m,ivec2(clamp(floor(u),vec2(0.),z-1.)),0).a<.5)discard;}`;
const QV = `#version 300 es
out vec2 v;void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));v=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
const POS = `uniform sampler2D dt;uniform vec3 c;uniform vec4 k;uniform vec2 s;
float dist(vec2 v){return 205.12821/(1.0512821-(texture(dt,v).r*2.-1.));}
vec3 pos(vec2 v){float d=dist(v),x=(v.x*2.-1.)*s.x/k.w*d,up=(v.y*2.-1.)*s.y/k.w*d,e=k.z-d;return c+vec3(x,e*k.y-up*k.x,(e*k.x+up*k.y)*k.y);}`;
const AO = `#version 300 es
precision highp float;in vec2 v;out vec4 o;${POS}
void main(){vec3 P=pos(v);vec2 px=1./vec2(textureSize(dt,0));vec3 X=pos(v+vec2(px.x,0.))-P,X2=P-pos(v-vec2(px.x,0.)),Y=pos(v+vec2(0.,px.y))-P,Y2=P-pos(v-vec2(0.,px.y));if(dot(X2,X2)<dot(X,X))X=X2;if(dot(Y2,Y2)<dot(Y,Y))Y=Y2;vec3 n=cross(X,Y);n=dot(n,n)>1e-9?normalize(n):vec3(0.,0.,1.);if(n.z<-.1)n=-n;
float a=0.,j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283,z=k.w/k.z;for(int i=0;i<12;i++){float q=(float(i)+.5)/12.,g=j+float(i)*2.4;vec2 f=vec2(cos(g),sin(g))*q*15.*z/(s*2.);vec3 S=pos(v+f)-P;float l=length(S);a+=max(0.,dot(n,S/max(l,.01))-.12)*smoothstep(26.,6.,l);}
o=vec4(clamp(1.-a/12.*2.1,0.,1.));}`;
const VOL = `#version 300 es
precision highp float;precision highp sampler2DShadow;in vec2 v;out vec4 o;${POS}uniform sampler2DShadow sm;uniform mat4 lm;uniform float dens;uniform float now;${NOISE}
void main(){if(texture(dt,v).r>.99995){o=vec4(0.);return;}/* a hair's gap in the world is no depth of light */vec3 P=pos(v),E=c+vec3(0.,k.z*k.y,k.z*k.x*k.y);float t1=clamp((130.-P.z)/max(1.,E.z-P.z),0.,.4),j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),a=0.,b=0.;
for(int i=0;i<18;i++){float t=t1*(float(i)+j)/18.;vec3 q=mix(P,E,t);float d=exp(-max(0.,q.z)/62.)*(.55+.9*Q(q.xy/46.+vec2(now*.12,0.)));vec4 l=lm*vec4(q,1.);vec3 s1=l.xyz*.5+.5;a+=d*(s1.x<0.||s1.y<0.||s1.x>1.||s1.y>1.?1.:texture(sm,s1-vec3(0.,0.,.0008)));b+=d;}
float len=t1*length(E-P)/130.;o=vec4(a/18.*dens*len,b/18.*dens*len,0.,1.);}`;
const DOWN = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D m;uniform float th;void main(){vec2 p=1./vec2(textureSize(m,0));vec3 c=vec3(0.);float wa=0.;for(int i=0;i<4;i++){vec3 t=texture(m,v+vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.)*p).rgb;if(t.r>=0.&&t.g>=0.&&t.b>=0.){t=min(vec3(12.),t);/* a single bright pixel never makes a halo of its own */float w=th>0.?1./(1.+max(t.r,max(t.g,t.b))):1.;c+=t*w;wa+=w;}}c/=max(wa,.001);if(th>0.){float l=max(c.r,max(c.g,c.b));c*=max(0.,l-th)/max(l,.001);}o=vec4(c,1.);}`;
const UP = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D m;uniform float th;void main(){vec2 p=1./vec2(textureSize(m,0));vec3 c=texture(m,v).rgb*4.;for(int i=0;i<4;i++){vec2 d=vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.);c+=texture(m,v+d*p).rgb;c+=texture(m,v+vec2(d.x*float(i>>1),d.y*float(1-(i>>1)))*p).rgb*2.;}o=vec4(c/16.*th,1.);}`;
/* what is seen over the edge of the world by an eye that looks along the ground: haze at the horizon, the sky above it, slow clouds, stars after dark */
const DOME = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform vec4 k;uniform vec2 s;uniform float now,night,x0,cave;uniform vec3 fog,skyC,sunC,sunD;${NOISE}
float B(vec2 p){return Q(p)*.55+Q(p*2.1+7.)*.3+Q(p*4.3+3.)*.15;}
void main(){vec3 r=normalize(vec3((v.x*2.-1.)*s.x/k.w,-1.,(v.y*2.-1.)*s.y/k.w));/* the eye's own axes: across, away, up */vec3 d=vec3(r.x,r.y*k.y-r.z*k.x,r.z*k.y+r.y*k.x);float e=max(0.,d.z);
vec3 top=skyC*vec3(.62,.95,1.35)*mix(1.,.42,night),c=mix(fog,top,smoothstep(0.,.62,e));float n=e>.01?B(d.xy/(e+.16)*2.4+vec2(now*.012+x0*.002,0.)):0.,cl=smoothstep(.5,.78,n)*smoothstep(.015,.2,e);c=mix(c,mix(fog*1.15+sunC*.12,fog*.5,night*.8),floor(cl*4.+.5)/4.*.75);
if(cave>.5){o=vec4(fog*mix(.8,.05,smoothstep(0.,.5,e)),1.);return;}
if(night>.2){vec2 q=floor(vec2(d.x/(-d.y+.2),e)*150.);float h=H(q);if(h>.9965)c+=vec3(.9,.95,1.)*(h-.9965)*220.*night*(1.-cl)*smoothstep(.04,.2,e)*(.7+.3*sin(now*2.+h*9000.));}
o=vec4(max(c,0.),1.);}`;
const BLUR = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D m;uniform vec2 dir;void main(){vec3 c=vec3(0.);float w=0.;for(int i=-6;i<=6;i++){float g=exp(-float(i*i)/16.);c+=min(vec3(6.),texture(m,v+dir*float(i)).rgb)*g;w+=g;}o=vec4(c/w,1.);}`;
const COMP = `#version 300 es
precision highp float;in vec2 v;out vec4 o;${POS}uniform sampler2D m,ao,vol,bl,df;uniform float focus,soft,glow;uniform vec3 sunC,skyC,lift;uniform vec4 grade;
void main(){float d=dist(v),e=abs(d-focus),co=smoothstep(.5,1.35,e/soft)*.8;vec3 c=texture(m,v).rgb,b=texture(df,v).rgb;float x=texture(ao,v).r;c*=mix(1.,x,.62);b*=mix(1.,x,.5);c=mix(c,b,co);
vec2 q=vec2(0.),px=1./vec2(textureSize(vol,0));for(int i=0;i<9;i++)q+=texture(vol,v+vec2(float(i%3)-1.,float(i/3)-1.)*px*1.2).rg;q/=9.;c+=sunC*q.x+skyC*q.y*.35;
c+=texture(bl,v).rgb*glow;c*=grade.x;c=c/(1.+max(vec3(0.),c-.72)*.62);c=pow(max(c,0.),vec3(1./2.2));float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,grade.y);c=mix(c,c*c*(3.-2.*c),grade.z);c+=lift*(1.-l)*(1.-l);
vec2 g=v*2.-1.;c*=1.-grade.w*smoothstep(.55,1.7,dot(g,g));o=vec4(c+(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.,1.);}`;

export type Prog = { p: WebGLProgram; l: Record<string, WebGLUniformLocation | null> };
type Buf = { f: WebGLFramebuffer; t: WebGLTexture; w: number; h: number };
const ATT = ['a', 't', 'n', 'h', 'i', 'j', 'e'];
/** 0 낮음, 1 보통, 2 높음, 3 최고. px = screen pixels a map pixel is drawn with at most (a phone's screen has six: nobody sees them), ms = smoothing, sm = the shadow map, each = it is drawn anew every so many frames,
 *  fine = the bank mirrored in the water and softer shadows, ao = the corners' shade, air = shafts of light and the soft foreground, glow = how many steps the glow takes, low = models by their most seen faces */
export const TIERS = [
  { px: 2, ms: 2, sm: 1024, each: 4, fine: false, ao: false, air: false, glow: 3, low: true },
  { px: 3, ms: 2, sm: 1536, each: 2, fine: false, ao: true, air: false, glow: 4, low: true },
  { px: 4, ms: 4, sm: 2048, each: 2, fine: true, ao: true, air: true, glow: 5, low: false },
  { px: 8, ms: 4, sm: 4096, each: 2, fine: true, ao: true, air: true, glow: 6, low: false },
] as const;
/** R = noise (a number a pixel), G B = the slopes of a rippled face that joins itself at its edges */
function noisePixels(n = 256) {
  let a = 7; const rnd = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, out = new Uint8Array(n * n * 4), h = new Float32Array(n * n);
  for (const [per, amp] of [[16, 1], [32, 0.5], [64, 0.22]] as const) { const l = Array.from({ length: per * per }, rnd), f = n / per; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = x / f, Y = y / f, i = Math.floor(X), j = Math.floor(Y), u = X - i, v = Y - j, U = u * u * u * (u * (u * 6 - 15) + 10), V = v * v * v * (v * (v * 6 - 15) + 10), q = (p: number, r: number) => l[(r % per) * per + (p % per)]!; h[y * n + x]! += amp * ((q(i, j) * (1 - U) + q(i + 1, j) * U) * (1 - V) + (q(i, j + 1) * (1 - U) + q(i + 1, j + 1) * U) * V); } }
  const at = (x: number, y: number) => h[((y + n) % n) * n + ((x + n) % n)]!;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4, k = 700; out[i] = Math.floor(rnd() * 256); out[i + 1] = Math.max(0, Math.min(255, 127.5 + (at(x + 1, y) - at(x - 1, y)) * k)); out[i + 2] = Math.max(0, Math.min(255, 127.5 + (at(x, y + 1) - at(x, y - 1)) * k)); out[i + 3] = 255; }
  return out;
}
export class SceneHd extends Scene3 {
  sky: HdSky | null = null; /** 0 spring - 3 winter: what is seen through a room's panes */ season = 1;
  /** how much is done a frame (`TIERS`, 설정 「그래픽」; by itself Town.tsx starts by the kind of device and lowers it where frames come slowly) */
  quality = 2; /** how open the water is: 0 a pond, 1 the sea (low waves run in) */ surf = 0;
  private noise: WebGLTexture; private mains: (Prog | null)[] = [null, null]; private smBox: { hx: number; hy: number; lm: Float32Array; n: number } | null = null; private frame = 0; private before: { x: number; y: number; z: number } | null = null; protected mk: (v: string, f: string) => Prog;
  /** the sky over the horizon, where one looks that way (ui/scene/low.ts) */ dome = false; /** ... under the ground: no sky, the dark beyond the walls */ cave = false; private domeP: Prog | null = null;
  private pr: Record<'shadow' | 'ao' | 'vol' | 'down' | 'up' | 'blur' | 'comp', Prog>;
  private vaoH: WebGLVertexArrayObject; private vaoM: WebGLVertexArrayObject; private vaoQ: WebGLVertexArrayObject; private bufH: WebGLBuffer; private bufQ: WebGLBuffer; private bufN: WebGLBuffer;
  private sm: { f: WebGLFramebuffer; t: WebGLTexture; n: number }; private float: boolean; private fmt: number; private thin: boolean;
  private msF: WebGLFramebuffer; private msC: WebGLRenderbuffer; private msD: WebGLRenderbuffer; private col!: Buf; private dep: WebGLTexture; private b: Record<string, Buf> = {}; private size = ''; private empty: WebGLVertexArrayObject;

  /** near = the nearest thing that is drawn, px (100 for the town's far eye; ui/scene/low.ts looks from close by) */
  constructor(cv: HTMLCanvasElement, near = 100) {
    super(cv);
    const gl = this.gl, A = ((4000 + near) / (4000 - near)).toFixed(7), B = (8000 * near / (4000 - near)).toFixed(5), eye = (q: string) => (near === 100 ? q : q.split('1.0512821').join(A).split('205.12821').join(B));
    this.float = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear');
    this.fmt = this.float ? gl.RGBA16F : gl.RGBA8; this.thin = !!gl.getExtension('EXT_color_buffer_float');
    this.noise = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.noise); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, noisePixels()); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]] as const) gl.texParameteri(gl.TEXTURE_2D, a, b);
    this.lampB = gl.createBuffer()!; this.cellT = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.cellT); for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, f, gl.NEAREST); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8UI, GRID * IN_CELL / 4, GRID);
    const mk = (v: string, f: string): Prog => { const p = gl.createProgram()!; for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) { const o = gl.createShader(t)!; gl.shaderSource(o, eye(s)); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error('hd shader: ' + gl.getShaderInfoLog(o)); gl.attachShader(p, o); } ATT.forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('hd link: ' + gl.getProgramInfoLog(p)); const l: Prog['l'] = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number; for (let i = 0; i < n; i++) { const q = gl.getActiveUniform(p, i)!.name.replace('[0]', ''); l[q] = gl.getUniformLocation(p, q); } return { p, l }; };
    this.mk = mk; this.pr = { shadow: mk(SVS, SFS), ao: mk(QV, AO), vol: mk(QV, VOL), down: mk(QV, DOWN), up: mk(QV, UP), blur: mk(QV, BLUR), comp: mk(QV, COMP) }; if (near !== 100) this.domeP = mk(QV, DOME);
    this.bufH = gl.createBuffer()!; this.bufQ = gl.createBuffer()!; this.bufN = gl.createBuffer()!; this.empty = gl.createVertexArray()!;
    this.vaoH = this.arr(this.bufH, false); this.vaoM = this.arr(this.bufH, true); this.vaoQ = this.arr(this.bufQ, false);
    gl.vertexAttrib4f(4, 0, 0, 0, 0); gl.vertexAttrib4f(5, 0, 0, 0, 1); gl.vertexAttrib4f(6, 0, 0, 0, 0); this.bufT = gl.createBuffer()!;
    const n = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE) as number), t = gl.createTexture()!, f = gl.createFramebuffer()!;
    gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, n, n, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]] as const) gl.texParameteri(gl.TEXTURE_2D, a, b);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.sm = { f, t, n };
    this.msF = gl.createFramebuffer()!; this.msC = gl.createRenderbuffer()!; this.msD = gl.createRenderbuffer()!; this.dep = gl.createTexture()!;
  }
  private lampB: WebGLBuffer; private cellT: WebGLTexture; private lampD = new Float32Array(MAXL * 8); private cellD = new Uint8Array(GRID * GRID * IN_CELL); private gx = 0; private gy = 0;
  /** the frame's lamps, and which of them reach each cell of the ground in view: the brightest there first */
  private lampTable(lamps: number[][], bx: { x: number; y: number; w: number; h: number }, colour: (q: number[]) => number[]) {
    const gl = this.gl, D = this.lampD, G = this.cellD, n = new Uint8Array(GRID * GRID); this.gx = Math.floor((bx.x + bx.w / 2) / CELL - GRID / 2) * CELL; this.gy = Math.floor((bx.y + bx.h / 2) / CELL - GRID / 2) * CELL; G.fill(0);
    lamps.forEach((q, i) => { D.set([q[0]!, q[1]! + 2, q[2]! + 1, q[3]! * REACH], i * 4); D.set(colour(q), (MAXL + i) * 4); });
    const power = (i: number, cx: number, cy: number) => { const r = D[i * 4 + 3]!, d = Math.hypot(D[i * 4]! - cx, D[i * 4 + 1]! - cy), at = Math.max(0, 1 - Math.max(0, d - CELL * 0.7) / r); return at * at * D[(MAXL + i) * 4 + 3]!; };
    for (let i = 0; i < lamps.length; i++) {
      const x = D[i * 4]! - this.gx, y = D[i * 4 + 1]! - this.gy, r = D[i * 4 + 3]!, x1 = Math.min(GRID - 1, Math.floor((x + r) / CELL)), y1 = Math.min(GRID - 1, Math.floor((y + r) / CELL));
      for (let cy = Math.max(0, Math.floor((y - r) / CELL)); cy <= y1; cy++) for (let cx = Math.max(0, Math.floor((x - r) / CELL)); cx <= x1; cx++) {
        const ex = Math.max(0, cx * CELL - x, x - (cx + 1) * CELL), ey = Math.max(0, cy * CELL - y, y - (cy + 1) * CELL); if (ex * ex + ey * ey >= r * r) continue;
        const c = cy * GRID + cx, o = c * IN_CELL; if (n[c]! < IN_CELL) { G[o + n[c]!++] = i + 1; continue; }
        const mx = this.gx + (cx + 0.5) * CELL, my = this.gy + (cy + 0.5) * CELL; let low = 0, lp = Infinity; for (let k = 0; k < IN_CELL; k++) { const p = power(G[o + k]! - 1, mx, my); if (p < lp) { lp = p; low = k; } } if (power(i, mx, my) > lp) G[o + low] = i + 1;
      }
    }
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.bindBuffer(gl.UNIFORM_BUFFER, this.lampB); gl.bufferData(gl.UNIFORM_BUFFER, D, gl.DYNAMIC_DRAW); gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, this.cellT); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, GRID * IN_CELL / 4, GRID, gl.RGBA_INTEGER, gl.UNSIGNED_BYTE, G); gl.activeTexture(gl.TEXTURE0);
  }
  private arr(b: WebGLBuffer, inst: boolean) { const gl = this.gl, v = gl.createVertexArray()!; gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); ([[3, 0], [2, 12], [3, 20], [3, 32]] as const).forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, STRIDE, o); }); if (inst) { gl.bindBuffer(gl.ARRAY_BUFFER, this.bufN); gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 16, 0); gl.vertexAttribDivisor(4, 1); } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.bufI); return v; }
  private buf(w: number, h: number, old?: Buf): Buf {
    const gl = this.gl, t = old?.t ?? gl.createTexture()!, f = old?.f ?? gl.createFramebuffer()!;
    w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
    gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, this.fmt, w, h, 0, this.fmt === gl.R11F_G11F_B10F ? gl.RGB : gl.RGBA, this.float ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
    for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, a, b);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { f, t, w, h };
  }
  private fit(w: number, h: number) {
    if (this.size === `${w}x${h}|${this.quality}`) return;
    this.size = `${w}x${h}|${this.quality}`; const gl = this.gl, Q = TIERS[this.quality]!, n = Math.min(Q.sm, gl.getParameter(gl.MAX_TEXTURE_SIZE) as number), s = Math.min(Q.ms, gl.getParameter(gl.MAX_SAMPLES) as number); this.smBox = null; this.before = null;
    this.fmt = !this.float ? gl.RGBA8 : this.thin && this.quality < 2 ? gl.R11F_G11F_B10F : gl.RGBA16F;   // (half the memory to and fro: a phone's bottleneck)
    if (n !== this.sm.n) { gl.bindTexture(gl.TEXTURE_2D, this.sm.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, n, n, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null); this.sm.n = n; }
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.msC); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, this.fmt, w, h);
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.msD); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, gl.DEPTH_COMPONENT24, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.msF); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, this.msC); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.msD);
    this.col = this.buf(w, h, this.col);
    gl.bindTexture(gl.TEXTURE_2D, this.dep); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, w, h, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, a, b);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.col.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.dep, 0);
    const B = this.b; B.ao = this.buf(w / 2, h / 2, B.ao); B.vol = this.buf(w / 4, h / 4, B.vol); B.h1 = this.buf(w / 2, h / 2, B.h1); B.h2 = this.buf(w / 2, h / 2, B.h2); for (let i = 0; i < 6; i++) B['m' + i] = this.buf(w / 2 ** (i + 1), h / 2 ** (i + 1), B['m' + i]);
  }
  override show(s: SceneData) {
    const d = s as HdData;
    if (!d.hd) { super.show(s); return; }
    if (s === this.cur) return;
    const gl = this.gl;
    this.cur = s; this.camZ = null; this.door = null; this.smBox = null; this.before = null;
    gl.bindTexture(gl.TEXTURE_2D, this.texS); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s.img);
    const lo = this.lows(d); gl.bindBuffer(gl.ARRAY_BUFFER, this.bufH); gl.bufferData(gl.ARRAY_BUFFER, d.buf.byteLength + lo.byteLength, gl.STATIC_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d.buf); gl.bufferSubData(gl.ARRAY_BUFFER, d.buf.byteLength, lo);
    this.room(d.hd.n + lo.length / 44);
  }
  /** the models drawn lightly: their most seen faces once more behind the file's own corners, leaves a little larger to close the gaps (at[i] = [first face, faces] of model i) */
  private lowAt: [number, number][] = [];
  private lows(d: HdData) {
    const out: number[] = [], base = d.hd.n; this.lowAt = [];
    for (const m of d.hd.models) { const n = m.low ?? m.n; if (n > m.n * 0.92) { this.lowAt.push([m.from, m.n]); continue; } const from = base + out.length / 44; for (let q = m.from; q < m.from + n; q++) { const o = q * 44, k = d.buf[o + 8]! > 9.5 ? 1.16 : 1, c = [0, 1, 2].map(j => (d.buf[o + j]! + d.buf[o + 11 + j]! + d.buf[o + 22 + j]! + d.buf[o + 33 + j]!) / 4); for (let i = 0; i < 4; i++) for (let j = 0; j < 11; j++) { const v = d.buf[o + i * 11 + j]!; out.push(j < 3 ? c[j]! + (v - c[j]!) * k : v); } } this.lowAt.push([from, n]); }
    return new Float32Array(out);
  }
  private homesHd = new Map<HdData, { vao: WebGLVertexArrayObject; tex: WebGLTexture }>();
  /** a building's own files, uploaded once */
  private builtHd(d: HdData) {
    let b = this.homesHd.get(d);
    if (!b) { const gl = this.gl, q = gl.createBuffer()!, tex = this.tex(); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, d.img); const vao = this.arr(q, false); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, d.buf, gl.STATIC_DRAW); this.room(d.head.n); this.homesHd.set(d, b = { vao, tex }); }
    return b;
  }
  // ---- crops and dug soil: what was put down this frame, by its mesh
  private sown = new Map<string, number[]>(); private cropGl: { vao: WebGLVertexArrayObject; tex: WebGLTexture; of: CropFile } | null = null;
  private sow(name: string, x: number, y: number, z: number, flip: boolean) { const b = this.gbox; if (x < b.x - 60 || x > b.x + b.w + 60 || y < b.y - 40 || y > b.y + b.h + 60) return; let l = this.sown.get(name); if (!l) this.sown.set(name, l = []); l.push(x, y, z, flip ? 100 : 0); }
  override plant(name: string, x: number, y: number, flip = false): boolean {
    const f = cropsNow(); if (!f?.head.at[name]) return false;
    this.sow(name, x, y + 0.5, this.zAt(x, y) + 1.4, flip); return true;   // (its foot on the middle furrow)
  }
  override dig(at: Map<number, 'dry' | 'wet'>): boolean {
    if (!cropsNow()) return false;
    for (const [k, kind] of at) { const x = k % 4096, y = Math.floor(k / 4096), X = x * T + 8, Y = y * T + 8, z = this.zAt(X, Y); for (let q = 0; q < 4; q++) { const r = q & 1, l = q >> 1; this.sow(`soil_${kind}_${r}${l}${at.has(k + (r ? 1 : -1)) ? 1 : 0}${at.has(k + (l ? 4096 : -4096)) ? 1 : 0}`, X, Y, z, false); } }
    return true;
  }
  // ---- things that move by themselves (포켓몬 파티): bodies out of a kit, put down anew every frame, each turned, tipped and sized as it likes
  private bufT: WebGLBuffer; private loose = new Map<Kit, Map<string, number[]>>(); private kitGl = new Map<Kit, { vao: WebGLVertexArrayObject; tex: WebGLTexture }>(); /** lamps that move: x, y, z, reach, strength, warm (1) or cool (0), or a colour of its own (r, g, b) */ more: number[][] = [];
  /** q = how it is turned (a quaternion x y z w; else `turn` about the upright), k / kz = its size and its height's own, glow = brighter (0 = as it is, 1 = twice) */
  thing(kit: Kit, name: string, x: number, y: number, z: number, o: { turn?: number; q?: readonly number[]; k?: number; kz?: number; glow?: number } = {}) {
    if (!kit.head.at[name]) return; let m = this.loose.get(kit); if (!m) this.loose.set(kit, m = new Map()); let l = m.get(name); if (!l) m.set(name, l = []);
    const t = (o.turn ?? 0) / 2, q = o.q ?? [0, 0, Math.sin(t), Math.cos(t)], k = o.k ?? 1; l.push(x || 0.001, y, z, 0, q[0]!, q[1]!, q[2]!, q[3]!, k, k * (o.kz ?? 1), o.glow ?? 0, 0);
  }
  override get lights(): number[][] { return this.more.length ? [...super.lights, ...this.more] : super.lights; }
  private kitHd(f: Kit) {
    let b = this.kitGl.get(f);
    if (!b) { const gl = this.gl, q = gl.createBuffer()!, tex = this.tex(); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, f.img); const vao = this.arr(q, false); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, f.buf, gl.STATIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, this.bufT); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(4 + i); gl.vertexAttribPointer(4 + i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(4 + i, 1); } this.room(f.head.n); this.kitGl.set(f, b = { vao, tex }); }
    return b;
  }
  // ---- Pokemon as bodies (mon3d.ts, a trial): posed anew every frame, all in one lump, a picture each
  private herd: Beast[] = []; private bufB: WebGLBuffer | null = null; private vaoB: WebGLVertexArrayObject | null = null; private lump = new Float32Array(0); private skins = new Map<Model, { t: WebGLTexture; at: number }>();
  override get bodies() { return true; }
  override mon(b: Beast): boolean { const g = this.gbox, r = this.reach; if (b.x + r > g.x && b.x - r < g.x + g.w && b.y + r > g.y && b.y - r < g.y + g.h + 40) this.herd.push(b); return true; }
  private herdUp() {
    const gl = this.gl, l: { b: Beast; from: number; n: number; tex: WebGLTexture }[] = []; if (!this.herd.length) return l; let n = 0; for (const b of this.herd) n += b.m.fb.length; if (this.lump.length < n * FLOATS) this.lump = new Float32Array(Math.ceil(n * FLOATS * 1.3));
    if (!this.bufB) { this.bufB = gl.createBuffer()!; this.vaoB = this.arr(this.bufB, false); } let at = 0;
    for (const b of this.herd) { let skin = this.skins.get(b.m); if (!skin) { if (this.skins.size > 60) for (const [m, q] of this.skins) if (this.frame - q.at > 3000) { gl.deleteTexture(q.t); this.skins.delete(m); } const tex = this.tex(); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, b.m.w, b.m.h * 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, b.m.pic); skin = { t: tex, at: 0 }; this.skins.set(b.m, skin); } skin.at = this.frame; const tex = skin.t, from = at / FLOATS; at = pose(b, this.lump, at); l.push({ b, from, n: b.m.fb.length, tex }); }
    this.room(n); gl.bindBuffer(gl.ARRAY_BUFFER, this.bufB); gl.bufferData(gl.ARRAY_BUFFER, this.lump.subarray(0, at), gl.DYNAMIC_DRAW); return l;
  }
  override begin(...a: Parameters<Scene3['begin']>) { this.herd = []; this.loose.clear(); this.more = []; a[3] = Math.max(1, Math.min(a[3], TIERS[this.quality]!.px / a[2])); super.begin(...a); this.sown.clear(); }
  private cropsHd(f: CropFile) {
    if (this.cropGl?.of !== f) { const gl = this.gl, q = gl.createBuffer()!, tex = this.tex(); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, f.img); const vao = this.arr(q, true); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, f.buf, gl.STATIC_DRAW); this.room(f.head.n); this.cropGl = { vao, tex, of: f }; }
    return this.cropGl!;
  }
  protected override reach = 90;   // (their shadows fall into the picture from beside it)
  override end(o: { water: boolean; cloud?: number; me?: { x: number; y: number } }) {
    const d = this.cur as HdData | null;
    if (!d?.hd || !this.sky) { super.end(o); return; }
    this.last = [d, o]; this.render(d, o, null);
  }
  private still = false;
  /** something of a place's own drawn into the world while its depth is still at hand (시공의 미궁 2.0): 'floor' = marks on the ground (`ground()` draws the place's own faces once more), 'air' = what glows and drifts, last of all */
  protected extra?(at: 'floor' | 'air', o: { eye: (l: Prog['l']) => void; ground: () => void; atlas: WebGLTexture; aw: number; ah: number; now: number }): void;
  private last: [HdData, { water: boolean; me?: { x: number; y: number } }] | null = null;
  /** for the checks (?e2e, `__ptFlick`): this frame drawn again from n places a hair apart, time standing still. A pixel that goes back and forth is fought over by two faces: how many do, where, and the picture itself. */
  probe(n = 14, by = 0.05) {
    if (!this.last) return null; const [d, o] = this.last, gl = this.gl, W = this.canvas.width, H = this.canvas.height, x0 = this.cam.x, y0 = this.cam.y, px = new Uint8Array(W * H * 4), was = new Float32Array(W * H), way = new Int8Array(W * H), turns = new Uint8Array(W * H), cv = document.createElement('canvas'), g = cv.getContext('2d')!; cv.width = W; cv.height = H; let a = '';
    for (let i = 0; i < n; i++) { this.cam.x = x0 + i * by; this.cam.y = y0 + i * by * 0.37; this.still = n > 1; this.render(d, { ...o, water: n === 1 && o.water }, null); this.still = false; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
      if (!i) { const im = g.createImageData(W, H); for (let y = 0; y < H; y++) im.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); for (let k = 3; k < im.data.length; k += 4) im.data[k] = 255; g.putImageData(im, 0, 0); a = cv.toDataURL(); }
      for (let k = 0; k < W * H; k++) { const v = px[k * 4]! * 0.4 + px[k * 4 + 1]! * 0.5 + px[k * 4 + 2]! * 0.3; if (i) { const e = v - was[k]!, s = e > 14 ? 1 : e < -14 ? -1 : 0; if (s && way[k] && s !== way[k]) turns[k]!++; if (s) { way[k] = s; was[k] = v; } } else was[k] = v; } }
    this.cam.x = x0; this.cam.y = y0; let c = 0; const im = g.getImageData(0, 0, W, H), rows: number[] = []; for (let k = 0; k < W * H; k++) { const j = ((H - 1 - Math.floor(k / W)) * W + (k % W)) * 4; if (turns[k]! >= 3) { c++; rows.push(k % W, H - 1 - Math.floor(k / W)); im.data[j] = 255; im.data[j + 1] = 0; im.data[j + 2] = 255; } else { im.data[j]! >>= 1; im.data[j + 1]! >>= 1; im.data[j + 2]! >>= 1; } } g.putImageData(im, 0, 0);
    return { n: c, all: W * H, worst: rows.slice(0, 6), a, f: cv.toDataURL() };
  }
  private render(d: HdData, o: { water: boolean; cloud?: number; me?: { x: number; y: number } }, plain: HTMLCanvasElement | null) {
    const gl = this.gl, h = d.hd, sky = this.sky!, W = this.canvas.width, Hh = this.canvas.height, S = Math.sin(TILT), C = Math.cos(TILT), now = o.water ? performance.now() / 1000 % 4000 + 1 : 0;
    this.fit(W, Hh); const Q = TIERS[this.quality]!; this.frame++;
    // ---- the moving things
    const v: number[] = [], put = (P: number[][], U: number[], n: number[], k: number, f = [0, 0]) => { for (let i = 0; i < 4; i++) v.push(P[i]![0]!, P[i]![1]!, P[i]![2]!, U[i * 2]!, U[i * 2 + 1]!, n[0]!, n[1]!, n[2]!, k, f[0]!, f[1]!); }, count = () => v.length / 44, uv = (a: number, b: number, w: number, hh: number) => [a, b, a + w, b, a + w, b + hh, a, b + hh], UPN = [0, 0, 1], head = d.head;
    if (this.groundUsed) {
      const b = this.gbox, i = (x: number, y: number) => { const a = Math.max(0, Math.min(head.gw - 1, x / T - head.gx)), c = Math.max(0, Math.min(head.gh - 1, y / T - head.gy)); return (c * head.gw + a) * 2; };
      for (let y = b.y; y < b.y + b.h; y += T) for (let x = b.x, x0 = x; x < b.x + b.w; x += T) { const p = i(x, y), q = i(x + T, y); if (x + T < b.x + b.w && d.z[p] === d.z[q] && d.z[p + 1] === d.z[q + 1]) continue; const a = d.z[p]! / 8 + 0.3, c = d.z[p + 1]! / 8 + 0.3, x1 = x + T; put([[x0, y, a], [x1, y, a], [x1, y + T, c], [x0, y + T, c]], uv(x0 - b.x, y - b.y, x1 - x0, T), UPN, 0); x0 = x1; }
    }
    const nG = count(), bl = this.cell(24, 12);
    if (bl) { const g = this.sg; g.fillStyle = 'rgba(10,16,30,.30)'; for (let y = 0; y < 8; y++) { const w = Math.round(10 * Math.sqrt(1 - ((y - 3.5) / 4) ** 2)); g.fillRect(bl.sx + 10 - w, bl.sy + y, w * 2, 1); } for (const [x, y, rx0, ry0] of this.blobs) { const rx = rx0! * 0.8, ry = ry0! * 0.8, z0 = this.zAt(x!, y! - ry) + 0.4, z1 = this.zAt(x!, y! + ry) + 0.4; put([[x! - rx, y! - ry, z0], [x! + rx, y! - ry, z0], [x! + rx, y! + ry, z1], [x! - rx, y! + ry, z1]], uv(bl.sx, bl.sy, 20, 8), UPN, 0); } }
    const nB = count() - nG, wetNow = this.stands.filter(q => q.wet && !q.add), nW = wetNow.length, card = (q: Stand) => { const { sx, sy, w } = q.c, hh = q.c.h - (q.wet ?? 0), k = q.k ?? 1, b0 = q.z + q.up * k, x0 = q.x + w * (1 - k) / 2, x1 = x0 + w * k; const Y = q.y - (q.wet ?? 0) / S; put([[x0, Y, b0 + hh * k], [x1, Y, b0 + hh * k], [x1, Y, b0], [x0, Y, b0]], uv(sx, sy, w, hh), [0, 0.6, 0.8], 1, [q.x + w / 2, q.z]); };
    // whoever is in water: the part under its face (drawn through the water, blended), then the ring it makes round the body
    for (const q of wetNow) { const { sx, sy, w, h: hh } = q.c, low = q.wet!; put([[q.x, q.y, q.z + low], [q.x + w, q.y, q.z + low], [q.x + w, q.y, q.z], [q.x, q.y, q.z]], uv(sx, sy + hh - low, w, low), [0, 0.6, 0.8], 1, [q.x + w / 2, q.z + low]); }
    let nR = 0; if (nW) { const T2 = now || 0.8; for (const lively of [false, true]) { const c = wetNow.some(q => !!q.stir === lively) ? this.cell(64, 48) : null; if (!c) continue; const g = this.sg; g.lineWidth = 1;
      for (const at of [0, 0.5]) { const t = (T2 * (lively ? 1.15 : 0.42) + at) % 1, rr = 15 + t * (lively ? 15 : 9), al = (lively ? 0.6 : 0.55) * (1 - t) * Math.min(1, t * 6); g.fillStyle = `rgba(255,255,255,${al.toFixed(3)})`; for (let i = 0; i < 128; i++) { const a = i / 128 * Math.PI * 2; if (Math.sin(a * 3 + at * 9 + T2 * 0.6) < (lively ? -0.8 : -0.6)) continue; g.fillRect(c.sx + 32 + Math.round(Math.cos(a) * rr - 0.5), c.sy + 24 + Math.round(Math.sin(a) * rr * 0.72 - 0.5), 1, 1); } }
      g.fillStyle = `rgba(255,255,255,${lively ? 0.6 : 0.5})`; for (let i = 0; i < 96; i++) { const a = i / 96 * Math.PI * 2; if (Math.sin(a * 5 + T2 * 2.1) > -0.5) g.fillRect(c.sx + 32 + Math.round(Math.cos(a) * 14 - 0.5), c.sy + 24 + Math.round(Math.sin(a) * 9 - 0.5), 1, 1); }
      for (const q of wetNow) if (!!q.stir === lively) { const k = (q.ring ?? 7) / 14, x = q.x + q.c.w / 2, y = q.y - q.wet! / S - 1.5; put([[x - 32 * k, y - 24 * k, q.z + 0.5], [x + 32 * k, y - 24 * k, q.z + 0.5], [x + 32 * k, y + 24 * k, q.z + 0.5], [x - 32 * k, y + 24 * k, q.z + 0.5]], uv(c.sx, c.sy, 64, 48), UPN, 0); nR++; } } }
    const mine = this.stands.filter(q => q.me && !q.add), rest = this.stands.filter(q => !q.me && !q.add), add = this.stands.filter(q => q.add);
    const nU = nG + nB, nP = nU + nW + nR; mine.forEach(card); rest.forEach(card); add.forEach(card);
    const nS = count(); let nD = 0;
    if (this.door) { const { d: q, k } = this.door, y = q.Y + 0.35, leaf = (x: number, w: number, u: number, uw: number) => { if (w > 0.4) { put([[x, y + 0.2, q.Z + q.h], [x + w, y + 0.2, q.Z + q.h], [x + w, y + 0.2, q.Z], [x, y + 0.2, q.Z]], uv(q.u + u, q.v, uw, q.h), [0, 1, 0], 0); nD++; } }; put([[q.X, y, q.Z + q.h], [q.X + q.w, y, q.Z + q.h], [q.X + q.w, y, q.Z], [q.X, y, q.Z]], uv(q.u, q.v, q.w, q.h), [0, 1, 0], 0); if (q.two) { const m = q.w / 2, w = m * (1 - k * 0.86); leaf(q.X, w, m - w, w); leaf(q.X + q.w - w, w, m, w); } else leaf(q.X, q.w * (1 - k * 0.78), 0, q.w); }
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    this.sendSheets();
    gl.bindVertexArray(this.vaoQ); gl.bindBuffer(gl.ARRAY_BUFFER, this.bufQ); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.DYNAMIC_DRAW); this.room(Math.max(this.quadsI, count()));
    // ---- which models stand near enough to be seen or to throw a shadow into the picture
    const bx = this.gbox, seenN: { m: HdHead['models'][number]; lo: [number, number]; from: number; n: number; sf: number; sn: number }[] = [], I: number[] = [];
    // ---- shadows: the sun's own view, its middle on what we look at
    const L = sky.dir, r1 = norm([-L[1], L[0], 0]), u1 = [L[1] * r1[2]! - L[2] * r1[1]!, L[2] * r1[0]! - L[0] * r1[2]!, L[0] * r1[1]! - L[1] * r1[0]!], dot = (a: number[], b: number[]) => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
    const box = [bx.x - 8, bx.x + bx.w + 8].flatMap(x => [bx.y - 8, bx.y + bx.h + 24].flatMap(y => [-20, 60].map(z => [x, y, z]))), rs = box.map(q => dot(q, r1)), us = box.map(q => dot(q, u1)), ls = box.map(q => dot(q, L));
    const keep = (need: number, was?: number) => (was && was >= need && was < need * 1.4 ? was : need), hx = keep(Math.ceil((Math.max(...rs) - Math.min(...rs)) / 32) * 16 + 8, this.smBox?.hx), hy = keep(Math.ceil((Math.max(...us) - Math.min(...us)) / 32) * 16 + 8, this.smBox?.hy) /* (the same size as before while it fits: a shadow's edge must not jump as you walk) */, st = [hx * 2 / this.sm.n, hy * 2 / this.sm.n], cx = Math.round((Math.max(...rs) + Math.min(...rs)) / 2 / st[0]!) * st[0]!, cy = Math.round((Math.max(...us) + Math.min(...us)) / 2 / st[1]!) * st[1]!, l0 = Math.min(...ls) - 40, l1 = Math.max(...ls) + 260, ld = l1 - l0;
    const again = !!plain || !this.smBox || this.still || Q.each < 2 || this.frame - this.smBox.n >= Q.each, lm = !again ? this.smBox!.lm : new Float32Array([r1[0]! / hx, u1[0]! / hy, -2 * L[0] / ld, 0, r1[1]! / hx, u1[1]! / hy, -2 * L[1] / ld, 0, r1[2]! / hx, u1[2]! / hy, -2 * L[2] / ld, 0, -cx / hx, -cy / hy, (l1 + l0) / ld, 1]);
    // what the picture holds, and what throws a shadow into it: everything else on the map is left alone (it used to be sent whole, twice a frame)
    const c0 = this.cam, hw = this.cw / 2, hh2 = this.ch / 2, fo = this.focal, di = this.dist;
    const seen = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => { let l = 0, r = 0, u = 0, w = 0; for (let i = 0; i < 8; i++) { const x = (i & 1 ? x1 : x0) - c0.x, y = (i & 2 ? y1 : y0) - c0.y, z = ((i & 4 ? z1 : z0) - c0.z) / C, d = di - y * C - z * S; if (d < 60) return true; const X = x * fo / d, Y = (z * C - y * S) * fo / d; if (X < -hw) l++; if (X > hw) r++; if (Y > hh2) u++; if (Y < -hh2) w++; } return l < 8 && r < 8 && u < 8 && w < 8; };
    const shades = (x: number, y: number, z: number, rad: number) => Math.abs(x * r1[0]! + y * r1[1]! + z * r1[2]! - cx) < hx + rad && Math.abs(x * u1[0]! + y * u1[1]! + z * u1[2]! - cy) < hy + rad;
    for (const [mi, m] of h.models.entries()) {
      const [r, z0, z1] = m.reach!, zm = (z0 + z1) / 2, rad = Math.hypot(r, (z1 - z0) / 2), only: number[] = [], both: number[] = [], pic: number[] = [];
      for (const q of m.at) { const s = again && q[0] > bx.x - 90 && q[0] < bx.x + bx.w + 90 && q[1] > bx.y - 50 && q[1] < bx.y + bx.h + 130 && shades(q[0], q[1], q[2] + zm, rad), v = seen(q[0] - r, q[1] - r, q[2] + z0, q[0] + r, q[1] + r, q[2] + z1); if (s || v) (s ? (v ? both : only) : pic).push(q[0], q[1], q[2], q[3]); }
      const from = I.length / 4, a = only.length / 4, b = both.length / 4, c = pic.length / 4; if (a + b + c) { for (const l of [only, both, pic]) for (const v of l) I.push(v); seenN.push({ m, lo: this.lowAt[mi] ?? [m.from, m.n], from: from + a, n: b + c, sf: from, sn: a + b }); }
    }
    const field: { from: number; n: number; at: number; c: number; soil: boolean }[] = []; if (this.sown.size && crops) for (const [name, l] of this.sown) { const [at, n] = crops.head.at[name] ?? [0, 0]; if (!n) continue; field.push({ from: at, n, at: I.length / 4, c: l.length / 4, soil: name.startsWith('soil_') }); for (const v of l) I.push(v); }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bufN); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(I), gl.DYNAMIC_DRAW);
    const models = (sun: boolean, low = Q.low) => { gl.bindVertexArray(this.vaoM); gl.bindBuffer(gl.ARRAY_BUFFER, this.bufN); for (const q of seenN) { const n = sun ? q.sn : q.n; if (!n) continue; gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 16, (sun ? q.sf : q.from) * 16); const [mf, mn] = low ? q.lo : [q.m.from, q.m.n]; gl.drawElementsInstanced(gl.TRIANGLES, mn * 6, gl.UNSIGNED_INT, mf * 24, n); } };
    const plants = (l: Prog['l'], soil: boolean) => { if (!field.length) return; const c = this.cropsHd(crops!); gl.bindTexture(gl.TEXTURE_2D, c.tex); gl.uniform2f(l.z!, crops!.head.aw, crops!.head.ah); gl.bindVertexArray(c.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.bufN); for (const q of field) if (soil || !q.soil) { gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 16, q.at * 16); gl.drawElementsInstanced(gl.TRIANGLES, q.n * 6, gl.UNSIGNED_INT, q.from * 24, q.c); } };
    // ---- the buildings put down this frame
    const homes = this.placed.filter(p => (p.d as HdData).hd), houses = (l: Prog['l']) => { if (!homes.length) return; for (const p of homes) { const b = this.builtHd(p.d as HdData); gl.bindTexture(gl.TEXTURE_2D, b.tex); gl.uniform2f(l.z!, p.d.head.aw, p.d.head.ah); gl.uniform3f(l.off!, p.x, p.y, p.z); gl.uniform1f(l.mir!, p.flip ? (p.d.head.lot?.[0] ?? 1) * T : 0); gl.bindVertexArray(b.vao); this.tri(p.d.head.n, 0); } gl.uniform3f(l.off!, 0, 0, 0); gl.uniform1f(l.mir!, 0); };
    // ---- what moves by itself
    const flock: { f: Kit; l: { from: number; n: number; at: number; c: number }[] }[] = []; { const all: number[] = []; for (const [f, m] of this.loose) { const l = [...m].map(([name, v]) => { const [from, n] = f.head.at[name]!, at = all.length / 12; for (const q of v) all.push(q); return { from, n, at, c: v.length / 12 }; }); flock.push({ f, l }); } if (all.length) { gl.bindBuffer(gl.ARRAY_BUFFER, this.bufT); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(all), gl.DYNAMIC_DRAW); } }
    const things = (l: Prog['l']) => { for (const { f, l: L } of flock) { const c = this.kitHd(f); gl.bindTexture(gl.TEXTURE_2D, c.tex); gl.uniform2f(l.z!, f.head.aw, f.head.ah); gl.bindVertexArray(c.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.bufT); for (const q of L) { for (let i = 0; i < 3; i++) gl.vertexAttribPointer(4 + i, 4, gl.FLOAT, false, 48, q.at * 48 + i * 16); gl.drawElementsInstanced(gl.TRIANGLES, q.n * 6, gl.UNSIGNED_INT, q.from * 24, q.c); } } };
    const herd = this.herdUp(), beasts = (l: Prog['l'], wet?: boolean, thin?: boolean) => { if (!herd.length) return; gl.bindVertexArray(this.vaoB); if (wet !== undefined) { /* a face is there from its front only, as in the models' own game: outlines and flames are boxes turned inside out */ gl.enable(gl.CULL_FACE); gl.frontFace(gl.CW); } for (const q of herd) { if (wet !== undefined ? wet !== q.b.wet || (thin && q.b.hull) : q.b.hull) continue; if (wet !== undefined) gl.frontFace(q.b.hull ? gl.CCW : gl.CW); gl.bindTexture(gl.TEXTURE_2D, q.tex); gl.uniform2f(l.z!, q.b.m.w, q.b.m.h * 2); const t = wet === undefined ? 0 : q.b.m.thin ?? 0, li = wet === undefined ? undefined : q.b.light; if (li) gl.uniform4f(l.tint!, ...li); if (!thin) this.tri(q.n - t, q.from); else if (t) this.tri(t, q.from + q.n - t); if (li) gl.uniform4f(l.tint!, 0, 0, 0, 0); } gl.disable(gl.CULL_FACE); };
    const own = (sun: boolean) => { gl.bindVertexArray(this.vaoH); let f = 0, n = 0; for (const g of h.groups) for (const p of g.parts!) { const b = p.b; if (!(sun ? shades((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2, Math.hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2]) / 2) : seen(...b))) continue; if (n && f + n === p.from) n += p.n; else { if (n) this.tri(n, f); f = p.from; n = p.n; } } if (n) this.tri(n, f); };
    // ---- shadows
    const { shadow } = this.pr, main = this.mains[Q.fine ? 1 : 0] ??= this.mk(VS, FS(Q.fine)); this.smBox = again ? { hx, hy, lm, n: this.frame } : this.smBox;
    if (again) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sm.f); gl.viewport(0, 0, this.sm.n, this.sm.n); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
    gl.activeTexture(gl.TEXTURE0); gl.useProgram(shadow.p); gl.uniformMatrix4fv(shadow.l.lm!, false, lm); gl.uniform1f(shadow.l.now!, now); gl.uniform4f(shadow.l.me!, o.me?.x ?? 0, o.me?.y ?? 0, o.me ? 1 : 0, 0);
    houses(shadow.l); plants(shadow.l, false); things(shadow.l); beasts(shadow.l); gl.bindTexture(gl.TEXTURE_2D, this.texS); gl.uniform2f(shadow.l.z!, h.aw, h.ah); own(true); models(true, true);
    gl.bindTexture(gl.TEXTURE_2D, this.texD); gl.uniform2f(shadow.l.z!, SHEET, this.sheet.height); gl.bindVertexArray(this.vaoQ); this.tri(mine.length + rest.length, nP);
    gl.disable(gl.POLYGON_OFFSET_FILL); } else { gl.enable(gl.DEPTH_TEST); gl.depthMask(true); }
    // ---- the world
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.msF); gl.viewport(0, 0, W, Hh); const wide = (h.haze && h.sky.every((v, i) => v === h.haze![i])) || !!h.open, open = wide ? 0.8 : h.sky[0] + h.sky[1] + h.sky[2] < 48 ? 0 /* a cave, a hall under the ground: past its walls there is nothing */ : 0.12 /* a place in the clouds (its sky is its haze): beyond the edge there is only more of them */; gl.clearColor(sky.fog[0] * open, sky.fog[1] * open, sky.fog[2] * open, 1); /* what a hair's gap between two faces shows: a dark crease, never a pale line */ gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (this.dome && this.domeP) { const q = this.domeP; gl.useProgram(q.p); gl.bindVertexArray(this.empty); gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.BLEND); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.noise); gl.uniform1i(q.l.nt!, 4); gl.uniform4f(q.l.k!, S, C, this.dist, this.focal); gl.uniform2f(q.l.s!, this.cw / 2, this.ch / 2); gl.uniform1f(q.l.now!, now); gl.uniform1f(q.l.night!, sky.night); gl.uniform3f(q.l.fog!, ...sky.fog); gl.uniform3f(q.l.skyC!, ...sky.sky); gl.uniform3f(q.l.sunC!, ...sky.sun); gl.uniform3f(q.l.sunD!, ...L); gl.uniform1f(q.l.x0!, this.cam.x); gl.uniform1f(q.l.cave!, this.cave ? 1 : 0); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); }
    gl.useProgram(main.p); const U = main.l;
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.sm.t); gl.uniform1i(U.sm!, 1); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.noise); gl.uniform1i(U.nt!, 4); if (Q.fine) { gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.col.t); gl.uniform1i(U.pv!, 2); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.dep); gl.uniform1i(U.pd!, 3); const b = this.before ?? this.cam; gl.uniform3f(U.pc!, b.x, b.y, b.z); gl.uniform1f(U.mirror!, this.before && !plain ? 1 : 0); } gl.uniform1f(U.surf!, this.surf); gl.uniform3f(U.k0!, this.cam.x, this.cam.y + this.dist * C, this.cam.z / C + this.dist * S); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(U.m!, 0);
    gl.uniformMatrix4fv(U.lm!, false, lm); gl.uniform1f(U.now!, now); gl.uniform4f(U.me!, o.me?.x ?? 0, o.me?.y ?? 0, o.me ? 1 : 0, 0); gl.uniform3f(U.c!, this.cam.x, this.cam.y, this.cam.z); gl.uniform4f(U.k!, S, C, this.dist, this.focal); gl.uniform2f(U.s!, this.cw / 2, this.ch / 2);
    gl.uniform1f(U.cloud!, o.water ? o.cloud ?? 0 : 0); gl.uniform1f(U.night!, sky.night); gl.uniform1f(U.se!, this.season); gl.uniform4f(U.vw!, ...(wide ? h.view : [0, 0, 0, 0] as [number, number, number, number])); gl.uniform4f(U.haze!, sky.fog[0], sky.fog[1], sky.fog[2], plain ? 0 : sky.haze); gl.uniform3f(U.sunD!, ...L); gl.uniform3f(U.sunC!, ...sky.sun); gl.uniform3f(U.skyC!, ...sky.sky); gl.uniform3f(U.gndC!, ...sky.gnd); gl.uniform1f(U.dim!, 1); gl.uniform1f(U.flat1!, 0);
    // every lamp whose light reaches into the view (their last number: 1 = warm, 0 = cool, 2 = the day falling in at a window)
    const near = (q: number[]) => { const r = q[3]! * REACH; return q[0]! > bx.x - r && q[0]! < bx.x + bx.w + r && q[1]! > bx.y - r && q[1]! < bx.y + bx.h + r; };
    const lamps = sky.lamp > 0 ? this.lights.filter(near).slice(0, MAXL - 1) : [];
    // after dark a little light goes with you: nobody sinks into the wood
    if (sky.night > 0 && o.me && !plain) { const [r, a] = sky.me ?? [30, 0.2]; if (r) lamps.push([o.me.x, o.me.y, this.zAt(o.me.x, o.me.y) + 26, r, a * Math.min(1, sky.night / Math.max(0.01, sky.lamp)), 1]); }
    this.lampTable(lamps, bx, ([x, y, , , a, warm, r, g, b]) => { const fl = o.water ? 0.94 + 0.06 * Math.sin(now * 7 + x! * 3.1) * Math.sin(now * 3.3 + y!) : 1; return [...(r !== undefined ? [r, g, b!] : warm === 2 ? DAYLIGHT : warm ? [1, 0.56, 0.2] : [0.36, 0.66, 1]), a! * 5.2 * (warm === 2 ? 1 - sky.night : sky.lamp * (sky.glow ?? 1) * fl)]; });
    gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, this.cellT); gl.activeTexture(gl.TEXTURE0); gl.uniformBlockBinding(main.p, gl.getUniformBlockIndex(main.p, 'Lamps'), 0); gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, this.lampB); gl.uniform1i(U.cell!, 9); gl.uniform3f(U.grid!, this.gx, this.gy, lamps.length);
    const solid = () => { gl.uniform1f(U.cut!, 1); gl.uniform1f(U.al!, 1); gl.uniform4f(U.tint!, 0, 0, 0, 0); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); }, veil = (add1 = false) => { gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, add1 ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.uniform1f(U.cut!, 0); };
    const stat = () => { gl.bindTexture(gl.TEXTURE_2D, this.texS); gl.uniform2f(U.z!, h.aw, h.ah); }, dyn = () => { gl.bindTexture(gl.TEXTURE_2D, this.texD); gl.uniform2f(U.z!, SHEET, this.sheet.height); gl.bindVertexArray(this.vaoQ); };
    solid(); houses(U); plants(U, true); things(U); beasts(U, false); stat(); models(false); own(false); /* (the nearest first: what stands before a thing is there already, and the thing behind it costs nothing) */
    const more = (at: 'floor' | 'air') => { if (!this.extra) return; gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.activeTexture(gl.TEXTURE0); this.extra(at, { eye: l => { gl.uniform3f(l.c!, this.cam.x, this.cam.y, this.cam.z); gl.uniform4f(l.k!, S, C, this.dist, this.focal); gl.uniform2f(l.s!, this.cw / 2, this.ch / 2); }, ground: () => own(false), atlas: this.texS, aw: h.aw, ah: h.ah, now }); gl.activeTexture(gl.TEXTURE0); gl.useProgram(main.p); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); };
    if (this.extra) { more('floor'); solid(); }
    if (herd.some(q => q.b.wet)) { /* what is under the water is seen through its face: drawn once more where the water hides it */ veil(); gl.depthFunc(gl.GREATER); gl.uniform1f(U.al!, 1); gl.uniform1f(U.dip!, 1); beasts(U, true); gl.uniform1f(U.dip!, 0); solid(); beasts(U, true); }
    if (this.door) { gl.bindVertexArray(this.vaoQ); gl.uniform1f(U.dim!, 0.06); this.tri(1, nS); gl.uniform1f(U.dim!, 1); this.tri(nD, nS + 1); }
    if (nG) { gl.bindTexture(gl.TEXTURE_2D, this.texG); gl.uniform2f(U.z!, this.groundCv.width, this.groundCv.height); gl.bindVertexArray(this.vaoQ); veil(); this.tri(nG, 0); }
    const lit = () => { gl.uniform1f(U.dim!, 1 + 0.12 * sky.night); gl.uniform1f(U.who!, 1); }, unlit = () => { gl.uniform1f(U.dim!, 1); gl.uniform1f(U.who!, 0); };
    unlit();
    dyn(); veil(); this.tri(nB, nG); if (nW) { lit(); gl.uniform1f(U.dip!, 1); this.tri(nW, nU); gl.uniform1f(U.dip!, 0); unlit(); this.tri(nR, nU + nW); } solid(); lit(); this.tri(mine.length + rest.length, nP); unlit();
    if (herd.some(q => q.b.m.thin)) { veil(); gl.uniform1f(U.al!, 1); beasts(U, false, true); beasts(U, true, true); }
    if (add.length) { dyn(); veil(true); gl.uniform1f(U.al!, 1); gl.uniform1f(U.flat1!, 1); this.tri(add.length, nP + mine.length + rest.length); gl.uniform1f(U.flat1!, 0); }
    if (this.extra) more('air');
    gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.msF); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.col.f); gl.blitFramebuffer(0, 0, W, Hh, 0, 0, W, Hh, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.blitFramebuffer(0, 0, W, Hh, 0, 0, W, Hh, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    // ---- after the world
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.empty); const B = this.b;
    const pass = (p: Prog, to: Buf | null, tex: Record<string, WebGLTexture>, set?: (l: Prog['l']) => void) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to?.f ?? null); gl.viewport(0, 0, to?.w ?? W, to?.h ?? Hh); gl.useProgram(p.p); Object.entries(tex).forEach(([n, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); if (p.l[n]) gl.uniform1i(p.l[n]!, i); }); if (p.l.c) gl.uniform3f(p.l.c, this.cam.x, this.cam.y, this.cam.z); if (p.l.k) gl.uniform4f(p.l.k, S, C, this.dist, this.focal); if (p.l.s) gl.uniform2f(p.l.s, this.cw / 2, this.ch / 2); set?.(p.l); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    const P = this.pr;
    const fill = (b: Buf, v: number) => { gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); gl.clearColor(v, v, v, 1); gl.clear(gl.COLOR_BUFFER_BIT); };
    if (!Q.ao) fill(B.ao!, 1); else { pass(P.ao, B.h1!, { dt: this.dep }); pass(P.blur, B.h2!, { m: B.h1!.t }, l => gl.uniform2f(l.dir!, 0.7 / B.h1!.w, 0)); pass(P.blur, B.ao!, { m: B.h2!.t }, l => gl.uniform2f(l.dir!, 0, 0.7 / B.h1!.h)); }
    if (!Q.air) fill(B.vol!, 0); else pass(P.vol, B.vol!, { dt: this.dep, sm: this.sm.t, nt: this.noise }, l => { gl.uniformMatrix4fv(l.lm!, false, lm); gl.uniform1f(l.dens!, plain ? 0 : sky.shaft * 0.35); gl.uniform1f(l.now!, now); });
    pass(P.down, B.m0!, { m: this.col.t }, l => gl.uniform1f(l.th!, 0.95)); for (let i = 1; i < Q.glow; i++) pass(P.down, B['m' + i]!, { m: B['m' + (i - 1)]!.t }, l => gl.uniform1f(l.th!, 0));
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = Q.glow - 1; i > 0; i--) pass(P.up, B['m' + (i - 1)]!, { m: B['m' + i]!.t }, l => gl.uniform1f(l.th!, 0.86)); gl.disable(gl.BLEND);
    if (Q.air) { pass(P.down, B.h2!, { m: this.col.t }, l => gl.uniform1f(l.th!, 0)); const px = Math.max(1, this.canvas.height / 800); pass(P.blur, B.h1!, { m: B.h2!.t }, l => gl.uniform2f(l.dir!, 0.8 * px / B.h1!.w, 0)); pass(P.blur, B.h2!, { m: B.h1!.t }, l => gl.uniform2f(l.dir!, 0, 0.8 * px / B.h1!.h)); }
    pass(P.comp, null, { m: this.col.t, dt: this.dep, ao: B.ao!.t, vol: B.vol!.t, bl: B.m0!.t, df: B.h2!.t }, l => { gl.uniform1f(l.focus!, this.dist); gl.uniform1f(l.soft!, plain || !Q.air ? 1e9 : (this.ch / 2 / this.zoom) / Math.tan(TILT) * 1.25); gl.uniform1f(l.glow!, sky.bloom); gl.uniform3f(l.sunC!, ...sky.sun); gl.uniform3f(l.skyC!, ...sky.sky); gl.uniform3f(l.lift!, ...sky.lift); gl.uniform4f(l.grade!, sky.expo, sky.sat, 0.24, plain ? 0 : 0.26); });
    gl.activeTexture(gl.TEXTURE0); gl.enable(gl.DEPTH_TEST); this.before = plain ? null : { ...this.cam }; if (plain) this.smBox = null;
    if (plain) plain.getContext('2d')!.drawImage(this.canvas, 0, 0);
  }
  override overview(b: [number, number, number, number], w: number, h: number, built: { d: SceneData; x: number; y: number }[] = []): HTMLCanvasElement {
    const d = this.cur as HdData | null;
    if (!d?.hd || !this.sky) return super.overview(b, w, h, built);
    const keep = { cam: { ...this.cam }, d: this.dist, f: this.focal, z: this.zoom, cw: this.cw, ch: this.ch, g: this.gbox }, cv = document.createElement('canvas'), sc = w / (b[2] - b[0]);
    cv.width = w; cv.height = h; this.canvas.width = w; this.canvas.height = h; this.cw = w; this.ch = h; this.zoom = sc; this.dist = 3000; this.focal = 3000 * sc; this.cam = { x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2, z: 0 }; this.gbox = { x: b[0], y: b[1], w: b[2] - b[0], h: b[3] - b[1] };
    const was = this.placed; this.placed = built.filter(p => (p.d as HdData).hd).map(p => ({ ...p, z: this.zAt(p.x + 8, p.y - 4) }));
    this.stands.length = 0; this.blobs.length = 0; this.sown.clear(); this.groundUsed = false;
    this.render(d, { water: false }, cv); this.placed = was;
    this.cam = keep.cam; this.dist = keep.d; this.focal = keep.f; this.zoom = keep.z; this.cw = keep.cw; this.ch = keep.ch; this.gbox = keep.g;
    return cv;
  }
}
const norm = (v: number[]) => { const l = Math.hypot(...v) || 1; return v.map(c => c / l); };
