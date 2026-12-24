// 도감 감상 (2026-12): a seen Pokemon's cry, a size comparison beside the protagonist and where it lives (wild places and fishing
// spots). Used by the 목격 도감's detail panel (SightDex) and the 장소별 page (UnifiedDex).
import { useEffect, useRef } from 'react';
import { species, koSpecies } from '../../game/dex';
import { WILD, WILD_PLACE_NAME } from '../../game/townLife';
import { FISH, POOL_KO } from '../../game/games/fishing';
import { monStaticNum } from '../assets';
import { playCry } from '../audio';
import { useMeta } from './games/frame';
import { heroOf } from '../avatars';

/** The protagonist's height in metres (HGSS's Ethan / Lyra, about a child's height). */
export const HERO_M = 1.5;
const BOX_H = 150;

/** The visible rows of an image (its bounding box), measured once per URL. */
const boxCache = new Map<string, { x: number; y: number; w: number; h: number }>();
function measure(img: HTMLImageElement, key: string) {
  const hit = boxCache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0);
  let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
  try {
    const d = g.getImageData(0, 0, c.width, c.height).data;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3]! > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  } catch { x0 = 0; y0 = 0; x1 = c.width - 1; y1 = c.height - 1; }
  const b = x1 < 0 ? { x: 0, y: 0, w: c.width, h: c.height } : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  boxCache.set(key, b);
  return b;
}
const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = no; i.src = src; });

/** The Pokemon and the protagonist side by side, both drawn to scale on one canvas. */
export function SizeCompare({ sp }: { sp: string }) {
  const meta = useMeta();
  const cv = useRef<HTMLCanvasElement>(null);
  const s = species(sp), hm = s.heightm || 1;
  const hero = heroOf(meta);
  useEffect(() => {
    let live = true;
    void Promise.all([load(`${import.meta.env.BASE_URL}trainers/hero_${hero}.png`), load(monStaticNum(s.num))]).then(([hi, mi]) => {
      const c = cv.current;
      if (!live || !c) return;
      const hb = measure(hi, `hero_${hero}`), mb = measure(mi, `mon:${s.num}`);
      const tall = Math.max(HERO_M, hm), px = (BOX_H - 10) / tall;   // pixels per metre
      const heroH = HERO_M * px, monH = hm * px;
      const heroW = hb.w * (heroH / hb.h), monW = mb.w * (monH / mb.h);
      const W = Math.ceil(heroW + monW + 40);
      c.width = Math.max(220, W); c.height = BOX_H;
      const g = c.getContext('2d')!;
      g.clearRect(0, 0, c.width, c.height);
      g.imageSmoothingEnabled = false;
      g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, BOX_H - 4, c.width, 4);
      g.drawImage(hi, hb.x, hb.y, hb.w, hb.h, 12, BOX_H - 4 - heroH, heroW, heroH);
      g.drawImage(mi, mb.x, mb.y, mb.w, mb.h, 28 + heroW, BOX_H - 4 - monH, Math.max(1, monW), Math.max(1, monH));
    }).catch(() => undefined);
    return () => { live = false; };
  }, [sp, hero]);
  return (
    <div className="col" style={{ gap: 2, alignItems: 'flex-start' }}>
      <canvas ref={cv} height={BOX_H} width={220} className="dex-size" />
      <span className="muted" style={{ fontSize: 11 }}>키 {hm} m · 몸무게 {s.weightkg} kg (주인공 키 {HERO_M} m 기준)</span>
    </div>
  );
}

/** Where a kind lives: the wild places (with their conditions elsewhere) and the fishing spots. */
export function habitatOf(sp: string): string[] {
  const out = new Set<string>();
  for (const w of WILD) if (w.sp === sp) for (const p of w.where) out.add(WILD_PLACE_NAME[p as keyof typeof WILD_PLACE_NAME] ?? p);
  for (const f of FISH) if (f.id === sp) for (const p of f.pools) out.add(`${POOL_KO[p]} 낚시`);
  return [...out];
}

/** Cry button + size + habitat, for a Pokemon already seen. */
export function DexExtras({ sp }: { sp: string }) {
  const where = habitatOf(sp);
  return (
    <div className="col" style={{ gap: 6 }}>
      <div className="row" style={{ gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
        <button className="btn small" onClick={() => playCry(sp)} title={`${koSpecies(sp)}의 울음소리`}>🔊 울음소리</button>
        <span className="muted" style={{ fontSize: 12 }}>서식지: {where.length ? where.join(' · ') : '야외에서는 볼 수 없어요'}</span>
      </div>
      <SizeCompare sp={sp} />
    </div>
  );
}
