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
import { BALL_IDS, CATCH_BALLS, ballCount, catchBlock, catchChance, catchClass, throwOf, throwBall, throwsLeft, THROW_KO, CURVE_AIM, type BallId, type Throw, type ThrowResult } from '../../game/catch';
import type { WildPlace } from '../../game/townLife';
import { arena } from '../assets';
import { updateSlot } from '../save';
import { sfx, playCry } from '../audio';
import { holdInput } from '../inputGuard';
import { mini, useFxOverlay } from '../miniFx';

const BALL_IMG = (b: BallId) => `${import.meta.env.BASE_URL}catch/${CATCH_BALLS[b].item}.png`;
const SHEET = (b: BallId) => `${import.meta.env.BASE_URL}balls/${CATCH_BALLS[b].item}.png`;
const ARENA: Record<WildPlace, string> = { mauville: 'plains', 'asdal/beach': 'beach', 'asdal/underground': 'cave', 'asdal/forest': 'forest', 'asdal/desert': 'desert', 'asdal/volcano': 'volcano' };
const W = 320, H = 180, CX = W / 2, CY = 88, R = 46; // stage size (PokeRogue's arena backdrop), the circle's centre / radius
const PLATE_Y = 118; // where the foe's plate (and the Pokemon's feet) is
const RING_MS = 1700, FLY_MS = 480, SHAKE_MS = 650;
const ringAt = (t: number) => { const p = (t % RING_MS) / RING_MS; return 0.1 + 0.9 * Math.abs(1 - 2 * p); };
const swayAt = (t: number, legend: boolean) => Math.sin(t / (legend ? 520 : 900)) * (legend ? 46 : 30) + Math.sin(t / 333) * (legend ? 14 : 6);
const RING_COLOR = (c: number) => (c >= 0.5 ? '#5fd35f' : c >= 0.25 ? '#f2d03b' : c >= 0.1 ? '#f29a3b' : '#e84a3b');

type Phase = 'aim' | 'fly' | 'shake' | 'show' | 'end';
export function CatchGame({ id, sp, shiny, place, w, onClose }: { id: string; sp: string; shiny: boolean; place: WildPlace; w: number; onClose: () => void }) {
  const meta = useMeta();
  const name = koSpecies(sp);
  const cls = catchClass(sp, place);
  const [ball, setBall] = useState<BallId>(() => BALL_IDS.find(b => ballCount(meta, b) > 0) ?? 'poke');
  const [curve, setCurve] = useState(false);
  const [phase, setPhase] = useState<Phase>(() => (catchBlock(meta, id, w) ? 'end' : 'aim'));
  const [now, setNow] = useState(0);
  const [shot, setShot] = useState<{ x: number; y: number; t: Throw; res: ThrowResult; shook: number } | null>(null);
  const [aim, setAim] = useState<[number, number] | null>(null);
  const [line, setLine] = useState(() => catchBlock(meta, id, w) ?? `야생 ${iga(name)} 나타났다!`);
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
  const monX = CX + swayAt(now, legend);
  const chanceNow = catchChance(cls, ball, 'hit', curve);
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
      const cx = CX + swayAt(land, legend);
      const dist = Math.hypot(x - cx, y - CY) / R;
      const t = throwOf(dist, ringAt(land), curve);
      let res: ThrowResult | null = null;
      updateSlot(s => { res = throwBall(s.meta, { id, sp, shiny, place, w, ball, t, curve }); });
      if (!res) { setPhase('end'); setLine(catchBlock(meta, id, w) ?? '볼을 던질 수 없다.'); return; }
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
          setLine(`신난다! ${eul(name)} 잡았다!${shiny ? ' 빛나는 모습 그대로다!' : ''}\n박스로 바로 보냈다.`);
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
          setLine(['아앗! 볼에서 나와 버렸다!', '아깝다! 조금만 더였는데!', '으윽, 거의 잡았는데!'][r.shakes] ?? '볼에서 나와 버렸다!');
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
      else if (['1', '2', '3'].includes(e.key)) { const b = BALL_IDS[+e.key - 1]!; if (ballCount(meta, b) > 0) setBall(b); }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  const busy = phase === 'fly' || phase === 'shake';
  const caught = shot?.res.kind === 'caught';
  const inBall = !!shot && shot.t !== 'miss' && (phase === 'shake' || (phase === 'end' && caught));
  return (
    <Modal title="야생 포획" help="catch" onClose={busy ? undefined : onClose}>
      <div className="catch-wrap">
        <div ref={over.box} className="catch-stage" style={{ backgroundImage: `url(${arena(ARENA[place]).bg})`, cursor: phase === 'aim' ? 'crosshair' : 'default' }}
          onPointerDown={e => { if (e.button === 0) onStage(e); }} data-testid="catch-stage">
          <div className="catch-plate" style={{ backgroundImage: `url(${arena(ARENA[place]).enemy})`, left: `${((monX - 216) / W) * 100}%`, top: `${((PLATE_Y - 74) / H) * 100}%` }} />
          {!inBall && !(phase === 'end' && shot && !caught && shot.t !== 'miss') && !(phase === 'end' && shot?.res.kind === 'out') && (
            <div className="catch-mon" style={{ left: `${(monX / W) * 100}%`, top: `${((PLATE_Y + 6) / H) * 100}%` }}>
              <Sprite species={sp} shiny={shiny} size={110} />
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
              {BALL_IDS.map(b => (
                <button key={b} className={b === ball ? 'primary' : ''} disabled={busy || ballCount(meta, b) <= 0} onClick={() => setBall(b)}>
                  <img src={BALL_IMG(b)} alt="" width={24} height={24} style={{ imageRendering: 'pixelated', verticalAlign: 'middle' }} /> {CATCH_BALLS[b].name} ×{ballCount(meta, b)}
                </button>
              ))}
            </div>
            <div className="row" style={{ gap: 8, justifyContent: 'center', marginTop: 8, alignItems: 'center' }}>
              <label className="row" style={{ gap: 4, alignItems: 'center' }}><input type="checkbox" checked={curve} disabled={busy} onChange={e => setCurve(e.target.checked)} /> 커브볼 (C)</label>
              <span className="muted" style={{ fontSize: 12 }}>남은 턴 {left} · {legend ? '전설' : cls === 'rare' ? '드묾' : '보통'}</span>
            </div>
            <p className="muted" style={{ fontSize: 12, textAlign: 'center', margin: '6px 0 0' }}>하얀 원 안을 클릭해 던져요. 색 고리가 작을 때 맞히면 더 잘 잡혀요. (Space = 지금 위치로)</p>
          </>
        ) : (
          <div className="row" style={{ justifyContent: 'center' }}><button className="primary" onClick={onClose} data-numkeys>닫기</button></div>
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
