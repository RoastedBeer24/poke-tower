// 포켓몬 퍼즐리그 (게임기; owner's pick 13): 스타디움 = one match after another against the Kanto leaders, 마라톤 = alone for a high
// score. Rules game/games/pleague.ts, drawing / keys plDraw.ts; the friend match = ui/screens/LeagueRoom.tsx.
import { useEffect, useMemo, useRef, useState } from 'react';
import { updateSlot } from '../../save';
import { music, nowPlaying, playCry, preloadCry } from '../../audio';
import { blockedWhy, startPlay } from '../../../game/games/common';
import { storageOf } from '../../../game/storage';
import { koSpecies } from '../../../game/dex';
import { iga } from '../../../game/battle/josa';
import { RIVALS, cpuInput, marathonLevel, marathonPay, marathonSpeed, newCpu, partnerOf, newPl, rivalPay, sendTo, speedAt, tickPl, viewOf, PL_H, PL_W, type Cpu, type PlBoard, type PlEvent, type Rival } from '../../../game/games/pleague';
import { howtoOpen } from '../bits';
import { monStatic } from '../../assets';
import { Sprite } from '../Sprite';
import { Kbd } from '../Kbd';
import { drawPl, foeCell, plCell, usePlInput } from './plDraw';
import { plAlarm, plBeep, plLand, plPop, plSwap, plThud } from '../../plSound';
import { GameFrame, useMeta, useSeat, cornerResult, payRound } from './frame';
import type { Meta } from '../../../game/types';

const BASE = import.meta.env.BASE_URL;
export const plSave = (meta: Meta) => meta.pleague ?? {};
/** Play a board's events (the other side's only quietly: big hits). */
export function plSounds(ev: PlEvent[], mine: boolean, mon: string, cheer?: (n: number) => void) {
  for (const e of ev) {
    if (e.k === 'clear' && ((e.chain ?? 1) > 1 || (e.combo ?? 3) > 3)) cheer?.(Math.max(e.chain ?? 1, (e.combo ?? 3) - 2));
    if (e.k === 'clear' && (e.chain ?? 1) >= 3) playCry(mon);
    if (!mine) continue;
    if (e.k === 'pop') plPop(e.n ?? 0, e.chain ?? 1); else if (e.k === 'swap') plSwap(); else if (e.k === 'land') plLand(); else if (e.k === 'thud') plThud(e.n ?? 1); else if (e.k === 'danger') plAlarm();
  }
}
export interface Pop { id: number; x: number; y: number; text: string; big: boolean }
/** 「×3 연쇄」 / 「5개」 labels over a board, from its events. */
export function popsOf(ev: PlEvent[], id: () => number): Pop[] {
  return ev.filter(e => e.k === 'clear' && ((e.chain ?? 1) > 1 || (e.combo ?? 3) > 3)).map(e => ({ id: id(), x: e.x ?? 0, y: e.y ?? 0, text: (e.chain ?? 1) > 1 ? `${e.chain}연쇄` : `${e.combo}개 콤보`, big: (e.chain ?? 1) > 1 }));
}
export function PlBoardView({ cv, cell, pops, small }: { cv: React.RefObject<HTMLCanvasElement>; cell: number; pops: Pop[]; small?: boolean }) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  return (
    <div className="pl-board" style={{ width: cell * PL_W, height: cell * PL_H }}>
      <canvas ref={cv} width={Math.round(cell * PL_W * dpr)} height={Math.round(cell * PL_H * dpr)} style={{ width: cell * PL_W, height: cell * PL_H, touchAction: 'none' }} />
      {pops.map(p => <span key={p.id} className={'pl-pop' + (p.big ? ' big' : '')} style={{ left: Math.min(p.x, PL_W - 2) * cell, bottom: Math.min(p.y, PL_H - 2) * cell, fontSize: small ? 12 : 16 }}>{p.text}</span>)}
    </div>
  );
}
export const PlKeys = () => <span className="muted" style={{ fontSize: 11, textAlign: 'center' }}><Kbd k="←→↑↓" /> 커서 <Kbd k="Space" /> 바꾸기 <Kbd k="Shift" /> 누르고 있으면 줄 올리기 · 마우스나 손가락으로 패널을 옆으로 끌어도 돼요</span>;

type Mode = { kind: 'rival'; r: Rival } | { kind: 'marathon' };
interface Run { mode: Mode; me: PlBoard; foe: PlBoard | null; cpu: Cpu | null; f: number; count: number }

export function PuzzleLeagueGame({ onClose }: { onClose: () => void }) {
  const meta = useMeta(), save = plSave(meta), partner = partnerOf(meta);
  const [mode, setMode] = useState<Mode | null>(null), [state, setState] = useState<'menu' | 'play' | 'done'>('menu'), [msg, setMsg] = useState(''), [won, setWon] = useState(false);
  const run = useRef<Run | null>(null), cvMe = useRef<HTMLCanvasElement>(null), cvFoe = useRef<HTMLCanvasElement>(null);
  const [hud, setHud] = useState({ score: 0, chain: 1, sec: 0, lv: 1, count: 3, inbox: 0 });
  const [pops, setPops] = useState<{ me: Pop[]; foe: Pop[] }>({ me: [], foe: [] }), [hop, setHop] = useState({ me: 0, foe: 0 });
  const nid = useRef(0);
  useSeat('pleague', state === 'play' ? 0 : null);
  const input = usePlInput(state === 'play', cvMe, () => run.current?.me ?? null);
  const two = mode?.kind === 'rival', cell = useMemo(() => plCell(!!two), [two, state]); // eslint-disable-line react-hooks/exhaustive-deps
  const best = save.stage ?? 0;
  const choices = useMemo(() => [...new Set(storageOf(meta).mons.map(m => m.species))], [meta]);

  const start = (m: Mode) => {
    const why = blockedWhy(meta, 'pleague');
    if (why) return setMsg(why);
    updateSlot(s => startPlay(s.meta, 'pleague'));
    const seed = Math.floor(Math.random() * 2 ** 31), r = m.kind === 'rival' ? m.r : null;
    run.current = { mode: m, me: newPl(seed, { speed: r?.speed ?? marathonSpeed(1), colors: r?.colors ?? 5 }), foe: r ? newPl(seed, { speed: r.speed, colors: r.colors }) : null, cpu: r ? newCpu(r.skill, seed ^ 77) : null, f: 0, count: 180 };
    if (r) preloadCry(r.mon); preloadCry(partner);
    setPops({ me: [], foe: [] }); setMode(m); setMsg(r ? `${r.name}: 「${r.line}」` : ''); setState('play');
  };
  const finish = (win: boolean) => {
    const r = run.current!;
    const sec = r.f / 60, chain = r.me.best;
    if (r.mode.kind === 'rival') {
      const rv = r.mode.r, i = RIVALS.indexOf(rv), { paid } = payRound('pleague', rivalPay(rv, win, sec, chain), win);
      const first = win && best <= i;
      updateSlot(s => { const p = (s.meta.pleague ??= {}); if (win) p.stage = Math.max(p.stage ?? 0, i + 1); p.chain = Math.max(p.chain ?? 0, chain); });
      cornerResult(paid);
      setMsg(win ? `${rv.name}에게 이겼다! 최고 ${chain}연쇄 · ${paid.toLocaleString()} TP${first ? (RIVALS[i + 1] ? ` · 다음 상대 「${RIVALS[i + 1]!.name}」${iga(RIVALS[i + 1]!.name).slice(RIVALS[i + 1]!.name.length)} 기다린다!` : ' · 스타디움을 제패했다!') : ''}` : `${rv.name}에게 졌다…${paid ? ` (버틴 만큼 ${paid} TP)` : ''}`);
    } else {
      const score = r.me.score, { paid } = payRound('pleague', marathonPay(score)), top = score > (save.score ?? 0);
      updateSlot(s => { const p = (s.meta.pleague ??= {}); p.score = Math.max(p.score ?? 0, score); p.chain = Math.max(p.chain ?? 0, chain); });
      cornerResult(paid);
      setMsg(`${score.toLocaleString()}점${top ? ' (최고 기록!)' : ''} · 레벨 ${marathonLevel(r.me.cleared)} · 최고 ${chain}연쇄 · ${paid.toLocaleString()} TP`);
    }
    setWon(win); setState('done');
  };

  useEffect(() => {
    if (state !== 'play') return;
    const back = nowPlaying(), m = run.current!.mode;
    music(m.kind === 'marathon' ? 'battle_trainer' : m.r.id === 'mewtwo' ? 'battle_legendary_kanto' : m.r.id === 'blue' ? 'battle_kanto_champion' : 'battle_kanto_gym');
    return () => { if (back) music(back); };
  }, [state]);

  useEffect(() => {
    if (state !== 'play') return;
    let raf = 0, last = performance.now(), acc = 0, alive = true;
    const dpr = Math.min(2, window.devicePixelRatio || 1), g = cvMe.current!.getContext('2d')!, gf = cvFoe.current?.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0); gf?.setTransform(dpr, 0, 0, dpr, 0, 0);
    const addPops = (who: 'me' | 'foe', ev: PlEvent[]) => { const l = popsOf(ev, () => ++nid.current); if (l.length) { setPops(p => ({ ...p, [who]: [...p[who], ...l].slice(-4) })); setTimeout(() => setPops(p => ({ ...p, [who]: p[who].filter(x => !l.includes(x)) })), 900); } };
    const step = () => {
      const r = run.current!;
      if (r.count > 0) { r.count--; if (r.count % 60 === 0) plBeep(r.count === 0); input.read(); return; }
      r.f++;
      const sec = r.f / 60;
      if (r.mode.kind === 'rival') r.me.speed = r.foe!.speed = speedAt(r.mode.r.speed, sec); else r.me.speed = marathonSpeed(marathonLevel(r.me.cleared));
      const ev = tickPl(r.me, input.read());
      plSounds(ev, true, partner, () => setHop(h => ({ ...h, me: h.me + 1 }))); addPops('me', ev);
      if (r.foe && r.cpu && r.mode.kind === 'rival') {
        const fe = tickPl(r.foe, cpuInput(r.foe, r.cpu));
        plSounds(fe, false, r.mode.r.mon, () => setHop(h => ({ ...h, foe: h.foe + 1 }))); addPops('foe', fe);
        r.me.out.forEach(x => sendTo(r.foe!, x)); r.foe.out.forEach(x => sendTo(r.me, x));
      }
      if (r.me.over || r.foe?.over) { alive = false; finish(!r.me.over && !!r.foe?.over); }
    };
    const loop = (now: number) => {
      if (!alive) return;
      acc += howtoOpen() || document.hidden ? 0 : Math.min(200, now - last); last = now;
      while (acc >= 1000 / 60 && alive) { acc -= 1000 / 60; step(); }
      const r = run.current!;
      const v = viewOf(r.me), rv = r.mode.kind === 'rival' ? r.mode.r : null;
      drawPl(g, v, cell, { frame: r.f, mon: rv ? monStatic(rv.mon) : undefined, dim: r.count > 0 });
      if (gf && r.foe) drawPl(gf, viewOf(r.foe), foeCell(cell), { frame: r.f, mon: monStatic(partner), dim: r.count > 0 });
      setHud(h => { const n = { score: r.me.score, chain: r.me.chain, sec: Math.floor(r.f / 60), lv: marathonLevel(r.me.cleared), count: Math.ceil(r.count / 60), inbox: v.inbox }; return (Object.keys(n) as (keyof typeof n)[]).some(k => n[k] !== h[k]) ? n : h; });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { alive = false; cancelAnimationFrame(raf); };
  }, [state, cell]); // eslint-disable-line react-hooks/exhaustive-deps

  const face = (r: Rival, size: number) => (r.who ? <img src={`${BASE}portraits/npc/${r.who}.png`} alt="" width={size} height={size} style={{ borderRadius: 8 }} /> : <Sprite species={r.mon} size={size} />);
  return (
    <GameFrame id="pleague" onClose={onClose} wide>
      {state === 'menu' && <div className="col" style={{ gap: 10 }}>
        <div className="row wrap" style={{ gap: 10, alignItems: 'center' }}>
          <div style={{ flex: 'none' }}><Sprite species={partner} size={56} /></div>
          <label className="row" style={{ gap: 6, flex: 'none', alignItems: 'center' }}><span style={{ whiteSpace: 'nowrap' }}>함께할 포켓몬</span><select value={partner} onChange={e => updateSlot(s => { (s.meta.pleague ??= {}).mon = e.target.value; })}>{(choices.length ? choices : ['pikachu']).map(c => <option key={c} value={c}>{koSpecies(c)}</option>)}</select></label>
          <span className="muted" style={{ fontSize: 12 }}>최고 {save.chain ?? 1}연쇄 · 마라톤 최고 {(save.score ?? 0).toLocaleString()}점</span>
        </div>
        <b>스타디움 <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>이기면 다음 상대가 열려요</span></b>
        <div className="pl-rivals" data-numkeys>
          {RIVALS.map((r, i) => { const open = i <= best; return (
            <button key={r.id} type="button" className={'pl-rival' + (i < best ? ' won' : '')} disabled={!open} onClick={() => start({ kind: 'rival', r })}>
              {open ? face(r, 52) : <span className="pl-lock" aria-hidden>?</span>}
              <b>{open ? r.name : '???'}</b><span className="muted">{open ? `${koSpecies(r.mon)} · ${r.pay.toLocaleString()} TP` : `${i}번째 상대를 이기면`}{i < best ? ' ✓' : ''}</span>
            </button>
          ); })}
        </div>
        <button className="btn" onClick={() => start({ kind: 'marathon' })}>마라톤 (혼자 오래 버티기)</button>
        {msg && <span>{msg}</span>}
      </div>}
      {state !== 'menu' && mode && <>
        <div className="pl-match">
          <div className="col" style={{ alignItems: 'center', gap: 4 }}>
            <PlBoardView cv={cvMe} cell={cell} pops={pops.me} />
          </div>
          <div className="pl-mid">
            <div className="pl-mon" key={'m' + hop.me} data-hop={hop.me ? 1 : 0}><Sprite species={partner} size={72} /></div>
            <span className="pl-num">{hud.count > 0 && state === 'play' ? hud.count : `${Math.floor(hud.sec / 60)}:${String(hud.sec % 60).padStart(2, '0')}`}</span>
            <span>{hud.score.toLocaleString()}점</span>
            {mode.kind === 'marathon' && <span className="chip">레벨 {hud.lv}</span>}
            {hud.chain > 1 && <span className="chip warn">{hud.chain}연쇄!</span>}
            {mode.kind === 'rival' && <><span className="muted" style={{ fontSize: 12 }}>{hud.inbox ? `방해 블록이 온다! (${Math.ceil(hud.inbox)}줄)` : ' '}</span><b>VS</b><div className="pl-mon" key={'f' + hop.foe} data-hop={hop.foe ? 1 : 0}><Sprite species={mode.r.mon} size={72} /></div><div className="pl-face">{face(mode.r, 56)}</div><b>{mode.r.name}</b></>}
            {state === 'play' && <button className="btn small" onPointerDown={e => { e.preventDefault(); input.setRaise(true); }} onPointerUp={() => input.setRaise(false)} onPointerLeave={() => input.setRaise(false)}>▲ 줄 올리기</button>}
          </div>
          {mode.kind === 'rival' && <PlBoardView cv={cvFoe} cell={foeCell(cell)} pops={pops.foe} small />}
        </div>
        {msg && <b style={{ textAlign: 'center' }}>{msg}</b>}
        <PlKeys />
        {state === 'play' ? <button className="btn small" onClick={() => { if (confirm('그만둘까요? 받는 TP가 없어요.')) { run.current!.me.over = true; setMsg('시합을 그만뒀어요.'); setWon(false); setState('done'); } }}>그만두기</button>
          : <div className="row" data-numkeys style={{ gap: 8, justifyContent: 'center' }}>
            {won && mode.kind === 'rival' && RIVALS[RIVALS.indexOf(mode.r) + 1] && <button className="btn primary" onClick={() => start({ kind: 'rival', r: RIVALS[RIVALS.indexOf(mode.r) + 1]! })}>다음 상대</button>}
            <button className="btn" onClick={() => start(mode)}>한 판 더</button>
            <button className="btn" onClick={() => { setMsg(''); setState('menu'); }}>상대 고르기</button>
          </div>}
      </>}
    </GameFrame>
  );
}
