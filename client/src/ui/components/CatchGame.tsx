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
import { BALL_IDS, CATCH_BALLS, ballMult, CATCH_BERRIES, CATCH_BERRY_IDS, MARKS, TEMPERS, ballCount, berryCount, catchBlock, catchChance, catchClass, chanceExtra, throwsMade, feedBerry, fedBerry, sizeKo, swayOf, temperNow, throwOf, throwBall, throwsLeft, pickCatchForm, THROW_KO, CURVE_AIM, type BallId, type CatchBerry, type Throw, type ThrowResult } from '../../game/catch';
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
const ARENA: Record<WildPlace, string> = { mauville: 'plains', 'asdal/beach': 'beach', 'asdal/underground': 'cave', 'asdal/forest': 'forest', 'asdal/desert': 'desert', 'asdal/volcano': 'volcano', 'asdal/swamp': 'swamp', 'asdal/ruins': 'ruins', 'asdal/skypillar': 'mountain', 'asdal/snowfield': 'snowy_forest', 'asdal/icecave': 'ice_cave', 'asdal/island': 'island', 'asdal/moonwood': 'fairy_cave' };
const W = 320, H = 180, CX = W / 2, CY = 88, R = 46; // stage size (PokeRogue's arena backdrop), the circle's centre / radius
const PLATE_Y = 118; // where the foe's plate (and the Pokemon's feet) is
const RING_MS = 1700, FLY_MS = 480, SHAKE_MS = 650;
// Pokemon GO throw (owner's call, 2026-12): the ball rests at the bottom; drag it and flick it upward to throw (the flick's
// direction and speed decide where it lands), and circle it round before the flick to spin a curveball, which bends toward
// the side it spun (clockwise = right) by CURVE_DRIFT, so you aim the other way.
const REST_X = CX, REST_Y = H - 20, GRAB_R = 34, FLICK_MS = 120, MIN_FLICK = 0.08, FLY_REACH = 150, FLY_SOFT = 0.8, CURVE_DRIFT = R * 0.95, SPIN_TURNS = 1.2;
type Flight = { sx: number; sy: number; tx: number; ty: number; dir: number; t0: number };
/** Where a ball in flight is at p (0-1): along the flick, bending to the curve's side late, with a little arc. */
const flyAt = (f: Flight, p: number) => [f.sx + (f.tx - f.sx) * p + f.dir * CURVE_DRIFT * p * p, f.sy + (f.ty - f.sy) * p - 26 * Math.sin(Math.PI * p)] as const;
const ringAt = (t: number) => { const p = (t % RING_MS) / RING_MS; return 0.1 + 0.9 * Math.abs(1 - 2 * p); };
/** The circle's sideways sway; `amp` / `speed` = its mood and a 나나열매 (game/catch.ts swayOf). */
const swayAt = (t: number, legend: boolean, amp = 1, speed = 1) => (Math.sin((t * speed) / (legend ? 520 : 900)) * (legend ? 46 : 30) + Math.sin((t * speed) / 333) * (legend ? 14 : 6)) * amp;
const RING_COLOR = (c: number) => (c >= 0.5 ? '#5fd35f' : c >= 0.25 ? '#f2d03b' : c >= 0.1 ? '#f29a3b' : '#e84a3b');

type Phase = 'aim' | 'fly' | 'shake' | 'show' | 'end';
export function CatchGame({ id, sp, shiny, place, w, alpha, onClose }: { id: string; sp: string; shiny: boolean; place: WildPlace; w: number; alpha?: boolean; onClose: () => void }) {
  const meta = useMeta();
  const name = koSpecies(sp);
  const cls = catchClass(sp, place);
  const [ball, setBall] = useState<BallId>(() => BALL_IDS.find(b => ballCount(meta, b) > 0) ?? 'poke');
  const [curve, setCurve] = useState(false);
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
  const chanceNow = catchChance(cls, ball, 'hit', curve, chanceExtra(meta, id, w, cls, curve, sp), multOf(ball));
  const shown = BALL_IDS.filter(b => ballCount(meta, b) > 0 || b === ball);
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
  const left = throwsLeft(meta, id, w, sp, place, !!alpha);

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
      let res: ThrowResult | null = null;
      updateSlot(s => { res = throwBall(s.meta, { id, sp, shiny, place, w, ball, t, curve: curved, alpha }); });
      if (!res) { setPhase('end'); setLine(catchBlock(meta, id, w, alpha) ?? '볼을 던질 수 없다.'); return; }
      const r = res as ThrowResult;
      setShot({ x, y, t, res: r, shook: 0 });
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
      over.play(t === 'excellent' || t === 'great' ? 'shiny' : 'sign', x, y, 1.2);
      setPhase('shake');
      let n = 0;
      const step = () => {
        if (n < r.shakes) { n++; sfx('select'); setShot(s => (s ? { ...s, shook: n } : s)); window.setTimeout(step, SHAKE_MS); return; }
        holdInput(400);
        if (r.kind === 'caught') {
          sfx('catch');
          over.play('win', x, y, 1.4);
          if (shiny) window.setTimeout(() => { over.play('shiny', CX, CY, 2.6); mini.sound('jackpot', 0.7); }, 350);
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
    // grab the ball (anywhere in the lower part of the stage picks it up)
    if (Math.hypot(x - REST_X, y - REST_Y) > GRAB_R && y < H * 0.55) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    Object.assign(hold.current, { on: true, x, y, samples: [[performance.now(), x, y]], spin: 0, ang: null, dir: 0 });
    redraw(n => n + 1);
  };
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const h = hold.current;
    if (!h.on) return;
    const [x, y] = toStage(e), t = performance.now();
    h.samples.push([t, x, y]);
    while (h.samples.length > 2 && t - h.samples[0]![0] > 400) h.samples.shift();
    // winding: the angle of the pointer around where the ball was grabbed, while it stays in the lower part
    if (y > H * 0.45) {
      const [cx, cy] = [h.samples.reduce((a, q) => a + q[1], 0) / h.samples.length, h.samples.reduce((a, q) => a + q[2], 0) / h.samples.length];
      if (Math.hypot(x - cx, y - cy) > 5) {
        const a = Math.atan2(y - cy, x - cx);
        if (h.ang !== null) { let d = a - h.ang; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; h.spin += d; }
        h.ang = a;
        const was = h.dir;
        if (Math.abs(h.spin) >= SPIN_TURNS * 2 * Math.PI) h.dir = Math.sign(h.spin);
        if (!was && h.dir) { sfx('select'); over.play('sign', x, y, 0.8); }
      }
    }
    h.x = x; h.y = y;
    redraw(n => n + 1);
  };
  const onUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const h = hold.current;
    if (!h.on) return;
    const t = performance.now(), recent = h.samples.filter(q => t - q[0] <= FLICK_MS);
    const a = recent[0] ?? h.samples[0], [x, y] = toStage(e);
    const dt = Math.max(16, t - (a?.[0] ?? t)), vx = (x - (a?.[1] ?? x)) / dt, vy = (y - (a?.[2] ?? y)) / dt;
    const dir = h.dir;
    resetHold();
    if (-vy < MIN_FLICK) { if (Math.hypot(vx, vy) > 0.05 || dir) setLine('볼을 위로 힘껏 끌어올리듯 휙 던져야 해요!'); return; }
    // the flick's speed carries it up the stage (easing off toward a farthest reach: too hard flies over), its slant across
    const sx = Math.max(10, Math.min(W - 10, x)), sy = Math.max(H * 0.62, y);
    const up = FLY_REACH * (1 - Math.exp(-(-vy) / FLY_SOFT));
    const fy = sy - up, fx = sx + (vx / -vy) * up;
    throwAt(sx, sy, fx, fy, dir);
  };
  // keyboard: Space / Enter throws at the circle's centre as it is now (the sway makes it land off a little)
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.repeat || howtoOpen()) return;
      if (e.key === ' ' || e.key === 'Enter' || e.key.toLowerCase() === 'u') { e.preventDefault(); throwAt(REST_X, REST_Y, monX, CY, 0); }
      else if (['1', '2', '3'].includes(e.key)) { e.preventDefault(); const b = shown[+e.key - 1]; if (b && ballCount(meta, b) > 0) setBall(b); }
      else if (e.key.toLowerCase() === 'q' || e.key.toLowerCase() === 'e') {
        const own = shown.filter(b => ballCount(meta, b) > 0);
        if (own.length) setBall(own[(own.indexOf(ball) + (e.key.toLowerCase() === 'e' ? 1 : own.length - 1)) % own.length]!);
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
  return (
    <Modal title="야생 포획" help="catch" onClose={busy || needPick ? undefined : onClose}>
      <div className="catch-wrap">
        <div ref={over.box} className="catch-stage" style={{ backgroundImage: `url(${arena(ARENA[place]).bg})`, cursor: phase === 'aim' ? (hold.current.on ? 'grabbing' : 'grab') : 'default' }}
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={resetHold} data-testid="catch-stage">
          <div className="catch-plate" style={{ backgroundImage: `url(${arena(ARENA[place]).enemy})`, left: `${((monX - 216) / W) * 100}%`, top: `${((PLATE_Y - 74) / H) * 100}%` }} />
          {!inBall && !(phase === 'end' && shot && !caught && shot.t !== 'miss') && !(phase === 'end' && shot?.res.kind === 'out') && (
            <div className="catch-mon" style={{ left: `${(monX / W) * 100}%`, top: `${((PLATE_Y + 6) / H) * 100}%` }}>
              <Sprite species={sp} shiny={shiny} size={alpha ? 150 : 110} />
            </div>
          )}
          {phase === 'aim' && (
            <svg className="catch-rings" viewBox={`0 0 ${W} ${H}`}>
              <circle cx={monX} cy={CY} r={R * (hold.current.dir ? CURVE_AIM : 1)} fill="none" stroke="#fff" strokeWidth={3} opacity={0.9} />
              <circle cx={monX} cy={CY} r={R * (hold.current.dir ? CURVE_AIM : 1) * ring} fill="none" stroke={RING_COLOR(chanceNow)} strokeWidth={4} />
              {hold.current.dir !== 0 && <text x={monX - hold.current.dir * (R + 30)} y={CY + 4} fill="#ffe066" fontSize={14} textAnchor="middle">{hold.current.dir > 0 ? '↷' : '↶'}</text>}
            </svg>
          )}
          {phase === 'aim' && ballCount(meta, ball) > 0 && (
            <div className={`catch-held${hold.current.dir ? ' spinning' : ''}`} style={{ left: `${(hold.current.x / W) * 100}%`, top: `${(hold.current.y / H) * 100}%`, backgroundImage: `url(${SHEET(ball)})`, transform: `translate(-50%, -50%) rotate(${hold.current.spin}rad) scale(${hold.current.on ? 1.15 : 1})` }} />
          )}
          {phase === 'fly' && aim && <FlyBall ball={ball} f={aim} p={Math.min(1, (now - aim.t0) / FLY_MS)} />}
          {inBall && shot && (
            <div className={`catch-ball ${phase === 'shake' ? 'shaking' : ''}`} key={shot.shook} style={{ left: `${(shot.x / W) * 100}%`, top: `${(Math.min(PLATE_Y - 6, shot.y) / H) * 100}%`, backgroundImage: `url(${SHEET(ball)})` }} />
          )}
          {caught && <div className="catch-stars">★ ★ ★</div>}
          {over.layer}
        </div>
        <p className="catch-line">{line}</p>
        {phase !== 'end' ? (
          <>
            {/* keys: 1-3 = the first three balls, Q / E = through all of them, 4-7 = baits (this window's own handler) */}
            <div className="row" style={{ gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
              {shown.map(b => {
                const m = multOf(b), special = !!CATCH_BALLS[b].note;
                return (
                  <button key={b} className={b === ball ? 'primary' : ''} disabled={busy || ballCount(meta, b) <= 0} onClick={() => setBall(b)} title={CATCH_BALLS[b].note}>
                    <img src={BALL_IMG(b)} alt="" width={24} height={24} style={{ imageRendering: 'pixelated', verticalAlign: 'middle' }} /> {CATCH_BALLS[b].name} ×{ballCount(meta, b)}
                    {special && <span style={{ fontSize: 10, marginLeft: 3, color: m > 1 ? '#5fd35f' : m < 1 ? '#e84a3b' : undefined }} className={m === 1 ? 'muted' : ''}>x{m % 1 ? m.toFixed(2).replace(/0$/, '') : m}</span>}
                  </button>
                );
              })}
            </div>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap', justifyContent: 'center', marginTop: 6 }}>
              {CATCH_BERRY_IDS.map((b, i) => (
                <button key={b} className={fed === b ? 'primary' : ''} disabled={busy || !!fed || berryCount(meta, b) <= 0} onClick={() => feed(b)} title={CATCH_BERRIES[b].note}>
                  {CATCH_BERRIES[b].good ? <img src={`${import.meta.env.BASE_URL}home/items/${CATCH_BERRIES[b].good}.png`} alt="" width={20} height={20} style={{ imageRendering: 'pixelated', verticalAlign: 'middle' }} /> : <span aria-hidden="true">🧁</span>} {CATCH_BERRIES[b].name} ×{berryCount(meta, b)} <span className="muted" style={{ fontSize: 10 }}>({i + 4})</span>
                </button>
              ))}
            </div>
            {fed && <p className="muted" style={{ fontSize: 12, textAlign: 'center', margin: '4px 0 0' }}>🍓 {eul(CATCH_BERRIES[fed].name)} 먹는 중: {CATCH_BERRIES[fed].note} (볼이 맞으면 다 먹어요)</p>}
            <div className="row" style={{ gap: 8, justifyContent: 'center', marginTop: 8, alignItems: 'center' }}>
              <span className="muted" style={{ fontSize: 12 }}>남은 턴 {left} · {legend ? '전설' : cls === 'rare' ? '드묾' : '보통'} · 성격 {TEMPERS[mood].name}</span>
            </div>
            <p className="muted" style={{ fontSize: 12, textAlign: 'center', margin: '6px 0 0' }}>아래의 볼을 잡아 위로 휙 끌어올려 던져요. 하얀 원 안, 색 고리가 작을 때 들어가면 더 잘 잡혀요. 던지기 전에 볼을 빙글빙글 돌리면 커브볼 (도는 쪽으로 휘어요). (Space = 원 가운데로 곧게)</p>
          </>
        ) : (
          <>
            {caught && shot?.res.mon && <CaughtCard sp={formNow} shiny={shiny} res={shot.res} />}
            {needPick ? (
              <>
                <p className="muted" style={{ textAlign: 'center', margin: '6px 0' }}>진화한 모습으로 데려와요. 어느 쪽으로 진화시킬까요?</p>
                <div className="row" style={{ gap: 6, flexWrap: 'wrap', justifyContent: 'center' }} data-numkeys>
                  {shot!.res.mon!.evoPick!.map(f => (
                    <button key={f} onClick={() => { let ok = false; updateSlot(s => { ok = pickCatchForm(s.meta, shot!.res.mon!.uid, f); }); if (ok) { sfx('confirm'); playCry(f); setPicked(f); } }}>
                      <Sprite species={f} shiny={shiny} size={40} /> {koSpecies(f)}
                    </button>
                  ))}
                </div>
              </>
            ) : <div className="row" style={{ justifyContent: 'center' }}><button className="primary" onClick={onClose} data-numkeys>닫기</button></div>}
          </>
        )}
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
        <span className="muted" style={{ fontSize: 12 }}>크기 {sizeKo(m.scale ?? 128)}{mark ? ` · 🎖 ${mark.name} (${mark.note})` : ''}</span>
      </div>
    </div>
  );
}
