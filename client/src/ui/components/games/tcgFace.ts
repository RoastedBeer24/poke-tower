// 포켓몬 카드 배틀: a card's face, drawn on a canvas in a frame of our own: the game's own Pokemon sprite, item icon (public/tcg) or portrait, the type symbols of tools/typesymbols.py, and the words of game/games/tcg/cards.ts. Used for the cards in the windows and for the sheet of the 3D table.
import { atlasStill } from '../Atlas';
import { monAtlas, monStatic } from '../../assets';
import { ABILITIES, abilityName, cardName, fxParts, KIND_KO, moveName, poke, POINTS, spOf, tmOf, trainer, TYPE_COLOR, typeKo, type Atk, type Ty } from '../../../game/games/tcg/cards';

export const FW = 300, FH = 420;
const ORDER = ['Normal', 'Fighting', 'Flying', 'Poison', 'Ground', 'Rock', 'Bug', 'Ghost', 'Steel', 'Fire', 'Water', 'Grass', 'Electric', 'Psychic', 'Ice', 'Dragon', 'Dark', 'Fairy'];
const FONT = 'Galmuri11, "Pretendard", system-ui, sans-serif';
type Pic = HTMLCanvasElement | HTMLImageElement;
const pics = new Map<string, Promise<Pic | null>>(), ready = new Map<string, Pic>();
const img = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = no; i.src = src; });
const first = async (l: string[]): Promise<Pic | null> => { for (const s of l) try { return await img(s); } catch { /* next */ } return null; };
function fetchPic(key: string, get: () => Promise<Pic | null>) { let p = pics.get(key); if (!p) { p = get().then(x => { if (x) ready.set(key, x); else pics.delete(key); return x; }, () => { pics.delete(key); return null; }); pics.set(key, p); } return p; }
/** `look` = the species it looks like now (a Mega, a Gigantamax) */
const picKey = (id: string, shiny?: boolean, look?: string) => (trainer(id) || tmOf(id) ? id : (look ?? spOf(id)) + (shiny ? '*' : ''));
/** without the empty edge round it */
function trimmed(c: Pic | null): Pic | null { if (!c || !c.width) return c; try { const w = c.width, h = c.height, k = document.createElement('canvas'); k.width = w; k.height = h; const g = k.getContext('2d', { willReadFrequently: true })!; g.drawImage(c, 0, 0); const d = g.getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = 0, y1 = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3]! > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } if (x1 < x0) return c; const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1; o.getContext('2d')!.drawImage(k, -x0, -y0); return o; } catch { return c; } }
/** Fetch what the face shows (and the symbols). */
export function facePics(id: string, shiny?: boolean, look?: string): Promise<unknown> {
  const t = trainer(id), m = tmOf(id), base = import.meta.env.BASE_URL, sp = look ?? spOf(id);
  return Promise.all([fetchPic('sym', () => first([`${base}maze/types.png`])), document.fonts?.load(`700 20px Galmuri11`).catch(() => undefined), fetchPic(picKey(id, shiny, look), () => (m ? first([`${base}tcg/tm-${m.a.t.toLowerCase()}.png`]) : t ? first([t.k === 'sup' ? `${base}portraits/npc/${t.pic}.png` : `${base}tcg/${t.pic}.png`]) : atlasStill(monAtlas(sp, { shiny }))
    .then(c => c ?? first([monStatic(sp)])).then(trimmed)))]);
}
/** the picture itself, once `facePics` has it */
export const picOf = (id: string, shiny?: boolean, look?: string) => ready.get(picKey(id, shiny, look));
export const faceReady = (id: string, shiny?: boolean, look?: string) => ready.has('sym') && ready.has(picKey(id, shiny, look));

/** a type's disc with its symbol */
export function disc(g: CanvasRenderingContext2D, t: Ty, x: number, y: number, r: number) {
  const [c, l] = TYPE_COLOR[t]; g.save(); g.fillStyle = c; g.strokeStyle = '#1b1a28'; g.lineWidth = Math.max(1, r * 0.13); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); g.fillStyle = l; g.globalAlpha = 0.35; g.beginPath(); g.ellipse(x - r * 0.2, y - r * 0.42, r * 0.5, r * 0.28, -0.5, 0, 7); g.fill(); g.restore();
  const s = ready.get('sym'); if (s) { const k = r * 1.5; g.save(); g.imageSmoothingEnabled = true; g.drawImage(s, ORDER.indexOf(t) * 40, 0, 40, 40, x - k / 2, y - k / 2, k, k); g.restore(); }
}
/** one PP: a small cut stone */
export function gem(g: CanvasRenderingContext2D, x: number, y: number, r: number, on = true) { g.save(); const p = (k: number) => { g.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 - Math.PI / 2; g.lineTo(x + Math.cos(a) * r * k, y + Math.sin(a) * r * k); } g.closePath(); }; p(1); g.fillStyle = on ? '#2b6f8f' : '#0000'; g.strokeStyle = on ? '#143a4e' : '#8a94a0'; g.lineWidth = Math.max(1, r * 0.16); g.fill(); g.stroke(); if (on) { p(0.58); g.fillStyle = '#8fe0ee'; g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x - r * 0.18, y - r * 0.24, r * 0.17, 0, 7); g.fill(); } g.restore(); }
const fit = (g: CanvasRenderingContext2D, s: string, w: number, size: number, bold = true) => { let n = size; do { g.font = `${bold ? 700 : 400} ${n}px ${FONT}`; n--; } while (n > 8 && g.measureText(s).width > w); };
function lines(g: CanvasRenderingContext2D, s: string, w: number): string[] { const out: string[] = []; let l = ''; for (const word of s.split(' ')) { const n = l ? `${l} ${word}` : word; if (g.measureText(n).width <= w || !l) l = n; else { out.push(l); l = word; } } if (l) out.push(l); return out; }
const RIM: Record<number, [string, string, string]> = { 1: ['#d9d3c4', '#b9b2a0', '#efeadd'], 2: ['#b9cbd8', '#7f98ab', '#eaf3f8'], 3: ['#e6c25a', '#a87a1c', '#fff0b0'], 4: ['#c9a6e8', '#5fb4c9', '#fff3d6'] };

const wrapped = (g: CanvasRenderingContext2D, s: string, x: number, y: number, w: number, h: number, big: number, small: number, color: string) => { let size = big, l: string[] = []; for (; size >= small; size -= 0.5) { g.font = `400 ${size}px ${FONT}`; l = lines(g, s, w); if (l.length * (size + 2.5) <= h) break; } g.fillStyle = color; const most = Math.max(1, Math.floor(h / (size + 2.5))); if (l.length > most) { l = l.slice(0, most); l[most - 1] = l[most - 1]!.slice(0, -1) + '…'; } l.forEach((t, i) => g.fillText(t, x, y + i * (size + 2.5))); return l.length * (size + 2.5); };
/** words of which some are bold (the keywords), in the space there is */
function flow(g: CanvasRenderingContext2D, words: [string, boolean][], x: number, y: number, w: number, h: number, big: number, small: number, hot: string) {
  let size = big, rows: { s: string; b: boolean; x: number }[][] = []; const font = (b: boolean) => { g.font = `${b ? 700 : 400} ${size}px ${FONT}`; }; for (; size >= small; size -= 0.5) { rows = [[]]; let at = 0; for (const [s, b] of words) { font(b); const n = g.measureText(s).width, gap = at ? size * 0.28 : 0; if (at && at + gap + n > w) { rows.push([]); at = 0; rows[rows.length - 1]!.push({ s, b, x: 0 }); at = n; } else { rows[rows.length - 1]!.push({ s, b, x: at + gap }); at += gap + n; } } if (rows.length * (size + 2.5) <= h) break; }
  size = Math.max(size, small); const most = Math.max(1, Math.floor(h / (size + 2.5))); if (rows.length > most) { rows = rows.slice(0, most); const l = rows[most - 1]!, e = l[l.length - 1]!; e.s = e.s.slice(0, -1) + '…'; } rows.forEach((r, i) => r.forEach(q => { font(q.b); g.fillStyle = q.b ? hot : SOFT; g.fillText(q.s, x + q.x, y + i * (size + 2.5)); }));
}
const INK = '#241f2e', SOFT = '#4d4658', BAD = '#a03340';
function moveBand(g: CanvasRenderingContext2D, a: Atk, y: number, h: number) {
  const [dark, light] = TYPE_COLOR[a.t]; g.fillStyle = light; g.beginPath(); g.roundRect(18, y, FW - 36, 25, 6); g.fill(); g.fillStyle = dark; g.beginPath(); g.roundRect(18, y, 6, 25, 3); g.fill(); disc(g, a.t, 38, y + 12.5, 10); for (let i = 0; i < a.c; i++) gem(g, 60 + i * 15, y + 12.5, 7); const nx = 58 + Math.max(1, a.c) * 15 + 2, re = !!a.x?.re, num = re ? '대응' : a.d ? `${a.d}${a.x?.hits ? '×' : ''}` : '변화';
  g.textAlign = 'right'; g.fillStyle = INK; g.font = `700 ${a.d ? 20 : 12}px ${FONT}`; const nw = g.measureText(num).width; g.fillText(num, FW - 24, y + (a.d ? 20 : 17)); g.textAlign = 'left'; fit(g, moveName(a.m), FW - 34 - nw - nx, 17); g.fillText(moveName(a.m), nx, y + 18.5); const t = fxParts(a.x); if (a.x) flow(g, [...t.keys.map((k, i): [string, boolean] => [k + (i < t.keys.length - 1 ? ' ·' : ''), true]), ...t.rest.flatMap(r => r.split(' ')).map((w): [string, boolean] => [w, false])], 24, y + 38, FW - 48, h - 30, 12.5, 8, dark);
}
/** The whole face at (x, y), `w` wide. */
export function drawFace(g: CanvasRenderingContext2D, x: number, y: number, w: number, id: string, shiny?: boolean, look?: string) {
  const t = trainer(id), m = tmOf(id), p = t || m ? null : poke(id), k = w / FW, r = t ? t.r : m ? m.r : p!.r, ex = p?.g === 1, mini = p?.g === 2, [dark, light] = t ? ({ sup: ['#b0562f', '#f6ddc8'], tool: ['#5b5aa6', '#dcdcf4'], wx: ['#3c78a8', '#d8eaf6'], fd: ['#4c8a4a', '#dcefd2'], gim: ['#8a3f8e', '#f2d8f0'], item: ['#2f8580', '#cdebe6'] } as const)[t.k] : TYPE_COLOR[m ? m.a.t : p!.ty[0]!], rim = RIM[r]!;
  g.save(); g.translate(x, y); g.scale(k, k); g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.beginPath(); g.roundRect(0, 0, FW, FH, 20); g.clip();
  { const e = g.createLinearGradient(0, 0, FW, FH); e.addColorStop(0, rim[2]); e.addColorStop(0.35, rim[0]); e.addColorStop(0.7, rim[1]); e.addColorStop(1, rim[0]); g.fillStyle = e; g.fillRect(0, 0, FW, FH); }
  const two = p?.ty[1] ? TYPE_COLOR[p.ty[1]] : null, body = g.createLinearGradient(0, 12, 0, FH - 12); body.addColorStop(0, light); body.addColorStop(0.45, '#fbf8ef'); body.addColorStop(1, two?.[1] ?? light); g.fillStyle = body; g.beginPath(); g.roundRect(11, 11, FW - 22, FH - 22, 11); g.fill(); g.strokeStyle = dark; g.lineWidth = 2; g.stroke();
  // the head: a ribbon in the colour of its type (both, when it has two)
  { const h = g.createLinearGradient(0, 0, FW, 0); h.addColorStop(0, dark); h.addColorStop(0.55, dark); h.addColorStop(1, two?.[0] ?? dark); g.fillStyle = h; } g.beginPath(); g.moveTo(12, 22); g.arcTo(12, 12, 22, 12, 10); g.lineTo(FW - 22, 12); g.arcTo(FW - 12, 12, FW - 12, 22, 10); g.lineTo(FW - 12, 48); g.lineTo(FW - 84, 48); g.lineTo(FW - 96, 54); g.lineTo(12, 54); g.fill();
  g.fillStyle = '#ffffff30'; g.fillRect(12, 14, FW - 24, 3); let nx = 22; if (ex || mini) { const s = ex ? 'ex' : '미니'; g.font = `700 ${ex ? 17 : 12}px ${FONT}`; const bw = g.measureText(s).width + 12; g.fillStyle = ex ? '#ffe27a' : '#e4f7d0'; g.beginPath(); g.roundRect(20, 23, bw, 22, 6); g.fill(); g.fillStyle = ex ? '#8a2436' : '#2f6a34'; g.fillText(s, 26, ex ? 40 : 38.5); nx = 20 + bw + 6; }
  const name = cardName(id).replace(/ ex$/, ''); g.fillStyle = '#fff'; fit(g, name, (p ? FW - 116 : FW - 28) - nx, 22); g.fillText(name, nx, 41);
  if (p) { const ds = p.ty.length; p.ty.forEach((c, i) => disc(g, c, FW - 28 - (ds - 1 - i) * 24, 31, 11.5)); g.fillStyle = '#fff'; g.textAlign = 'right'; g.font = `700 21px ${FONT}`; const hx = FW - 44 - (ds - 1) * 24; g.fillText(String(p.hp), hx, 39); g.textAlign = 'left'; }
  // the picture's window
  const top = 60, high = p ? (p.a.length > 2 ? 112 : 128) : 150; g.save(); g.beginPath(); g.roundRect(20, top, FW - 40, high, 8); g.clip(); const sky = g.createLinearGradient(0, top, 0, top + high); sky.addColorStop(0, light); sky.addColorStop(1, two?.[0] ?? dark); g.fillStyle = sky; g.fillRect(20, top, FW - 40, high);
  g.globalAlpha = ex ? 0.34 : 0.2; g.fillStyle = '#fff'; for (let i = 0; i < 9; i++) { const a = -Math.PI * (i + 0.5) / 9; g.beginPath(); g.moveTo(150, top + high * 0.86); g.lineTo(150 + Math.cos(a - 0.07) * 260, top + high * 0.86 + Math.sin(a - 0.07) * 260); g.lineTo(150 + Math.cos(a + 0.07) * 260, top + high * 0.86 + Math.sin(a + 0.07) * 260); g.fill(); }
  g.globalAlpha = 0.28; g.fillStyle = '#10131f'; g.beginPath(); g.ellipse(150, top + high - 14, 74, 10, 0, 0, 7); g.fill(); g.globalAlpha = 1;
  if (shiny) { g.fillStyle = '#fffbe0'; for (let i = 0; i < 12; i++) { const sx = 34 + (i * 83) % 232, sy = top + 12 + (i * 47) % (high - 30), q = 3 + i % 3 * 2; g.beginPath(); for (let j = 0; j < 8; j++) { const a = j * Math.PI / 4, d = j % 2 ? q * 0.28 : q; g.lineTo(sx + Math.cos(a) * d, sy + Math.sin(a) * d); } g.fill(); } }
  const pic = ready.get(picKey(id, shiny, look)); if (pic) { const person = t?.k === 'sup', room = Math.min((FW - 60) / pic.width, (high - (p ? 20 : 14)) / pic.height), z = person ? room : room >= 1 ? Math.min(3, Math.floor(room * 2) / 2) : room, pw = pic.width * z, ph = pic.height * z; g.imageSmoothingEnabled = (person && pic.width > 100) || z < 1; g.imageSmoothingQuality = 'high'; g.drawImage(pic, 150 - pw / 2, p ? top + high - 9 - ph : person ? top + high - ph : top + (high - ph) / 2, pw, ph); }
  g.restore(); g.strokeStyle = ex ? '#e0a52a' : rim[1]; g.lineWidth = ex ? 4 : 3; g.beginPath(); g.roundRect(20, top, FW - 40, high, 8); g.stroke();
  const tag = t ? KIND_KO[t.k] : m ? KIND_KO.tm : `쓰러지면 ${POINTS[p!.g]}점`; g.font = `700 12px ${FONT}`; const tw = g.measureText(tag).width + 16; g.fillStyle = ex ? '#8a2436' : dark; g.beginPath(); g.roundRect(26, top + high - 10, tw, 19, 9); g.fill(); g.fillStyle = '#fff'; g.fillText(tag, 34, top + high + 4);
  const ty = top + high + 14;
  if (p) {
    g.fillStyle = BAD; g.beginPath(); g.roundRect(22, ty + 1, 36, 17, 5); g.fill(); g.fillStyle = '#fff'; g.font = `700 11px ${FONT}`; g.fillText('특성', 29, ty + 14); g.fillStyle = BAD; g.font = `700 15px ${FONT}`; g.fillText(abilityName(p.ab), 64, ty + 15); const ah = p.a.length > 2 ? 26 : 38; wrapped(g, ABILITIES[p.ab] ?? '', 24, ty + 31, FW - 48, ah, 11.5, 8, SOFT);
    const y0 = ty + 26 + ah + 4, step = (FH - 38 - y0) / p.a.length; p.a.forEach((a, i) => moveBand(g, a, y0 + i * step, step));
  } else if (m) { moveBand(g, m.a, ty + 14, 90); g.fillStyle = SOFT; g.font = `400 13px ${FONT}`; ['이 기술을 정말 배우는 포켓몬에게만 붙는다.', '붙은 포켓몬은 이 기술도 쓸 수 있다.', `(${typeKo(m.a.t)} 기술)`].forEach((l, i) => g.fillText(l, 26, ty + 118 + i * 19)); }
  else wrapped(g, t!.text, 26, ty + 28, FW - 52, FH - 60 - ty, 16.5, 11, INK);
  g.font = `700 11px ${FONT}`; g.fillStyle = SOFT; const note = p ? [p.mega ? '메가진화' : '', p.gm ? '거다이맥스' : ''].filter(Boolean).join(' · ') : m ? '한 마리에 하나' : { sup: '서포터는 한 턴에 한 장', tool: '한 마리에 하나', gim: '한 판에 한 장', wx: '4턴 동안 이어진다', fd: '4턴 동안 이어진다', item: '한 턴에 몇 장이든' }[t!.k]; if (note) g.fillText(note, 24, FH - 22);
  // how rare it is: one to four cut stones
  for (let j = 0; j < r; j++) { const cx = FW - 27 - j * 14, cy = FH - 26; g.fillStyle = rim[1]; g.beginPath(); g.moveTo(cx, cy - 7); g.lineTo(cx + 5.5, cy); g.lineTo(cx, cy + 7); g.lineTo(cx - 5.5, cy); g.fill(); g.fillStyle = rim[2]; g.beginPath(); g.moveTo(cx, cy - 4); g.lineTo(cx + 2, cy); g.lineTo(cx - 2, cy); g.fill(); }
  if (r >= 3 || shiny) { g.globalCompositeOperation = 'soft-light'; const s = g.createLinearGradient(0, 0, FW, FH); (shiny ? ['#fff', '#8ff0e0', '#fff', '#ffc2ee', '#fff'] : ['#ffffff00', '#ffffffb0', '#ffffff00', '#ffffff80', '#ffffff00']).forEach((c, i) => s.addColorStop(i / 4, c)); g.globalAlpha = shiny ? 0.7 : 0.8; g.fillStyle = s; g.fillRect(0, 0, FW, FH); }
  g.restore();
}
/** The back: rings and a cut stone in deep green and brass, nothing of any real card. */
export function drawBack(g: CanvasRenderingContext2D, x: number, y: number, w: number) {
  const k = w / FW; g.save(); g.translate(x, y); g.scale(k, k); g.beginPath(); g.roundRect(0, 0, FW, FH, 20); g.clip(); g.fillStyle = '#d9b25a'; g.fillRect(0, 0, FW, FH); g.fillStyle = '#17324a'; g.beginPath(); g.roundRect(10, 10, FW - 20, FH - 20, 12); g.fill(); g.save(); g.beginPath(); g.roundRect(18, 18, FW - 36, FH - 36, 8); g.clip();
  g.strokeStyle = '#2c5674'; g.lineWidth = 5; for (let i = -10; i < 22; i++) { g.beginPath(); for (let q = 0; q <= 18; q++) { const yy = 10 + q * 24; g.lineTo(i * 30 + (q % 2 ? 15 : 0), yy); } g.stroke(); } g.restore();
  g.strokeStyle = '#d9b25a'; g.lineWidth = 4; g.beginPath(); g.roundRect(20, 20, FW - 40, FH - 40, 8); g.stroke(); const s = (n: number, c: string) => { g.fillStyle = c; g.beginPath(); g.moveTo(150, 210 - n * 1.35); g.lineTo(150 + n, 210); g.lineTo(150, 210 + n * 1.35); g.lineTo(150 - n, 210); g.fill(); };
  s(92, '#d9b25a'); s(84, '#17324a'); s(62, '#e9cf8c'); s(56, '#2f7f8c'); g.fillStyle = '#6fc3c4'; g.beginPath(); g.moveTo(150, 134); g.lineTo(178, 210); g.lineTo(150, 210); g.fill(); g.fillStyle = '#1f5a6c'; g.beginPath(); g.moveTo(150, 286); g.lineTo(122, 210); g.lineTo(150, 210); g.fill(); g.restore();
}
