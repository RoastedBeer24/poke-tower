// 포핀 만들기 (game/poffin.ts; Diamond / Pearl / Platinum): pick 1-4 different berries, then stir the pot for 30 seconds:
// go round the way the arrow shows, at the speed of the band. Too fast spills, too slow burns. Mouse / finger: drag round
// the pot. Keyboard: the arrow keys in turn (↑ → ↓ ← = clockwise).
import { useEffect, useRef, useState } from 'react';
import { Modal, howtoOpen } from './bits';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { toast } from '../store';
import { useMeta } from './games/frame';
import { useBeat, BEAT } from '../beat';
import { BeatBanner } from './BeatBanner';
import { holdInput } from '../inputGuard';
import { mini } from '../miniFx';
import { homeOf, haveGood, goodIcon, GOOD_NAME, type BerryKind } from '../../game/home';
import { FLAVOR_KO } from '../../game/games/cafe';
import { BERRY_FLAVOR, POFFIN_BERRIES, berryGood, makePoffin, poffinsOf, POFFIN_MAX, type Poffin, type Stir } from '../../game/poffin';
import { chefTune } from '../../game/chef';
import { levelUpText } from '../../game/skills';
import { ProfBar } from './SkillWindow';

const SECS = 30;
/** speed bands (rad/s) and which way to stir, by phase (the games speed up as the batter thickens) */
const PHASES = [{ until: 10, lo: 2.2, hi: 4.5, dir: 1 }, { until: 20, lo: 3.4, hi: 6.2, dir: -1 }, { until: SECS, lo: 4.6, hi: 8, dir: 1 }];
const phaseAt = (t: number) => PHASES.find(p => t < p.until) ?? PHASES[PHASES.length - 1]!;
/** 부드러운 젓기 (요리사): the band widened both ways. */
const wide = <P extends { lo: number; hi: number }>(p: P, k: number): P => { const m = (p.lo + p.hi) / 2, r = (p.hi - p.lo) / 2 * k; return { ...p, lo: m - r, hi: m + r }; };
const FLAVOR_COLOR = ['#e8503a', '#4a7ae0', '#f07ab8', '#5aa84a', '#e8c83a'];

export function PoffinWindow({ onClose }: { onClose: () => void }) {
  const meta = useMeta(), h = homeOf(meta);
  const [pick, setPick] = useState<BerryKind[]>([]);
  const [step, setStep] = useState<'pick' | 'cook' | 'done'>('pick');
  const [made, setMade] = useState<Poffin | null>(null);
  const [twin, setTwin] = useState(false);
  const tune = chefTune(meta);
  const beat = useBeat();
  const have = POFFIN_BERRIES.filter(b => haveGood(h, berryGood(b)) > 0);
  const toggle = (b: BerryKind) => setPick(p => (p.includes(b) ? p.filter(x => x !== b) : p.length >= 4 ? p : [...p, b]));
  const start = () => {
    if (!pick.length) return;
    if (poffinsOf(meta).length >= POFFIN_MAX) { sfx('error'); toast(`포핀은 ${POFFIN_MAX}개까지 가질 수 있어요.`); return; }
    beat.start(BEAT.step, '열매를 냄비에 넣었다! 저어 보자!');
    setStep('cook');
  };
  const finish = (st: Stir) => {
    let r: Poffin | string = '';
    const out: { twin?: boolean; lv?: number; first?: boolean } = {};
    updateSlot(s => { r = makePoffin(s.meta, pick, st, Date.now(), Math.random, out); });
    if (typeof r === 'string') { sfx('error'); toast(r); setStep('pick'); return; }
    holdInput(500); beat.start(BEAT.result, '포핀이 구워졌다!');
    const p = r as Poffin;
    mini.sound(p.f.length ? 'find' : 'lose'); sfx(p.lv >= 30 ? 'level' : 'confirm');
    setMade(p); setTwin(!!out.twin); setStep('done');
    if (out.first) toast(`요리 도감에 ${p.name}이 적혔다!`);
    if (out.lv) { sfx('level'); toast(levelUpText('chef', out.lv)); }
  };
  return (
    <Modal title="🧁 포핀 만들기" className="wide" help="poffin" onClose={step === 'cook' ? undefined : onClose}
      quit={step === 'cook' ? { text: '그만 저을까요?\n열매는 그대로 쓰고, 가장 서툰 포핀으로 구워져요.', on: () => finish({ good: 0, spills: 9, burns: 9, secs: SECS }) } : undefined}>
      {step === 'pick' && (
        <div className="col" style={{ gap: 8 }}>
          <ProfBar prof="chef" />
          <span className="muted" style={{ fontSize: 12 }}>서로 다른 나무열매를 1~4개 고르세요 (많을수록 진해져요. 같은 열매를 두 번 넣으면 맛없는포핀이 돼요). 지금 가진 포핀 {poffinsOf(meta).length} / {POFFIN_MAX}</span>
          {!have.length && <span className="muted">나무열매가 없어요. 마이 하우스에서 열매나무를 길러 보세요.</span>}
          <div className="row wrap" style={{ gap: 6 }}>
            {have.map(b => {
              const f = BERRY_FLAVOR[b], on = pick.includes(b);
              return (
                <button key={b} className={'btn small' + (on ? ' primary' : '')} onClick={() => toggle(b)} title={f.map((v, i) => (v ? `${FLAVOR_KO[(['spicy', 'dry', 'sweet', 'bitter', 'sour'] as const)[i]]} ${v}` : '')).filter(Boolean).join(' · ')}>
                  <img src={goodIcon(berryGood(b))} alt="" width={22} height={22} style={{ imageRendering: 'pixelated' }} />
                  {GOOD_NAME[berryGood(b)]} ×{haveGood(h, berryGood(b))}
                  <span style={{ display: 'inline-flex', gap: 1, marginLeft: 4 }}>{f.map((v, i) => v ? <span key={i} style={{ width: 4, height: 4 + v / 3, background: FLAVOR_COLOR[i], borderRadius: 1, alignSelf: 'flex-end' }} /> : null)}</span>
                </button>
              );
            })}
          </div>
          <div className="row" style={{ gap: 8, alignItems: 'center' }}>
            <button className="btn primary" disabled={!pick.length || beat.busy()} onClick={start} data-numkeys>냄비에 넣고 젓기 ({pick.length}개)</button>
            <span className="muted" style={{ fontSize: 12 }}>열매는 다 구운 뒤에 줄어들어요.</span>
          </div>
        </div>
      )}
      {step === 'cook' && <Pot band={tune.band} hold={tune.hold} berries={pick} paused={beat.busy()} onDone={finish} />}
      {step === 'done' && made && (
        <div className="col" style={{ gap: 8, alignItems: 'center' }}>
          <div style={{ fontSize: 48 }}>🧁</div>
          <b style={{ fontSize: 18 }}>{made.name} <span className="muted">Lv.{made.lv}</span>{twin ? ' ×2' : ''}</b>
          {twin && <span>반죽이 넉넉해서 하나 더 구워졌다!</span>}
          <span>{made.f.length ? `${made.f.map(f => FLAVOR_KO[f]).join(' · ')}이 나는 포핀이다.` : '탄내가 나는 포핀이다…'}</span>
          <span className="muted" style={{ fontSize: 12 }}>포켓리프레에서 간식으로 주거나(성격이 좋아하는 맛이면 더 친해져요), 야생 포켓몬을 잡을 때 미끼로 줄 수 있어요.</span>
          <div className="row" style={{ gap: 8 }}>
            <button className="btn primary" disabled={beat.busy()} onClick={() => { setPick([]); setMade(null); setStep('pick'); }} data-numkeys>하나 더 만들기</button>
            <button className="btn" disabled={beat.busy()} onClick={onClose}>닫기</button>
          </div>
        </div>
      )}
      <BeatBanner beat={beat} />
    </Modal>
  );
}

/** The pot: angular speed of the spoon against the band, 30 seconds. */
function Pot({ berries, paused, onDone, band, hold }: { band: number; hold: number; berries: BerryKind[]; paused: boolean; onDone: (s: Stir) => void }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const st = useRef({ t: 0, ang: -Math.PI / 2, lastAng: null as number | null, vel: 0, good: 0, spills: 0, burns: 0, fast: 0, slow: 0, key: -1, drag: false, done: false, msg: '', msgT: 0 });
  const [, force] = useState(0);
  const done = useRef(onDone); done.current = onDone;
  const pausedRef = useRef(paused); pausedRef.current = paused;
  // batter colour: the berries' flavours mixed
  const mix = (() => {
    const sum = [0, 0, 0, 0, 0];
    for (const b of berries) BERRY_FLAVOR[b].forEach((v, i) => { sum[i]! += v; });
    let r = 0, g = 0, bl = 0, n = 0;
    sum.forEach((v, i) => { const c = FLAVOR_COLOR[i]!; r += parseInt(c.slice(1, 3), 16) * v; g += parseInt(c.slice(3, 5), 16) * v; bl += parseInt(c.slice(5, 7), 16) * v; n += v; });
    return n ? [r / n, g / n, bl / n] : [200, 160, 120];
  })();
  useEffect(() => {
    const s = st.current;
    const angOf = (e: PointerEvent) => { const b = cv.current!.getBoundingClientRect(); return Math.atan2(e.clientY - (b.top + b.height / 2), e.clientX - (b.left + b.width / 2)); };
    const down = (e: PointerEvent) => { if (e.target !== cv.current) return; s.drag = true; s.lastAng = angOf(e); };
    const moveP = (e: PointerEvent) => {
      if (!s.drag || s.lastAng === null) return;
      const a = angOf(e); let d = a - s.lastAng;
      if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
      s.lastAng = a; s.ang = a; s.vel += d * 8;   // impulse, smoothed in the loop
    };
    const up = () => { s.drag = false; s.lastAng = null; };
    const KEYS = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'];
    const key = (e: KeyboardEvent) => {
      const k = KEYS.indexOf(e.key);
      if (k < 0 || e.repeat || howtoOpen()) return;
      e.preventDefault();
      if (s.key >= 0) {
        const d = (k - s.key + 4) % 4;
        if (d === 1) { s.vel += Math.PI / 2 * 8; s.ang += Math.PI / 2; } else if (d === 3) { s.vel -= Math.PI / 2 * 8; s.ang -= Math.PI / 2; }
      }
      s.key = k;
    };
    window.addEventListener('pointerdown', down); window.addEventListener('pointermove', moveP); window.addEventListener('pointerup', up); window.addEventListener('keydown', key);
    let raf = 0, last = performance.now(), hud = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!pausedRef.current && !howtoOpen() && !s.done) {
        s.t += dt;
        s.vel *= Math.exp(-dt * 6);   // the impulses become a speed (rad/s)
        const speed = s.vel / 8 * 6, ph = wide(phaseAt(s.t), band), dirOk = Math.sign(speed) === ph.dir, abs = Math.abs(speed);
        if (dirOk && abs >= ph.lo && abs <= ph.hi) s.good += dt;
        if (abs > ph.hi * 1.45) { s.fast += dt; if (s.fast > 0.45 * hold) { s.spills++; s.fast = 0; s.msg = '넘쳤다!'; s.msgT = 1; mini.sound('splash'); } } else s.fast = Math.max(0, s.fast - dt);
        if (abs < ph.lo * 0.35) { s.slow += dt; if (s.slow > 1.4 * hold) { s.burns++; s.slow = 0; s.msg = '눌어붙었다!'; s.msgT = 1; sfx('error'); } } else s.slow = Math.max(0, s.slow - dt * 2);
        s.msgT = Math.max(0, s.msgT - dt);
        if (s.t >= SECS) { s.done = true; done.current({ good: Math.min(1, s.good / SECS), spills: s.spills, burns: s.burns, secs: SECS }); }
      }
      draw(now);
      if (now - hud > 200) { hud = now; force(n => n + 1); }
      raf = requestAnimationFrame(loop);
    };
    const draw = (now: number) => {
      const c = cv.current; if (!c) return;
      const g = c.getContext('2d')!, W = c.width, H = c.height, cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.42;
      g.clearRect(0, 0, W, H);
      g.fillStyle = '#3a3f4a'; g.beginPath(); g.arc(cx, cy, R + 14, 0, Math.PI * 2); g.fill();
      const k = Math.min(1, s.t / SECS);   // the batter darkens as it cooks
      const [r, gg, b] = mix.map(v => Math.round(v * (1 - 0.35 * k)));
      const grad = g.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.1, cx, cy, R);
      grad.addColorStop(0, `rgb(${Math.min(255, r! + 50)},${Math.min(255, gg! + 50)},${Math.min(255, b! + 50)})`); grad.addColorStop(1, `rgb(${r},${gg},${b})`);
      g.fillStyle = grad; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill();
      // swirl lines that turn with the spoon
      g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 3;
      for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(cx, cy, R * (0.35 + i * 0.2), s.ang + i, s.ang + i + 1.6); g.stroke(); }
      // the spoon
      const sx = cx + Math.cos(s.ang) * R * 0.62, sy = cy + Math.sin(s.ang) * R * 0.62;
      g.strokeStyle = '#c89a5a'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(sx, sy); g.lineTo(cx + Math.cos(s.ang) * (R + 30), cy + Math.sin(s.ang) * (R + 30)); g.stroke();
      g.fillStyle = '#e0b87a'; g.beginPath(); g.ellipse(sx, sy, 12, 8, s.ang, 0, Math.PI * 2); g.fill();
      // the direction arrows
      const ph = phaseAt(s.t);
      g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = 4;
      for (let i = 0; i < 4; i++) {
        const a0 = i * Math.PI / 2 + now / 900 * ph.dir;
        g.beginPath(); g.arc(cx, cy, R + 7, a0, a0 + 0.6 * ph.dir, ph.dir < 0); g.stroke();
        const ae = a0 + 0.6 * ph.dir, ax = cx + Math.cos(ae) * (R + 7), ay = cy + Math.sin(ae) * (R + 7), t = ae + Math.PI / 2 * ph.dir;
        g.beginPath(); g.moveTo(ax + Math.cos(t) * 8, ay + Math.sin(t) * 8); g.lineTo(ax + Math.cos(t + 2.4) * 7, ay + Math.sin(t + 2.4) * 7); g.lineTo(ax + Math.cos(t - 2.4) * 7, ay + Math.sin(t - 2.4) * 7); g.fill();
      }
      if (s.msgT > 0) { g.globalAlpha = s.msgT; g.fillStyle = '#fff'; g.font = 'bold 22px sans-serif'; g.textAlign = 'center'; g.fillText(s.msg, cx, cy - R - 26 + (1 - s.msgT) * -10); g.globalAlpha = 1; }
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('pointerdown', down); window.removeEventListener('pointermove', moveP); window.removeEventListener('pointerup', up); window.removeEventListener('keydown', key); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const s = st.current, ph = wide(phaseAt(s.t), band), speed = s.vel / 8 * 6, abs = Math.abs(speed), max = 10;
  const ok = Math.sign(speed) === ph.dir && abs >= ph.lo && abs <= ph.hi;
  return (
    <div className="col" style={{ gap: 8, alignItems: 'center' }}>
      <div className="spread" style={{ width: '100%', maxWidth: 420 }}>
        <b>{ph.dir > 0 ? '⟳ 시계 방향으로!' : '⟲ 반대 방향으로!'}</b>
        <span>남은 시간 {Math.max(0, Math.ceil(SECS - s.t))}초 · 넘침 {s.spills} · 눌음 {s.burns}</span>
      </div>
      <canvas ref={cv} width={360} height={300} style={{ touchAction: 'none', cursor: 'grab', maxWidth: '100%' }} />
      <div style={{ position: 'relative', width: '100%', maxWidth: 420, height: 14, background: '#2a2f3a', borderRadius: 7 }} aria-label="젓는 속도">
        <div style={{ position: 'absolute', left: `${ph.lo / max * 100}%`, width: `${(ph.hi - ph.lo) / max * 100}%`, top: 0, bottom: 0, background: 'rgba(90, 210, 120, .45)', borderRadius: 7 }} />
        <div style={{ position: 'absolute', left: `calc(${Math.min(1, abs / max) * 100}% - 4px)`, top: -3, width: 8, height: 20, borderRadius: 3, background: ok ? '#6fe08a' : Math.sign(speed) !== ph.dir && abs > 0.5 ? '#e84a3b' : '#fff' }} />
      </div>
      <span className="muted" style={{ fontSize: 12 }}>마우스로 냄비를 빙글빙글 저어요 (키보드: ↑ → ↓ ← 를 차례로 = 시계 방향). 초록 칸 안의 빠르기로, 화살표 방향대로!</span>
    </div>
  );
}
