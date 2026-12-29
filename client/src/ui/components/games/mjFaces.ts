// The 34 마작 tiles' faces, drawn once on one sheet: characters, circles, bamboo, winds, dragons, a small figure in the corner for whoever can't read them. The 3D table takes the whole sheet, the flat tiles one cell each.
export const FW = 108, FH = 146, COLS = 9, ROWS = 4, FACES_W = FW * COLS, FACES_H = FH * ROWS;
const RED = '#b9202c', GREEN = '#1c7a48', BLUE = '#24489c', INK = '#23232c', NUM = '一二三四五六七八九', HONOR = '東南西北白發中', SERIF = '"Noto Serif KR", "Noto Serif CJK KR", "Batang", "AppleMyungjo", "Songti SC", "Yu Mincho", serif';
export const faceCell = (t: number): [number, number] => [(t % 9) * FW, Math.floor(t / 9) * FH];
type G = CanvasRenderingContext2D;
function circle(g: G, x: number, y: number, r: number, c: string) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#fffdf4'; g.beginPath(); g.arc(x, y, r * 0.74, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x, y, r * 0.5, 0, 7); g.fill(); g.fillStyle = '#fffdf4'; for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; g.beginPath(); g.arc(x + Math.cos(a) * r * 0.27, y + Math.sin(a) * r * 0.27, r * 0.1, 0, 7); g.fill(); } }
function cane(g: G, x: number, y: number, h: number, c: string, w = 13, lean = 0) { g.save(); g.translate(x, y); g.rotate(lean); g.fillStyle = c; for (const s of [-1, 1]) { g.beginPath(); g.roundRect(-w / 2, s < 0 ? -h / 2 : 1.5, w, h / 2 - 1.5, w * 0.4); g.fill(); } g.fillStyle = '#ffffff70'; g.fillRect(-w * 0.18, -h / 2 + 4, w * 0.2, h - 8); g.fillStyle = c; for (const k of [-h / 2, 0, h / 2]) { g.beginPath(); g.roundRect(-w * 0.68, k - 2.5, w * 1.36, 5, 2.5); g.fill(); } g.restore(); }
const L = 30, R = 78, M = 54;
/** where the circles lie, by number: x, y, colour */
const PIN: Record<number, [number, number, string][]> = {
  2: [[M, 42, GREEN], [M, 104, BLUE]], 3: [[26, 34, BLUE], [M, 73, RED], [82, 112, GREEN]], 4: [[L, 42, BLUE], [R, 42, GREEN], [L, 104, GREEN], [R, 104, BLUE]], 5: [[27, 36, BLUE], [81, 36, GREEN], [M, 73, RED], [27, 110, GREEN], [81, 110, BLUE]],
  6: [[L, 32, GREEN], [R, 32, GREEN], [L, 78, RED], [R, 78, RED], [L, 114, RED], [R, 114, RED]], 7: [[24, 24, GREEN], [M, 38, GREEN], [84, 52, GREEN], [L, 86, RED], [R, 86, RED], [L, 119, RED], [R, 119, RED]],
  8: [27, 58, 89, 120].flatMap((y): [number, number, string][] => [[L + 4, y, BLUE], [R - 4, y, BLUE]]), 9: [30, 73, 116].flatMap((y, i): [number, number, string][] => [22, M, 86].map(x => [x, y, [GREEN, RED, BLUE][i]!])),
};
function sou(g: G, n: number) {
  const row = (y: number, h: number, xs: [number, string][]) => { for (const [x, c] of xs) cane(g, x, y, h, c); };
  if (n === 1) { cane(g, M, 76, 92, GREEN, 24); cane(g, M, 76, 40, RED, 24); for (const s of [-1, 1]) { g.fillStyle = GREEN; for (const [y, l] of [[44, 26], [66, 30], [100, 26]] as const) { g.beginPath(); g.moveTo(M + s * 13, y); g.quadraticCurveTo(M + s * (13 + l * 0.7), y - 16, M + s * (13 + l), y - 14); g.quadraticCurveTo(M + s * (13 + l * 0.6), y + 3, M + s * 13, y + 5); g.fill(); } } }
  else if (n === 2) { row(43, 50, [[M, GREEN]]); row(104, 50, [[M, BLUE]]); } else if (n === 3) { row(43, 50, [[M, GREEN]]); row(104, 50, [[L, GREEN], [R, GREEN]]); } else if (n === 4) { row(43, 50, [[L, GREEN], [R, BLUE]]); row(104, 50, [[L, BLUE], [R, GREEN]]); }
  else if (n === 5) { row(43, 50, [[25, GREEN], [83, BLUE]]); row(104, 50, [[25, BLUE], [83, GREEN]]); row(73, 50, [[M, RED]]); } else if (n === 6) { row(43, 50, [[25, GREEN], [M, GREEN], [83, GREEN]]); row(104, 50, [[25, BLUE], [M, BLUE], [83, BLUE]]); }
  else if (n === 7) { row(32, 34, [[M, RED]]); row(75, 36, [[25, GREEN], [M, GREEN], [83, GREEN]]); row(118, 36, [[25, GREEN], [M, GREEN], [83, GREEN]]); } else if (n === 8) { for (const [y, f] of [[42, 1], [105, -1]] as const) { cane(g, 20, y, 50, f > 0 ? GREEN : BLUE); cane(g, 88, y, 50, f > 0 ? GREEN : BLUE); cane(g, 43, y, 50, f > 0 ? GREEN : BLUE, 12, f * 0.42); cane(g, 65, y, 50, f > 0 ? GREEN : BLUE, 12, -f * 0.42); } }
  else for (const [y, c] of [[31, RED], [74, BLUE], [117, GREEN]] as const) row(y, 36, [[25, c], [M, c], [83, c]]);
}
let sheet: HTMLCanvasElement | null = null; const urls: string[] = [];
export function facesSheet(): HTMLCanvasElement {
  if (sheet) return sheet; const cv = document.createElement('canvas'); cv.width = FACES_W; cv.height = FACES_H; const g = cv.getContext('2d')!; g.fillStyle = '#fffdf4'; g.fillRect(0, 0, FACES_W, FACES_H); g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let t = 0; t < 34; t++) {
    const [x, y] = faceCell(t), n = t % 9 + 1; g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, FW, FH); g.clip(); let small = String(n), ink = INK;
    if (t < 9) { g.fillStyle = BLUE; g.font = `900 58px ${SERIF}`; g.fillText(NUM[t]!, M + 2, 45); g.fillStyle = RED; g.font = `900 62px ${SERIF}`; g.fillText('萬', M + 2, 106); ink = RED; }
    else if (t < 18) { ink = BLUE; if (n === 1) { circle(g, M, 76, 42, GREEN); circle(g, M, 76, 20, RED); } else for (const [cx, cy, c] of PIN[n]!) circle(g, cx, cy, n < 5 ? 23 : n < 7 ? 19 : 14.5, c); }
    else if (t < 27) { ink = GREEN; sou(g, n); }
    else { const k = t - 27; small = '동남서북백발중'[k]!; ink = k === 5 ? GREEN : k === 6 ? RED : INK; if (k === 4) { g.strokeStyle = BLUE; g.lineWidth = 6; g.strokeRect(21, 25, FW - 42, FH - 50); g.lineWidth = 2.5; g.strokeRect(29, 33, FW - 58, FH - 66); } else { g.fillStyle = ink; g.font = `900 88px ${SERIF}`; g.fillText(HONOR[k]!, M, 78); } }
    g.font = '900 25px system-ui, sans-serif'; g.lineWidth = 6; g.strokeStyle = '#fffdf4'; g.lineJoin = 'round'; g.strokeText(small, t < 27 ? 14 : 17, 18); g.fillStyle = ink; g.fillText(small, t < 27 ? 14 : 17, 18); g.restore();
  }
  return (sheet = cv);
}
/** one face as a picture */
export function faceUrl(t: number): string { return (urls[t] ??= (() => { const cv = document.createElement('canvas'); cv.width = FW; cv.height = FH; const [x, y] = faceCell(t); cv.getContext('2d')!.drawImage(facesSheet(), -x, -y); return cv.toDataURL(); })()); }
