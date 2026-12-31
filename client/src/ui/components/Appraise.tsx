// 원석 감정 (rules game/appraise.ts): the smithy tab (stones held, odds, 감정하기 / 빠르게 감정) and the cracking minigame:
// three crack lines on the stone (the true seam glints, a thicker line wants a harder blow); pick one (click, ←→) and strike
// with the forge hammer's hold-and-release power (약 · 중 · 강). Two strikes, then the stone opens. The stone and its seed
// are saved when it starts, so the result can't be re-rolled; no 닫기 until it is open.
import { useEffect, useRef, useState } from 'react';
import { updateSlot } from '../save';
import { getState, toast } from '../store';
import { sfx } from '../audio';
import { Modal } from './bits';
import { Kbd } from './Kbd';
import { QtyInput } from './QtyInput';
import { BeatBanner } from './BeatBanner';
import { Pic, ORE_PIC } from './orePic';
import { keyFor } from '../keymap';
import { useBeat, BEAT } from '../beat';
import { holdInput } from '../inputGuard';
import { mini, buzz, useFxOverlay } from '../miniFx';
import { itemSrcs } from '../assets';
import { levelUpText } from '../../game/skills';
import { CHARGE_RATE, POWER_AT, powerOf } from '../../game/forgeGame';
import {
  cracksFor, strikeScore, finishCrack, startCrack, quickCrack, geodes, outcomeText, tierOdds, appraiseLuck, STRIKES, TIERS, TIER_NAME,
  type Outcome, type Crack,
} from '../../game/appraise';
import type { Meta } from '../../game/types';

const BASE = import.meta.env.BASE_URL;
const STONE = `${BASE}dig/objects/hard_stone.png`;
const POWER_NAME = ['', '약', '중', '강'];

/** The picture of what a stone gave. */
function OutcomePic({ o }: { o: Outcome }) {
  if (o.ore?.[0]) return <Pic k={ORE_PIC[o.ore[0][0]]} scale={2} />;
  if (o.item) return <img src={itemSrcs(o.item)[0]} alt="" width={48} height={48} style={{ imageRendering: 'pixelated', objectFit: 'contain' }} />;
  if (o.treasure) return <Pic k={`dig:${o.treasure}`} scale={2} />;
  return <img src={STONE} alt="" width={40} height={40} style={{ imageRendering: 'pixelated', opacity: 0.6 }} />;
}

/** The smithy tab: stones held, the odds, and the two ways to open them. */
export function AppraiseTab({ meta, onCrack }: { meta: Meta; onCrack: () => void }) {
  const have = geodes(meta), luck = appraiseLuck(meta);
  const [n, setN] = useState(5);
  const [last, setLast] = useState<Outcome[]>([]);
  const lo = tierOdds(luck), hi = tierOdds(1 + luck);
  const pct = (x: number) => `${Math.round(x * 1000) / 10}%`;
  const quick = () => {
    const k = Math.min(n, have);
    let res = { list: [] as Outcome[], lv: 0 };
    updateSlot(s => { res = quickCrack(s.meta, k); });
    if (!res.list.length) return;
    setLast(res.list);
    sfx(res.list.some(o => o.tier === 'stone' || o.tier === 'relic') ? 'level' : 'confirm');
    holdInput(BEAT.short);
    toast(`원석 ${res.list.length}개를 빠르게 감정했다.`);
    if (res.lv) setTimeout(() => toast(levelUpText('miner', res.lv)), BEAT.short);
  };
  return (
    <div className="col" style={{ gap: 10 }}>
      <div className="row" style={{ gap: 10, alignItems: 'center' }}>
        <Pic k={ORE_PIC.geode} scale={2} />
        <div className="col grow" style={{ gap: 2 }}>
          <span>가진 원석 <b>{have}</b>개</span>
          <span className="muted" style={{ fontSize: 12 }}>원석은 광맥을 끝까지 캐거나(깊은 방 · 균열일수록 잘 나와요) 발굴 벽을 파다 보면 가끔 나와요. 깨 보면 무엇이 들었는지 알 수 있어요.</span>
        </div>
        <button className="btn primary" disabled={have < 1} onClick={() => { sfx('confirm'); onCrack(); }}>감정하기</button>
      </div>
      <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <span className="muted grow" style={{ fontSize: 12 }}>빠르게 감정: 미니게임 없이 한꺼번에 깨요. 대신 가장 낮은 확률로 감정해요.</span>
        <QtyInput value={Math.min(n, Math.max(1, have))} set={setN} max={Math.max(1, have)} width={52} />
        <button className="btn small" disabled={have < 1} onClick={quick}>빠르게 감정</button>
      </div>
      <div className="col" style={{ gap: 2, fontSize: 12 }}>
        <b style={{ fontSize: 13 }}>나올 확률 <span className="muted" style={{ fontWeight: 400 }}>(빠르게 · 서툴게 → 정확하게 깼을 때{luck ? ', 채광 기술 포함' : ''})</span></b>
        <div className="pc-grid2">{TIERS.map(t => <span key={t}>{TIER_NAME[t]} <span className="muted">{pct(lo[t])} → <b>{pct(hi[t])}</b></span></span>)}</div>
        <span className="muted">흔한 광석 = 철 · 구리 · 석탄, 귀한 금속 = 은 · 금광석, 보석 · 깊은 광석 = 보석 원석 · 화산석 · 월장석, 진화의 돌 = 가방의 지닌 물건으로, 화석 · 보물 = 발굴장 안내원에게 팔 수 있어요.</span>
      </div>
      {last.length > 0 && (
        <div className="col" style={{ gap: 4 }}>
          <b style={{ fontSize: 13 }}>방금 감정한 원석</b>
          {last.map((o, i) => <span key={i} className="row" style={{ gap: 6, fontSize: 12, alignItems: 'center' }}><OutcomePic o={o} /> {TIER_NAME[o.tier]}: {outcomeText(o)}</span>)}
        </div>
      )}
    </div>
  );
}

/** The cracking minigame. `seed` = the stone already taken (game/appraise.ts startCrack). */
export function AppraiseGame({ seed, onExit, onNext }: { seed: number; onExit: () => void; onNext: () => void }) {
  const beat = useBeat();
  const over = useFxOverlay(mini);
  const [round, setRound] = useState(0);
  const [sel, setSel] = useState(-1);
  const [scores, setScores] = useState<number[]>([]);
  const [say, setSay] = useState('');
  const [result, setResult] = useState<Outcome | null>(null);
  const [, force] = useState(0);
  const opened = useRef(false), charging = useRef(false), t0 = useRef(0), charge = useRef(0);
  const cracks = cracksFor(seed, round);
  const done = !!result;

  // the power gauge swings while the hammer is raised (forge's CHARGE_RATE: 0 → 1 → 0 ...)
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      if (charging.current) { const u = ((performance.now() - t0.current) / 1000 * CHARGE_RATE) % 2; charge.current = u <= 1 ? u : 2 - u; force(x => (x + 1) % 1e6); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const raise = () => {
    if (done || beat.busy() || charging.current) return;
    if (sel < 0) { setSay('먼저 내리칠 균열을 골라요.'); return; }
    charging.current = true; t0.current = performance.now(); charge.current = 0;
  };
  const strike = () => {
    if (!charging.current) return;
    charging.current = false;
    if (done || beat.busy()) return;
    const c: Crack | undefined = cracks[sel], power = powerOf(charge.current), s = strikeScore(c, power);
    const box = over.box.current, w = box?.clientWidth ?? 240, h = box?.clientHeight ?? 240;
    const x = (c?.x ?? 0.5) * w, y = (c?.y ?? 0.5) * h;
    if (s >= 0.9) { over.play('dig_hammer', x, y, 1); mini.sound('hammer'); buzz(25); }
    else if (s >= 0.4) { over.play('dig_pick', x, y, 1); mini.sound('pick'); buzz(12); }
    else { over.play('dig_rock', x, y, 0.9); mini.sound('rock'); buzz([30, 20, 30]); }
    const next = [...scores, s];
    setScores(next);
    setSay(`${POWER_NAME[power]}하게 내리쳤다 — ${s >= 0.9 ? '정확해! 균열이 쩍 벌어졌다' : s >= 0.4 ? '괜찮아. 금이 조금 더 갔다' : c?.seam ? '힘이 맞지 않았다…' : '빗나갔다… 단단한 곳이었다'}`);
    setSel(-1);
    if (next.length < STRIKES) {
      beat.start(BEAT.step, '균열이 더 생겼다!');
      setTimeout(() => setRound(next.length), BEAT.step / 2);
      return;
    }
    open(next.reduce((a, b) => a + b, 0) / next.length, w, h);
  };
  /** The stone opens: its result is applied and saved at once (the seed was saved when it started). */
  const open = (q: number, w = over.box.current?.clientWidth ?? 240, h = over.box.current?.clientHeight ?? 240) => {
    if (opened.current) return; opened.current = true;
    let res: ReturnType<typeof finishCrack> = null;
    updateSlot(sv => { res = finishCrack(sv.meta, q); });
    const r = res as ReturnType<typeof finishCrack>;
    beat.start(BEAT.result, '쩍!');
    holdInput(BEAT.result);
    setTimeout(() => {
      if (!r) return;
      setResult(r.o);
      const big = r.o.tier === 'stone' || r.o.tier === 'relic';
      over.play(big ? 'bigwin' : r.o.tier === 'dud' ? 'dig_collapse' : 'dig_find', w / 2, h / 2, big ? 1.3 : 1.1);
      if (r.o.tier === 'dud') sfx('weak'); else { mini.sound('find'); sfx(big ? 'level' : 'confirm'); }
      if (r.lv) setTimeout(() => { sfx('level'); toast(levelUpText('miner', r.lv)); }, 600);
    }, BEAT.result - 300);
  };
  const raiseRef = useRef(raise), strikeRef = useRef(strike);
  raiseRef.current = raise; strikeRef.current = strike;
  useEffect(() => {
    const isHit = (k: string) => k === ' ' || k === 'enter' || k === keyFor('A').toLowerCase();
    const kd = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      if (isHit(k)) { e.preventDefault(); raiseRef.current(); }
      else if (k === 'arrowleft' || k === 'a' || k === 'arrowright' || k === 'd') {
        e.preventDefault();
        if (!charging.current) setSel(s => (s < 0 ? 0 : (s + (k === 'arrowleft' || k === 'a' ? 2 : 1)) % 3));
      }
    };
    const ku = (e: KeyboardEvent) => { if (isHit(e.key.toLowerCase())) strikeRef.current(); };
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
    return () => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); };
  }, []);

  const c = charge.current, pw = powerOf(c);
  const zones: [number, number, string, string][] = [[0, POWER_AT[0], '약', '#9be37a'], [POWER_AT[0], POWER_AT[1], '중', '#f0c05a'], [POWER_AT[1], 1, '강', '#e0703a']];
  const left = geodes(getState().slots[getState().slot!]!.meta);
  return (
    <Modal title="원석 감정" onClose={done ? onExit : undefined} help="appraise"
      quit={done || opened.current ? undefined : { text: '여기서 그만둘까요?\n원석은 가장 서툴게 깬 것으로 하고 바로 열어요.', on: () => { charging.current = false; setScores(x => [...x, ...Array(STRIKES - x.length).fill(0)]); open(0); } }}>
      <div className="col" style={{ gap: 10, userSelect: 'none', width: 'min(360px, 86vw)', margin: '0 auto' }}>
        <div className="row" style={{ gap: 4, fontSize: 12, justifyContent: 'center' }}>
          {Array.from({ length: STRIKES }, (_, i) => <span key={i} className="chip" style={{ opacity: i === round && !done ? 1 : 0.5, fontWeight: i === round && !done ? 700 : 400 }}>{i + 1}번째 타격{scores[i] !== undefined ? ` ${scores[i]! >= 0.9 ? '◎' : scores[i]! >= 0.4 ? '○' : '△'}` : ''}</span>)}
          <span className="chip" style={{ opacity: done ? 1 : 0.5, fontWeight: done ? 700 : 400 }}>감정 결과</span>
        </div>
        <div ref={over.box} style={{ position: 'relative', width: '100%', aspectRatio: '1 / 1', borderRadius: 8, overflow: 'hidden', background: 'radial-gradient(ellipse at 50% 60%, #4a3a2e 0%, #261c16 70%)', touchAction: 'none' }}>
          {!done && <img src={STONE} alt="" draggable={false} style={{ position: 'absolute', inset: '8%', width: '84%', height: '84%', imageRendering: 'pixelated', objectFit: 'contain', pointerEvents: 'none' }} />}
          {!done && (
            <svg viewBox="0 0 100 100" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} aria-label="균열">
              {cracks.map((k, i) => {
                const dx = Math.cos(k.a) * k.len * 50, dy = Math.sin(k.a) * k.len * 50, x = k.x * 100, y = k.y * 100;
                const pts = `${x - dx},${y - dy} ${x - dx * 0.3 + dy * 0.12},${y - dy * 0.3 - dx * 0.12} ${x + dx * 0.25 - dy * 0.1},${y + dy * 0.25 + dx * 0.1} ${x + dx},${y + dy}`;
                return (
                  <g key={`${round}:${i}`} style={{ cursor: 'pointer' }} onPointerDown={e => { e.stopPropagation(); if (!charging.current && !beat.busy()) setSel(i); }}>
                    {sel === i && <polyline points={pts} fill="none" stroke="#ffe066" strokeWidth={k.depth * 1.1 + 3} strokeLinecap="round" strokeLinejoin="round" opacity={0.85} />}
                    <polyline points={pts} fill="none" stroke="#1c140f" strokeWidth={k.depth * 1.1 + 0.2} strokeLinecap="round" strokeLinejoin="round" />
                    <polyline points={pts} fill="none" stroke="transparent" strokeWidth={10} />
                    {k.seam && <circle cx={x + dx * 0.25} cy={y + dy * 0.25} r={1.6} fill="#fff8d0"><animate attributeName="opacity" values="0;0;1;0" dur="1.8s" repeatCount="indefinite" /></circle>}
                  </g>
                );
              })}
            </svg>
          )}
          {done && result && (
            <div className="col" style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', gap: 8, color: '#fff', textAlign: 'center', padding: 12 }}>
              <OutcomePic o={result} />
              <b>{TIER_NAME[result.tier]}</b>
              <span style={{ fontSize: 13 }}>{outcomeText(result)}</span>
            </div>
          )}
          <BeatBanner beat={beat} />
          {over.layer}
        </div>
        {!done && (
          <div style={{ position: 'relative', height: 14, borderRadius: 7, overflow: 'hidden', background: 'rgba(0,0,0,.25)', fontSize: 10 }} aria-label="힘">
            {zones.map(([a, b, t, col], i) => <div key={t} style={{ position: 'absolute', left: a * 100 + '%', width: (b - a) * 100 + '%', top: 0, bottom: 0, background: col, opacity: charging.current && pw === i + 1 ? 0.9 : 0.35, textAlign: 'center', color: '#111', fontWeight: 700 }}>{t}</div>)}
            {charging.current && <div style={{ position: 'absolute', left: `calc(${c * 100}% - 2px)`, width: 4, top: 0, bottom: 0, background: '#fff', boxShadow: '0 0 4px #000' }} />}
          </div>
        )}
        <span style={{ fontSize: 12, minHeight: 34, textAlign: 'center' }}>
          {done ? '원석을 깼다!' : say || '반짝이는 균열이 진짜 결이에요. 굵은 균열일수록 세게(약 · 중 · 강) 내리쳐요. 균열을 누르거나 ←→로 고르고, 누르고 있다가 떼면 내리쳐요.'}
        </span>
        {done
          ? <div className="row" style={{ gap: 8 }}>
            <button className="btn primary grow" disabled={beat.busy() || left < 1} onClick={onNext}>다음 원석 ({left})</button>
            <button className="btn grow" disabled={beat.busy()} onClick={onExit}><Kbd k="Esc" />돌아가기</button>
          </div>
          : <button className="btn primary" style={{ padding: '16px 0', fontSize: 16 }} disabled={beat.busy()}
            onPointerDown={e => { e.preventDefault(); raise(); }} onPointerUp={strike} onPointerLeave={strike} onPointerCancel={strike}>
            <Kbd k="Space" />{charging.current ? `${POWER_NAME[pw]} — 떼면 내리쳐요` : sel < 0 ? '균열을 골라요' : '망치 들기 (누르고 떼기)'}
          </button>}
      </div>
    </Modal>
  );
}

/** Start a stone (taken and seeded at once); returns its seed, or null. */
export function crackOne(): number | null {
  let seed: number | null = null;
  updateSlot(s => { seed = startCrack(s.meta); });
  return seed;
}
