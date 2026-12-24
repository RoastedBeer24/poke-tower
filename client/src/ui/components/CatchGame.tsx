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
  const [aim, setAim] = useState<[number, number] | null>(null);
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
  const chanceNow = catchChance(cls, ball, 'hit', curve, chanceExtra(meta, id, w, cls, curve), multOf(ball));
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
  const left = throwsLeft(meta, id, w, sp, place);

  const throwAt = (x: number, y: number) => {
    if (phase !== 'aim' || ballCount(meta, ball) <= 0) return;
    sfx('ball');
    setPhase('fly');
    setShot(null);
    setAim([x, y]);
    const land = now + FLY_MS;
    window.setTimeout(() => {
      // where the circle is when the ball lands
      const cx = CX + swayAt(land, legend, sw.amp, sw.speed);
      const dist = Math.hypot(x - cx, y - CY) / R;
      const t = throwOf(dist, ringAt(land), curve);
      let res: ThrowResult | null = null;
      updateSlot(s => { res = throwBall(s.meta, { id, sp, shiny, place, w, ball, t, curve, alpha }); });
      if (!res) { setPhase('end'); setLine(catchBlock(meta, id, w, alpha) ?? '볼을 던질 수 없다.'); return; }
      const r = res as ThrowResult;
      setShot({ x, y, t, res: r, shook: 0 });
      if (t === 'miss') {
        holdInput(300);
        sfx('error');
        setLine('볼이 빗나갔다!');
        if (r.kind === 'out') { setLine(`볼이 빗나갔다… 시간이 다 됐다. ${iga(name)} 도망쳐 버렸다!`); setPhase('end'); }
        else setPhase('aim');
        return;
      }
      setLine(`${THROW_KO[t]}${curve ? ' 커브볼!' : ''} ${CATCH_BALLS[ball].name}에 들어갔다!`);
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

  const onStage = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    throwAt(((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H);
  };
  // keyboard: Space / Enter throws at the circle's centre as it is now (the sway makes it land off a little)
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.repeat || howtoOpen()) return;
      if (e.key === ' ' || e.key === 'Enter' || e.key.toLowerCase() === 'u') { e.preventDefault(); throwAt(monX, CY); }
      else if (e.key.toLowerCase() === 'c') setCurve(c => !c);
      else if (['1', '2', '3'].includes(e.key)) { const b = shown[+e.key - 1]; if (b && ballCount(meta, b) > 0) setBall(b); }
      else if (e.key.toLowerCase() === 'q' || e.key.toLowerCase() === 'e') {
        const own = shown.filter(b => ballCount(meta, b) > 0);
        if (own.length) setBall(own[(own.indexOf(ball) + (e.key.toLowerCase() === 'e' ? 1 : own.length - 1)) % own.length]!);
      }
      else if (['4', '5', '6', '7'].includes(e.key)) feed(CATCH_BERRY_IDS[+e.key - 4]!);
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
        <div ref={over.box} className="catch-stage" style={{ backgroundImage: `url(${arena(ARENA[place]).bg})`, cursor: phase === 'aim' ? 'crosshair' : 'default' }}
          onPointerDown={e => { if (e.button === 0) onStage(e); }} data-testid="catch-stage">
          <div className="catch-plate" style={{ backgroundImage: `url(${arena(ARENA[place]).enemy})`, left: `${((monX - 216) / W) * 100}%`, top: `${((PLATE_Y - 74) / H) * 100}%` }} />
          {!inBall && !(phase === 'end' && shot && !caught && shot.t !== 'miss') && !(phase === 'end' && shot?.res.kind === 'out') && (
            <div className="catch-mon" style={{ left: `${(monX / W) * 100}%`, top: `${((PLATE_Y + 6) / H) * 100}%` }}>
              <Sprite species={sp} shiny={shiny} size={alpha ? 150 : 110} />
            </div>
          )}
          {phase === 'aim' && (
            <svg className="catch-rings" viewBox={`0 0 ${W} ${H}`}>
              <circle cx={monX} cy={CY} r={R * (curve ? CURVE_AIM : 1)} fill="none" stroke="#fff" strokeWidth={3} opacity={0.9} />
              <circle cx={monX} cy={CY} r={R * (curve ? CURVE_AIM : 1) * ring} fill="none" stroke={RING_COLOR(chanceNow)} strokeWidth={4} />
            </svg>
          )}
          {phase === 'fly' && aim && <FlyBall ball={ball} curve={curve} x={aim[0]} y={aim[1]} />}
          {inBall && shot && (
            <div className={`catch-ball ${phase === 'shake' ? 'shaking' : ''}`} key={shot.shook} style={{ left: `${(shot.x / W) * 100}%`, top: `${(Math.min(PLATE_Y - 6, shot.y) / H) * 100}%`, backgroundImage: `url(${SHEET(ball)})` }} />
          )}
          {caught && <div className="catch-stars">★ ★ ★</div>}
          {over.layer}
        </div>
        <p className="catch-line">{line}</p>
        {phase !== 'end' ? (
          <>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap', justifyContent: 'center' }} data-numkeys>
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
              <label className="row" style={{ gap: 4, alignItems: 'center' }}><input type="checkbox" checked={curve} disabled={busy} onChange={e => setCurve(e.target.checked)} /> 커브볼 (C)</label>
              <span className="muted" style={{ fontSize: 12 }}>남은 턴 {left} · {legend ? '전설' : cls === 'rare' ? '드묾' : '보통'} · 성격 {TEMPERS[mood].name}</span>
            </div>
            <p className="muted" style={{ fontSize: 12, textAlign: 'center', margin: '6px 0 0' }}>하얀 원 안을 클릭해 던져요. 색 고리가 작을 때 맞히면 더 잘 잡혀요. (Space = 지금 위치로)</p>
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

/** The ball flying up from the bottom (CSS animation; a curve swings out to the side). */
function FlyBall({ ball, curve, x, y }: { ball: BallId; curve: boolean; x: number; y: number }) {
  const v = { '--tx': `${((x - CX) / W) * 100}cqw`, '--ty': `${((y - H) / H) * 100}cqh` } as React.CSSProperties;
  return <div className={`catch-fly ${curve ? 'curve' : ''}`} style={{ ...v, backgroundImage: `url(${SHEET(ball)})`, animationDuration: `${FLY_MS}ms` }} />;
}

/** The 도감 등록 card after a catch: the Pokemon, its types, size and 증표, the TP reward, a 「새로 등록」 band on the first one. */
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
        {!!res.tp && <span className="chip">+{res.tp.toLocaleString()} TP</span>}
      </div>
    </div>
  );
}
