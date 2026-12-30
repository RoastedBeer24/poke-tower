// 포켓몬 카드 게임: a card's face, drawn on a canvas in a frame of our own: the game's own Pokemon sprite, item icon or portrait, the type symbols of tools/typesymbols.py, and the words of game/games/tcg/cards.ts. Used for the cards in the windows and for the sheet of the 3D table.
import { atlasStill } from '../Atlas';
import { itemSrcs, monAtlas, monStatic } from '../../assets';
import { abilityName, cardName, fxText, KIND_KO, moveName, poke, STAGE_KO, trainer, TYPE_COLOR, TYPE_SYM, type CardType } from '../../../game/games/tcg/cards';

export const FW = 300, FH = 420;
const ORDER = ['Normal', 'Fighting', 'Flying', 'Poison', 'Ground', 'Rock', 'Bug', 'Ghost', 'Steel', 'Fire', 'Water', 'Grass', 'Electric', 'Psychic', 'Ice', 'Dragon', 'Dark', 'Fairy'];
const FONT = 'Galmuri11, "Pretendard", system-ui, sans-serif';
type Pic = HTMLCanvasElement | HTMLImageElement;
const pics = new Map<string, Promise<Pic | null>>(), ready = new Map<string, Pic>();
const img = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = no; i.src = src; });
const first = async (l: string[]): Promise<Pic | null> => { for (const s of l) try { return await img(s); } catch { /* next */ } return null; };
function fetchPic(key: string, get: () => Promise<Pic | null>) { let p = pics.get(key); if (!p) { p = get().then(x => { if (x) ready.set(key, x); else pics.delete(key); return x; }, () => { pics.delete(key); return null; }); pics.set(key, p); } return p; }
const picKey = (id: string, shiny?: boolean) => (trainer(id) ? id : shiny ? id + '*' : id);
/** Fetch what the face shows (and the symbols). */
export function facePics(id: string, shiny?: boolean): Promise<unknown> {
  const t = trainer(id), base = import.meta.env.BASE_URL; const sym = fetchPic('sym', () => first([`${base}maze/types.png`]));
  return Promise.all([sym, document.fonts?.load(`700 20px Galmuri11`).catch(() => undefined), fetchPic(picKey(id, shiny), () => (t ? (t.k === 'sup' ? first([`${base}portraits/npc/${t.pic}.png`]) : first(itemSrcs(t.id.slice(2)).concat(`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/${t.pic}.png`))) : atlasStill(monAtlas(id, { shiny })).then(c => c ?? first([monStatic(id)]))))]);
}
export const faceReady = (id: string, shiny?: boolean) => ready.has('sym') && ready.has(picKey(id, shiny));

/** a type's disc with its symbol */
export function disc(g: CanvasRenderingContext2D, t: CardType, x: number, y: number, r: number) {
  const [c, l] = TYPE_COLOR[t]; g.save(); g.fillStyle = c; g.strokeStyle = '#1b1a28'; g.lineWidth = Math.max(1, r * 0.13); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); g.fillStyle = l; g.globalAlpha = 0.35; g.beginPath(); g.ellipse(x - r * 0.2, y - r * 0.42, r * 0.5, r * 0.28, -0.5, 0, 7); g.fill(); g.restore();
  if (t === 'C') { g.save(); g.fillStyle = '#fff'; g.beginPath(); for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2 - Math.PI / 2, q = k % 2 ? r * 0.3 : r * 0.66; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); g.restore(); return; }
  const s = ready.get('sym'); if (s) { const k = r * 1.5; g.save(); g.imageSmoothingEnabled = true; g.drawImage(s, ORDER.indexOf(TYPE_SYM[t]) * 40, 0, 40, 40, x - k / 2, y - k / 2, k, k); g.restore(); }
}
const fit = (g: CanvasRenderingContext2D, s: string, w: number, size: number, bold = true) => { let n = size; do { g.font = `${bold ? 700 : 400} ${n}px ${FONT}`; n--; } while (n > 8 && g.measureText(s).width > w); };
function lines(g: CanvasRenderingContext2D, s: string, w: number): string[] { const out: string[] = []; let l = ''; for (const word of s.split(' ')) { const n = l ? `${l} ${word}` : word; if (g.measureText(n).width <= w || !l) l = n; else { out.push(l); l = word; } } if (l) out.push(l); return out; }
const RIM: Record<number, [string, string, string]> = { 1: ['#d9d3c4', '#b9b2a0', '#efeadd'], 2: ['#b9cbd8', '#7f98ab', '#eaf3f8'], 3: ['#e6c25a', '#a87a1c', '#fff0b0'], 4: ['#c9a6e8', '#5fb4c9', '#fff3d6'] };

/** The whole face at (x, y), `w` wide. */
export function drawFace(g: CanvasRenderingContext2D, x: number, y: number, w: number, id: string, shiny?: boolean) {
  const t = trainer(id), p = t ? null : poke(id), k = w / FW, r = t ? t.r : p!.r, type: CardType = p ? p.t : 'C', [dark, light] = t ? (t.k === 'sup' ? ['#b0562f', '#f6ddc8'] : t.k === 'tool' ? ['#5b5aa6', '#dcdcf4'] : ['#2f8580', '#cdebe6']) : TYPE_COLOR[type], rim = RIM[r]!;
  g.save(); g.translate(x, y); g.scale(k, k); g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.beginPath(); g.roundRect(0, 0, FW, FH, 20); g.clip();
  { const e = g.createLinearGradient(0, 0, FW, FH); e.addColorStop(0, rim[2]); e.addColorStop(0.35, rim[0]); e.addColorStop(0.7, rim[1]); e.addColorStop(1, rim[0]); g.fillStyle = e; g.fillRect(0, 0, FW, FH); }
  const body = g.createLinearGradient(0, 12, 0, FH - 12); body.addColorStop(0, light); body.addColorStop(0.5, '#fbf8ef'); body.addColorStop(1, light); g.fillStyle = body; g.beginPath(); g.roundRect(11, 11, FW - 22, FH - 22, 11); g.fill(); g.strokeStyle = dark; g.lineWidth = 2; g.stroke();
  // the head: a ribbon of the type's colour
  g.fillStyle = dark; g.beginPath(); g.moveTo(12, 22); g.arcTo(12, 12, 22, 12, 10); g.lineTo(FW - 22, 12); g.arcTo(FW - 12, 12, FW - 12, 22, 10); g.lineTo(FW - 12, 48); g.lineTo(FW - 60, 48); g.lineTo(FW - 72, 54); g.lineTo(12, 54); g.fill();
  g.fillStyle = '#ffffff30'; g.fillRect(12, 14, FW - 24, 3); g.fillStyle = '#fff'; fit(g, cardName(id), p ? 150 : 200, 23); g.fillText(cardName(id), 24, 42);
  if (p) { g.textAlign = 'right'; g.font = `700 23px ${FONT}`; g.fillText(String(p.hp), FW - 50, 40); const n = g.measureText(String(p.hp)).width; g.font = `700 11px ${FONT}`; g.fillText('HP', FW - 54 - n, 40); g.textAlign = 'left'; disc(g, p.t, FW - 32, 32, 13); }
  // the picture's window
  const top = 60, high = p ? 138 : 156; g.save(); g.beginPath(); g.roundRect(20, top, FW - 40, high, 8); g.clip(); const sky = g.createLinearGradient(0, top, 0, top + high); sky.addColorStop(0, light); sky.addColorStop(1, dark); g.fillStyle = sky; g.fillRect(20, top, FW - 40, high);
  g.globalAlpha = 0.2; g.fillStyle = '#fff'; for (let i = 0; i < 9; i++) { const a = -Math.PI * (i + 0.5) / 9; g.beginPath(); g.moveTo(150, top + high * 0.86); g.lineTo(150 + Math.cos(a - 0.07) * 260, top + high * 0.86 + Math.sin(a - 0.07) * 260); g.lineTo(150 + Math.cos(a + 0.07) * 260, top + high * 0.86 + Math.sin(a + 0.07) * 260); g.fill(); }
  g.globalAlpha = 0.28; g.fillStyle = '#10131f'; g.beginPath(); g.ellipse(150, top + high - 14, 74, 10, 0, 0, 7); g.fill(); g.globalAlpha = 1;
  if (shiny) { g.fillStyle = '#fffbe0'; for (let i = 0; i < 12; i++) { const sx = 34 + (i * 83) % 232, sy = top + 12 + (i * 47) % (high - 30), q = 3 + i % 3 * 2; g.beginPath(); for (let j = 0; j < 8; j++) { const a = j * Math.PI / 4, d = j % 2 ? q * 0.28 : q; g.lineTo(sx + Math.cos(a) * d, sy + Math.sin(a) * d); } g.fill(); } }
  const pic = ready.get(picKey(id, shiny)); if (pic) { const room = Math.min((FW - 60) / pic.width, (high - 14) / pic.height), z = t?.k === 'sup' ? room : room >= 1 ? Math.floor(room * 2) / 2 : room, pw = pic.width * z, ph = pic.height * z; g.imageSmoothingEnabled = t?.k === 'sup' || z < 1; g.imageSmoothingQuality = 'high'; g.drawImage(pic, 150 - pw / 2, t && t.k !== 'sup' ? top + (high - ph) / 2 : top + high - (t ? 0 : 9) - ph, pw, ph); }
  g.restore(); g.strokeStyle = rim[1]; g.lineWidth = 3; g.beginPath(); g.roundRect(20, top, FW - 40, high, 8); g.stroke();
  const tag = t ? KIND_KO[t.k] : p!.s ? `${STAGE_KO[p!.s]} · ${cardName(p!.f!)}에서` : STAGE_KO[0]!; g.font = `700 12px ${FONT}`; const tw = Math.min(200, g.measureText(tag).width + 16); g.fillStyle = dark; g.beginPath(); g.roundRect(26, top + high - 10, tw, 19, 9); g.fill(); g.fillStyle = '#fff'; g.fillText(tag, 34, top + high + 4); if (p?.two) { g.font = `700 12px ${FONT}`; const s = '쓰러지면 2점', n = g.measureText(s).width; g.fillStyle = '#7a2036'; g.beginPath(); g.roundRect(FW - 26 - n - 16, top + high - 10, n + 16, 19, 9); g.fill(); g.fillStyle = '#fff'; g.fillText(s, FW - 26 - n - 8, top + high + 4); }
  let ty = top + high + 32; const ink = '#241f2e', soft = '#4d4658';
  if (p) {
    if (p.ab) { g.fillStyle = '#a03340'; g.beginPath(); g.roundRect(22, ty - 14, 40, 18, 5); g.fill(); g.fillStyle = '#fff'; g.font = `700 12px ${FONT}`; g.fillText('특성', 30, ty); g.fillStyle = '#a03340'; g.font = `700 16px ${FONT}`; g.fillText(abilityName(p.ab), 70, ty); ty += 25; }
    const texts = p.a.map(a => fxText(a.x)), left = FH - 52 - ty, step = p.a.length > 1 ? Math.max(46, left / p.a.length) : 56;
    p.a.forEach((a, i) => { const y0 = ty + i * step; [...a.c].forEach((c, j) => disc(g, c as CardType, 31 + j * 21, y0 - 5, 9.5)); const nx = 24 + Math.max(1, a.c.length) * 21 + 4; g.fillStyle = ink; fit(g, moveName(a.m), FW - 70 - nx, 18); g.fillText(moveName(a.m), nx, y0 + 1); if (a.d) { g.textAlign = 'right'; g.font = `700 21px ${FONT}`; g.fillText(a.x?.hits ? `${a.d}×` : String(a.d), FW - 24, y0 + 2); g.textAlign = 'left'; }
      if (texts[i]) { g.fillStyle = soft; let size = 12.5; for (; size > 8.5; size -= 0.5) { g.font = `400 ${size}px ${FONT}`; if (lines(g, texts[i]!, FW - 48).length * (size + 2.5) <= step - 24) break; } g.font = `400 ${size}px ${FONT}`; lines(g, texts[i]!, FW - 48).slice(0, 4).forEach((l, j) => g.fillText(l, 24, y0 + 18 + j * (size + 2.5))); } });
    g.fillStyle = dark; g.globalAlpha = 0.16; g.fillRect(13, FH - 42, FW - 26, 24); g.globalAlpha = 1; g.fillStyle = ink; g.font = `700 12px ${FONT}`; g.fillText('약점', 24, FH - 25); if (p.w) { disc(g, p.w, 61, FH - 29, 8.5); g.fillStyle = ink; g.fillText('+20', 73, FH - 25); } else g.fillText('없음', 53, FH - 25); g.fillText('후퇴', 128, FH - 25); if (p.r2) for (let j = 0; j < p.r2; j++) disc(g, 'C', 166 + j * 18, FH - 29, 8); else g.fillText('0', 158, FH - 25);
  } else { g.fillStyle = ink; let size = 16; for (; size > 11; size -= 0.5) { g.font = `400 ${size}px ${FONT}`; if (lines(g, t!.text, FW - 52).length * (size + 6) < FH - 60 - ty) break; } lines(g, t!.text, FW - 52).forEach((l, i) => g.fillText(l, 26, ty + 8 + i * (size + 6))); g.font = `700 11px ${FONT}`; g.fillStyle = soft; const s = t!.k === 'sup' ? '서포터는 차례마다 한 장' : t!.k === 'tool' ? '포켓몬에게 하나씩' : '차례에 몇 장이든'; g.fillText(s, 26, FH - 25); }
  // how rare it is: one to four cut stones
  for (let j = 0; j < r; j++) { const cx = FW - 27 - j * 14, cy = FH - 30; g.fillStyle = rim[1]; g.beginPath(); g.moveTo(cx, cy - 7); g.lineTo(cx + 5.5, cy); g.lineTo(cx, cy + 7); g.lineTo(cx - 5.5, cy); g.fill(); g.fillStyle = rim[2]; g.beginPath(); g.moveTo(cx, cy - 4); g.lineTo(cx + 2, cy); g.lineTo(cx - 2, cy); g.fill(); }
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
