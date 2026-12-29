// The HD look (owner's idea 2026-12: maps as pixel 3D, the people stay sprites; on by default since 2026-12-29): the tilted world lit by a real sun, moon and lamps, with shadows, light shafts, bloom and a soft foreground and
// background. A map in HD_MAPS has its own file (public/scenes/hd/<key>_<level>.bin, tools/pixtown/hd/pack.mjs). Off = 설정 「빛과 입체 그래픽」, 가벼운 모드, `?hd=0`, or a machine too slow for it (Town.tsx).
// A frame: shadows from the sun -> the world into a multisampled HDR picture -> ambient occlusion, shafts, bloom, blur -> the screen.
import { SEE, SEE_K, TILT, SHEET, Scene3, adoptScene, dropScene, loadScene, sceneNow, type SceneData, type Stand } from './scene3';
import type { HdSky } from './hdSky';

const T = 16, STRIDE = 44, MAXL = 20;
interface HdHead { aw: number; ah: number; n: number; img: number; groups: { from: number; n: number; tall: number }[]; models: { from: number; n: number; tall: number; at: [number, number, number, number][] }[]; lights: number[][]; fx: (string | number)[][]; doors: SceneData['head']['doors']; view: [number, number, number, number]; sky: [number, number, number]; haze?: number[] }
export interface HdData extends SceneData { hd: HdHead; buf: Float32Array }
export const HD_MAPS = new Set(['mauville', 'asdal/forest', 'asdal/beach', 'asdal/desert', 'asdal/volcano', 'asdal/swamp', 'asdal/snowfield', 'asdal/flowerhill', 'asdal/moonwood', 'asdal/island', 'asdal/skypillar',
  'asdal/underground', 'asdal/ruins', 'asdal/icecave', 'asdal/newmauville', 'asdal/crater_top', 'asdal/crater_mid', 'asdal/crater_low', 'asdal/seafloor', 'asdal/trench', 'asdal/sunkship',
  'asdal/home_farm', 'asdal/home_cabin', 'asdal/home_1f', 'asdal/home_1f2', 'asdal/home_2f', 'asdal/home_green', 'asdal/home_barn', 'asdal/home_mush', 'asdal/home_mill', 'towerlobby', 'mart', 'house1', 'bikeshop', 'corner', 'asdal/smithy', 'asdal/fishhouse']);
declare const __HD_MARKS__: Record<string, string>;
const MARKS: Record<string, string> = typeof __HD_MARKS__ === 'undefined' ? {} : __HD_MARKS__;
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
  return { ...plain, head: { ...plain.head, aw: h.aw, ah: h.ah, n: h.n, tall: 0, lights: h.lights, fx: h.fx, doors: h.doors }, img: im, hd: h, buf: new Float32Array(buf.slice(o, o + vl)) } as HdData;
}
/** a map's HD drawing (rejects when it can't be had; asked for again the next time); as = its name when it is one of several (a room in another wallpaper: scene3.ts `variantName`) */
export function loadHd(key: string, mark: string, level: number, as = key): Promise<HdData> {
  const name = `${as}|hd${level}`, was = asked.get(name); if (was) return was;
  const p = (async () => {
    const d = await readHd(await loadScene(key, mark, as), fileOf(key, mark, level));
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
function cropsNow(): CropFile | null {
  if (crops !== undefined) return crops;
  crops = null;
  void (async () => {
    const r = await fetch(urlOf('crops_2'));
    if (!r.ok || !r.body) throw new Error('hd crops');
    const b = await new Response(r.body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer(), n = new DataView(b).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))) as CropFile['head'];
    const o = 4 + n, vl = head.n * 4 * STRIDE, url = URL.createObjectURL(new Blob([new Uint8Array(b, o + vl, head.img)], { type: 'image/webp' })), img = new Image();
    img.src = url; await img.decode(); URL.revokeObjectURL(url);
    crops = { head, buf: new Float32Array(b.slice(o, o + vl)), img };
  })().catch(e => { console.warn(e); setTimeout(() => { crops = undefined; }, 20000); });
  return null;
}

const DAYLIGHT = [1, 0.93, 0.78];
// ---------------- shaders
const WORLD = `
in vec3 a;in vec2 t;in vec3 n;in vec3 h;in vec4 i;uniform float now;uniform vec4 me;uniform vec3 off;uniform float mir;out vec2 u;out vec3 W;out vec3 N;flat out float K;flat out float Y;
/* h: kind, foot x, foot z; i: a model's place and turn (all 0 for the scene's own quads); off, mir: where a building of its own drawing is put, and its width when it is turned round (left for right) */
vec3 world(out vec2 f,out float cd){vec3 p=a;f=h.yz;N=n;K=h.x;Y=1.;vec3 b=a;float iw=i.w;if(iw>50.){iw=0.;b.x=-b.x;N.x=-N.x;}/* a plant turned left for right */float c=cos(iw),s=sin(iw);
if(i.x!=0.){p=vec3(b.x*c-b.y*s,b.x*s+b.y*c,b.z)+i.xyz;Y=.84+.3*fract(sin(i.x*12.9898+i.y*78.233)*4375.85);N=vec3(N.x*c-N.y*s,N.x*s+N.y*c,N.z);f=vec2(i.x,i.z);}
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
const VS = `#version 300 es
${WORLD}
uniform vec3 c;uniform vec4 k;uniform vec2 s;out float F;out float Z;
void main(){vec2 f;float cd;vec3 p=world(f,cd);W=p;vec3 r=p-c;r.z/=k.y;float d=k.z+(-r.y*k.y-r.z*k.x),up=-r.y*k.x+r.z*k.y;gl_Position=vec4(r.x*k.w/s.x,up*k.w/s.y,d*1.0512821-205.12821,d);Z=p.z-f.y;
if(cd>.5){vec3 e=vec3(f.x,p.y,f.y)-c;e.z/=k.y;float g=k.z+(-e.y*k.y-e.z*k.x),v=-e.y*k.x+e.z*k.y,dd=d-fract(f.x*.07317)-(K>2.5&&K<3.5?5.:0.),zn=1.0512821-205.12821/dd;gl_Position=vec4((e.x+p.x-f.x)*k.w/s.x,(v+p.z-f.y)*k.w/s.y,zn*g,g);d=g;}
F=d/k.z;u=t;}`;
const NOISE = `float H(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float Q(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(H(i),H(i+vec2(1,0)),f.x),mix(H(i+vec2(0,1)),H(i+vec2(1,1)),f.x),f.y);}`;
const FS = `#version 300 es
precision highp float;precision highp sampler2DShadow;in vec2 u;in vec3 W;in vec3 N;in float F;in float Z;flat in float K;flat in float Y;out vec4 o;
uniform sampler2D m;uniform vec2 z;uniform sampler2DShadow sm;uniform mat4 lm;uniform float now,cut,al,cloud,night,dim,flat1,who;uniform vec4 tint,haze;uniform vec3 sunD,sunC,skyC,gndC;uniform vec4 lp[${MAXL}];uniform vec4 lc[${MAXL}];uniform int ln;uniform vec4 k;
${NOISE}
${SEE}
float bayer(vec2 p){ivec2 q=ivec2(mod(p,4.));int v=(q.x^q.y)*2+q.y;v=((q.x^q.y)&1)*8+(q.y&1)*4+(((q.x^q.y)>>1)&1)*2+((q.y>>1)&1);return (float(v)+.5)/16.-.5;}
float shade(vec3 p){vec4 q=lm*vec4(p,1.);vec3 s=q.xyz*.5+.5;if(s.x<0.||s.y<0.||s.x>1.||s.y>1.)return 1.;float r=0.,e=1.1/float(textureSize(sm,0).x);for(int i=0;i<4;i++)r+=texture(sm,s+vec3(float(i&1)*2.-1.,float(i>>1)*2.-1.,0.)*e);return r*.25;}
void main(){float hf=0.;if(part>.5){hf=hole(F,K);if((part<1.5)==(hf>0.))discard;}vec2 w=max(fwidth(u),vec2(1e-4)),e=floor(u+.5),p=e+clamp((u-e)/w,-.5,.5);vec4 c=texture(m,p/z);float A=floor(texelFetch(m,ivec2(floor(u)),0).a*255.+.5),a=1.;
if(cut>.5){a=clamp((c.a-.5)/max(fwidth(c.a),.001)+.5,0.,1.);if(a<.02)discard;c.rgb/=max(c.a,.001);}else{a=c.a;c.rgb/=max(c.a,.001);}
bool lab=K<.5&&A>183.&&A<243.,wet=lab||(K>1.5&&K<2.5)||(K>6.5&&K<7.5);float spec=0.;vec3 nn=dot(N,N)>1e-6?normalize(N):vec3(0.,0.,1.);bool leaf=K>9.5&&K<11.5,lava=false;
/* water: the texel's alpha tells how far the bank is and whether it runs (tools/pixtown/hd/water.mjs) */
if(wet&&now>0.){vec2 g=floor(W.xy);float cd=242.-A,run=lab?mod(cd,2.):0.,d=lab?floor(cd*.5):20.,x,y;a=1.;
if(run>.5){x=Q(vec2(g.x/4.5+Q(g/23.)*2.,(g.y-now*19.)/17.));y=Q(vec2(g.x/6.5+4.,(g.y-now*12.)/26.));}else{x=Q(vec2(g.x/21.+now*.16,g.y/10.-now*.09));y=Q(vec2(g.x/16.-now*.13,g.y/8.+now*.07));}
float r=abs(x-y),nr=1.-smoothstep(4.,15.,d);
if(run>.5){c.rgb*=1.+floor((x+y-1.)*5.+.5)*.045;if(r<.028)c.rgb=mix(c.rgb,vec3(.93,1.,1.),mix(.16,.36,nr));else if(r<.06)c.rgb=mix(c.rgb,vec3(.8,.96,1.),.12);}
else{/* still water: broad quiet tones, short glints that come and go in rows, a faint net of light on the bed where it is shallow */
float t=Q(vec2(g.x/74.+now*.035,g.y/27.-now*.03))*.65+Q(vec2(g.x/31.-now*.05,g.y/12.+now*.04))*.35;c.rgb*=1.+(floor(t*6.+bayer(g)*.55)-2.5)*.035;
if(lab&&r<.022&&nr>0.)c.rgb=mix(c.rgb,vec3(.93,1.,1.),.22*nr);
for(int i=0;i<2;i++){vec2 cs=i==0?vec2(26.,11.):vec2(17.,8.),q=g+vec2(float(i)*9.,float(i)*5.);float row=floor(q.y/cs.y);q.x+=H(vec2(row,3.+float(i)))*cs.x+sin(now*.5+row)*1.5;vec2 id=vec2(floor(q.x/cs.x),row),l=vec2(mod(q.x,cs.x),mod(q.y,cs.y));float h=H(id+float(i)*17.),ph=fract(now*(.13+.05*h)+h*9.),w=sin(ph*3.14159)*(i==0?5.5:2.8)*(.6+h*.6),cy=2.+floor(H(id+5.)*(cs.y-4.)),e=abs(l.x-cs.x*.5+(l.y-cy)*2.);
if(h>.38){if(l.y==cy&&e<w)c.rgb=mix(c.rgb,vec3(.86,.98,1.),i==0?.5:.32);else if(l.y==cy+1.&&e<w*.55)c.rgb*=.93;}}}
if(lab){float w=Q(g/7.+vec2(now*.35,-now*.2)),e=d+(w-.5)*3.4,p=4.6+1.7*sin(now*.75+Q(g/31.)*7.);if(e<1.3)c.rgb=mix(c.rgb,vec3(.96,1.,1.),.78);else if(abs(d-p+(w-.5)*2.)<.62&&Q(g/12.+7.)>.42)c.rgb=mix(c.rgb,vec3(.9,1.,1.),run>.5?.2:.36);}
nn=normalize(vec3((x-.5)*(run>.5?.55:.3),(y-.5)*(run>.5?.55:.3),1.));spec=lab?mix(.55,1.,smoothstep(2.,16.,d)):1.;}
/* falling water that is a picture's own (a fountain's): strands, white at the foot */
if(K>5.9&&K<6.5&&now>0.){float l=floor(W.x)+floor(W.y*.6),s=now*58.,v=Q(vec2(l*.40,(Z+s)/17.)),q=Q(vec2(l*.15+9.,(Z+s*.72)/38.)),f=floor((v*.6+q*.4)*16.)/16.;c.rgb=f<.38?vec3(.17,.42,.55):f<.5?vec3(.27,.57,.70):f<.62?vec3(.45,.74,.83):f<.72?vec3(.72,.91,.95):vec3(.96,1.,1.);a=1.;}
/* a fall: the stream's own water goes over the edge, tears into strands on the way down and spreads out below. c = side distance, white, cover */
if(K>5.5&&K<5.9&&now>0.){float fr=step(5.7,K),e=c.r*31.9,wh=c.g,cv=c.b,l=floor(u.x),y=floor(u.y),mol=step(abs(abs(K-5.75)-.1),.02),s=now*(46.+fr*16.)*(1.-mol*.62),L=l+(Q(vec2(l*.2,(y-s*.5)/40.))-.5)*5.;
float v=Q(vec2(L*.34+fr*31.,(y-s)/21.)),q=Q(vec2(L*.12+9.,(y-s*.8)/46.)),f=v*.5+q*.3+Q(vec2(l*.8+fr*7.,(y-s*1.1)/15.))*.2,n=Q(vec2(l*.45+3.,(y-s)/7.)),lit=floor((f+(wh-.4)*.72)*14.)/14.;
if(e<.6+n*(1.6+wh*3.4))discard;if(cv<.999&&f*.7+n*.3<.94-cv*.6)discard;if(fr>.5&&(f<.55||cv<.99))discard;
c.rgb=lit<.3?vec3(.13,.46,.60):lit<.42?vec3(.20,.57,.70):lit<.55?vec3(.36,.72,.82):lit<.68?vec3(.62,.88,.93):lit<.8?vec3(.84,.97,.98):vec3(.98,1.,1.);if(fr>.5)c.rgb=mix(c.rgb,vec3(1.),.2);if(e<2.4+n*3.)c.rgb=mix(c.rgb,vec3(.93,1.,1.),.55*step(.2,wh));if(mol>.5){lava=true;c.rgb=lit<.34?vec3(.42,.08,.06):lit<.46?vec3(.74,.17,.06):lit<.6?vec3(.96,.36,.08):lit<.74?vec3(1.,.60,.16):vec3(1.,.86,.42);if(e<2.+n*2.)c.rgb=vec3(.40,.09,.07);}a=1.;}
/* molten rock: dark plates drift on it, fire between them; it is its own light */
if(K>7.5&&K<8.5||K<.5&&A>177.&&A<183.){lava=true;a=1.;if(now>0.){vec2 g=floor(W.xy);float x=Q(vec2(g.x/21.+now*.05,(g.y-now*3.6)/13.)),y=Q(vec2(g.x/14.-now*.04+5.,(g.y-now*2.6)/9.+9.)),r=abs(x-y)+(Q(g/4.+vec2(0.,-now*.6))-.5)*.05;vec3 h=r<.03?vec3(1.,.84,.36):r<.075?vec3(1.,.56,.13):r<.15?vec3(.92,.29,.06):r<.25?vec3(.60,.13,.06):vec3(.36,.09,.08);c.rgb=mix(h,c.rgb,.12);}}
/* light is worked out once a pixel of the drawing: shadows and lamplight keep the picture's grain */
vec3 P=floor(W+nn*.05)+.5;float card=(K>.5&&K<1.5)||(K>2.5&&K<5.5)?1.:0.;if(card>.5)P.y=W.y+2.5;
float dl=dot(nn,sunD),by=bayer(floor(W.xy+vec2(0.,W.z)));if(K>10.5&&leaf)dl=dl*.82+.18;else if(leaf)dl=dl*.62+.38;else if(card>.5)dl=dl*.4+.55;dl=max(0.,dl);
float sh=dl>0.||leaf?shade(P+nn*(1.3+1.6*(1.-abs(dot(nn,sunD))))+sunD*(card>.5?3.:leaf?4.:.6)):0.;
if(cloud>0.){vec2 g=floor(W.xy)*vec2(1.,1.35)+vec2(now*11.,now*4.);float q=Q(g/210.)*.62+Q(g/90.)*.28+Q(g/38.)*.10;sh*=1.-min(1.,cloud*3.2)*smoothstep(.53,.62,q);}
sh=mix(sh,floor(sh*4.+.5)/4.,.6);if(K>5.5&&K<5.9)sh=.55+sh*.2;float s0=dl*sh;
vec3 L=mix(gndC,skyC,nn.z*.5+.5)*(leaf?.92:1.)+sunC*max(0.,s0);
if(leaf)L+=sunC*sh*.22*max(0.,dot(normalize(vec3(sunD.xy,0.)),vec3(0.,-1.,0.)));
vec3 V=vec3(0.,k.y,k.x),R=reflect(-V,nn),sp=vec3(0.);
for(int i=0;i<ln;i++){vec3 q=lp[i].xyz-P;float D=length(q*vec3(1.,1.,.9)),r=lp[i].w;if(D<r){float at=1.-D/r;at*=at;vec3 l=q/max(D,1.);float nl=card>.5?.8:max(0.,dot(nn,l))*.8+.2;at*=nl;at=mix(at,floor(at*12.+.5+by*.45)/12.,.5);L+=lc[i].rgb*at*lc[i].w;if(spec>0.&&lc[i].w>1.6)sp+=lc[i].rgb*lc[i].w*pow(max(0.,dot(R,l)),44.)*(1.-D/r)*.5;}}
if(lava)L=vec3(1.55);vec3 b=pow(c.rgb,vec3(2.2))*(leaf?Y:1.);vec3 q=b*mix(L,vec3(1.),flat1)*dim;
if(spec>0.){vec2 gc=vec2(floor((P.x+floor(P.y/2.)*5.)/11.),floor(P.y/2.));/* a lamp on water lies in short strokes, never in one pale patch */sp*=.3+.7*step(.42,fract(sin(dot(gc,vec2(12.9898,78.233))+floor(now*1.5)*.7)*43758.5453));sp=floor(min(sp,vec3(.5,.35,.2))*7.+.5+by*.45)/7.;float fr=(.10+.22*(1.-nn.z*.9))*spec;q=mix(q,skyC*vec3(.75,.9,1.05)*.8,fr);q+=sp+sunC*pow(max(0.,dot(R,sunD)),60.)*sh*1.1;}
if(A>249.&&A<253.&&K<.5){float id=H(floor(W.xz/18.)+floor(W.y/30.));if(b.r>b.b)q=mix(q,vec3(dot(b,vec3(.33)))*vec3(.5,.72,.95)*L,.62*(1.-night));q=mix(q,b*vec3(1.9,1.12,.5)*1.5+vec3(.55,.27,.06),night*(id>.22?1.:.12));q+=skyC*.05;}
if(A>244.&&A<249.&&K<.5||A>244.&&A<249.&&leaf){float l=dot(b,vec3(.33));q=mix(mix(vec3(l),b,.35)*(L*.72+skyC*.5),b*vec3(3.9,3.4,2.7),min(1.,night*1.3));}
/* a window seen from inside: the sky in it, bright by day, dark by night */if(A>253.&&A<254.6&&K<.5)q=mix(b*vec3(1.5,1.45,1.35),b*vec3(.05,.085,.2)+vec3(.002,.004,.014),night);
if(any(isnan(q))||any(isinf(q)))q=b*.4;/* one broken pixel would be smeared into a pale patch by the glow */if(who>.5)q=min(q,b*1.12+.015);/* a face never burns out in the sun or under a lamp */q=mix(q,tint.rgb,tint.a);q=mix(q,haze.rgb,clamp((F-1.16)*.62,0.,haze.a));o=vec4(q,cut>.5?a:a*al);if(cut>.5&&al<1.)o.a=al;if(part>1.5)o.a*=mix(1.,${SEE_K},hf);}`;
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
precision highp float;in vec2 v;out vec4 o;uniform sampler2D m;uniform float th;void main(){vec2 p=1./vec2(textureSize(m,0));vec3 c=vec3(0.);for(int i=0;i<4;i++)c+=min(vec3(12.),texture(m,v+vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.)*p).rgb);c*=.25;if(th>0.){float l=max(c.r,max(c.g,c.b));c*=max(0.,l-th)/max(l,.001);}o=vec4(c,1.);}`;
const UP = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D m;uniform float th;void main(){vec2 p=1./vec2(textureSize(m,0));vec3 c=texture(m,v).rgb*4.;for(int i=0;i<4;i++){vec2 d=vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.);c+=texture(m,v+d*p).rgb;c+=texture(m,v+vec2(d.x*float(i>>1),d.y*float(1-(i>>1)))*p).rgb*2.;}o=vec4(c/16.*th,1.);}`;
const BLUR = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D m;uniform vec2 dir;void main(){vec3 c=vec3(0.);float w=0.;for(int i=-6;i<=6;i++){float g=exp(-float(i*i)/16.);c+=min(vec3(6.),texture(m,v+dir*float(i)).rgb)*g;w+=g;}o=vec4(c/w,1.);}`;
const COMP = `#version 300 es
precision highp float;in vec2 v;out vec4 o;${POS}uniform sampler2D m,ao,vol,bl,df;uniform float focus,soft,glow;uniform vec3 sunC,skyC,lift;uniform vec4 grade;
void main(){float d=dist(v),e=abs(d-focus),co=smoothstep(.5,1.35,e/soft)*.8;vec3 c=texture(m,v).rgb,b=texture(df,v).rgb;float x=texture(ao,v).r;c*=mix(1.,x,.62);b*=mix(1.,x,.5);c=mix(c,b,co);
vec2 q=vec2(0.),px=1./vec2(textureSize(vol,0));for(int i=0;i<9;i++)q+=texture(vol,v+vec2(float(i%3)-1.,float(i/3)-1.)*px*1.2).rg;q/=9.;c+=sunC*q.x+skyC*q.y*.35;
c+=texture(bl,v).rgb*glow;c*=grade.x;c=c/(1.+max(vec3(0.),c-.72)*.62);c=pow(max(c,0.),vec3(1./2.2));float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,grade.y);c=mix(c,c*c*(3.-2.*c),grade.z);c+=lift*(1.-l)*(1.-l);
vec2 g=v*2.-1.;c*=1.-grade.w*smoothstep(.55,1.7,dot(g,g));o=vec4(c+(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.,1.);}`;

type Prog = { p: WebGLProgram; l: Record<string, WebGLUniformLocation | null> };
type Buf = { f: WebGLFramebuffer; t: WebGLTexture; w: number; h: number };
const ATT = ['a', 't', 'n', 'h', 'i'];
export class SceneHd extends Scene3 {
  sky: HdSky | null = null;
  /** how much is done a frame: 2 = all of it, 1 = smaller shadows and less smoothing, 0 = no shafts, corners' shade or blur (Town.tsx lowers it by itself on a slow machine) */
  quality = 2;
  private pr: Record<'main' | 'shadow' | 'ao' | 'vol' | 'down' | 'up' | 'blur' | 'comp', Prog>;
  private vaoH: WebGLVertexArrayObject; private vaoM: WebGLVertexArrayObject; private vaoQ: WebGLVertexArrayObject; private bufH: WebGLBuffer; private bufQ: WebGLBuffer; private bufN: WebGLBuffer;
  private sm: { f: WebGLFramebuffer; t: WebGLTexture; n: number }; private float: boolean; private fmt: number;
  private msF: WebGLFramebuffer; private msC: WebGLRenderbuffer; private msD: WebGLRenderbuffer; private col!: Buf; private dep: WebGLTexture; private b: Record<string, Buf> = {}; private size = ''; private empty: WebGLVertexArrayObject;

  constructor(cv: HTMLCanvasElement) {
    super(cv);
    const gl = this.gl;
    this.float = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear');
    this.fmt = this.float ? gl.RGBA16F : gl.RGBA8;
    const mk = (v: string, f: string): Prog => { const p = gl.createProgram()!; for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) { const o = gl.createShader(t)!; gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error('hd shader: ' + gl.getShaderInfoLog(o)); gl.attachShader(p, o); } ATT.forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('hd link: ' + gl.getProgramInfoLog(p)); const l: Prog['l'] = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number; for (let i = 0; i < n; i++) { const q = gl.getActiveUniform(p, i)!.name.replace('[0]', ''); l[q] = gl.getUniformLocation(p, q); } return { p, l }; };
    this.pr = { main: mk(VS, FS), shadow: mk(SVS, SFS), ao: mk(QV, AO), vol: mk(QV, VOL), down: mk(QV, DOWN), up: mk(QV, UP), blur: mk(QV, BLUR), comp: mk(QV, COMP) };
    this.bufH = gl.createBuffer()!; this.bufQ = gl.createBuffer()!; this.bufN = gl.createBuffer()!; this.empty = gl.createVertexArray()!;
    this.vaoH = this.arr(this.bufH, false); this.vaoM = this.arr(this.bufH, true); this.vaoQ = this.arr(this.bufQ, false);
    gl.vertexAttrib4f(4, 0, 0, 0, 0);
    const n = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE) as number), t = gl.createTexture()!, f = gl.createFramebuffer()!;
    gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, n, n, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]] as const) gl.texParameteri(gl.TEXTURE_2D, a, b);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.sm = { f, t, n };
    this.msF = gl.createFramebuffer()!; this.msC = gl.createRenderbuffer()!; this.msD = gl.createRenderbuffer()!; this.dep = gl.createTexture()!;
  }
  private arr(b: WebGLBuffer, inst: boolean) { const gl = this.gl, v = gl.createVertexArray()!; gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); ([[3, 0], [2, 12], [3, 20], [3, 32]] as const).forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, STRIDE, o); }); if (inst) { gl.bindBuffer(gl.ARRAY_BUFFER, this.bufN); gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 16, 0); gl.vertexAttribDivisor(4, 1); } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.bufI); return v; }
  private buf(w: number, h: number, old?: Buf): Buf {
    const gl = this.gl, t = old?.t ?? gl.createTexture()!, f = old?.f ?? gl.createFramebuffer()!;
    w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
    gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, this.fmt, w, h, 0, gl.RGBA, this.float ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
    for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, a, b);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { f, t, w, h };
  }
  private fit(w: number, h: number) {
    if (this.size === `${w}x${h}|${this.quality}`) return;
    this.size = `${w}x${h}|${this.quality}`; const gl = this.gl, n = Math.min([1536, 2048, 4096][this.quality]!, gl.getParameter(gl.MAX_TEXTURE_SIZE) as number), s = Math.min(this.quality > 1 ? 4 : 2, gl.getParameter(gl.MAX_SAMPLES) as number);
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
    this.cur = s; this.camZ = null; this.door = null;
    gl.bindTexture(gl.TEXTURE_2D, this.texS); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s.img);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bufH); gl.bufferData(gl.ARRAY_BUFFER, d.buf, gl.STATIC_DRAW);
    this.room(d.hd.n);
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
  override begin(...a: Parameters<Scene3['begin']>) { super.begin(...a); this.sown.clear(); }
  private cropsHd(f: CropFile) {
    if (this.cropGl?.of !== f) { const gl = this.gl, q = gl.createBuffer()!, tex = this.tex(); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, f.img); const vao = this.arr(q, true); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, f.buf, gl.STATIC_DRAW); this.room(f.head.n); this.cropGl = { vao, tex, of: f }; }
    return this.cropGl!;
  }
  protected override reach = 90;   // (their shadows fall into the picture from beside it)
  override end(o: { ghost: boolean; water: boolean; cloud?: number; me?: { x: number; y: number } }) {
    const d = this.cur as HdData | null;
    if (!d?.hd || !this.sky) { super.end(o); return; }
    this.render(d, o, null);
  }
  private render(d: HdData, o: { ghost: boolean; water: boolean; cloud?: number; me?: { x: number; y: number } }, plain: HTMLCanvasElement | null) {
    const gl = this.gl, h = d.hd, sky = this.sky!, W = this.canvas.width, Hh = this.canvas.height, S = Math.sin(TILT), C = Math.cos(TILT), now = o.water ? performance.now() / 1000 % 4000 + 1 : 0;
    this.fit(W, Hh);
    // ---- the moving things
    const v: number[] = [], put = (P: number[][], U: number[], n: number[], k: number, f = [0, 0]) => { for (let i = 0; i < 4; i++) v.push(P[i]![0]!, P[i]![1]!, P[i]![2]!, U[i * 2]!, U[i * 2 + 1]!, n[0]!, n[1]!, n[2]!, k, f[0]!, f[1]!); }, count = () => v.length / 44, uv = (a: number, b: number, w: number, hh: number) => [a, b, a + w, b, a + w, b + hh, a, b + hh], UPN = [0, 0, 1], head = d.head;
    if (this.groundUsed) {
      const b = this.gbox, i = (x: number, y: number) => { const a = Math.max(0, Math.min(head.gw - 1, x / T - head.gx)), c = Math.max(0, Math.min(head.gh - 1, y / T - head.gy)); return (c * head.gw + a) * 2; };
      for (let y = b.y; y < b.y + b.h; y += T) for (let x = b.x, x0 = x; x < b.x + b.w; x += T) { const p = i(x, y), q = i(x + T, y); if (x + T < b.x + b.w && d.z[p] === d.z[q] && d.z[p + 1] === d.z[q + 1]) continue; const a = d.z[p]! / 8 + 0.3, c = d.z[p + 1]! / 8 + 0.3, x1 = x + T; put([[x0, y, a], [x1, y, a], [x1, y + T, c], [x0, y + T, c]], uv(x0 - b.x, y - b.y, x1 - x0, T), UPN, 0); x0 = x1; }
    }
    const nG = count(), bl = this.cell(24, 12);
    if (bl) { const g = this.sg; g.fillStyle = 'rgba(10,16,30,.30)'; for (let y = 0; y < 8; y++) { const w = Math.round(10 * Math.sqrt(1 - ((y - 3.5) / 4) ** 2)); g.fillRect(bl.sx + 10 - w, bl.sy + y, w * 2, 1); } for (const [x, y, rx0, ry0] of this.blobs) { const rx = rx0! * 0.8, ry = ry0! * 0.8, z0 = this.zAt(x!, y! - ry) + 0.4, z1 = this.zAt(x!, y! + ry) + 0.4; put([[x! - rx, y! - ry, z0], [x! + rx, y! - ry, z0], [x! + rx, y! + ry, z1], [x! - rx, y! + ry, z1]], uv(bl.sx, bl.sy, 20, 8), UPN, 0); } }
    const nB = count() - nG, card = (q: Stand) => { const { sx, sy, w, h: hh } = q.c, k = q.k ?? 1, b0 = q.z + q.up * k, x0 = q.x + w * (1 - k) / 2, x1 = x0 + w * k; put([[x0, q.y, b0 + hh * k], [x1, q.y, b0 + hh * k], [x1, q.y, b0], [x0, q.y, b0]], uv(sx, sy, w, hh), [0, 0.6, 0.8], 1, [q.x + w / 2, q.z]); };
    const mine = this.stands.filter(q => q.me && !q.add), rest = this.stands.filter(q => !q.me && !q.add), add = this.stands.filter(q => q.add);
    mine.forEach(card); rest.forEach(card); add.forEach(card);
    const nS = count() + 1, chest = mine[0] ? this.chest(mine[0]) : null; let nD = 0;
    if (chest) put(chest.P, chest.U, [0, 0.6, 0.8], 1, chest.f); else put([[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]], uv(0, 0, 0, 0), UPN, 1);
    if (this.door) { const { d: q, k } = this.door, y = q.Y + 0.35, leaf = (x: number, w: number, u: number, uw: number) => { if (w > 0.4) { put([[x, y + 0.2, q.Z + q.h], [x + w, y + 0.2, q.Z + q.h], [x + w, y + 0.2, q.Z], [x, y + 0.2, q.Z]], uv(q.u + u, q.v, uw, q.h), [0, 1, 0], 0); nD++; } }; put([[q.X, y, q.Z + q.h], [q.X + q.w, y, q.Z + q.h], [q.X + q.w, y, q.Z], [q.X, y, q.Z]], uv(q.u, q.v, q.w, q.h), [0, 1, 0], 0); if (q.two) { const m = q.w / 2, w = m * (1 - k * 0.86); leaf(q.X, w, m - w, w); leaf(q.X + q.w - w, w, m, w); } else leaf(q.X, q.w * (1 - k * 0.78), 0, q.w); }
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.bindTexture(gl.TEXTURE_2D, this.texD); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.sheet);
    if (this.groundUsed) { gl.bindTexture(gl.TEXTURE_2D, this.texG); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.groundCv); }
    gl.bindVertexArray(this.vaoQ); gl.bindBuffer(gl.ARRAY_BUFFER, this.bufQ); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.DYNAMIC_DRAW); this.room(Math.max(this.quadsI, count()));
    // ---- which models stand near enough to be seen or to throw a shadow into the picture
    const bx = this.gbox, seenN: { m: HdHead['models'][number]; from: number; n: number }[] = [], I: number[] = [];
    for (const m of h.models) { const from = I.length / 4; for (const q of m.at) if (q[0] > bx.x - 90 && q[0] < bx.x + bx.w + 90 && q[1] > bx.y - 50 && q[1] < bx.y + bx.h + 130) I.push(...q); const n = I.length / 4 - from; if (n) seenN.push({ m, from, n }); }
    const field: { from: number; n: number; at: number; c: number; soil: boolean }[] = []; if (this.sown.size && crops) for (const [name, l] of this.sown) { const [at, n] = crops.head.at[name] ?? [0, 0]; if (!n) continue; field.push({ from: at, n, at: I.length / 4, c: l.length / 4, soil: name.startsWith('soil_') }); for (const v of l) I.push(v); }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bufN); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(I), gl.DYNAMIC_DRAW);
    const models = (tall: number | null) => { gl.bindVertexArray(this.vaoM); gl.bindBuffer(gl.ARRAY_BUFFER, this.bufN); for (const q of seenN) { if (tall !== null && q.m.tall !== tall) continue; gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 16, q.from * 16); gl.drawElementsInstanced(gl.TRIANGLES, q.m.n * 6, gl.UNSIGNED_INT, q.m.from * 24, q.n); } };
    const plants = (l: Prog['l'], soil: boolean) => { if (!field.length) return; const c = this.cropsHd(crops!); gl.bindTexture(gl.TEXTURE_2D, c.tex); gl.uniform2f(l.z!, crops!.head.aw, crops!.head.ah); gl.bindVertexArray(c.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.bufN); for (const q of field) if (soil || !q.soil) { gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 16, q.at * 16); gl.drawElementsInstanced(gl.TRIANGLES, q.n * 6, gl.UNSIGNED_INT, q.from * 24, q.c); } };
    // ---- the buildings put down this frame
    const homes = this.placed.filter(p => (p.d as HdData).hd), houses = (l: Prog['l']) => { if (!homes.length) return; for (const p of homes) { const b = this.builtHd(p.d as HdData); gl.bindTexture(gl.TEXTURE_2D, b.tex); gl.uniform2f(l.z!, p.d.head.aw, p.d.head.ah); gl.uniform3f(l.off!, p.x, p.y, p.z); gl.uniform1f(l.mir!, p.flip ? (p.d.head.lot?.[0] ?? 1) * T : 0); gl.bindVertexArray(b.vao); this.tri(p.d.head.n, 0); } gl.uniform3f(l.off!, 0, 0, 0); gl.uniform1f(l.mir!, 0); };
    const own = (tall: number | null) => { gl.bindVertexArray(this.vaoH); for (const g of h.groups) if ((tall === null || g.tall === tall) && g.n) this.tri(g.n, g.from); };
    // ---- shadows: the sun's own view, its middle on what we look at
    const L = sky.dir, r1 = norm([-L[1], L[0], 0]), u1 = [L[1] * r1[2]! - L[2] * r1[1]!, L[2] * r1[0]! - L[0] * r1[2]!, L[0] * r1[1]! - L[1] * r1[0]!], dot = (a: number[], b: number[]) => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
    const box = [bx.x - 8, bx.x + bx.w + 8].flatMap(x => [bx.y - 8, bx.y + bx.h + 24].flatMap(y => [-20, 60].map(z => [x, y, z]))), rs = box.map(q => dot(q, r1)), us = box.map(q => dot(q, u1)), ls = box.map(q => dot(q, L));
    const hx = Math.ceil((Math.max(...rs) - Math.min(...rs)) / 32) * 16 + 8, hy = Math.ceil((Math.max(...us) - Math.min(...us)) / 32) * 16 + 8, st = [hx * 2 / this.sm.n, hy * 2 / this.sm.n], cx = Math.round((Math.max(...rs) + Math.min(...rs)) / 2 / st[0]!) * st[0]!, cy = Math.round((Math.max(...us) + Math.min(...us)) / 2 / st[1]!) * st[1]!, l0 = Math.min(...ls) - 40, l1 = Math.max(...ls) + 260, ld = l1 - l0;
    const lm = new Float32Array([r1[0]! / hx, u1[0]! / hy, -2 * L[0] / ld, 0, r1[1]! / hx, u1[1]! / hy, -2 * L[1] / ld, 0, r1[2]! / hx, u1[2]! / hy, -2 * L[2] / ld, 0, -cx / hx, -cy / hy, (l1 + l0) / ld, 1]);
    const { shadow, main } = this.pr;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sm.f); gl.viewport(0, 0, this.sm.n, this.sm.n); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
    gl.activeTexture(gl.TEXTURE0); gl.useProgram(shadow.p); gl.uniformMatrix4fv(shadow.l.lm!, false, lm); gl.uniform1f(shadow.l.now!, now); gl.uniform4f(shadow.l.me!, o.me?.x ?? 0, o.me?.y ?? 0, o.me ? 1 : 0, 0);
    houses(shadow.l); plants(shadow.l, false); gl.bindTexture(gl.TEXTURE_2D, this.texS); gl.uniform2f(shadow.l.z!, h.aw, h.ah); own(null); models(null);
    gl.bindTexture(gl.TEXTURE_2D, this.texD); gl.uniform2f(shadow.l.z!, SHEET, this.sheet.height); gl.bindVertexArray(this.vaoQ); this.tri(mine.length + rest.length, nG + nB);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    // ---- the world
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.msF); gl.viewport(0, 0, W, Hh); const open = h.haze && h.sky.every((v, i) => v === h.haze![i]) ? 0.8 : 0.12 /* a place in the clouds (its sky is its haze): beyond the edge there is only more of them */; gl.clearColor(sky.fog[0] * open, sky.fog[1] * open, sky.fog[2] * open, 1); /* what a hair's gap between two faces shows: a dark crease, never a pale line */ gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(main.p); const U = main.l;
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.sm.t); gl.uniform1i(U.sm!, 1); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(U.m!, 0);
    gl.uniformMatrix4fv(U.lm!, false, lm); gl.uniform1f(U.now!, now); gl.uniform4f(U.me!, o.me?.x ?? 0, o.me?.y ?? 0, o.me ? 1 : 0, 0); gl.uniform3f(U.c!, this.cam.x, this.cam.y, this.cam.z); gl.uniform4f(U.k!, S, C, this.dist, this.focal); gl.uniform2f(U.s!, this.cw / 2, this.ch / 2);
    gl.uniform1f(U.cloud!, o.water ? o.cloud ?? 0 : 0); gl.uniform1f(U.night!, sky.night); gl.uniform4f(U.haze!, sky.fog[0], sky.fog[1], sky.fog[2], plain ? 0 : sky.haze); gl.uniform3f(U.sunD!, ...L); gl.uniform3f(U.sunC!, ...sky.sun); gl.uniform3f(U.skyC!, ...sky.sky); gl.uniform3f(U.gndC!, ...sky.gnd); gl.uniform1f(U.dim!, 1); gl.uniform1f(U.flat1!, 0);
    // the lamps nearest to the middle of the view (their last number: 1 = warm, 0 = cool, 2 = the day falling in at a window)
    const lamps = sky.lamp > 0 ? this.lights.filter(q => q[0]! > bx.x - 90 && q[0]! < bx.x + bx.w + 90 && q[1]! > bx.y - 90 && q[1]! < bx.y + bx.h + 90).map(q => [Math.hypot(q[0]! - this.cam.x, q[1]! - this.cam.y), q] as const).sort((a, b) => a[0] - b[0]).slice(0, MAXL - 1).map(q => q[1]) : [], lp = new Float32Array(MAXL * 4), lc = new Float32Array(MAXL * 4);
    // after dark a little light goes with you: nobody sinks into the wood
    if (sky.night > 0 && o.me && !plain) { const [r, a] = sky.me ?? [30, 0.2]; if (r) lamps.push([o.me.x, o.me.y, this.zAt(o.me.x, o.me.y) + 26, r, a * Math.min(1, sky.night / Math.max(0.01, sky.lamp)), 1]); }
    lamps.forEach(([x, y, z, r, a, warm], i) => { const fl = o.water ? 0.94 + 0.06 * Math.sin(now * 7 + x! * 3.1) * Math.sin(now * 3.3 + y!) : 1; lp.set([x!, y! + 2, z! + 1, r! * 2.5], i * 4); lc.set([...(warm === 2 ? DAYLIGHT : warm ? [1, 0.56, 0.2] : [0.36, 0.66, 1]), a! * 5.2 * (warm === 2 ? 1 - sky.night : sky.lamp * (sky.glow ?? 1) * fl)], i * 4); });
    gl.uniform1i(U.ln!, lamps.length); if (U.lp) gl.uniform4fv(U.lp, lp); if (U.lc) gl.uniform4fv(U.lc, lc);
    const solid = () => { gl.uniform1f(U.cut!, 1); gl.uniform1f(U.al!, 1); gl.uniform4f(U.tint!, 0, 0, 0, 0); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); }, veil = (add1 = false) => { gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, add1 ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.uniform1f(U.cut!, 0); };
    const stat = () => { gl.bindTexture(gl.TEXTURE_2D, this.texS); gl.uniform2f(U.z!, h.aw, h.ah); }, dyn = () => { gl.bindTexture(gl.TEXTURE_2D, this.texD); gl.uniform2f(U.z!, SHEET, this.sheet.height); gl.bindVertexArray(this.vaoQ); };
    const see = plain ? null : this.seeing(o.ghost, mine[0]), part = (n: number) => gl.uniform1f(U.part!, n), all = () => { houses(U); plants(U, true); stat(); own(null); models(null); };
    if (see) { gl.uniform4f(U.see!, ...see.see); gl.uniform3f(U.seeR!, ...see.r); part(1); } else part(0);
    solid(); all(); part(0);
    if (this.door) { gl.bindVertexArray(this.vaoQ); gl.uniform1f(U.dim!, 0.06); this.tri(1, nS); gl.uniform1f(U.dim!, 1); this.tri(nD, nS + 1); }
    if (nG) { gl.bindTexture(gl.TEXTURE_2D, this.texG); gl.uniform2f(U.z!, this.groundCv.width, this.groundCv.height); gl.bindVertexArray(this.vaoQ); veil(); this.tri(nG, 0); }
    const lit = () => { gl.uniform1f(U.dim!, 1 + 0.12 * sky.night); gl.uniform1f(U.who!, 1); }, unlit = () => { gl.uniform1f(U.dim!, 1); gl.uniform1f(U.who!, 0); };
    unlit();
    dyn(); veil(); this.tri(nB, nG); solid(); lit(); this.tri(mine.length, nG + nB); if (see) this.tri(rest.length, nG + nB + mine.length); /* whoever else stands behind it, too */ unlit();
    // what hides you: its depth first (only its nearest face is seen), then itself, half there
    if (see) { part(2); this.scissor(see); gl.colorMask(false, false, false, false); all(); gl.colorMask(true, true, true, true); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); all(); gl.disable(gl.SCISSOR_TEST); part(0); }
    dyn(); solid(); if (chest && !plain) this.askHidden(nS - 1);
    lit(); this.tri(rest.length, nG + nB + mine.length);
    solid(); unlit();
    if (add.length) { dyn(); veil(true); gl.uniform1f(U.al!, 1); gl.uniform1f(U.flat1!, 1); this.tri(add.length, nG + nB + mine.length + rest.length); gl.uniform1f(U.flat1!, 0); }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.msF); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.col.f); gl.blitFramebuffer(0, 0, W, Hh, 0, 0, W, Hh, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.blitFramebuffer(0, 0, W, Hh, 0, 0, W, Hh, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    // ---- after the world
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.empty); const B = this.b;
    const pass = (p: Prog, to: Buf | null, tex: Record<string, WebGLTexture>, set?: (l: Prog['l']) => void) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to?.f ?? null); gl.viewport(0, 0, to?.w ?? W, to?.h ?? Hh); gl.useProgram(p.p); Object.entries(tex).forEach(([n, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); if (p.l[n]) gl.uniform1i(p.l[n]!, i); }); if (p.l.c) gl.uniform3f(p.l.c, this.cam.x, this.cam.y, this.cam.z); if (p.l.k) gl.uniform4f(p.l.k, S, C, this.dist, this.focal); if (p.l.s) gl.uniform2f(p.l.s, this.cw / 2, this.ch / 2); set?.(p.l); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    const P = this.pr;
    const low = this.quality < 1, fill = (b: Buf, v: number) => { gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); gl.clearColor(v, v, v, 1); gl.clear(gl.COLOR_BUFFER_BIT); };
    if (low) { fill(B.ao!, 1); fill(B.vol!, 0); } else { pass(P.ao, B.h1!, { dt: this.dep }); pass(P.blur, B.h2!, { m: B.h1!.t }, l => gl.uniform2f(l.dir!, 0.7 / B.h1!.w, 0)); pass(P.blur, B.ao!, { m: B.h2!.t }, l => gl.uniform2f(l.dir!, 0, 0.7 / B.h1!.h)); }
    if (!low) pass(P.vol, B.vol!, { dt: this.dep, sm: this.sm.t }, l => { gl.uniformMatrix4fv(l.lm!, false, lm); gl.uniform1f(l.dens!, plain ? 0 : sky.shaft * 0.35); gl.uniform1f(l.now!, now); });
    pass(P.down, B.m0!, { m: this.col.t }, l => gl.uniform1f(l.th!, 0.95)); for (let i = 1; i < 6; i++) pass(P.down, B['m' + i]!, { m: B['m' + (i - 1)]!.t }, l => gl.uniform1f(l.th!, 0));
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = 5; i > 0; i--) pass(P.up, B['m' + (i - 1)]!, { m: B['m' + i]!.t }, l => gl.uniform1f(l.th!, 0.86)); gl.disable(gl.BLEND);
    if (!low) { pass(P.down, B.h2!, { m: this.col.t }, l => gl.uniform1f(l.th!, 0)); const px = Math.max(1, this.canvas.height / 800); pass(P.blur, B.h1!, { m: B.h2!.t }, l => gl.uniform2f(l.dir!, 0.8 * px / B.h1!.w, 0)); pass(P.blur, B.h2!, { m: B.h1!.t }, l => gl.uniform2f(l.dir!, 0, 0.8 * px / B.h1!.h)); }
    pass(P.comp, null, { m: this.col.t, dt: this.dep, ao: B.ao!.t, vol: B.vol!.t, bl: B.m0!.t, df: B.h2!.t }, l => { gl.uniform1f(l.focus!, this.dist); gl.uniform1f(l.soft!, plain || low ? 1e9 : (this.ch / 2 / this.zoom) / Math.tan(TILT) * 1.25); gl.uniform1f(l.glow!, sky.bloom); gl.uniform3f(l.sunC!, ...sky.sun); gl.uniform3f(l.skyC!, ...sky.sky); gl.uniform3f(l.lift!, ...sky.lift); gl.uniform4f(l.grade!, sky.expo, sky.sat, 0.24, plain ? 0 : 0.26); });
    gl.activeTexture(gl.TEXTURE0); gl.enable(gl.DEPTH_TEST);
    if (plain) plain.getContext('2d')!.drawImage(this.canvas, 0, 0);
  }
  override overview(b: [number, number, number, number], w: number, h: number, built: { d: SceneData; x: number; y: number }[] = []): HTMLCanvasElement {
    const d = this.cur as HdData | null;
    if (!d?.hd || !this.sky) return super.overview(b, w, h, built);
    const keep = { cam: { ...this.cam }, d: this.dist, f: this.focal, z: this.zoom, cw: this.cw, ch: this.ch, g: this.gbox }, cv = document.createElement('canvas'), sc = w / (b[2] - b[0]);
    cv.width = w; cv.height = h; this.canvas.width = w; this.canvas.height = h; this.cw = w; this.ch = h; this.zoom = sc; this.dist = 3000; this.focal = 3000 * sc; this.cam = { x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2, z: 0 }; this.gbox = { x: b[0], y: b[1], w: b[2] - b[0], h: b[3] - b[1] };
    const was = this.placed; this.placed = built.filter(p => (p.d as HdData).hd).map(p => ({ ...p, z: this.zAt(p.x + 8, p.y - 4) }));
    this.stands.length = 0; this.blobs.length = 0; this.sown.clear(); this.groundUsed = false;
    this.render(d, { ghost: false, water: false }, cv); this.placed = was;
    this.cam = keep.cam; this.dist = keep.d; this.focal = keep.f; this.zoom = keep.z; this.cw = keep.cw; this.ch = keep.ch; this.gbox = keep.g;
    return cv;
  }
}
const norm = (v: number[]) => { const l = Math.hypot(...v) || 1; return v.map(c => c / l); };
