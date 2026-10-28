import { useEffect, useRef } from 'react';
import { getState } from '../../store';
import '../../battleFx.css';

/** Which moving layer a battle weather gets. Hail and snow share Emerald's snowflakes (hail falls faster). */
type Kind = 'rain' | 'heavyrain' | 'sun' | 'harsh' | 'sand' | 'snow' | 'hail' | 'wind' | 'fog';
function kindOf(weather: string | null | undefined, fog?: boolean): Kind | null {
  const k = (weather ?? '').toLowerCase().replace(/[^a-z]/g, '');
  if (k === 'primordialsea') return 'heavyrain';
  if (/rain/.test(k)) return 'rain';
  if (k === 'desolateland') return 'harsh';
  if (/sun/.test(k)) return 'sun';
  if (/sand/.test(k)) return 'sand';
  if (k === 'hail') return 'hail';
  if (/snow/.test(k)) return 'snow';
  if (k === 'deltastream') return 'wind';
  return fog ? 'fog' : null;
}

const BASE = import.meta.env.BASE_URL;
const imgs: Record<string, HTMLImageElement> = {};
const img = (name: string) => {
  if (!imgs[name]) { const im = new Image(); im.src = `${BASE}town/weather/${name}.png`; imgs[name] = im; }
  return imgs[name];
};

/**
 * Weather over the battle arena: Showdown's weather texture (CSS `.weather-layer`) under moving particles drawn
 * with Emerald's field weather sprites (`public/town/weather`, tools/town/weather.py): rain streaks that splash,
 * drifting snowflakes, sand blowing across, fog rolling by. Sun has no sprite in the games: a CSS glare.
 * 가벼운 모드 keeps only the still texture; 움직임 줄이기 shows nothing (as the old layer did).
 */
export function BattleWeather({ weather, fog }: { weather?: string | null; fog?: boolean }) {
  const kind = kindOf(weather, fog);
  const s = getState().settings;
  const canvas = useRef<HTMLCanvasElement>(null);
  const particles = !!kind && !s.lowFx && !s.reduceMotion && kind !== 'sun' && kind !== 'harsh';

  useEffect(() => {
    const cv = canvas.current;
    if (!particles || !cv || !kind) return;
    const g = cv.getContext('2d');
    if (!g) return;
    // Drawn in the arena's own pixels (180 tall, like the sprites), then scaled up crisp.
    let W = 320, H = 180;
    const fit = () => {
      const r = cv.getBoundingClientRect();
      W = Math.max(160, Math.round(180 * (r.width / Math.max(1, r.height))));
      cv.width = W; cv.height = H;
      g.imageSmoothingEnabled = false;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(cv);
    const F = 1000 / 60;
    const drops: { x: number; y: number; t0: number; kind: number }[] = [];
    let raf = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      g.clearRect(0, 0, W, H);
      if (kind === 'rain' || kind === 'heavyrain') {
        // Emerald's rain: a streak falls for 18 frames, then splashes (5 frames of 3).
        const im = img('rain');
        if (!im.complete || !im.naturalWidth) return;
        const n = Math.round((W * H) / (kind === 'heavyrain' ? 520 : 900));
        while (drops.length < n) drops.push({ x: Math.random() * (W + 120), y: Math.random() * H, t0: now - Math.random() * 33 * F, kind: 0 });
        drops.length = n;
        for (const d of drops) {
          let f = (now - d.t0) / F;
          if (f > 18 + 15) { d.x = Math.random() * (W + 120); d.y = 40 + Math.random() * (H - 40); d.t0 = now; f = 0; }
          if (f < 18) g.drawImage(im, 0, 0, 16, 32, Math.round(d.x + (18 - f) * 6.5 - 8), Math.round(d.y - (18 - f) * 13 - 32), 16, 32);
          else g.drawImage(im, 0, 32 * (1 + Math.min(4, Math.floor((f - 18) / 3))), 16, 32, Math.round(d.x - 8), Math.round(d.y - 32), 16, 32);
        }
      } else if (kind === 'snow' || kind === 'hail') {
        const im = img('snow');
        if (!im.complete || !im.naturalWidth) return;
        const n = Math.round((W * H) / (kind === 'hail' ? 700 : 1000));
        while (drops.length < n) drops.push({ x: Math.random() * W, y: Math.random() * H, t0: Math.random() * 6.28, kind: Math.random() < 0.4 ? 0 : 1 });
        drops.length = n;
        const fall = kind === 'hail' ? 2.2 : 0.55;
        for (const d of drops) {
          d.y += d.kind ? fall * 0.7 : fall;
          if (kind === 'hail') d.x -= 0.6;
          if (d.y > H + 8) { d.y = -8; d.x = Math.random() * W; }
          if (d.x < -8) d.x += W + 8;
          const sx = kind === 'hail' ? 0 : Math.sin(now / 900 + d.t0) * 6;
          g.drawImage(im, d.kind * 8, 0, 8, 8, Math.round((((d.x + sx) % W) + W) % W), Math.round(d.y), 8, 8);
        }
      } else {
        // Sand blows hard across; fog (and Delta Stream's wind) drifts slowly. Both are 64px tiles.
        const im = img(kind === 'sand' ? 'sand' : 'fog');
        if (!im.complete || !im.naturalWidth) return;
        const fast = kind === 'sand' ? 0.24 : kind === 'wind' ? 0.09 : 0.012;
        const ox = ((-now * fast) % 64 + 64) % 64, oy = kind === 'sand' ? ((now * 0.06) % 64 + 64) % 64 : 0;
        g.globalAlpha = kind === 'sand' ? 0.85 : kind === 'wind' ? 0.3 : 0.5;
        for (let y = oy - 64; y < H; y += 64) for (let x = ox - 64; x < W; x += 64) g.drawImage(im, Math.round(x), Math.round(y));
        g.globalAlpha = 1;
      }
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [kind, particles]);

  if (!kind) return null;
  return (
    <>
      {weather && <div className={'weather-layer' + (s.lowFx ? ' still' : '') + (!s.lowFx && !s.reduceMotion ? ' soft' : '')} aria-hidden="true" />}
      <div className={`bw-tint bw-${kind}${s.lowFx || s.reduceMotion ? ' still' : ''}`} aria-hidden="true" />
      {particles && <canvas ref={canvas} className="bw-canvas" aria-hidden="true" />}
    </>
  );
}
