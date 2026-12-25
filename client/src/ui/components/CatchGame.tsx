// 야생 포획 (game/catch.ts): a Pokemon GO style throw. The wild Pokemon sways on its plate inside a white circle while a
// coloured ring shrinks and grows; click (or tap) where the ball should land. Landing inside the white circle hits,
// inside the ring when it is small = Nice / Great / Excellent. 커브볼 = a smaller target, a better chance. The roll is
// made and saved the moment the ball lands (throwBall), then the ball shakes 0-3 times.
import { useEffect, useRef, useState } from 'react';
import { Modal, howtoOpen } from './bits';
import { Sprite } from './Sprite';
import { useMeta } from './games/frame';
import { koSpecies } from '../../game/dex';
import { iga, eul } from '../../game/battle/josa';
import { BALL_IDS, CATCH_BALLS, ballMult, CATCH_BERRIES, CATCH_BERRY_IDS, MARKS, TEMPERS, ballCount, berryCount, catchBlock, catchChance, catchClass, chanceExtra, throwsMade, feedBerry, fedBerry, sizeKo, heightCm, weightTenths, kgText, swayOf, temperNow, throwOf, throwBall, throwsLeft, pickCatchForm, alphaSure, ALPHA_SURE, THROW_KO, CURVE_AIM, type BallId, type CatchBerry, type Throw, type ThrowResult } from '../../game/catch';
import { TypeIcon } from './TypeIcon';
import { species } from '../../game/dex';
import type { WildPlace } from '../../game/townLife';
import { arena } from '../assets';
import { updateSlot } from '../save';
import { sfx, playCry } from '../audio';
import { holdInput } from '../inputGuard';
import { levelUpText } from '../../game/skills';
import { mini, useFxOverlay } from '../miniFx';

const BALL_IMG = (b: BallId) => `${import.meta.env.BASE_URL}catch/${CATCH_BALLS[b].item}.png`;
const SHEET = (b: BallId) => `${import.meta.env.BASE_URL}balls/${CATCH_BALLS[b].item}.png`;
const ARENA: Record<WildPlace, string> = { mauville: 'plains', 'asdal/beach': 'beach', 'asdal/underground': 'cave', 'asdal/forest': 'forest', 'asdal/desert': 'desert', 'asdal/volcano': 'volcano', 'asdal/swamp': 'swamp', 'asdal/ruins': 'ruins', 'asdal/skypillar': 'mountain', 'asdal/snowfield': 'snowy_forest', 'asdal/icecave': 'ice_cave', 'asdal/island': 'island', 'asdal/moonwood': 'fairy_cave', 'asdal/flowerhill': 'tall_grass' };
// The stage is upright like a phone (owner's call: Pokemon GO's screen): 180 x 320 units. PokeRogue's arena backdrop (320 x
// 180) covers it at x K, its middle showing; the foe's plate is drawn at the same scale under the Pokemon.
const W = 180, H = 320, CX = W / 2, CY = 170, R = 40; // stage size, the circle's centre / radius
const K = H / 180;                // the arena pictures' scale on this stage
const PLATE_Y = 214; // where the foe's plate (and the Pokemon's feet) is
const MON_UNITS = 100;            // the Pokemon's sprite box, in stage units (an alpha x1.35)
const RING_MS = 1700, FLY_MS = 540, SHAKE_MS = 650;
// Pokemon GO throw (owner's call, 2026-12): the ball rests at the bottom; drag it and flick it upward to throw (the flick's
// direction and speed decide where it lands), and circle it round before the flick to spin a curveball, which bends toward
// the side it spun (clockwise = right) by CURVE_DRIFT, so you aim the other way.
const REST_X = CX, REST_Y = H - 28, GRAB_R = 42, MIN_FLICK = 0.12, CURVE_DRIFT = R * 0.95, SPIN_TURNS = 1;
// The flick (2026-12 remake, owner: the controls felt bad): its speed is the fastest ~60 ms stretch of the last 260 ms (a
// mouse often stops a moment before the button comes up), and that speed sets the depth on a forgiving curve: between
// V_LO and V_HI the ball lands within half the circle's radius of its centre line, slower falls short, faster flies over.
const PEAK_MS = 260, WIN_MIN = 28, WIN_MAX = 90, V_LO = 0.25, V_HI = 1.4, V_OVER = 60;
/** The flick's velocity (stage units / ms) from the pointer samples: the fastest upward stretch near the release. */
function flickOf(samples: [number, number, number][], tUp: number): { vx: number; vy: number } | null {
  const q = samples.filter(a => tUp - a[0] <= PEAK_MS);
  let best: { vx: number; vy: number } | null = null;
  for (let i = 0; i < q.length; i++) for (let j = i + 1; j < q.length; j++) {
    const dt = q[j]![0] - q[i]![0];
    if (dt < WIN_MIN || dt > WIN_MAX) continue;
    const vx = (q[j]![1] - q[i]![1]) / dt, vy = (q[j]![2] - q[i]![2]) / dt;
    if (!best || vy < best.vy) best = { vx, vy };
  }
  if (!best && q.length >= 2) { const a = q[0]!, b = q[q.length - 1]!, dt = Math.max(16, b[0] - a[0]); best = { vx: (b[1] - a[1]) / dt, vy: (b[2] - a[2]) / dt }; }
  return best;
}
/** How far up the stage a flick of upward speed `v` carries a ball thrown from `sy` (the circle's centre line = sy - CY). */
function reachOf(v: number, sy: number): number {
  const d = sy - CY, lo = d - R * 0.55, hi = d + R * 0.55;
  if (v < V_LO) return lo * (v / V_LO);
  if (v <= V_HI) return lo + (hi - lo) * ((v - V_LO) / (V_HI - V_LO));
  return hi + (v - V_HI) * V_OVER;
}
type Flight = { sx: number; sy: number; tx: number; ty: number; dir: number; t0: number };
/** Where a ball in flight is at p (0-1): along the flick, bending to the curve's side late, with a little arc. */
const flyAt = (f: Flight, p: number) => [f.sx + (f.tx - f.sx) * p + f.dir * CURVE_DRIFT * p * p, f.sy + (f.ty - f.sy) * p - 46 * Math.sin(Math.PI * p)] as const;
const THROW_POP: Record<Throw, string> = { miss: '', hit: '', nice: 'Nice!', great: 'Great!', excellent: 'Excellent!' };
const ringAt = (t: number) => { const p = (t % RING_MS) / RING_MS; return 0.1 + 0.9 * Math.abs(1 - 2 * p); };
/** The circle's sideways sway; `amp` / `speed` = its mood and a 나나열매 (game/catch.ts swayOf). */
const swayAt = (t: number, legend: boolean, amp = 1, speed = 1) => (Math.sin((t * speed) / (legend ? 520 : 900)) * (legend ? 34 : 20) + Math.sin((t * speed) / 333) * (legend ? 10 : 4)) * amp;
const RING_COLOR = (c: number) => (c >= 0.5 ? '#5fd35f' : c >= 0.25 ? '#f2d03b' : c >= 0.1 ? '#f29a3b' : '#e84a3b');

type Phase = 'aim' | 'fly' | 'shake' | 'show' | 'end';
export function CatchGame({ id, sp, shiny, place, w, alpha, onClose }: { id: string; sp: string; shiny: boolean; place: WildPlace; w: number; alpha?: boolean; onClose: () => void }) {
  const meta = useMeta();
  const name = koSpecies(sp);
  const cls = catchClass(sp, place);
  const [ball, setBall] = useState<BallId>(() => BALL_IDS.find(b => ballCount(meta, b) > 0) ?? 'poke');
  const [curve, setCurve] = useState(false);
  const [curveShown, setCurveShown] = useState(false);
  const [phase, setPhase] = useState<Phase>(() => (catchBlock(meta, id, w, alpha) ? 'end' : 'aim'));
  const [now, setNow] = useState(0);
  const [shot, setShot] = useState<{ x: number; y: number; t: Throw; res: ThrowResult; shook: number } | null>(null);
  const [aim, setAim] = useState<Flight | null>(null);
  // the held ball: where it is while dragged, recent pointer samples, and the spin wound up so far (radians, + = clockwise)
  const hold = useRef<{ on: boolean; x: number; y: number; samples: [number, number, number][]; spin: number; ang: number | null; dir: number }>({ on: false, x: REST_X, y: REST_Y, samples: [], spin: 0, ang: null, dir: 0 });
  const [, redraw] = useState(0);
  const [line, setLine] = useState(() => catchBlock(meta, id, w, alpha) ?? `${alpha ? '지친 우두머리' : '야생'} ${iga(name)} 나타났다!${TEMPERS[temperNow(meta, id, w)].line ? `\n${TEMPERS[temperNow(meta, id, w)].line}` : ''}`);
  const start = useRef(performance.now()), paused = useRef(0);
  const over = useFxOverlay(mini);
  const legend = cls === 'legend';

  // the clock (holds still while the explanation is open)
  useEffect(() => {
    let raf = 0, prev = performance.now();
    const loop = () => {
      const t = performance.now();
      if (howtoOpen()) paused.current += t - prev;
      prev = t;
      if (!howtoOpen()) setNow(t - start.current - paused.current);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  useEffect(() => { playCry(sp); }, [sp]);

  const ring = ringAt(now);
  const sw = swayOf(meta, id, w);
  const monX = CX + swayAt(now, legend, sw.amp, sw.speed);
  const throwNo = throwsMade(meta, id) + 1;
  const multOf = (b: BallId) => ballMult(b, sp, place, Date.now(), throwNo);
  const chanceNow = alphaSure(sp, place, shiny, !!alpha) ? ALPHA_SURE : catchChance(cls, ball, 'hit', curve, chanceExtra(meta, id, w, cls, curve, sp), multOf(ball), sp);
  const shown = BALL_IDS.filter(b => ballCount(meta, b) > 0 || b === ball);
  const own = shown.filter(b => ballCount(meta, b) > 0);
  // the stage's width on screen, so the Pokemon's sprite grows with the window
  const [px, setPx] = useState(360);
  useEffect(() => {
    const b = over.box.current;
    if (!b) return;
    const ro = new ResizeObserver(() => setPx(b.clientWidth || 360));
    ro.observe(b);
    setPx(b.clientWidth || 360);
    return () => ro.disconnect();
  }, [over.box]);
  const mood = temperNow(meta, id, w);
  const fed = fedBerry(meta, id, w);
  const feed = (b: CatchBerry) => {
    if (phase !== 'aim') return;
    let why: string | null = null;
    updateSlot(s => { why = feedBerry(s.meta, id, w, b); });
    if (why) { sfx('error'); setLine(why); return; }
    sfx('select');
    setLine(`${name}${CATCH_BERRIES[b].line.startsWith(CATCH_BERRIES[b].name) ? '에게 ' : ' '}${CATCH_BERRIES[b].line}`);
  };
  const left = throwsLeft(meta, id, w, sp, place, !!alpha, shiny);

  /** Throw from (sx, sy) toward (tx, ty) before the curve; `dir` = the spin (-1 / 0 / 1). */
  const throwAt = (sx: number, sy: number, fx: number, fy: number, dir: number) => {
    if (phase !== 'aim' || ballCount(meta, ball) <= 0) return;
    const curved = dir !== 0;
    const x = fx + dir * CURVE_DRIFT, y = fy;   // where it really lands
    sfx('ball');
    setPhase('fly');
    setShot(null);
    setCurve(curved);
    setAim({ sx, sy, tx: fx, ty: fy, dir, t0: now });
    const land = now + FLY_MS;
    window.setTimeout(() => {
      // where the circle is when the ball lands
      const cx = CX + swayAt(land, legend, sw.amp, sw.speed);
      const dist = Math.hypot(x - cx, y - CY) / R;
      const t = throwOf(dist, ringAt(land), curved);
      if (location.search.includes('e2e')) (window as unknown as { __ptCatch?: unknown }).__ptCatch = { x: Math.round(x), y: Math.round(y), cx: Math.round(cx), cy: CY, dist: +dist.toFixed(2), ring: +ringAt(land).toFixed(2), t };
      let res: ThrowResult | null = null;
      updateSlot(s => { res = throwBall(s.meta, { id, sp, shiny, place, w, ball, t, curve: curved, alpha }); });
      if (!res) { setPhase('end'); setLine(catchBlock(meta, id, w, alpha) ?? '볼을 던질 수 없다.'); return; }
      const r = res as ThrowResult;
      setShot({ x, y, t, res: r, shook: 0 });
      setCurveShown(curved);
      setCurve(false);
      if (t === 'miss') {
        holdInput(300);
        sfx('error');
        setLine('볼이 빗나갔다!');
        if (r.kind === 'out') { setLine(`볼이 빗나갔다… 시간이 다 됐다. ${iga(name)} 도망쳐 버렸다!`); setPhase('end'); }
        else setPhase('aim');
        return;
      }
      setLine(`${THROW_KO[t]}${curved ? ' 커브볼!' : ''} ${CATCH_BALLS[ball].name}에 들어갔다!`);
      over.play(t === 'excellent' || t === 'great' ? 'shiny' : 'sign', x * (px / W), y * (px / W), 1.2 * (px / 280));
      setPhase('shake');
      let n = 0;
      const step = () => {
        if (n < r.shakes) { n++; sfx('select'); setShot(s => (s ? { ...s, shook: n } : s)); window.setTimeout(step, SHAKE_MS); return; }
        holdInput(400);
        if (r.kind === 'caught') {
          sfx('catch');
          over.play('win', x * (px / W), y * (px / W), 1.4 * (px / 280));
          if (shiny) window.setTimeout(() => { over.play('shiny', px / 2, CY * (px / W), 2.6 * (px / 280)); mini.sound('jackpot', 0.7); }, 350);
          setLine(`신난다! ${eul(name)} 잡았다!${shiny ? ' 빛나는 모습 그대로다!' : ''}\n박스로 바로 보냈다.${r.mon?.evoPick ? '\n진화시킬 모습을 골라 주세요.' : r.mon && r.mon.species !== sp ? `\n진화한 ${koSpecies(r.mon.species)}의 모습으로 데려왔다!` : ''}${r.lvUp ? `\n${levelUpText('explorer', r.lvUp)}` : ''}`);
          setPhase('end');
        } else if (r.kind === 'fled') {
          sfx('flee');
          setLine(`${iga(name)} 볼에서 나와 도망쳐 버렸다…`);
          setPhase('end');
        } else if (r.kind === 'out') {
          sfx('flee');
          setLine(`${iga(name)} 볼에서 나왔다… 시간이 다 됐다. ${iga(name)} 도망쳐 버렸다!`);
          setPhase('end');
        } else {
          sfx('error');
          setLine((['아앗! 볼에서 나와 버렸다!', '아깝다! 조금만 더였는데!', '으윽, 거의 잡았는데!'][r.shakes] ?? '볼에서 나와 버렸다!') + (r.woke ? `\n${iga(name)} 잠에서 깨어났다!` : ''));
          setPhase('aim');
        }
      };
      window.setTimeout(step, SHAKE_MS);
    }, FLY_MS);
  };

  const toStage = (e: React.PointerEvent<HTMLDivElement>) => { const r = e.currentTarget.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H] as const; };
  const resetHold = () => { Object.assign(hold.current, { on: false, x: REST_X, y: REST_Y, samples: [], spin: 0, ang: null, dir: 0 }); redraw(n => n + 1); };
  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || phase !== 'aim' || ballCount(meta, ball) <= 0) return;
    const [x, y] = toStage(e);
    // grab the ball: on it, or anywhere in the lower half of the stage
    if (Math.hypot(x - REST_X, y - REST_Y) > GRAB_R && y < H * 0.5) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    Object.assign(hold.current, { on: true, x, y, samples: [[performance.now(), x, y]], spin: 0, ang: null, dir: 0 });
    redraw(n => n + 1);
  };
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const h = hold.current;
    if (!h.on) return;
    const [x, y] = toStage(e), t = performance.now();
    h.samples.push([t, x, y]);
    while (h.samples.length > 2 && t - h.samples[0]![0] > 450) h.samples.shift();
    // winding: the pointer's angle round the middle of its recent path, while the ball stays in the lower part
    if (y > H * 0.42) {
      const near = h.samples.filter(q => t - q[0] <= 350);
      const cx = near.reduce((a, q) => a + q[1], 0) / near.length, cy = near.reduce((a, q) => a + q[2], 0) / near.length;
      if (Math.hypot(x - cx, y - cy) > 4) {
        const a = Math.atan2(y - cy, x - cx);
        if (h.ang !== null) { let d = a - h.ang; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; h.spin += d; }
        h.ang = a;
        const was = h.dir;
        if (Math.abs(h.spin) >= SPIN_TURNS * 2 * Math.PI) h.dir = Math.sign(h.spin);
        if (!was && h.dir) { sfx('select'); over.play('sign', x * (px / W), y * (px / W), 0.8); }
      }
    }
    h.x = x; h.y = y;
    redraw(n => n + 1);
  };
  const onUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const h = hold.current;
    if (!h.on) return;
    const [x, y] = toStage(e), t = performance.now();
    h.samples.push([t, x, y]);
    const f = flickOf(h.samples, t), dir = h.dir;
    resetHold();
    const v = f ? -f.vy : 0;
    if (!f || v < MIN_FLICK) { if ((f && Math.hypot(f.vx, f.vy) > 0.08) || dir) setLine('볼을 잡은 채 위로 휙 끌어올리다가 놓아요!'); return; }
    // the flick's speed sets the depth (reachOf), its slant the side
    const sx = Math.max(12, Math.min(W - 12, x)), sy = Math.max(H * 0.6, Math.min(H - 8, y));
    const up = reachOf(v, sy);
    throwAt(sx, sy, sx + (f.vx / v) * up, sy - up, dir);
  };
  // keyboard: Space / Enter throws at the circle's centre as it is now (the sway makes it land off a little)
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.repeat || howtoOpen()) return;
      if (e.key === ' ' || e.key === 'Enter' || e.key.toLowerCase() === 'u') { e.preventDefault(); throwAt(REST_X, REST_Y, monX, CY, 0); }
      else if (['1', '2', '3'].includes(e.key)) { e.preventDefault(); const b = own[+e.key - 1]; if (b && phase === 'aim') setBall(b); }
      else if (e.key.toLowerCase() === 'q' || e.key.toLowerCase() === 'e') {
        if (own.length && phase === 'aim') setBall(own[(own.indexOf(ball) + (e.key.toLowerCase() === 'e' ? 1 : own.length - 1)) % own.length]!);
      }
      else if (['4', '5', '6', '7'].includes(e.key)) { e.preventDefault(); feed(CATCH_BERRY_IDS[+e.key - 4]!); }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  const [picked, setPicked] = useState<string | null>(null);
  const busy = phase === 'fly' || phase === 'shake';
  const caught = shot?.res.kind === 'caught';
  // an unevolved shiny comes evolved: with several final forms the player picks one before closing (game/catch.ts pickCatchForm)
  const needPick = caught && !picked && (shot?.res.mon?.evoPick?.length ?? 0) > 1;
  const formNow = picked ?? shot?.res.mon?.species ?? sp;
  const inBall = !!shot && shot.t !== 'miss' && (phase === 'shake' || (phase === 'end' && caught));
  const gone = phase === 'end' && !!shot && ((!caught && shot.t !== 'miss') || shot.res.kind === 'out');
  const h = hold.current;
  const spinP = Math.min(1, Math.abs(h.spin) / (SPIN_TURNS * 2 * Math.PI));
  const pct = (v: number, of: number) => `${(v / of) * 100}%`;
  return (
    <Modal title="야생 포획" help="catch" className="catch-modal" onClose={busy || needPick ? undefined : onClose}>
      <div className="catch-layout">
        <div className="catch-main">
          <div ref={over.box} className={`catch-stage${phase === 'aim' ? (h.on ? ' grabbing' : ' grab') : ''}`} style={{ backgroundImage: `url(${arena(ARENA[place]).bg})` }}
            onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={resetHold} onContextMenu={e => e.preventDefault()} data-testid="catch-stage">
            <div className="catch-plate" style={{ backgroundImage: `url(${arena(ARENA[place]).enemy})`, left: pct(monX - 216 * K, W), top: pct(PLATE_Y - 74 * K, H), width: pct(320 * K, W) }} />
            {!inBall && !gone && (
              <div className="catch-mon" style={{ left: pct(monX, W), top: pct(PLATE_Y + 6, H) }}>
                <Sprite species={sp} shiny={shiny} size={Math.round(MON_UNITS * (alpha ? 1.35 : 1) * (px / W))} />
              </div>
            )}
            {phase === 'aim' && (
              <svg className="catch-rings" viewBox={`0 0 ${W} ${H}`}>
                <circle cx={monX} cy={CY} r={R * (h.dir ? CURVE_AIM : 1)} fill="rgba(255,255,255,0.06)" stroke="#fff" strokeWidth={2} opacity={0.95} />
                <circle cx={monX} cy={CY} r={R * (h.dir ? CURVE_AIM : 1) * ring} fill="none" stroke={RING_COLOR(chanceNow)} strokeWidth={3} />
                {h.dir !== 0 && <text x={Math.max(10, Math.min(W - 10, monX - h.dir * (R + 22)))} y={CY + 6} fill="#ffe066" stroke="#000" strokeWidth={0.6} fontSize={16} textAnchor="middle">{h.dir > 0 ? '↷' : '↶'}</text>}
              </svg>
            )}
            {phase === 'aim' && ballCount(meta, ball) > 0 && (
              <>
                {!h.on && <div className="catch-hint" style={{ left: pct(REST_X, W), top: pct(REST_Y - 36, H) }}>▲</div>}
                <div className={`catch-held${h.dir ? ' spinning' : ''}`} style={{ left: pct(h.x, W), top: pct(h.y, H), backgroundImage: `url(${SHEET(ball)})`, transform: `translate(-50%, -50%) rotate(${h.spin}rad) scale(${h.on ? 1.12 : 1})` }} />
                {h.on && spinP > 0.08 && (
                  <svg className="catch-rings" viewBox={`0 0 ${W} ${H}`}>
                    <circle cx={h.x} cy={h.y} r={19} fill="none" stroke={h.dir ? '#ffe066' : 'rgba(255,255,255,0.7)'} strokeWidth={2.5} strokeDasharray={`${2 * Math.PI * 19 * spinP} 999`} transform={`rotate(-90 ${h.x} ${h.y})`} />
                  </svg>
                )}
              </>
            )}
            {phase === 'fly' && aim && <FlyBall ball={ball} f={aim} p={Math.min(1, (now - aim.t0) / FLY_MS)} />}
            {shot && shot.t === 'miss' && phase !== 'fly' && <div className="catch-ball missed" key={`m${throwNo}`} style={{ left: pct(shot.x, W), top: pct(shot.y, H), backgroundImage: `url(${SHEET(ball)})` }} />}
            {inBall && shot && (
              <div className={`catch-ball ${phase === 'shake' ? 'shaking' : ''}`} key={shot.shook} style={{ left: pct(shot.x, W), top: pct(PLATE_Y - 10, H), backgroundImage: `url(${SHEET(ball)})` }} />
            )}
            {shot && phase === 'shake' && THROW_POP[shot.t] && <div className={`catch-pop t-${shot.t}`} key={`p${throwNo}`} style={{ left: pct(shot.x, W), top: pct(Math.max(40, shot.y - 34), H) }}>{THROW_POP[shot.t]}{shot.res && curveShown ? ' 커브볼' : ''}</div>}
            {caught && <div className="catch-stars">★ ★ ★</div>}
            {/* HUD: who it is, how long it stays */}
            <div className="catch-hud left">
              <b>{alpha ? '우두머리 ' : ''}{name}{shiny ? ' ✨' : ''}</b>
              <span className={`catch-chip c-${cls}`}>{legend ? '전설' : cls === 'elite' ? '아주 드묾' : cls === 'rare' ? '드묾' : '보통'}</span>
              <span className="catch-chip">{TEMPERS[mood].name}</span>
              {fed && <span className="catch-chip berry">{CATCH_BERRIES[fed].name}</span>}
            </div>
            {phase !== 'end' && (
              left === Infinity ? (
                <div className="catch-hud right" title="이 포켓몬은 도망치지 않아요">
                  <span>도망치지 않음</span>
                </div>
              ) : (
                <div className="catch-hud right" title="볼을 한 번 던질 때마다 1턴이 지나요">
                  <span>남은 턴</span>
                  {Array.from({ length: Math.max(0, Math.min(8, left)) }, (_, i) => <i key={i} className="catch-pip" />)}
                </div>
              )
            )}
            {over.layer}
          </div>
          <div className="catch-msg">{line}</div>
        </div>
        <aside className="catch-side">
          {phase !== 'end' ? (
            <>
              <h4>볼 <span className="muted">1-3 · Q E</span></h4>
              <div className="catch-list">
                {shown.map(b => {
                  const m = multOf(b), special = !!CATCH_BALLS[b].note, n = ballCount(meta, b);
                  return (
                    <button key={b} className={`catch-pick${b === ball ? ' on' : ''}`} disabled={busy || n <= 0} onClick={() => setBall(b)} title={CATCH_BALLS[b].note}>
                      <img src={BALL_IMG(b)} alt="" width={28} height={28} />
                      <span>{CATCH_BALLS[b].name}{special && <em className={m > 1 ? 'up' : m < 1 ? 'down' : ''}>x{m % 1 ? m.toFixed(2).replace(/0$/, '') : m}</em>}</span>
                      <b>×{n}</b>
                    </button>
                  );
                })}
                {!shown.length && <p className="muted">볼이 없어요. 도구 노점에서 사거나 대장간에서 만들어요.</p>}
              </div>
              <h4>열매 · 포핀 <span className="muted">4-7, 턴 안 씀</span></h4>
              <div className="catch-list two">
                {CATCH_BERRY_IDS.map(b => (
                  <button key={b} className={`catch-pick small${fed === b ? ' on' : ''}`} disabled={busy || !!fed || berryCount(meta, b) <= 0} onClick={() => feed(b)} title={CATCH_BERRIES[b].note}>
                    {CATCH_BERRIES[b].good ? <img src={`${import.meta.env.BASE_URL}home/items/${CATCH_BERRIES[b].good}.png`} alt="" width={22} height={22} /> : <i className="ico" aria-hidden="true">🧁</i>}
                    <span>{CATCH_BERRIES[b].name}</span>
                    <b>×{berryCount(meta, b)}</b>
                  </button>
                ))}
              </div>
              {fed && <p className="catch-note">{eul(CATCH_BERRIES[fed].name)} 먹는 중: {CATCH_BERRIES[fed].note}</p>}
              <ul className="catch-tips">
                <li><b>던지기</b>: 볼을 잡고 위로 휙 끌어올리며 놓기. 빠를수록 멀리, 비스듬히 튕기면 그쪽으로.</li>
                <li><b>고리</b>: 색 고리 안에 맞히면 Nice, 고리가 작을수록 Great · Excellent.</li>
                <li><b>커브볼</b>: 잡은 채 한 바퀴 빙 돌리면 반짝여요. 도는 쪽으로 휘니 반대쪽을 노려요.</li>
                <li><b>Space</b>: 원 가운데로 곧게 던지기.</li>
              </ul>
            </>
          ) : (
            <>
              {caught && shot?.res.mon && <CaughtCard sp={formNow} shiny={shiny} res={shot.res} />}
              {needPick ? (
                <>
                  <p className="muted" style={{ textAlign: 'center', margin: '6px 0' }}>진화한 모습으로 데려와요. 어느 쪽으로 진화시킬까요?</p>
                  <div className="col" style={{ gap: 6 }} data-numkeys>
                    {shot!.res.mon!.evoPick!.map(f => (
                      <button key={f} onClick={() => { let ok = false; updateSlot(s => { ok = pickCatchForm(s.meta, shot!.res.mon!.uid, f); }); if (ok) { sfx('confirm'); playCry(f); setPicked(f); } }}>
                        <Sprite species={f} shiny={shiny} size={40} /> {koSpecies(f)}
                      </button>
                    ))}
                  </div>
                </>
              ) : <div className="row" style={{ justifyContent: 'center', marginTop: 8 }}><button className="primary" onClick={onClose} data-numkeys>닫기</button></div>}
            </>
          )}
        </aside>
      </div>
    </Modal>
  );
}

/** The ball in flight, drawn frame by frame along its path (a curveball spins and bends late). */
function FlyBall({ ball, f, p }: { ball: BallId; f: Flight; p: number }) {
  const [x, y] = flyAt(f, p);
  const spin = (f.dir || 1) * p * (f.dir ? 1080 : 540);
  return <div className="catch-fly" style={{ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%`, backgroundImage: `url(${SHEET(ball)})`, transform: `translate(-50%, -50%) rotate(${spin}deg) scale(${1.3 - 0.5 * p})` }} />;
}

/** The 도감 등록 card after a catch: the Pokemon, its types, size and 증표, a 「새로 등록」 band on the first one. */
function CaughtCard({ sp, shiny, res }: { sp: string; shiny: boolean; res: ThrowResult }) {
  const m = res.mon!;
  const mark = m.wmark ? MARKS[m.wmark] : undefined;
  return (
    <div className={`catch-card ${shiny ? 'shiny' : ''}`}>
      {res.first && <div className="catch-card-new">도감 새로 등록!</div>}
      <Sprite species={sp} shiny={shiny} size={72} />
      <div className="col" style={{ gap: 3, alignItems: 'flex-start' }}>
        <b>{shiny ? '✨ ' : ''}{mark ? <span style={{ color: 'var(--gold)' }}>{mark.title} </span> : m.alpha ? <span style={{ color: '#e8574a' }}>우두머리 </span> : null}{koSpecies(sp)}</b>
        <span className="row" style={{ gap: 3 }}>{species(sp).types.map(t => <TypeIcon key={t} type={t} />)}</span>
        <span className="muted" style={{ fontSize: 12 }}>크기 {sizeKo(m.scale ?? 128)} · {(heightCm(sp, m.scale ?? 128) / 100).toFixed(2)}m · {kgText(weightTenths(sp, m.scale ?? 128, m.uid))}{mark ? ` · 🎖 ${mark.name} (${mark.note})` : ''}</span>
        {res.record && <span style={{ fontSize: 12, color: 'var(--gold)', fontWeight: 700 }}>📏 {res.record === 'big' ? '지금까지 잡은 것 중 가장 커요!' : '지금까지 잡은 것 중 가장 작아요!'}</span>}
        {res.weightRecord && <span style={{ fontSize: 12, color: 'var(--gold)', fontWeight: 700 }}>⚖ {res.weightRecord === 'heavy' ? '지금까지 잡은 것 중 가장 무거워요!' : '지금까지 잡은 것 중 가장 가벼워요!'}</span>}
      </div>
    </div>
  );
}
