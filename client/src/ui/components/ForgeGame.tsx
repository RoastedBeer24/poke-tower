import { howtoOpen } from './bits';
// 대장일 미니게임 (game/forgeGame.ts has the rules): the fire, the anvil, the trough and the grindstone, drawn on one
// canvas from the smithy props (public/forge/props, redrawn with PixelLab from the smithy sheet; the billet and the
// hammer generated with PixelLab in the same style), the metal tinted by its heat, pixelfx effects on top and
// ElevenLabs sounds (forgeFx.ts). The piece turns from a bar into the thing being made: its own icon (public/forge/goods,
// tools/forgegoods.py; a held item's bag icon). No way out while it runs (owner's call): the window ends only with 받기.
import { CATCH_BALLS } from '../../game/catch';
import { useEffect, useRef, useState } from 'react';
import { Modal } from './bits';
import { Kbd } from './Kbd';
import { keyFor, keyOf } from '../keymap';
import { smithTuning, gradeOf, GRADES, type Recipe, type Place } from '../../game/forge';
import { currentSlot } from '../store';
import { newRun, knobs, step, act, scoreOf, heatColor, glowOf, heatName, moveTo, segsOf, beatOff, powerOf, BURN, COLD, SOAK, SCORCH_AT, BEAT_T, POWER_AT, SHAPES, type Run } from '../../game/forgeGame';
import { itemSrcs } from '../assets';
import { useBeat, BEAT } from '../beat';
import { BeatBanner } from './BeatBanner';

/** The caption of the beat into each step. */
const STEP_BANNER: Record<Run['phase'], string> = { heat: '다시 화로로', forge: '모루 위로!', quench: '이제 담금질', grind: '숫돌 앞으로', done: '완성!' };
import { preloadForgeFx, fxIndex, drawFx, forgeSound, forgeLoop, buzz, type Playing, type FxName } from '../forgeFx';

const W = 440, H = 180;
const IMG = ['furnace', 'anvil', 'trough', 'tongs', 'grindstone', 'billet', 'hammer'] as const;
type ImgKey = typeof IMG[number];
const images: Partial<Record<ImgKey, HTMLImageElement>> = {};
const img = (k: ImgKey) => {
  let im = images[k];
  if (!im) { im = new Image(); im.src = `${import.meta.env.BASE_URL}forge/props/${k}.png`; images[k] = im; }
  return im;
};
const ready = (im: HTMLImageElement) => im.complete && im.naturalWidth > 0;
const stars = (g: number) => '★'.repeat(g) + '☆'.repeat(3 - g);
const rgb = (c: [number, number, number], a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

/** The thing being made: a held item's own bag icon, else the recipe's icon in public/forge/goods. */
export const productSrc = (r: Recipe) => (r.held ? itemSrcs(r.held)[0]! : r.ball ? itemSrcs(CATCH_BALLS[r.ball].item)[0]!
  : r.decor ? `${import.meta.env.BASE_URL}town/chars/${r.decor}.png` : r.bar ? `${import.meta.env.BASE_URL}forge/ores/${r.bar}.png` : `${import.meta.env.BASE_URL}forge/goods/${r.icon ?? r.id}.png`);
const products: Record<string, HTMLImageElement> = {};
function productOf(r: Recipe) {
  let im = products[r.id];
  if (!im) { im = new Image(); im.src = productSrc(r); products[r.id] = im; }
  return im;
}
/** The piece canvas: PW x PH. The bar (8 tall) lies on its bottom line (y BASE); the finished thing stands on the same
 * line, fitted into a BOX x BOX square in the middle. Drawn centred, so `drawPiece(cx, cy, s)` puts the line at cy + 18s. */
const PW = 52, PH = 40, BASE = 38, BOX = 36;
/** Each segment shows the rough bar turning into the finished thing as its work is done (a vertical slice of each),
 * a struck segment flashes, and the whole piece is tinted by its heat. Drawn once a frame into `off`. */
function paintPiece(off: HTMLCanvasElement, run: Run, shaped: boolean, prod: HTMLImageElement, flash?: { seg: number; a: number }) {
  const g = off.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, PW, PH);
  const b = img('billet');
  if (!ready(b)) return;
  const pr = ready(prod) ? prod : null;
  const n = run.faces[0]!.length;
  // the icon keeps its shape: fitted into the box, standing on the bottom line
  const k = pr ? Math.min(BOX / pr.naturalWidth, BOX / pr.naturalHeight) : 1;
  const iw = pr ? pr.naturalWidth * k : 0, ih = pr ? pr.naturalHeight * k : 0, ix = (PW - iw) / 2, iy = BASE - ih;
  for (let i = 0; i < n; i++) {
    const x0 = Math.round((i * PW) / n), x1 = Math.round(((i + 1) * PW) / n);
    const need = run.need[0]![i]! + run.need[1]![i]!;
    const p = shaped || !need ? 1 : 1 - (Math.max(0, run.faces[0]![i]!) + Math.max(0, run.faces[1]![i]!)) / need;
    g.globalAlpha = 1 - p; g.drawImage(b, x0, 0, x1 - x0, 16, x0, BASE - 8, x1 - x0, 8);
    const a0 = Math.max(x0, ix), a1 = Math.min(x1, ix + iw);
    if (pr && a1 > a0) { g.globalAlpha = p; g.drawImage(pr, (a0 - ix) / k, 0, (a1 - a0) / k, pr.naturalHeight, a0, iy, a1 - a0, ih); }
    if (flash && flash.seg === i && flash.a > 0) {
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-atop';
      g.fillStyle = `rgba(255,240,200,${flash.a})`; g.fillRect(x0, 0, x1 - x0, PH);
      g.globalCompositeOperation = 'source-over';
    }
  }
  g.globalAlpha = 1;
  const glow = glowOf(run.temp);
  if (glow > 0) {
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = rgb(heatColor(run.temp), Math.min(0.92, 0.25 + glow * 0.75));
    g.fillRect(0, 0, PW, PH);
    g.globalCompositeOperation = 'source-over';
  }
}

export function ForgeGame({ r, repair, place = 'town', onDone, onExit }: { r: Recipe; repair?: boolean; place?: Place; onDone: (q: number) => void; onExit: () => void }) {
  const [tune] = useState(() => smithTuning(currentSlot().meta, place, !repair && !r.tool && !r.bar && !r.master));
  const [k] = useState(() => knobs(r, tune));
  const run = useRef<Run>(newRun(r, !!repair));
  const beat = useBeat(); // a pause between the steps: no input, the metal waits
  const [, force] = useState(0);
  const cv = useRef<HTMLCanvasElement>(null), fxc = useRef<HTMLCanvasElement>(null), lcv = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const fx = useRef<{ list: Playing[]; loop: Playing | null; ix: Record<string, { layers: Playing['layers'] }> | null }>({ list: [], loop: null, ix: null });
  const swing = useRef(0);          // ms of the last strike (the hammer's swing)
  const lastSpark = useRef(0);
  const lastBeat = useRef(-1), beatAt = useRef(0);
  const msg = useRef('');
  const settled = useRef(false);
  const armed = useRef(false);
  const play = (name: FxName, x: number, y: number, s = 1) => {
    const e = fx.current.ix?.[name];
    if (e) fx.current.list.push({ layers: e.layers, start: performance.now(), x, y, k: s });
  };
  const shake = () => { const el = stage.current; if (!el) return; el.classList.remove('forge-shake'); void el.offsetWidth; el.classList.add('forge-shake'); };

  // Where things are on the 440x180 stage: PIECE_FORGE = the piece's centre and scale on the anvil (its bottom line on
  // the anvil's face); `top` = the top of the bar there (where the hammer lands).
  const PIECE_FORGE = { x: 220, y: 55, s: 2.4, top: 55 + 10 * 2.4 };
  /** The bar's span on the anvil (stage px): the hammer's place 0-1 maps onto it. */
  const barL = PIECE_FORGE.x - (PW / 2) * PIECE_FORGE.s, barW = PW * PIECE_FORGE.s;
  const prod = productOf(r);
  const hitstop = useRef(0);         // ms until which the hammer's hit holds everything still
  const flash = useRef<{ seg: number; t: number } | null>(null);
  const dipAt = useRef(0);           // when the piece went into the water (it sinks out of sight)
  const flipAt = useRef(0);          // when the bar was turned over (a short flip on the anvil)
  const fade = useRef({ phase: '' as string, t: 0 });
  const segX = (i: number) => barL + ((i + 0.5) * barW) / segsOf(run.current).length;
  const atX = (x: number) => barL + x * barW;

  // Sounds and effects for what the rules report.
  const react = () => {
    const R = run.current, e = R.event;
    if (!e) return;
    R.event = null;
    if (e.k === 'pull') { forgeSound('pull'); play('pull', 112, 136, 0.9); msg.current = e.q >= 0.95 ? '딱 좋은 색이다!' : e.q >= 0.6 ? '조금 아쉬운 색' : R.temp < k.band[0] ? '덜 달궈졌다…' : '너무 달궜다…'; }
    else if (e.k === 'burn') { forgeSound('burn', 0.8); play('burn', 112, 132, 0.9); msg.current = '쇠가 타고 있다! 어서 꺼내자!'; }
    else if (e.k === 'strike') {
      const x = atX(e.x), y = PIECE_FORGE.top + 6;
      const beatTxt = e.onBeat ? (e.combo >= 2 ? ` · 박자 콤보 ${e.combo}!` : ' · 박자 딱!') : '';
      if (e.over) { forgeSound('ping', 0.6); play('over', x, y, 0.9); msg.current = '너무 세게 쳤다… 쇠가 얇아진다'; buzz(10); }
      else if (e.seam) { forgeSound('thud', 0.7); play('warm', x, y, 0.8); buzz(15); msg.current = '이음매를 쳤다… 힘이 양쪽으로 나뉜다' + beatTxt; }
      else if (e.warm) { forgeSound('thud', 0.6); forgeSound('ping', 0.35); play('warm', x, y); buzz(15); msg.current = '쇠가 식어 간다… 덜 펴진다' + beatTxt; }
      else if (e.power >= 3) { forgeSound('thud'); forgeSound('clang', 0.5); play('hot', x, y, 1.15); shake(); buzz(35); msg.current = '쾅!! 힘껏 내리쳤다' + beatTxt; }
      else if (e.power === 2) { forgeSound('thud'); play('hot', x, y); shake(); buzz(25); msg.current = '쾅! 쇠가 쭉 펴진다' + beatTxt; }
      else { forgeSound('thud', 0.55); play('warm', x, y, 0.8); buzz(12); msg.current = '톡, 살살 다듬었다' + beatTxt; }
      if (e.onBeat && e.combo >= 2) forgeSound('tick', 0.5);
      hitstop.current = performance.now() + (e.power >= 2 ? 70 : 45);
      flash.current = { seg: e.seg, t: performance.now() };
    } else if (e.k === 'crack') { forgeSound('crack'); play('crack', segX(e.seg), PIECE_FORGE.top + 6); shake(); buzz([20, 30, 20]); msg.current = '쩍! 식은 쇠에 금이 갔다'; }
    else if (e.k === 'shaped') { forgeSound('thud'); play('shaped', 220, PIECE_FORGE.top + 6); msg.current = r.bar ? '반듯한 주괴가 됐다!' : repair ? '모양이 잡혔다. 이제 숫돌에 갈자' : '모양이 잡혔다! 이제 담금질'; }
    else if (e.k === 'flip') { forgeSound('clank', 0.6); flipAt.current = performance.now(); msg.current = e.auto ? '이쪽 면은 다 폈다! 뒤집어서 반대쪽' : '쇠를 뒤집었다'; }
    else if (e.k === 'reheat') { forgeSound('bellows', 0.6); msg.current = '다시 화로에 넣었다'; }
    else if (e.k === 'dip') { dipAt.current = performance.now(); forgeSound('quench', 0.7 + e.q * 0.3); play('quench', 220, 112, 0.8); msg.current = '치익— 물속에서 식는 중…'; }
    else if (e.k === 'soaked') { play('steam', 186, 50, 0.6); msg.current = '담금질 끝! 숫돌에 갈자'; }
    else if (e.k === 'sharp') msg.current = e.q >= 0.9 ? (r.id === 'sickle' ? '날이 시퍼렇게 섰다!' : '반짝반짝 광이 난다!') : '갈기는 했지만 군데군데 탔다';
  };

  // The loops (fire, soak, grindstone) and the drawing.
  useEffect(() => {
    void preloadForgeFx();
    IMG.forEach(img);
    void fxIndex().then(ix => { fx.current.ix = ix; });
    const fire = forgeLoop('fire'), soak = forgeLoop('soak'), press = forgeLoop('press');
    const off = document.createElement('canvas'); off.width = PW; off.height = PH;
    let raf = 0, last = performance.now();
    const tick = (now: number) => {
      const dt = howtoOpen() ? 0 : Math.min(0.05, (now - last) / 1000); last = now; // paused while its explanation is open
      const R = run.current;
      // a hammer blow holds the moment for a few frames (hitstop): the marker waits, the fire keeps burning
      step(R, k, beat.busy() || (R.phase === 'forge' && now < hitstop.current) ? 0 : dt);
      react();
      if (fade.current.phase !== R.phase) {
        // A new step: let go of whatever was held, and give it a moment (a press must start anew afterwards).
        if (fade.current.phase) {
          R.bellows = false; R.press = false; R.move = 0; held.current.clear();
          beat.start(R.phase === 'done' ? BEAT.result : BEAT.step, STEP_BANNER[R.phase]);
        }
        fade.current = { phase: R.phase, t: fade.current.phase ? now : 0 };
      }
      // the anvil's beat: a tick each beat while forging
      if (R.phase === 'forge') {
        const b = Math.floor(R.beat / BEAT_T);
        if (b !== lastBeat.current) { lastBeat.current = b; beatAt.current = now; forgeSound('tick', 0.22); }
      }
      // loops follow the game
      fire.set(R.phase === 'heat' ? 0.3 + R.temp * 0.7 : R.phase === 'forge' ? 0.15 : 0);
      soak.set(R.phase === 'quench' && R.dipped ? 1 : 0);
      press.set(R.phase === 'grind' && R.press ? 0.3 + R.pressure * 0.7 : 0);
      const F = fx.current;
      // the fire burns while the piece is in it; bubbles while it soaks
      const want: FxName | null = R.phase === 'heat' ? 'fire' : R.phase === 'quench' && R.dipped ? 'bubbles' : null;
      if (want && F.ix?.[want] && F.loop?.layers !== F.ix[want]!.layers) F.loop = { layers: F.ix[want]!.layers, start: now, x: want === 'fire' ? 111 : 220, y: want === 'fire' ? 150 : 118, k: want === 'fire' ? 1 : 0.4 }; // the bubbles stay at the water, not up in the air
      if (!want) F.loop = null;
      if (F.loop && want === 'fire') { F.loop.k = 0.45 + R.temp * 0.5; F.loop.alpha = R.bellows ? 1 : 0.7; }
      if (R.phase === 'grind' && R.press && now - lastSpark.current > 110) { lastSpark.current = now; play(R.pressure > SCORCH_AT ? 'scorch' : 'grind', 180 + Math.random() * 12, 62, 0.5 + R.pressure * 0.6); }

      const c = cv.current, g = c?.getContext('2d'), fc = fxc.current?.getContext('2d'), lc = lcv.current?.getContext('2d');
      if (c && g && fc && lc) {
        g.clearRect(0, 0, W, H);
        g.imageSmoothingEnabled = false;
        const shaped = R.phase === 'quench' || R.phase === 'grind' || R.phase === 'done';
        const fl = flash.current, ft = fl ? (now - fl.t) / 140 : 1;
        paintPiece(off, R, shaped, prod, fl && ft < 1 && R.phase === 'forge' ? { seg: fl.seg, a: 0.6 * (1 - ft) } : undefined);
        const glow = glowOf(R.temp);
        /** the piece centred on (cx, cy), s times its size; its bottom line is at cy + 18s */
        const drawPiece = (cx: number, cy: number, s: number) => {
          g.save();
          if (glow > 0.25) { g.shadowColor = rgb(heatColor(R.temp), 0.9); g.shadowBlur = 6 + glow * 14; }
          g.drawImage(off, Math.round(cx - (PW / 2) * s), Math.round(cy - (PH / 2) * s), PW * s, PH * s);
          g.restore();
        };
        const prop = (key: ImgKey, x: number, y: number, s: number) => { const im = img(key); if (ready(im)) g.drawImage(im, x, y, im.width * s, im.height * s); };
        if (R.phase === 'heat') {
          // warm light on the stage, the furnace, the bar in its mouth
          const grd = g.createRadialGradient(120, 140, 10, 120, 140, 200);
          grd.addColorStop(0, `rgba(255,140,40,${0.12 + R.temp * 0.25})`); grd.addColorStop(1, 'rgba(255,140,40,0)');
          g.fillStyle = grd; g.fillRect(0, 0, W, H);
          // the bar lies in the furnace's mouth, its far end in the fire (the flames are drawn over it)
          prop('furnace', 46, 4, 2);
          drawPiece(176, 94, 3);
        } else if (R.phase === 'forge') {
          prop('anvil', 169, 86, 3);
          // turned over: the bar squashes to a line and back
          const ft = (now - flipAt.current) / 220;
          if (ft < 1) {
            g.save(); g.translate(0, PIECE_FORGE.top + 6); g.scale(1, Math.abs(Math.cos(ft * Math.PI))); g.translate(0, -(PIECE_FORGE.top + 6));
            drawPiece(PIECE_FORGE.x, PIECE_FORGE.y, PIECE_FORGE.s); g.restore();
          } else drawPiece(PIECE_FORGE.x, PIECE_FORGE.y, PIECE_FORGE.s);
          // the finished shape (a dashed line on the bar's top) and what still bulges over it, glowing with the heat
          const segs = segsOf(R), n = segs.length, top = PIECE_FORGE.top, hc = heatColor(Math.max(R.temp, 0.45));
          g.save();
          g.setLineDash([4, 3]); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1;
          g.beginPath(); g.moveTo(barL, top + 0.5); g.lineTo(barL + barW, top + 0.5); g.stroke(); g.setLineDash([]);
          segs.forEach((left, i) => {
            const x0 = barL + (i * barW) / n + 1, w = barW / n - 2;
            if (left > 0) {
              // one block per blow-unit of work still left: count them to choose the power
              const h = left * 5;
              g.shadowColor = rgb(hc, 0.9); g.shadowBlur = 6 + glow * 8;
              g.fillStyle = rgb(hc, 0.85); g.fillRect(x0, top - h, w, h);
              g.shadowBlur = 0; g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x0, top - h, w, 1);
              g.fillStyle = 'rgba(40,16,8,.55)';
              for (let u = 1; u < left; u++) g.fillRect(x0 + 1, top - u * 5, w - 2, 1);
              g.strokeStyle = 'rgba(40,16,8,.8)'; g.strokeRect(x0 + 0.5, top - h + 0.5, w - 1, h - 1);
            } else if (left < 0) { g.fillStyle = '#5a8ac0'; g.fillRect(x0, top + 1, w, 2); }
            if (i > 0) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(barL + (i * barW) / n - 0.5, top - 22, 1, 20); }
          });
          g.restore();
          // where the hammer will land; the hammer held by its grip to the right; a strike swings the head down and back
          const hx = atX(R.pos);
          const hm = img('hammer');
          if (ready(hm)) {
            // held up over the bar (so the bulges stay in sight), dropped onto it by a strike
            const t = (now - swing.current) / 200;
            const d = t < 0.3 ? t / 0.3 : t < 1 ? 1 - (t - 0.3) / 0.7 : 0;
            const lift = R.charging ? R.charge * 0.7 : 0;   // raised higher the harder the blow will be
            g.save(); g.translate(hx + 48, top - 6 - 34 * (1 - d) - lift * 8); g.rotate(-0.9 * d + lift * 0.6);
            g.drawImage(hm, -58, -56, 60, 58); g.restore();
          }
          // the beat: a ring closing in on the spot, a flash when the anvil rings
          const off2 = beatOff(R), ph = (R.beat % BEAT_T) / BEAT_T, toNext = 1 - ph;
          g.strokeStyle = `rgba(255,230,150,${0.25 + 0.6 * (1 - toNext)})`; g.lineWidth = 1.5;
          g.beginPath(); g.arc(hx, top - 4, 5 + 22 * toNext, 0, Math.PI * 2); g.stroke();
          const bf = 1 - (now - beatAt.current) / 160;
          if (bf > 0) { g.fillStyle = `rgba(255,240,190,${0.35 * bf})`; g.beginPath(); g.arc(hx, top - 4, 7, 0, Math.PI * 2); g.fill(); }
          if (R.combo >= 2) { g.fillStyle = '#ffe08a'; g.font = 'bold 11px sans-serif'; g.textAlign = 'center'; g.fillText(`콤보 ${R.combo}`, hx, top - 34 - (off2 < 0.1 ? 2 : 0)); g.textAlign = 'start'; }
          g.fillStyle = 'rgba(255,240,180,.75)'; g.fillRect(hx - 1, top - 26, 2, 6);
          g.beginPath(); g.moveTo(hx - 4, top - 26); g.lineTo(hx + 4, top - 26); g.lineTo(hx, top - 21); g.fill();
        } else if (R.phase === 'quench') {
          // held over the trough, then lowered in: it sinks behind the trough's side and only steam shows
          const sink = R.dipped ? Math.min(1, (now - dipAt.current) / 220) : 0;
          drawPiece(220, 34 + sink * 100, 2);
          prop('trough', 126, 90, 3);
        } else if (R.phase === 'grind') {
          // held against the top of the turning wheel; pressing pushes it down (and it trembles)
          prop('grindstone', 128, 58, 3.5);
          const jit = R.press ? (Math.random() - 0.5) * 1.5 : 0;
          drawPiece(186 + jit, 36 + R.pressure * 4, 1.5);
        } else {
          drawPiece(220, 74, 3.6);
        }
        // a short fade between the steps
        const ff = fade.current.t ? 1 - (now - fade.current.t) / 260 : 0;
        if (ff > 0) { g.fillStyle = `rgba(16,10,8,${ff})`; g.fillRect(0, 0, W, H); }
        fc.clearRect(0, 0, W, H); lc.clearRect(0, 0, W, H);
        const list = F.loop ? [F.loop, ...F.list] : F.list;
        F.list = drawFx(fc, lc, list, now).filter(p => p !== F.loop);
      }
      force(n => (n + 1) % 1e6);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); fire.stop(); soak.stop(); press.stop(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const R = run.current;
  const sc = scoreOf(R);
  // The grade is settled the moment it shows (a reload then can't re-roll it).
  useEffect(() => {
    if (R.phase !== 'done' || settled.current) return;
    settled.current = true;
    onDone(sc.q);
    const gr = gradeOf(sc.q + (tune.qBonus ?? 0), tune.masterAt);
    setTimeout(() => { play(`grade${gr}` as FxName, 220, 90, gr >= 3 ? 1 : 0.9); if (gr >= 2) forgeSound('jingle'); else if (gr >= 1) forgeSound('clank', 0.5); }, BEAT.result - 200);
    if (gr >= 3) setTimeout(() => buzz([30, 40, 60]), BEAT.result - 200);
  });

  /** 「그만두기」: the piece is taken as it is, at the lowest quality. */
  const quit = () => { if (settled.current || run.current.phase === 'done') return; settled.current = true; onDone(0); onExit(); };
  const main = (down: boolean) => {
    const P = run.current;
    if (P.phase === 'done') return;
    if (beat.busy()) { if (!down) act(P, k, 'release'); return; }
    // the anvil: hold to raise the hammer, let go to strike
    if (P.phase === 'forge') { if (!down && P.charging) swing.current = performance.now(); act(P, k, down ? 'press' : 'release'); return; }
    if (down && P.phase === 'heat') forgeSound('bellows', 0.7);
    act(P, k, down ? 'press' : 'release');
  };
  const second = () => {
    const P = run.current;
    if (beat.busy()) return;
    if (P.phase === 'heat') act(P, k, 'pull');
    else if (P.phase === 'forge') act(P, k, 'reheat');
  };
  const flip = () => { if (!beat.busy() && run.current.phase === 'forge') act(run.current, k, 'flip'); };
  /** The pointer on the stage: on the anvil it moves the hammer (a press strikes there); elsewhere it is the main button. */
  const stageAt = (e: React.PointerEvent) => {
    const el = stage.current; if (!el) return null;
    const b = el.getBoundingClientRect();
    return { x: ((e.clientX - b.left) / b.width) * W, y: ((e.clientY - b.top) / b.height) * H };
  };
  const onStage = (e: React.PointerEvent, kind: 'down' | 'move' | 'up') => {
    const P = run.current, at = stageAt(e);
    if (!at || P.phase === 'done' || beat.busy()) { if (kind === 'up') main(false); return; }
    if (P.phase === 'forge') {
      if (kind === 'up') { main(false); return; }
      if (kind === 'move' && e.pointerType !== 'mouse' && !e.buttons) return;
      moveTo(P, (at.x - barL) / barW);
      if (kind === 'down') { e.preventDefault(); main(true); }
    } else if (kind === 'down') { e.preventDefault(); main(true); }
    else if (kind === 'up') main(false);
  };
  const held = useRef(new Set<string>());
  const mainRef = useRef(main), secondRef = useRef(second), exitRef = useRef(onExit), flipRef = useRef(flip);
  flipRef.current = flip;
  const beatRef = useRef(beat);
  mainRef.current = main; secondRef.current = second; exitRef.current = onExit;
  useEffect(() => {
    const isMain = (e: KeyboardEvent) => e.key === ' ' || keyOf(e) === keyFor('A') || e.key === 'Enter';
    const kd = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (isMain(e)) { e.preventDefault(); if (run.current.phase === 'done') { if (!beatRef.current.busy()) exitRef.current(); } else mainRef.current(true); }
      else if (e.key === 'e' || e.key === 'E') { e.preventDefault(); secondRef.current(); }
      else if (e.key === 'f' || e.key === 'F') { e.preventDefault(); flipRef.current(); }
      else if (DIRS[e.key]) { e.preventDefault(); held.current.add(e.key); steer(); }
    };
    const ku = (e: KeyboardEvent) => {
      if (isMain(e)) { e.preventDefault(); mainRef.current(false); }
      else if (DIRS[e.key]) { held.current.delete(e.key); steer(); }
    };
    // ←→ / A D move the hammer (held keys add up)
    const DIRS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, a: -1, d: 1, A: -1, D: 1 };
    const steer = () => {
      let mx = 0;
      held.current.forEach(key => { mx += DIRS[key] ?? 0; });
      const P = run.current;
      P.move = beatRef.current.busy() ? 0 : Math.sign(mx);
    };
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
    return () => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); };
  }, []);

  const strip = (band?: [number, number], mark?: number) => (
    // the colours of hot metal, the wanted ones framed: compare with the piece (no needle: read the metal)
    <div style={{ position: 'relative', height: 14, borderRadius: 4, overflow: 'hidden', background: `linear-gradient(90deg, ${[0, 0.2, 0.35, 0.45, 0.55, 0.65, 0.75, 0.85, 0.95, 1].map(t => rgb(heatColor(t))).join(',')})` }}>
      {band && <div style={{ position: 'absolute', left: band[0] * 100 + '%', width: (band[1] - band[0]) * 100 + '%', top: 0, bottom: 0, outline: '2px solid #fff', outlineOffset: -2, boxShadow: '0 0 0 999px rgba(0,0,0,.35)' }} />}
      {mark !== undefined && <div style={{ position: 'absolute', left: `calc(${mark * 100}% - 1px)`, width: 2, top: 0, bottom: 0, background: '#9ad' }} />}
    </div>
  );
  /** The pressure on the wheel: the right one in green (red when it burns). */
  const bar = (v: number, band: [number, number], color: string) => (
    <div style={{ position: 'relative', height: 14, background: 'rgba(0,0,0,.3)', borderRadius: 4, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', left: band[0] * 100 + '%', width: (band[1] - band[0]) * 100 + '%', top: 0, bottom: 0, background: 'rgba(90,200,110,.5)' }} />
      <div style={{ position: 'absolute', left: 0, width: Math.min(100, v * 100) + '%', top: 0, bottom: 0, background: color, opacity: 0.85 }} />
    </div>
  );
  /** The raised hammer's power: 약 / 중 / 강 zones and where the swing is. */
  const powerBar = () => {
    const c = R.charging ? R.charge : 0, pw = powerOf(c);
    const zones: [number, number, string, string][] = [[0, POWER_AT[0], '약 (1)', '#7fb0d8'], [POWER_AT[0], POWER_AT[1], '중 (2)', '#e0b050'], [POWER_AT[1], 1, '강 (3)', '#e0603a']];
    return (
      <div style={{ position: 'relative', height: 14, borderRadius: 4, overflow: 'hidden', background: 'rgba(0,0,0,.35)', fontSize: 10, lineHeight: '14px' }}>
        {zones.map(([a, b, t, col], i) => <div key={t} style={{ position: 'absolute', left: a * 100 + '%', width: (b - a) * 100 + '%', top: 0, bottom: 0, background: col, opacity: R.charging && pw === i + 1 ? 0.9 : 0.35, textAlign: 'center', color: '#111', fontWeight: 700 }}>{t}</div>)}
        {R.charging && <div style={{ position: 'absolute', left: `calc(${c * 100}% - 2px)`, width: 4, top: 0, bottom: 0, background: '#fff', boxShadow: '0 0 4px #000' }} />}
      </div>
    );
  };
  const sh = SHAPES[R.shape];
  const steps = r.bar ? ['가열', '단조'] : repair ? ['가열', '단조', '연마'] : ['가열', '단조', '담금질', '연마'];
  const cur = { heat: 0, forge: 1, quench: 2, grind: repair ? 2 : 3, done: 9 }[R.phase];
  const help = {
    heat: `화로: 버튼을 누르고 있으면 풀무질. 쇠가 아래 띠의 테두리 안 색이 되면 꺼내세요. 흰빛이 되면 쇠가 타요.`,
    forge: `모루(${sh.name}: ${sh.tip}): 망치를 ←→(마우스 · 손가락)로 옮기고, 누르고 있으면 망치를 들어 올려요. 남은 칸 수만큼의 힘(약 1 · 중 2 · 강 3)에서 떼면 내리쳐요. 더 세게 치면 얇아지고, 모루가 울리는 박자에 맞추면 콤보! ${heatName(COLD)}보다 식으면 금이 가요.`,
    quench: R.dipped ? `물속에서 알아서 식고 있어요. (${Math.min(k.soak ?? SOAK, R.soak).toFixed(1)}/${k.soak ?? SOAK}초)` : '물통: 담그기를 누르면 알아서 식혀요.',
    grind: '숫돌: 누르고 있으면 숫돌에 댑니다. 누르는 힘을 초록 구간에 맞추세요. 너무 세면 쇠가 타요.',
    done: '완성!',
  }[R.phase];
  const gr = gradeOf(sc.q + (tune.qBonus ?? 0), tune.masterAt);
  const mainLabel = { heat: '풀무질 (누르고 있기)', forge: '망치 들기 (누르고 떼기)', quench: R.dipped ? '식히는 중…' : '담그기', grind: '숫돌에 대기 (누르고 있기)', done: '받기' }[R.phase];
  const secondLabel = R.phase === 'heat' ? '꺼내기' : R.phase === 'forge' ? '화로로' : '';
  // touch: hold-to-move buttons for the hammer (the stage itself also follows a finger)
  const hold = (key: string) => ({
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); held.current.add(key); window.dispatchEvent(new KeyboardEvent('keydown', { key })); },
    onPointerUp: () => { held.current.delete(key); window.dispatchEvent(new KeyboardEvent('keyup', { key })); },
    onPointerLeave: () => { if (held.current.has(key)) { held.current.delete(key); window.dispatchEvent(new KeyboardEvent('keyup', { key })); } },
  });
  return (
    <Modal title={repair ? `수리: ${r.name}` : r.master ? `걸작 단조: ${r.name}` : `대장일: ${r.name}`} help="forgegame"
      quit={R.phase === 'done' ? undefined : { text: `여기서 그만둘까요?\n${repair ? '가장 낮은 솜씨로 고친 것으로 하고, 사례도 그만큼만 받아요.' : r.master ? '단조를 가장 낮은 품질로 마친 것으로 해요. 바친 재료는 돌아오지 않아요.' : '가장 낮은 등급으로 완성돼요. 재료는 돌아오지 않아요.'}`, on: quit }}>
      <div className="col" style={{ gap: 10, userSelect: 'none', width: 'min(440px, 86vw)' }} data-testid="forge-stage">
        <div className="row" style={{ gap: 4, fontSize: 12, justifyContent: 'center' }}>
          {steps.map((s, i) => <span key={s} className="chip" style={{ opacity: i === cur ? 1 : i < cur ? 0.55 : 0.35, fontWeight: i === cur ? 700 : 400 }}>{i + 1}. {s}</span>)}
        </div>
        <span style={{ fontSize: 12, minHeight: 50 }}>{help}</span>
        <div ref={stage} onPointerDown={e => onStage(e, 'down')} onPointerMove={e => onStage(e, 'move')} onPointerUp={e => onStage(e, 'up')} onPointerCancel={e => onStage(e, 'up')}
          style={{ position: 'relative', width: '100%', aspectRatio: `${W} / ${H}`, borderRadius: 8, overflow: 'hidden', background: 'radial-gradient(ellipse at 50% 85%, #4a3324 0%, #2a1d16 55%, #17110d 100%)', isolation: 'isolate', touchAction: 'none', cursor: R.phase === 'forge' ? 'crosshair' : undefined }}>
          {[cv, fxc, lcv].map((ref, i) => <canvas key={i} ref={ref} width={W} height={H} aria-hidden="true"
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', imageRendering: 'pixelated', pointerEvents: 'none', ...(i === 2 ? { mixBlendMode: 'plus-lighter' as const } : {}) }} />)}
          <BeatBanner beat={beat} />
        </div>
        {/* every step keeps the same rows, so the buttons never move under a finger */}
        <div style={{ minHeight: 14 }}>
          {R.phase === 'heat' ? strip(k.band)
            : R.phase === 'grind' ? bar(R.pressure, k.grindBand, R.pressure > SCORCH_AT ? '#e0503a' : '#f0c05a')
            : R.phase === 'forge' ? powerBar() : null}
        </div>
        <div className="col" style={{ gap: 2, minHeight: 40, alignItems: 'center', textAlign: 'center' }}>
          {R.phase === 'grind' && <span className="muted" style={{ fontSize: 12 }}>{r.id === 'sickle' ? '날 세우기' : '광내기'} {Math.min(100, Math.round(R.sharp * 100))}%</span>}
          {R.phase === 'forge' && <span className="muted" style={{ fontSize: 12 }}>쇠 색: {heatName(R.temp)} · {R.face ? '뒷면' : '앞면'} {segsOf(R).filter(s => s > 0).length}군데 · {R.face ? '앞면' : '뒷면'} {R.faces[1 - R.face]!.filter(s => s > 0).length}군데 남음{R.cracks ? ` · 금 ${R.cracks}` : ''}{R.strikes ? ` · 박자 ${R.onBeat}/${R.strikes}` : ''}</span>}
          {R.phase === 'heat' && R.temp >= BURN && <span style={{ fontSize: 12, color: '#ff8a6a' }}>쇠가 타고 있어요!</span>}
          {msg.current && <b>{msg.current}</b>}
          {R.phase === 'done' && !beat.busy() && <span>품질 {sc.q}점 · <b>{GRADES[gr]}</b> {stars(gr)}</span>}
        </div>
        {R.phase === 'done'
          // 받기 only takes a press that STARTS on it (the tap that finished the piece must not take it too)
          ? <button className="btn primary" style={{ padding: '18px 0', fontSize: 18 }}
            disabled={beat.busy()} onPointerDown={() => { armed.current = !beat.busy(); }} onClick={() => { if (armed.current && !beat.busy()) onExit(); }}><Kbd k="U" />받기</button>
          : <>{R.phase === 'forge' && <div className="row" style={{ gap: 6 }}>
            <button className="btn small grow" disabled={beat.busy()} {...hold('ArrowLeft')}><Kbd k="←" />◀</button>
            <button className="btn small grow" disabled={beat.busy()} onClick={flip}><Kbd k="F" />뒤집기</button>
            <button className="btn small grow" disabled={beat.busy()} {...hold('ArrowRight')}><Kbd k="→" />▶</button>
          </div>}
          <div className="row" style={{ gap: 8 }}>
            <button className="btn primary grow" style={{ padding: '18px 0', fontSize: 17, flex: 2 }} disabled={beat.busy()}
              onPointerDown={e => { e.preventDefault(); main(true); }} onPointerUp={() => main(false)} onPointerLeave={() => main(false)} onPointerCancel={() => main(false)}>
              <Kbd k="Space" />{mainLabel}
            </button>
            <button className="btn" style={{ padding: '18px 0', fontSize: 15, flex: 1 }} disabled={!secondLabel || beat.busy()} onClick={second}>
              <Kbd k="E" />{secondLabel || '—'}
            </button>
          </div></>}
      </div>
    </Modal>
  );
}
