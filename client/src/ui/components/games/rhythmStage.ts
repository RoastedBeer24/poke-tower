// The stage of 포켓몬 리듬 스테이지: a small picture (one pixel = two to four on the screen) painted anew each frame: curtain, floor, lamps and their beams on the beat, and the
// crowd before it (the town's own followers, seen from behind). The dancers themselves are the battle sprites, laid over it by RhythmField.
import { followerSprite, type FollowerSprite } from '../../follow';

export const SW = 240, SH = 170, FLOOR = 112;
const BEAMS = [[255, 96, 140], [96, 190, 255], [255, 214, 96], [150, 240, 140], [200, 130, 255]] as const;
const CROWD = ['pikachu', 'eevee', 'jigglypuff', 'psyduck', 'marill', 'togepi', 'bulbasaur', 'squirtle', 'charmander', 'mudkip', 'piplup', 'snivy', 'clefairy', 'teddiursa', 'wooper', 'pachirisu'];
interface Guest { s: FollowerSprite; img: HTMLImageElement; x: number; y: number; ph: number }
const hash = (n: number) => { let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; return ((x >>> 0) % 1000) / 1000; };

export class Stage {
  private base: HTMLCanvasElement; private crowd: Guest[] = [];
  constructor(private c: HTMLCanvasElement, seed: number) {
    c.width = SW; c.height = SH; this.base = this.paint();
    const l = [...CROWD].sort((a, b) => hash(seed + a.length * 31 + a.charCodeAt(1)) - hash(seed + b.length * 31 + b.charCodeAt(1)));
    for (let i = 0; i < 13; i++) { const s = followerSprite(l[i % l.length]!); if (!s) continue; const img = new Image(); img.src = s.url; this.crowd.push({ s, img, x: 10 + (i % 7) * 36 + (i > 6 ? 18 : 0), y: i > 6 ? 148 : 168, ph: hash(i * 7 + seed) }); }
    this.crowd.sort((a, b) => a.y - b.y);
  }
  /** What never moves: curtain with its folds, boards, the edge of the stage, speakers, the lamps' rail. */
  private paint() {
    const b = document.createElement('canvas'); b.width = SW; b.height = SH; const g = b.getContext('2d')!, px = (x: number, y: number, w: number, h: number, f: string) => { g.fillStyle = f; g.fillRect(x, y, w, h); };
    px(0, 0, SW, SH, '#0c0a18'); const F = ['#2a1238', '#341646', '#431c56', '#4e2262', '#431c56', '#341646'];
    for (let x = 0; x < SW; x++) px(x, 14, 1, FLOOR - 34, F[Math.floor(((x + 3) % 18) / 3)]!); for (let x = 0; x < SW; x += 18) px(x + 6, FLOOR - 22, 9, 2, '#5e2a72');
    for (let y = FLOOR - 20; y < 134; y++) { const k = (y - FLOOR + 20) / 40; px(0, y, SW, 1, `rgb(${74 + k * 34},${46 + k * 24},${48 + k * 18})`); } for (let i = -9; i <= 9; i++) { g.strokeStyle = 'rgba(30,14,24,.55)'; g.beginPath(); g.moveTo(SW / 2 + i * 14 + 0.5, FLOOR - 20); g.lineTo(SW / 2 + i * 22 + 0.5, 134); g.stroke(); }
    px(0, 134, SW, 3, '#c9973e'); px(0, 137, SW, 1, '#7a5520'); px(0, 138, SW, 32, '#171226'); for (let x = 4; x < SW; x += 16) { px(x, 142, 10, 6, '#221a38'); px(x + 4, 144, 2, 2, '#ffd97a'); }
    for (const x of [6, SW - 34]) { px(x, 66, 28, 62, '#15131f'); px(x + 1, 67, 26, 60, '#25223a'); for (const [y, r] of [[82, 10], [110, 11]] as const) { for (const [q, f] of [[r, '#0d0c14'], [r - 2, '#3b3658'], [r - 5, '#1b1928'], [r - 8, '#6a639a']] as const) { g.fillStyle = f; for (let v = -q; v <= q; v++) { const w = Math.floor(Math.sqrt(q * q - v * v)); g.fillRect(x + 14 - w, y + v, w * 2, 1); } } } }
    px(0, 8, SW, 2, '#5c5876'); px(0, 13, SW, 1, '#403c58'); for (let x = 0; x < SW; x += 8) { g.strokeStyle = '#4d4966'; g.beginPath(); g.moveTo(x + 0.5, 9); g.lineTo(x + 4.5, 13); g.lineTo(x + 8.5, 9); g.stroke(); }
    return b;
  }
  /** `beat` = beats since the first one; `heat` 0-1 = how long the combo is; `low` = no beams (less motion). */
  draw(beat: number, heat: number, low: boolean) {
    const g = this.c.getContext('2d')!; g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.imageSmoothingEnabled = false; g.drawImage(this.base, 0, 0); const n = Math.floor(beat), f = beat - n, hit = beat < 0 ? 0 : (1 - f) ** 2;
    const lamps = 5; g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < lamps; i++) {
      const c = BEAMS[(i + Math.floor(n / 4) + 50) % BEAMS.length]!, on = (0.05 + 0.12 * heat) + hit * (0.05 + 0.16 * heat) * ((n + i) % 2 ? 1 : 0.35), x0 = 24 + i * 48, sway = low ? 0 : Math.sin(beat * Math.PI / 4 + i * 1.3) * (10 + 26 * heat), x1 = x0 + (SW / 2 - x0) * 0.35 + sway;
      if (!low) for (let y = 16; y < 130; y += 2) { const k = (y - 16) / 114, w = 3 + k * 20, x = x0 + (x1 - x0) * k; g.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${(on * (1 - k * 0.55)).toFixed(3)})`; g.fillRect(Math.round(x - w / 2), y, Math.round(w), 2); }
      g.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${(on * 1.3).toFixed(3)})`; for (let v = -4; v <= 4; v++) { const w = Math.round(17 * Math.sqrt(1 - (v / 5) ** 2)); g.fillRect(Math.round(x1) - w, 126 + v, w * 2, 1); }
      g.globalCompositeOperation = 'source-over'; g.fillStyle = '#3d3956'; g.fillRect(x0 - 4, 12, 8, 6); g.fillStyle = `rgb(${c.map(q => Math.round(q * (0.55 + 0.45 * hit))).join()})`; g.fillRect(x0 - 3, 17, 6, 2); g.globalCompositeOperation = 'lighter';
    }
    g.globalCompositeOperation = 'source-over';
    // the crowd hops higher the longer the combo
    for (const q of this.crowd) { if (!q.img.complete || !q.img.naturalWidth) continue; const b = beat + q.ph * 0.25, k = Math.abs(Math.sin(b * Math.PI / (heat > 0.5 ? 1 : 2))), up = beat < 0 || low ? 0 : Math.round(k * (1 + heat * 7)), fr = q.s.frame('up', Math.floor(b * 2) & 1), dim = 0.62 + 0.26 * heat + 0.1 * hit; g.filter = `brightness(${dim.toFixed(2)})`; g.drawImage(q.img, fr.sx, fr.sy, q.s.w, q.s.h, Math.round(q.x - q.s.w / 2), Math.round(q.y - q.s.h - up + 8), q.s.w, q.s.h); }
    g.filter = 'none';
  }
}
