// 포켓몬 카드 배틀: a card's face, drawn on a canvas in a frame of our own: the game's own Pokemon sprite, item icon (public/tcg) or portrait, the type symbols of tools/typesymbols.py, and the words of game/games/tcg/cards.ts. Used for the cards in the windows and for the sheet of the 3D table.
import { atlasStill } from '../Atlas';
import { fieldKey, monAtlas, monStatic } from '../../assets';
import { atkText, ABILITIES, abilityName, cardName, faceLook, flipText, joined, KIND_KO, moveName, poke, POINTS, setIdOf, sideName, sideNo, sideOf, sidesOf, tmOf, trainer, TYPE_COLOR, typeKo, type Atk, type Ty } from '../../../game/games/tcg/cards';

import { BASE_BACK, type BackArt, type Pattern } from '../../../game/games/tcg/deco';

export const FW = 300, FH = 420;
const ORDER = ['Normal', 'Fighting', 'Flying', 'Poison', 'Ground', 'Rock', 'Bug', 'Ghost', 'Steel', 'Fire', 'Water', 'Grass', 'Electric', 'Psychic', 'Ice', 'Dragon', 'Dark', 'Fairy'];
const FONT = 'Galmuri11, "Pretendard", system-ui, sans-serif';
type Pic = HTMLCanvasElement | HTMLImageElement;
const pics = new Map<string, Promise<Pic | null>>(), ready = new Map<string, Pic>();
const img = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = no; i.src = src; });
const first = async (l: string[]): Promise<Pic | null> => { for (const s of l) try { return await img(s); } catch { /* next */ } return null; };
function fetchPic(key: string, get: () => Promise<Pic | null>) { let p = pics.get(key); if (!p) { p = get().then(x => { if (x) ready.set(key, x); else pics.delete(key); return x; }, () => { pics.delete(key); return null; }); pics.set(key, p); } return p; }
/** `look` = the species it looks like now (a Mega, a Gigantamax, another side of the card) */
const picKey = (id: string, shiny?: boolean, look?: string) => (trainer(id) || tmOf(id) ? id : (look ?? faceLook(id, 0)) + (shiny ? '*' : ''));
/** without the empty edge round it */
function trimmed(c: Pic | null): Pic | null { if (!c || !c.width) return c; try { const w = c.width, h = c.height, k = document.createElement('canvas'); k.width = w; k.height = h; const g = k.getContext('2d', { willReadFrequently: true })!; g.drawImage(c, 0, 0); const d = g.getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = 0, y1 = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3]! > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } if (x1 < x0) return c; const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1; o.getContext('2d')!.drawImage(k, -x0, -y0); return o; } catch { return c; } }
/** Fetch what the face shows (and the symbols). */
export function facePics(id: string, shiny?: boolean, look?: string): Promise<unknown> {
  const t = trainer(id), m = tmOf(id), base = import.meta.env.BASE_URL, sp = t || m ? '' : look ?? faceLook(id, 0);
  return Promise.all([fetchPic('sym', () => first([`${base}maze/types.png`])), document.fonts?.load(`700 20px Galmuri11`).catch(() => undefined), fetchPic(picKey(id, shiny, look), () => (m ? first([`${base}tcg/tm-${m.a.t.toLowerCase()}.png`]) : t ? first([t.k === 'sup' || t.k === 'trial' ? `${base}portraits/npc/${t.pic}.png` : `${base}tcg/${t.pic}.png`]) : atlasStill(monAtlas(sp, { shiny, key: fieldKey(sp) }))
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
export const STONE: [string, string, string] = ['#143a4e', '#2b6f8f', '#8fe0ee'];
export function gem(g: CanvasRenderingContext2D, x: number, y: number, r: number, on = true, c = STONE) { g.save(); const p = (k: number) => { g.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 - Math.PI / 2; g.lineTo(x + Math.cos(a) * r * k, y + Math.sin(a) * r * k); } g.closePath(); }; p(1); g.fillStyle = on ? c[1] : '#0000'; g.strokeStyle = on ? c[0] : '#8a94a0'; g.lineWidth = Math.max(1, r * 0.16); g.fill(); g.stroke(); if (on) { p(0.58); g.fillStyle = c[2]; g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x - r * 0.18, y - r * 0.24, r * 0.17, 0, 7); g.fill(); } g.restore(); }
const fit = (g: CanvasRenderingContext2D, s: string, w: number, size: number, bold = true) => { let n = size; do { g.font = `${bold ? 700 : 400} ${n}px ${FONT}`; n--; } while (n > 8 && g.measureText(s).width > w); };
const RIM: Record<number, [string, string, string]> = { 1: ['#d9d3c4', '#b9b2a0', '#efeadd'], 2: ['#b9cbd8', '#7f98ab', '#eaf3f8'], 3: ['#e6c25a', '#a87a1c', '#fff0b0'], 4: ['#c9a6e8', '#5fb4c9', '#fff3d6'] };

/** words of which some are bold (the keywords), in the space there is */
function flow(g: CanvasRenderingContext2D, words: [string, boolean][], x: number, y: number, w: number, h: number, big: number, small: number, hot: string, cold = SOFT) {
  let size = big, rows: { s: string; b: boolean; x: number }[][] = []; const font = (b: boolean) => { g.font = `${b ? 700 : 400} ${size}px ${FONT}`; }; for (; size >= small; size -= 0.5) { rows = [[]]; let at = 0; for (const [s, b] of words) { font(b); const n = g.measureText(s).width, gap = at ? size * 0.28 : 0; if (at && at + gap + n > w) { rows.push([]); at = 0; rows[rows.length - 1]!.push({ s, b, x: 0 }); at = n; } else { rows[rows.length - 1]!.push({ s, b, x: at + gap }); at += gap + n; } } if (rows.length * (size + 2.5) <= h) break; }
  size = Math.max(size, small); const most = Math.max(1, Math.floor(h / (size + 2.5))); if (rows.length > most) { rows = rows.slice(0, most); const l = rows[most - 1]!, e = l[l.length - 1]!; e.s = e.s.slice(0, -1) + '…'; } rows.forEach((r, i) => r.forEach(q => { font(q.b); g.fillStyle = q.b ? hot : cold; g.fillText(q.s, x + q.x, y + i * (size + 2.5)); }));
}
/** a text's words, the 「[키워드]」 ones bold (a keyword of two words stays one) */
const boldKeys = (t: string): [string, boolean][] => (t.match(/\[[^\]]+\]:?|[^\s]+/g) ?? []).map(w => [w, w[0] === '[']);
const INK = '#241f2e', SOFT = '#4d4658', BAD = '#a03340';
function moveBand(g: CanvasRenderingContext2D, a: Atk, y: number, h: number) {
  const [dark, light] = TYPE_COLOR[a.t]; g.fillStyle = light; g.beginPath(); g.roundRect(18, y, FW - 36, 25, 6); g.fill(); g.fillStyle = dark; g.beginPath(); g.roundRect(18, y, 6, 25, 3); g.fill(); disc(g, a.t, 38, y + 12.5, 10); for (let i = 0; i < a.c; i++) gem(g, 60 + i * 15, y + 12.5, 7); const nx = 58 + Math.max(1, a.c) * 15 + 2, re = !!a.x?.re, num = re ? '대응' : a.d ? `${a.d}${a.x?.hits ? '×' : ''}` : '변화';
  g.textAlign = 'right'; g.fillStyle = INK; g.font = `700 ${a.d ? 20 : 12}px ${FONT}`; const nw = g.measureText(num).width; g.fillText(num, FW - 24, y + (a.d ? 20 : 17)); g.textAlign = 'left'; fit(g, moveName(a.m), FW - 34 - nw - nx, 17); g.fillText(moveName(a.m), nx, y + 18.5); if (a.x || a.mst) flow(g, boldKeys(atkText(a)), 24, y + 38, FW - 48, h - 30, 12.5, 8, dark);
}
/** The whole face at (x, y), `w` wide. A card with several sides shows the one that looks like `look`. */
export function drawFace(g: CanvasRenderingContext2D, x: number, y: number, w: number, id: string, shiny?: boolean, look?: string) {
  const t = trainer(id), m = tmOf(id), sides = t || m ? 1 : sidesOf(id), n = sides > 1 ? sideNo(id, look) : 0, p = t || m ? null : n ? sideOf(id, n) : poke(id), flips = p ? flipText(id, n) : '', k = w / FW, r = t ? t.r : m ? m.r : p!.r, ex = p?.g === 1, mini = p?.g === 2, [dark, light] = t ? ({ sup: ['#b0562f', '#f6ddc8'], tool: ['#5b5aa6', '#dcdcf4'], wx: ['#3c78a8', '#d8eaf6'], fd: ['#4c8a4a', '#dcefd2'], gim: ['#8a3f8e', '#f2d8f0'], trial: ['#a8512c', '#fbe0b4'], mat: ['#5f7a34', '#e2ecc4'], std: ['#a83456', '#f8d8e0'], item: ['#2f8580', '#cdebe6'] } as const)[t.k] : TYPE_COLOR[m ? m.a.t : p!.ty[0]!], rim = RIM[r]!;
  g.save(); g.translate(x, y); g.scale(k, k); g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.beginPath(); g.roundRect(0, 0, FW, FH, 20); g.clip();
  { const e = g.createLinearGradient(0, 0, FW, FH); e.addColorStop(0, rim[2]); e.addColorStop(0.35, rim[0]); e.addColorStop(0.7, rim[1]); e.addColorStop(1, rim[0]); g.fillStyle = e; g.fillRect(0, 0, FW, FH); }
  const two = p?.ty[1] ? TYPE_COLOR[p.ty[1]] : null, body = g.createLinearGradient(0, 12, 0, FH - 12); body.addColorStop(0, light); body.addColorStop(0.45, '#fbf8ef'); body.addColorStop(1, two?.[1] ?? light); g.fillStyle = body; g.beginPath(); g.roundRect(11, 11, FW - 22, FH - 22, 11); g.fill(); g.strokeStyle = dark; g.lineWidth = 2; g.stroke();
  // the head: a ribbon in the colour of its type (both, when it has two)
  { const h = g.createLinearGradient(0, 0, FW, 0); h.addColorStop(0, dark); h.addColorStop(0.55, dark); h.addColorStop(1, two?.[0] ?? dark); g.fillStyle = h; } g.beginPath(); g.moveTo(12, 22); g.arcTo(12, 12, 22, 12, 10); g.lineTo(FW - 22, 12); g.arcTo(FW - 12, 12, FW - 12, 22, 10); g.lineTo(FW - 12, 48); g.lineTo(FW - 84, 48); g.lineTo(FW - 96, 54); g.lineTo(12, 54); g.fill();
  g.fillStyle = '#ffffff30'; g.fillRect(12, 14, FW - 24, 3); let nx = 22; if (ex || mini) { const s = ex ? 'ex' : '미니'; g.font = `700 ${ex ? 17 : 12}px ${FONT}`; const bw = g.measureText(s).width + 12; g.fillStyle = ex ? '#ffe27a' : '#e4f7d0'; g.beginPath(); g.roundRect(20, 23, bw, 22, 6); g.fill(); g.fillStyle = ex ? '#8a2436' : '#2f6a34'; g.fillText(s, 26, ex ? 40 : 38.5); nx = 20 + bw + 6; }
  const name = cardName(id).replace(/ ex$/, ''); g.fillStyle = '#fff'; fit(g, name, (p ? FW - 116 : FW - 28) - nx, 22); g.fillText(name, nx, 41);
  if (p) { const ds = p.ty.length; p.ty.forEach((c, i) => disc(g, c, FW - 28 - (ds - 1 - i) * 24, 31, 11.5)); g.fillStyle = '#fff'; g.textAlign = 'right'; g.font = `700 21px ${FONT}`; const hx = FW - 44 - (ds - 1) * 24; g.fillText(String(p.hp), hx, 39); g.textAlign = 'left'; }
  // the picture's window
  const top = 60, high = p ? (p.a.length > 2 ? 112 : 128) - (flips ? 20 : 0) : 150; g.save(); g.beginPath(); g.roundRect(20, top, FW - 40, high, 8); g.clip(); const sky = g.createLinearGradient(0, top, 0, top + high); sky.addColorStop(0, light); sky.addColorStop(1, two?.[0] ?? dark); g.fillStyle = sky; g.fillRect(20, top, FW - 40, high);
  g.globalAlpha = ex ? 0.34 : 0.2; g.fillStyle = '#fff'; for (let i = 0; i < 9; i++) { const a = -Math.PI * (i + 0.5) / 9; g.beginPath(); g.moveTo(150, top + high * 0.86); g.lineTo(150 + Math.cos(a - 0.07) * 260, top + high * 0.86 + Math.sin(a - 0.07) * 260); g.lineTo(150 + Math.cos(a + 0.07) * 260, top + high * 0.86 + Math.sin(a + 0.07) * 260); g.fill(); }
  g.globalAlpha = 0.28; g.fillStyle = '#10131f'; g.beginPath(); g.ellipse(150, top + high - 14, 74, 10, 0, 0, 7); g.fill(); g.globalAlpha = 1;
  if (shiny) { g.fillStyle = '#fffbe0'; for (let i = 0; i < 12; i++) { const sx = 34 + (i * 83) % 232, sy = top + 12 + (i * 47) % (high - 30), q = 3 + i % 3 * 2; g.beginPath(); for (let j = 0; j < 8; j++) { const a = j * Math.PI / 4, d = j % 2 ? q * 0.28 : q; g.lineTo(sx + Math.cos(a) * d, sy + Math.sin(a) * d); } g.fill(); } }
  const pic = ready.get(picKey(id, shiny, look)); if (pic) { const person = t?.k === 'sup' || t?.k === 'trial', room = Math.min((FW - 60) / pic.width, (high - (p ? 20 : 14)) / pic.height), z = person ? room : room >= 1 ? Math.min(3, Math.floor(room * 2) / 2) : room, pw = pic.width * z, ph = pic.height * z; g.imageSmoothingEnabled = (person && pic.width > 100) || z < 1; g.imageSmoothingQuality = 'high'; g.drawImage(pic, 150 - pw / 2, p ? top + high - 9 - ph : person ? top + high - ph : top + (high - ph) / 2, pw, ph); }
  g.restore(); g.strokeStyle = ex ? '#e0a52a' : rim[1]; g.lineWidth = ex ? 4 : 3; g.beginPath(); g.roundRect(20, top, FW - 40, high, 8); g.stroke();
  const tag = t ? KIND_KO[t.k] : m ? KIND_KO.tm : `쓰러지면 ${POINTS[p!.g]! + (joined(id, n) ? 1 : 0) + (p!.alp ? 1 : 0)}점`; g.font = `700 12px ${FONT}`; const tw = g.measureText(tag).width + 16; g.fillStyle = ex ? '#8a2436' : dark; g.beginPath(); g.roundRect(26, top + high - 10, tw, 19, 9); g.fill(); g.fillStyle = '#fff'; g.fillText(tag, 34, top + high + 4);
  if (sides > 1) { const s = sideName(id, n); fit(g, s, FW - 78 - tw, 12); const sw = g.measureText(s).width + 16; g.fillStyle = '#1d4f58'; g.beginPath(); g.roundRect(FW - 26 - sw, top + high - 10, sw, 19, 9); g.fill(); g.fillStyle = '#ffe9b0'; g.fillText(s, FW - 18 - sw, top + high + 4); }
  const ty = top + high + 14;
  if (p) {
    g.fillStyle = BAD; g.beginPath(); g.roundRect(22, ty + 1, 36, 17, 5); g.fill(); g.fillStyle = '#fff'; g.font = `700 11px ${FONT}`; g.fillText('특성', 29, ty + 14); g.fillStyle = BAD; g.font = `700 15px ${FONT}`; g.fillText(abilityName(p.ab), 64, ty + 15); const ah = p.a.length > 2 ? 26 : 38; flow(g, boldKeys(ABILITIES[p.ab] ?? ''), 24, ty + 31, FW - 48, ah, 12.5, 8, BAD); const fh = flips ? 32 : 0; if (flips) { g.fillStyle = '#1d4f5822'; g.beginPath(); g.roundRect(18, ty + 21 + ah, FW - 36, fh - 2, 6); g.fill(); flow(g, boldKeys(flips), 24, ty + 34 + ah, FW - 48, fh - 5, 12, 8, '#16616e', INK); }
    const y0 = ty + 26 + ah + 4 + fh, step = (FH - 38 - y0) / p.a.length; p.a.forEach((a, i) => moveBand(g, a, y0 + i * step, step));
  } else if (m) { moveBand(g, m.a, ty + 14, 90); g.fillStyle = SOFT; g.font = `400 13px ${FONT}`; ['이 기술을 배우는 포켓몬에게만 붙는다.', '붙은 포켓몬은 이 기술도 쓸 수 있다.', `(${typeKo(m.a.t)} 기술)`].forEach((l, i) => g.fillText(l, 26, ty + 118 + i * 19)); }
  else flow(g, boldKeys(t!.text), 26, ty + 28, FW - 52, FH - 60 - ty, 20, 11, dark, INK);
  g.font = `700 11px ${FONT}`; g.fillStyle = SOFT; const note = p ? [p.mega ? '메가진화' : '', p.gm ? '거다이맥스' : '', p.evo ? `진화 → ${cardName(p.evo)}` : '', sides > 1 ? `모습 ${sides}가지` : ''].filter(Boolean).join(' · ') : m ? '한 마리에 하나' : { sup: '서포터는 한 턴에 한 장', tool: '한 마리에 하나', gim: '한 판에 한 장', trial: '한 덱에 두 장까지', std: '대전 끝까지 남는다', mat: '조합은 한 턴에 한 번', wx: '4턴 동안 이어진다', fd: '4턴 동안 이어진다', item: '한 턴에 몇 장이든' }[t!.k], set = setIdOf(id); if (set === 'hisui') { /* the fifth: a peak with snow on it */ const mx = FW - 27 - r * 14 - 9, my = FH - 26; g.fillStyle = rim[1]; g.beginPath(); g.moveTo(mx - 10, my + 7); g.lineTo(mx - 1, my - 8); g.lineTo(mx + 9, my + 7); g.fill(); g.fillStyle = rim[2]; g.beginPath(); g.moveTo(mx - 4.6, my - 2); g.lineTo(mx - 1, my - 8); g.lineTo(mx + 3, my - 2); g.lineTo(mx + 0.6, my - 3.6); g.lineTo(mx - 1.4, my - 1); g.fill(); } else if (set === 'galar') { /* the fourth: a stadium from above */ const mx = FW - 27 - r * 14 - 9, my = FH - 26; g.fillStyle = rim[1]; g.beginPath(); g.ellipse(mx, my, 9, 6.5, 0, 0, 7); g.fill(); g.fillStyle = rim[2]; g.beginPath(); g.ellipse(mx, my, 5.5, 3.4, 0, 0, 7); g.fill(); g.fillStyle = rim[1]; g.fillRect(mx - 0.6, my - 3.4, 1.2, 6.8); } else if (set === 'alola') { /* the third: a small sun */ const mx = FW - 27 - r * 14 - 6, my = FH - 26; g.fillStyle = rim[1]; g.beginPath(); for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8, q = i % 2 ? 4.6 : 8; g.lineTo(mx + Math.cos(a) * q, my + Math.sin(a) * q); } g.fill(); g.fillStyle = rim[2]; g.beginPath(); g.arc(mx, my, 2.6, 0, 7); g.fill(); } else if (set === 'form') { /* the second one: a card half turned over */ const mx = FW - 27 - r * 14 - 7, my = FH - 26; g.fillStyle = rim[2]; g.strokeStyle = rim[1]; g.lineWidth = 1.5; g.beginPath(); g.rect(mx - 6, my - 7, 8, 14); g.fill(); g.stroke(); g.fillStyle = rim[1]; g.beginPath(); g.moveTo(mx + 2, my - 7); g.lineTo(mx + 7, my - 4); g.lineTo(mx + 7, my + 10); g.lineTo(mx + 2, my + 7); g.fill(); } else if (set) { /* the first 확장팩: a small moon beside the stones */ const mx = FW - 27 - r * 14 - 5, my = FH - 26; g.fillStyle = rim[1]; g.beginPath(); g.arc(mx, my, 7, 0.9, 5.4); g.quadraticCurveTo(mx - 1, my - 1, mx + 7 * Math.cos(0.9), my + 7 * Math.sin(0.9)); g.fill(); } if (note) { g.fillStyle = SOFT; g.fillText(note, 24, FH - 22); }
  // how rare it is: one to four cut stones
  for (let j = 0; j < r; j++) { const cx = FW - 27 - j * 14, cy = FH - 26; g.fillStyle = rim[1]; g.beginPath(); g.moveTo(cx, cy - 7); g.lineTo(cx + 5.5, cy); g.lineTo(cx, cy + 7); g.lineTo(cx - 5.5, cy); g.fill(); g.fillStyle = rim[2]; g.beginPath(); g.moveTo(cx, cy - 4); g.lineTo(cx + 2, cy); g.lineTo(cx - 2, cy); g.fill(); }
  if (r >= 3 || shiny) { g.globalCompositeOperation = 'soft-light'; const s = g.createLinearGradient(0, 0, FW, FH); (shiny ? ['#fff', '#8ff0e0', '#fff', '#ffc2ee', '#fff'] : ['#ffffff00', '#ffffffb0', '#ffffff00', '#ffffff80', '#ffffff00']).forEach((c, i) => s.addColorStop(i / 4, c)); g.globalAlpha = shiny ? 0.7 : 0.8; g.fillStyle = s; g.fillRect(0, 0, FW, FH); }
  g.restore();
}
/** The back in the player's own choice (game/games/tcg/deco.ts): a rim, a ground with a small pattern, and a cut stone or a type's symbol in the middle; nothing of any real card. */
export function drawBack(g: CanvasRenderingContext2D, x: number, y: number, w: number, a: BackArt = BASE_BACK) {
  const k = w / FW; g.save(); g.translate(x, y); g.scale(k, k); g.beginPath(); g.roundRect(0, 0, FW, FH, 20); g.clip(); g.fillStyle = a.rim; g.fillRect(0, 0, FW, FH); g.fillStyle = a.ground; g.beginPath(); g.roundRect(10, 10, FW - 20, FH - 20, 12); g.fill(); g.save(); g.beginPath(); g.roundRect(18, 18, FW - 36, FH - 36, 8); g.clip(); g.strokeStyle = g.fillStyle = a.line; g.lineWidth = 5; g.lineCap = g.lineJoin = 'round'; pattern(g, a.pat); g.restore();
  g.strokeStyle = a.rim; g.lineWidth = 4; g.beginPath(); g.roundRect(20, 20, FW - 40, FH - 40, 8); g.stroke(); const s = (n: number, c: string) => { g.fillStyle = c; g.beginPath(); g.moveTo(150, 210 - n * 1.35); g.lineTo(150 + n, 210); g.lineTo(150, 210 + n * 1.35); g.lineTo(150 - n, 210); g.fill(); };
  s(92, a.rim); s(84, a.ground); if (a.ty) disc(g, a.ty, 150, 210, 50); else { const [body, lit, dark] = a.stone!; s(62, a.rim); s(56, body); g.fillStyle = lit; g.beginPath(); g.moveTo(150, 134); g.lineTo(178, 210); g.lineTo(150, 210); g.fill(); g.fillStyle = dark; g.beginPath(); g.moveTo(150, 286); g.lineTo(122, 210); g.lineTo(150, 210); g.fill(); } g.restore();
}
/** whether everything a back shows is there (a type's symbol has to be fetched) */
export const backReady = (a: BackArt = BASE_BACK) => !a.ty || ready.has('sym');
export const symbols = () => fetchPic('sym', () => first([`${import.meta.env.BASE_URL}maze/types.png`]));
/** the small shapes of a back, over the whole of it: every one a plain figure set in rows, every other row half a step aside */
function pattern(g: CanvasRenderingContext2D, p: Pattern) {
  const line = (pts: number[]) => { g.beginPath(); for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i]!, pts[i + 1]!); g.stroke(); }, poly = (cx: number, cy: number, pts: number[]) => { g.beginPath(); for (let i = 0; i < pts.length; i += 2) g.lineTo(cx + pts[i]!, cy + pts[i + 1]!); g.closePath(); g.fill(); };
  const rows = (dx: number, dy: number, f: (x: number, y: number, i: number, j: number) => void) => { for (let j = 0; j * dy < FH + dy; j++) for (let i = -1; i * dx < FW + dx; i++) f(i * dx + (j % 2 ? dx / 2 : 0), j * dy, i, j); }, arc = (x: number, y: number, r: number, a = 0, b = Math.PI * 2, fill = false) => { g.beginPath(); g.arc(x, y, r, a, b); if (fill) g.fill(); else g.stroke(); };
  switch (p) {
    case 'zig': for (let i = -10; i < 22; i++) { g.beginPath(); for (let q = 0; q <= 18; q++) g.lineTo(i * 30 + (q % 2 ? 15 : 0), 10 + q * 24); g.stroke(); } return;
    case 'wave': for (let j = 0; j < 20; j++) { g.beginPath(); for (let x = 0; x <= FW; x += 5) g.lineTo(x, j * 24 + Math.sin(x / 300 * Math.PI * 10 + (j % 2) * Math.PI) * 6); g.stroke(); } return;
    case 'flame': rows(40, 42, (x, y) => { g.beginPath(); g.moveTo(x, y - 18); g.bezierCurveTo(x + 16, y - 4, x + 12, y + 15, x, y + 15); g.bezierCurveTo(x - 12, y + 15, x - 13, y + 2, x - 5, y - 4); g.bezierCurveTo(x - 4, y - 10, x - 2, y - 12, x, y - 18); g.fill(); }); return;
    case 'leaf': rows(44, 36, (x, y, i) => { g.save(); g.translate(x, y); g.rotate(i % 2 ? 0.7 : -0.7); g.beginPath(); g.moveTo(0, -16); g.quadraticCurveTo(12, 0, 0, 16); g.quadraticCurveTo(-12, 0, 0, -16); g.fill(); g.restore(); }); return;
    case 'bolt': rows(46, 46, (x, y) => poly(x, y, [4, -19, -11, 3, -2, 3, -5, 19, 11, -5, 2, -5])); return;
    case 'peak': rows(62, 40, (x, y) => { line([x - 24, y + 13, x - 3, y - 14, x + 7, y - 1, x + 13, y - 7, x + 27, y + 13]); line([x - 9, y - 5, x - 4, y - 1, x + 1, y - 7]); }); return;
    case 'ring': rows(48, 42, (x, y) => arc(x, y, 14)); return;
    case 'snow': rows(50, 44, (x, y) => { for (let q = 0; q < 3; q++) { const c = Math.cos(q * Math.PI / 3) * 15, s = Math.sin(q * Math.PI / 3) * 15; line([x - c, y - s, x + c, y + s]); } }); return;
    case 'cross': rows(46, 40, (x, y) => { line([x - 10, y - 10, x + 10, y + 10]); line([x - 10, y + 10, x + 10, y - 10]); }); return;
    case 'drop': rows(42, 38, (x, y, i, j) => { arc(x, y + 4, (i + j) % 3 ? 7 : 11, 0, 7, true); }); return;
    case 'brick': for (let j = 0; j < 16; j++) { line([0, j * 28, FW, j * 28]); for (let i = -1; i < 7; i++) line([i * 56 + (j % 2 ? 28 : 0), j * 28, i * 56 + (j % 2 ? 28 : 0), j * 28 + 28]); } return;
    case 'feather': rows(52, 34, (x, y) => { arc(x - 9, y, 10, Math.PI, 0); arc(x + 11, y, 10, Math.PI, 0); }); return;
    case 'swirl': rows(56, 50, (x, y) => { g.beginPath(); for (let a = 0; a < 13; a += 0.4) g.lineTo(x + Math.cos(a) * a * 1.45, y + Math.sin(a) * a * 1.45); g.stroke(); }); return;
    case 'scale': rows(40, 20, (x, y) => arc(x, y, 19, 0, Math.PI)); return;
    case 'rock': rows(50, 40, (x, y, i) => poly(x, y, i % 2 ? [-15, 10, -9, -9, 6, -13, 16, 2, 11, 12] : [-13, 11, -15, -3, -2, -12, 13, -6, 15, 10])); return;
    case 'mist': for (let j = 0; j < 14; j++) for (let i = -1; i < 5; i++) { const x = i * 84 + (j % 2 ? 40 : 0), y = j * 32 + 8; line([x, y, x + 46, y]); line([x + 14, y + 9, x + 62, y + 9]); } return;
    case 'star': rows(58, 46, (x, y, i, j) => { const r = (i * 7 + j * 5) % 3 ? 7 : 14; const pts: number[] = []; for (let q = 0; q < 8; q++) { const a = q * Math.PI / 4, d = q % 2 ? r * 0.3 : r; pts.push(Math.cos(a) * d, Math.sin(a) * d); } poly(x, y, pts); }); return;
    case 'plate': rows(48, 41.5, (x, y) => { g.beginPath(); for (let q = 0; q < 6; q++) { const a = q * Math.PI / 3 + Math.PI / 6; g.lineTo(x + Math.cos(a) * 27.7, y + Math.sin(a) * 27.7); } g.closePath(); g.stroke(); }); return;
    case 'heart': rows(46, 40, (x, y) => { g.beginPath(); g.moveTo(x, y + 13); g.bezierCurveTo(x - 22, y - 3, x - 9, y - 18, x, y - 6); g.bezierCurveTo(x + 9, y - 18, x + 22, y - 3, x, y + 13); g.fill(); }); return;
    case 'sun': rows(52, 52, (x, y) => { arc(x, y, 7, 0, Math.PI * 2); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, c = Math.cos(a), s = Math.sin(a); g.save(); g.translate(x + c * 15, y + s * 15); g.rotate(a); poly(0, 0, [-4, -3, 5, 0, -4, 3]); g.restore(); } }); return;
    case 'turn': rows(56, 48, (x, y) => { for (const k of [0, Math.PI]) { arc(x, y, 14, k + 0.35, k + 2.5); const a = k + 2.5, cx = x + Math.cos(a) * 14, cy = y + Math.sin(a) * 14; g.save(); g.translate(cx, cy); g.rotate(a + Math.PI / 2); poly(0, 0, [0, -8, 11, 0, 0, 8]); g.restore(); } }); return;
    case 'check': for (let j = 0; j < 16; j++) for (let i = 0; i < 11; i++) if ((i + j) % 2) g.fillRect(i * 30 - 6, j * 30 - 12, 30, 30); return;
  }
}
