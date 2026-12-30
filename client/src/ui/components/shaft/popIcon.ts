// A find's picture as one small image of its own (the town's engine throws it up out of the rock): the ores share a sheet, the items another.
import { BOX, ORE_PIC } from '../orePic';
const BASE = import.meta.env.BASE_URL, kept = new Map<string, Promise<string | null>>();
const cut = (src: string, x: number, y: number, w: number, h: number) => new Promise<string | null>(done => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d')!.drawImage(im, x, y, w, h, 0, 0, w, h); done(c.toDataURL()); }; im.onerror = () => done(null); im.src = src; });
export function popIcon(f: string): Promise<string | null> {
  const was = kept.get(f); if (was) return was; let p: Promise<string | null>; const k = ORE_PIC[f as never] as string | undefined;
  if (!k) p = Promise.resolve(`${BASE}gameicons/cat_item.png`); else if (k.startsWith('img:')) p = Promise.resolve(`${BASE}${k.slice(4)}.png`); else if (k.startsWith('dig:')) p = Promise.resolve(`${BASE}dig/objects/${k.slice(4)}.png`); else { const [l, t, r, b] = BOX[k]!; p = cut(`${BASE}region/forge_tiles.png`, l, t, r - l, b - t); }
  kept.set(f, p); return p;
}
