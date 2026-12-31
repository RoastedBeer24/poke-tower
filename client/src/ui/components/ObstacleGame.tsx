// 필드 장애물 미니게임 (game/obstacles.ts): rock = strike when the needle is on the crack (3 hits, 3 misses and it holds
// for today... until tomorrow's rocks), boulder = push (Space / A / click, fast) to fill the gauge before time runs out while it
// slides back, bush = press the arrows in order (a wrong one costs a second). No 닫기 while playing; the result waits a beat.
import { useEffect, useRef, useState } from 'react';
import { Modal, howtoOpen } from './bits';
import { useBeat, BEAT } from '../beat';
import { BeatBanner } from './BeatBanner';
import { holdInput } from '../inputGuard';
import { mini } from '../miniFx';
import { sfx } from '../audio';
import { Kbd } from './Kbd';
import { OBSTACLE_NAME, OBSTACLE_LINE, rockBand, needleAt, pushStep, PUSH_SECS, bushSeq, BUSH_LEN, BUSH_SECS, rockTune, type Obstacle, type RockTune } from '../../game/obstacles';
import { useMeta } from './games/frame';
import { pickTier } from '../../game/mine';
import { TOOLS } from '../../game/forge';

const ARROWS = ['↑', '→', '↓', '←'];
const KEYS: Record<string, number> = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3, w: 0, d: 1, s: 2, a: 3, W: 0, D: 1, S: 2, A: 3 };

export function ObstacleGame({ o, onDone, onClose }: { o: Obstacle; onDone: () => void; onClose: () => void }) {
  const [phase, setPhase] = useState<'ready' | 'play' | 'win' | 'lose'>('ready');
  const meta = useMeta();
  const tune = useRef<RockTune>(rockTune(meta)).current;
  const tier = pickTier(meta);
  const beat = useBeat();
  const end = (won: boolean) => {
    holdInput(600);
    setPhase(won ? 'win' : 'lose');
    beat.start(BEAT.result, won ? '해냈다!' : '실패했다…');
    if (won) { mini.sound(o.kind === 'rock' ? 'rock' : o.kind === 'bush' ? 'snap' : 'collapse'); window.setTimeout(onDone, BEAT.result); }
    else mini.sound('lose');
  };
  const start = () => { beat.start(BEAT.step, '준비…'); window.setTimeout(() => setPhase('play'), BEAT.step); };
  return (
    <Modal title={`🪨 ${OBSTACLE_NAME[o.kind]}`} help="obstacle" onClose={phase === 'play' || phase === 'win' ? undefined : onClose}
      quit={phase === 'play' ? { text: '여기서 그만둘까요?\n잃는 것은 없고, 언제든 다시 도전할 수 있어요.', on: onClose } : undefined}>
      <div className="col" style={{ gap: 10, alignItems: 'center', minWidth: 'min(320px, 100%)' }}>
        <span style={{ fontSize: 13 }}>{OBSTACLE_LINE[o.kind]}</span>
        {o.kind !== 'bush' && <span className="muted" style={{ fontSize: 12 }}>⛏ {tier ? TOOLS.pickaxe.tiers[tier - 1]?.name : TOOLS.pickaxe.base}{o.kind === 'rock' ? ` · 금 ${tune.hits}번 · 빗나감 ${tune.misses}번까지${tune.band > 1 ? ` · 금 폭 x${tune.band.toFixed(2)}` : ''}${tune.speed < 1 ? ' · 바늘 느림' : ''}` : ` · 미는 힘 x${tune.push.toFixed(2)}`}</span>}
        {phase === 'ready' && <button className="btn primary" data-numkeys disabled={beat.busy()} onClick={start}><Kbd k="1" />도전하기</button>}
        {phase === 'play' && (o.kind === 'rock' ? <Rock o={o} k={tune} onEnd={end} /> : o.kind === 'boulder' ? <Boulder k={tune} onEnd={end} /> : <Bush o={o} onEnd={end} />)}
        {phase === 'lose' && <div className="col" style={{ gap: 6, alignItems: 'center' }}>
          <span>{o.kind === 'rock' ? '손이 저려 온다. 잠깐 쉬었다 다시 해 보자.' : o.kind === 'boulder' ? '바위가 제자리로 미끄러져 버렸다.' : '덤불에 걸려 버렸다.'}</span>
          <div className="row" style={{ gap: 8 }}>
            <button className="btn primary" disabled={beat.busy()} onClick={start} data-numkeys>다시 도전</button>
            <button className="btn" disabled={beat.busy()} onClick={onClose}>그만두기</button>
          </div>
        </div>}
        <BeatBanner beat={beat} />
      </div>
    </Modal>
  );
}

function useLoop(fn: (dt: number) => void) {
  const f = useRef(fn); f.current = fn;
  useEffect(() => {
    let raf = 0, last = performance.now();
    const loop = (now: number) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; if (!howtoOpen()) f.current(dt); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
}
function usePress(fn: (e: KeyboardEvent) => void) {
  const f = useRef(fn); f.current = fn;
  useEffect(() => { const k = (e: KeyboardEvent) => { if (!e.repeat && !howtoOpen()) f.current(e); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, []);
}

function Rock({ o, k, onEnd }: { o: Obstacle; k: RockTune; onEnd: (won: boolean) => void }) {
  const ROCK_HITS = k.hits, ROCK_MISSES = k.misses;
  const st = useRef({ t: 0, hits: 0, misses: 0, done: false, flash: 0 });
  const [, force] = useState(0);
  const speed = (0.9 + st.current.hits * 0.25) * k.speed;
  useLoop(dt => { const s = st.current; if (s.done) return; s.t += dt; s.flash = Math.max(0, s.flash - dt); force(n => n + 1); });
  const strike = () => {
    const s = st.current;
    if (s.done) return;
    const p = needleAt(s.t, speed), [a, b] = rockBand(o.id, s.hits, k.band);
    if (p >= a && p <= b) { s.hits++; s.flash = 0.25; mini.sound('hammer'); if (s.hits >= ROCK_HITS) { s.done = true; onEnd(true); } }
    else { s.misses++; sfx('error'); if (s.misses >= ROCK_MISSES) { s.done = true; onEnd(false); } }
  };
  usePress(e => { if (e.key === ' ' || e.key === 'Enter' || e.key === 'u' || e.key === 'U') { e.preventDefault(); strike(); } });
  const s = st.current, p = needleAt(s.t, speed), [a, b] = rockBand(o.id, Math.min(s.hits, ROCK_HITS - 1), k.band);
  return (
    <div className="col" style={{ gap: 8, alignItems: 'center', width: '100%' }}>
      <div style={{ position: 'relative', width: '100%', maxWidth: 380, height: 28, background: '#4a4038', borderRadius: 6, outline: s.flash ? '2px solid #ffe28a' : undefined }} onPointerDown={strike}>
        <div style={{ position: 'absolute', left: `${a * 100}%`, width: `${(b - a) * 100}%`, top: 0, bottom: 0, background: 'rgba(255, 220, 120, .55)', borderRadius: 4 }} />
        <div style={{ position: 'absolute', left: `calc(${p * 100}% - 2px)`, top: -4, bottom: -4, width: 4, background: '#fff', borderRadius: 2 }} />
      </div>
      <span style={{ fontSize: 13 }}>금 {'◆'.repeat(s.hits)}{'◇'.repeat(ROCK_HITS - s.hits)} · 빗나감 {s.misses} / {ROCK_MISSES}</span>
      <button className="btn primary" onPointerDown={strike}><Kbd k="Space" />내리치기</button>
    </div>
  );
}

function Boulder({ k, onEnd }: { k: RockTune; onEnd: (won: boolean) => void }) {
  const st = useRef({ v: 0, t: 0, pushes: 0, done: false });
  const [, force] = useState(0);
  useLoop(dt => {
    const s = st.current; if (s.done) return;
    s.t += dt; s.v = pushStep(s.v, dt, s.pushes, k.push); s.pushes = 0;
    if (s.v >= 1) { s.done = true; onEnd(true); } else if (s.t >= PUSH_SECS) { s.done = true; onEnd(false); }
    force(n => n + 1);
  });
  const push = () => { if (!st.current.done) { st.current.pushes++; if (Math.random() < 0.3) mini.sound('rock'); } };
  usePress(e => { if (e.key === ' ' || e.key === 'Enter' || e.key === 'u' || e.key === 'U' || e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); push(); } });
  const s = st.current;
  return (
    <div className="col" style={{ gap: 8, alignItems: 'center', width: '100%' }}>
      <div style={{ position: 'relative', width: '100%', maxWidth: 380, height: 56, background: 'linear-gradient(#bfa77a, #9c8458)', borderRadius: 6, overflow: 'hidden' }} onPointerDown={push}>
        <img src={`${import.meta.env.BASE_URL}town/chars/pushable_boulder.png`} alt="" style={{ position: 'absolute', bottom: 4, left: `calc(${s.v * 85}% + 4px)`, width: 48, height: 48, objectFit: 'cover', objectPosition: '0 0', imageRendering: 'pixelated', transform: `rotate(${s.v * 40}deg)` }} />
        <div style={{ position: 'absolute', right: 6, top: 0, bottom: 0, width: 4, background: 'rgba(255,255,255,.6)' }} />
      </div>
      <span style={{ fontSize: 13 }}>남은 시간 {Math.max(0, PUSH_SECS - s.t).toFixed(1)}초 · 연타로 끝까지 밀어내자!</span>
      <button className="btn primary" onPointerDown={push}><Kbd k="Space" />밀기</button>
    </div>
  );
}

function Bush({ o, onEnd }: { o: Obstacle; onEnd: (won: boolean) => void }) {
  const seq = useRef(bushSeq(o.id)).current;
  const st = useRef({ i: 0, t: 0, done: false, shake: 0 });
  const [, force] = useState(0);
  useLoop(dt => { const s = st.current; if (s.done) return; s.t += dt; s.shake = Math.max(0, s.shake - dt); if (s.t >= BUSH_SECS) { s.done = true; onEnd(false); } force(n => n + 1); });
  const press = (k: number) => {
    const s = st.current; if (s.done) return;
    if (seq[s.i] === k) { s.i++; mini.sound('pick'); if (s.i >= BUSH_LEN) { s.done = true; onEnd(true); } }
    else { s.t += 1; s.shake = 0.3; sfx('error'); }
  };
  usePress(e => { const k = KEYS[e.key]; if (k !== undefined) { e.preventDefault(); press(k); } });
  const s = st.current;
  return (
    <div className="col" style={{ gap: 8, alignItems: 'center' }}>
      <div className="row" style={{ gap: 6, transform: s.shake ? `translateX(${Math.sin(s.shake * 60) * 4}px)` : undefined }}>
        {seq.map((k, i) => <span key={i} style={{ width: 36, height: 36, display: 'grid', placeItems: 'center', fontSize: 22, borderRadius: 6, background: i < s.i ? '#4f8f4a' : i === s.i ? '#f2d36b' : '#3a4256', color: i === s.i ? '#222' : '#fff' }}>{ARROWS[k]}</span>)}
      </div>
      <span style={{ fontSize: 13 }}>남은 시간 {Math.max(0, BUSH_SECS - s.t).toFixed(1)}초 · 방향키(WASD)를 순서대로!</span>
      <div className="row" style={{ gap: 4 }}>{ARROWS.map((a, k) => <button key={k} className="btn" onPointerDown={() => press(k)}>{a}</button>)}</div>
    </div>
  );
}
