// 전설 보스전 (owner's call, 2026-12: real time, in a place of its own, 전설급 only). Three box Pokemon at Lv.50; the rules game/legend, the picture components/legend/scene.ts.
// Opened by a wild legend in town (`handoff.ts` startLegend: a win = beatAlpha, then the town opens the throw) or as practice from the tower's desk (no catch, no TP).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp, go, getState } from '../store';
import { updateSlot } from '../save';
import { chosenBattleTrack, legendaryTrack, jingle, music, playCry, sfx } from '../audio';
import { moveSe } from '../battleAnim';
import { alpha, legend, checkAchievementsNow } from '../handoff';
import { heroOf } from '../avatars';
import { loadFollowers } from '../follow';
import { monIcon7, monStaticNum } from '../assets';
import { keyFor, keyName } from '../keymap';
import { HowTo, howtoOpen, markHowTo, seenHowTo } from '../components/bits';
import { MonCard } from './Facility';
import { TeamPresets } from '../components/TeamPresets';
import { Sprite } from '../components/Sprite';
import { BgmButton } from '../components/BgmPicker';
import { Kbd } from '../components/Kbd';
import { TYPE_COLOR } from '../battleAnim';
import { Scene } from '../components/legend/scene';
import { legendSe } from '../components/legend/se';
import { keepPad, layOut, PadSettings, readPad, Rounds, Stick, type Pull } from '../components/maze/Pad';
import { useWhole } from '../components/games/Landscape';
import { holdInput } from '../inputGuard';
import { BossPicker } from '../components/legend/BossPicker';
import { BOSSES } from '../../game/legend';
import { BOSS_LEVEL, DT, Fight, GAUGE, ROLL_CD, ROLL_T, lit, type Input, type LEvent } from '../../game/legend/engine';
import { WAY_KO } from '../../game/legend/moves';
import { alphaBeaten, beatAlpha, wildMon } from '../../game/catch';
import { atLevel } from '../../game/facility/rules';
import { Dex, koMove, koSpecies, koType, species } from '../../game/dex';
import { eun, iga } from '../../game/battle/josa';
import { noteStat, noteUse } from '../../game/stats';
import type { Mon } from '../../game/types';
import './legend.css';

const icon = (sp: string) => { const n = species(sp).num; return n <= 809 ? monIcon7(n) : monStaticNum(n); };
const clock = (t: number) => `${Math.floor(t / 60)}분 ${(t % 60).toFixed(1).padStart(4, '0')}초`;
type Result = { win: boolean; time: number; hits: number; dodges: number; best: boolean; why?: string };

export function LegendScreen() {
  const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null))!;
  const [job] = useState(() => legend.pending), [picked, setPicked] = useState<string[]>([]), [fight, setFight] = useState(0), [res, setRes] = useState<Result | null>(null), [how, setHow] = useState(() => !seenHowTo('legend')), [sp, setSp] = useState(job?.sp ?? 'groudon');
  useWhole(!!fight && COARSE);
  useEffect(() => { if (!job) go('lobby'); void loadFollowers(); }, [job]);
  const back = useCallback(() => { music('town'); go('lobby'); }, []);
  if (!job) return null;
  const box = meta.storage?.mons ?? [], def = BOSSES[sp]!, name = koSpecies(sp), foe = job.foe, team = picked.map(u => box.find(m => m.uid === u)!).filter(Boolean), rec = meta.legend?.[sp];
  const end = (g: Fight) => {
    const win = g.over === 'win', t = Math.round(g.t * 10); let best = false;
    updateSlot(s => {
      noteUse(s.meta, win ? 'legendWin' : 'legendLose');
      if (!win) return;
      const l = (s.meta.legend ??= {}), r = (l[sp] ??= {}); best = !r.t2 || t < r.t2; r.n = (r.n ?? 0) + 1; r.t2 = best ? t : r.t2;
      noteStat(s.meta, 'legend'); if (!g.hits) noteStat(s.meta, 'legendClean');
      if (foe && !alphaBeaten(s.meta, foe.id, foe.w)) beatAlpha(s.meta, foe.id, foe.w);
    });
    if (win) checkAchievementsNow();
    holdInput(700); // the thumb still on a button (or a move's number key) must not answer the window that opens
    setRes({ win, time: g.t, hits: g.hits, dodges: g.dodges, best, why: win ? undefined : g.hero.hp <= 0 ? '쓰러지기 직전에 가까스로 빠져나왔다.' : '싸울 수 있는 포켓몬이 없다.' });
  };
  const again = () => { setRes(null); setFight(n => n + 1); };
  if (fight) return (
    <Battle key={fight} sp={sp} team={team} hard={!!foe?.alpha} shiny={!!foe?.shiny} foeId={foe?.id ?? 'practice'} look={heroOf(meta)} onEnd={end} onQuit={() => { setFight(0); setRes(null); music('town'); }}>
      {res && <div className="lg-result box col">
        <h2>{res.win ? `${iga(name)} 움직임을 멈췄다!` : '도전 실패'}</h2>
        <p>{res.win ? (foe ? `지친 ${eun(name)} 가만히 이쪽을 바라보고 있다. 지금이라면 잡을 수 있다!` : '연습전에서 이겼다! 야생에서 만났을 때도 이렇게 맞서 보자.') : `${res.why} ${foe ? `${eun(name)} 아직 그 자리에 있다. 몇 번이든 다시 도전할 수 있다.` : ''}`}</p>
        <div className="row lg-stats"><span>시간 <b>{clock(res.time)}</b>{res.best && <em> 최고 기록!</em>}</span><span>맞은 횟수 <b>{res.hits}</b></span><span>아슬아슬한 회피 <b>{res.dodges}</b></span></div>
        <div className="row" data-numkeys>
          {res.win && foe && <button className="btn primary" onClick={() => { alpha.won = { ...foe }; back(); }}>포획하러 가기</button>}
          {!(res.win && foe) && <button className="btn primary" onClick={() => { sfx('confirm'); again(); }}>다시 도전</button>}
          {!(res.win && foe) && <button className="btn" onClick={() => { setFight(0); setRes(null); music('town'); }}>포켓몬 바꾸기</button>}
          {!(res.win && foe) && <button className="btn" onClick={back}>돌아가기</button>}
        </div>
      </div>}
    </Battle>
  );
  const weak = Dex.types.names().filter(t => Dex.getImmunity(t, species(sp).types) && Dex.getEffectiveness(t, species(sp).types) > 0);
  return (
    <div className="col" style={{ gap: 12, maxWidth: 1000, width: '100%', alignSelf: 'center' }}>
      <div className="spread"><h1>전설 보스전{foe ? '' : ' · 연습'}</h1><div className="row"><BgmButton /><button className="btn" onClick={() => setHow(true)}>❓ 설명</button><button className="btn" onClick={back}><Kbd k="Esc" />돌아가기</button></div></div>
      {!foe && <BossPicker sp={sp} rec={meta.legend ?? {}} onPick={setSp} />}
      <div className="box row" style={{ gap: 14 }}>
        <div style={{ flex: '0 0 112px' }}><Sprite species={sp} shiny={foe?.shiny} size={112} /></div>
        <div className="col" style={{ gap: 4, flex: 1 }}>
          <b style={{ fontSize: 17 }}>{foe?.alpha ? '우두머리 ' : ''}{name} <span className="muted">{def.title} · {def.place} · Lv.{BOSS_LEVEL}</span></b>
          <span style={{ fontSize: 13 }}>{def.intro}</span>
          <span style={{ fontSize: 13 }}>약점: {weak.map(t => <span key={t} className="lg-type" style={{ background: TYPE_COLOR[t] }}>{koType(t)}</span>)}</span>
          <span className="muted" style={{ fontSize: 12.5 }}>{rec?.n ? `이긴 횟수 ${rec.n}번${rec.t2 ? ` · 최고 기록 ${clock(rec.t2 / 10)}` : ''}` : foe ? '이기면 바로 포획할 수 있고, 져도 도망치지 않는다.' : '연습에서는 포획도 TP도 없지만 기록은 남는다.'}</span>
        </div>
      </div>
      <div className="box col" style={{ gap: 8 }}>
        <div className="spread"><h3>함께 갈 포켓몬 {picked.length}/3 <span className="muted" style={{ fontWeight: 400, fontSize: 12.5 }}>Lv.50으로 맞춰진다</span></h3>
          <button className="btn primary" disabled={!picked.length} onClick={() => { sfx('confirm'); setRes(null); setFight(n => n + 1); }}>보스전 시작</button></div>
        {!box.length && <p>포켓몬 박스에 포켓몬이 없어요.</p>}
        <TeamPresets picked={picked} size={3} onLoad={setPicked} />
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(104px, 1fr))' }}>
          {box.map(m => { const on = picked.includes(m.uid); return <MonCard key={m.uid} m={m} on={on} onClick={() => { sfx('select'); setPicked(on ? picked.filter(u => u !== m.uid) : picked.length < 3 ? [...picked, m.uid] : picked); }} />; })}
        </div>
      </div>
      {how && <HowTo id="legend" onClose={() => { setHow(false); markHowTo('legend'); }} />}
    </div>
  );
}

const COARSE = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
/** A phone held upright: the team, the gauge and the potions between the picture and the controls. */
const STRIP = 88, WIDE = 360;
const MOVE_KEYS = ['U', 'I', 'O', 'P'];
const CODES: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
interface Wants { roll: number; order: { i: number; until: number; aim?: { x: number; y: number } | null } | null; swap: number | null; mega: boolean; heal: boolean }

function Battle({ sp, team, hard, shiny, foeId, look, onEnd, onQuit, children }: { sp: string; team: Mon[]; hard: boolean; shiny: boolean; foeId: string; look: 'm' | 'f'; onEnd: (g: Fight) => void; onQuit: () => void; children?: React.ReactNode }) {
  const wrap = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null);
  const g = useMemo(() => new Fight(BOSSES[sp]!, team.map(m => atLevel(m, 50)), wildMon(foeId, sp, shiny), Math.floor(Math.random() * 1e9), hard), []); // eslint-disable-line react-hooks/exhaustive-deps
  const S = useRef<Scene | null>(null), want = useRef<Wants>({ roll: 0, order: null, swap: null, mega: false, heal: false }), held = useRef(new Set<string>()), joy = useRef({ x: 0, y: 0 }), pad = useRef(new Set<number>()), slow = useRef(0), over = useRef(false), stop = useRef(false);
  const [, redraw] = useState(0), [ask, setAsk] = useState(false), [cast, setCast] = useState<{ t: string; big?: boolean; n: number } | null>(null), [line, setLine] = useState<{ t: string; n: number } | null>(null), [prefs, setPrefs] = useState(readPad), [lay, setLay] = useState(() => layOut(innerWidth, innerHeight, COARSE, prefs.size, { wide: WIDE, strip: STRIP }));
  const coarse = COARSE, pref = useRef(prefs), refit = useRef<() => void>(() => undefined), pull = useRef<Pull | null>(null);
  stop.current = ask;
  useEffect(() => {
    const el = wrap.current!, st = getState().settings, size = () => layOut(el.clientWidth, el.clientHeight, coarse, pref.current.size, { wide: WIDE, strip: STRIP }); let L = size(), sc!: Scene; setLay(L);
    const make = () => { const was = sc as Scene | undefined; sc = new Scene(cv.current!, g, look, L.w, L.h); S.current = sc; sc.low = was?.low ?? !!st.lowFx; sc.calm = !!st.reduceMotion; sc.phone = coarse; sc.hud = L.shape === 'tall' ? [L.w + 1, 62 / L.k] : [L.w + 1, 40 / L.k]; if (hook) hook.sc = sc; };
    const hook = /[?&]e2e/.test(location.search) ? { g, sc, want: want.current } : undefined; make();
    // the window changed (a phone turned, the browser's bars gone): the picture is made anew at its new size
    const fit = () => { const was = L; L = size(); setLay(L); if (was.shape !== L.shape && !g.over) setAsk(true); if (was.w !== L.w || was.h !== L.h) { make(); sc.draw(); } }; refit.current = fit;
    let later = 0; const seen = new ResizeObserver(() => { clearTimeout(later); later = window.setTimeout(fit, 120); }); seen.observe(el);
    (window as unknown as { __ptLegend?: unknown }).__ptLegend = hook;
    music(chosenBattleTrack('legend') ?? BOSSES[sp]!.bgm ?? legendaryTrack(sp) ?? 'battle_legendary_kanto'); playCry(sp); setLine({ t: BOSSES[sp]!.intro, n: 0 });
    let raf = 0, last = performance.now(), acc = 0, cost = 0, hud = 0, n = 1, done = 0;
    const hear = (ev: LEvent[]) => { for (const e of ev) switch (e.k) {
      case 'cast': if (e.move === 'doubleteam') legendSe('copies'); if (e.move === 'solarbeam') legendSe('charge'); setCast({ t: koMove(e.move), big: e.big, n: n++ }); break;
      case 'crack': legendSe(e.broke ? 'broke' : 'crack'); break;
      case 'live': legendSe(e.h.look, e.h.look === 'shadow' ? 420 : e.h.look === 'psyring' ? 500 : 130); break;
      case 'blink': legendSe('blink'); break; case 'guard': legendSe('guard'); break; case 'swap': legendSe('swap'); break; case 'heal': legendSe('heal', 300); break;
      case 'mega': legendSe('mega'); if (e.form) playCry(e.form); setLine({ t: e.form ? `${iga(koSpecies(g.mon.mon.species))} 메가진화했다!` : `${koSpecies(g.mon.mon.species)}의 기세가 올랐다!`, n: n++ }); break;
      case 'order': void moveSe(Dex.moves.get(e.move).name, 70); break;
      case 'hit': if (e.last && e.n) sfx(e.eff > 1 ? 'super' : e.eff < 1 ? 'weak' : 'hit'); break;
      case 'hurt': sfx('hit'); break; case 'faint': sfx('faint'); setLine({ t: `${iga(koSpecies(g.team[e.i]!.mon.species))} 쓰러졌다!`, n: n++ }); break;
      case 'say': setLine({ t: e.text, n: n++ }); break; case 'no': sfx('error'); setLine({ t: e.text, n: n++ }); break;
      case 'dodge': slow.current = 0.22; sfx('jump'); break;
      case 'expose': setLine({ t: `${iga(koSpecies(sp))} 지쳐서 빈틈을 보였다! 지금이 기회다!`, n: n++ }); break;
      case 'phase': playCry(g.boss.form); setCast(null); setLine({ t: BOSSES[sp]!.lines[e.n as 1 | 2], n: n++ }); break;
      case 'win': playCry(g.boss.form); music(''); break; case 'lose': music(''); break;
    } };
    const input = (): Input => {
      const q = want.current, i: Input = { mx: joy.current.x, my: joy.current.y };
      for (const c of held.current) { const d = CODES[c] ?? dirOf(c); if (d) { i.mx += d[0]; i.my += d[1]; } }
      const gp = navigator.getGamepads?.().find(Boolean);
      if (gp) {
        const [ax = 0, ay = 0] = gp.axes; if (Math.hypot(ax, ay) > 0.25) { i.mx += ax; i.my += ay; } const b = (k: number) => gp.buttons[k]?.pressed; if (b(12)) i.my -= 1; if (b(13)) i.my += 1; if (b(14)) i.mx -= 1; if (b(15)) i.mx += 1;
        const hit = (k: number, fn: () => void) => { if (b(k)) { if (!pad.current.has(k)) { pad.current.add(k); fn(); } } else pad.current.delete(k); };
        hit(0, () => { q.roll = g.t + 0.16; }); [2, 3, 1, 5].forEach((k, m) => hit(k, () => order(m))); hit(4, () => next(1)); hit(7, () => { q.mega = true; }); hit(6, () => { q.heal = true; }); hit(9, () => setAsk(v => !v));
      }
      if (q.roll > g.t) { i.roll = true; if (g.hero.rcd <= 0) q.roll = 0; }
      if (q.order) { const m = g.mon; if (q.order.until < g.t) q.order = null; else if (!m.order && (m.cds[q.order.i] ?? 9) <= 0) { i.order = q.order.i; i.aim = q.order.aim; q.order = null; } }
      i.swap = q.swap; i.mega = q.mega; i.heal = q.heal; q.swap = null; q.mega = q.heal = false; i.aim ??= S.current?.aim ?? null; const P = pull.current; sc.pick = P && P.a !== null ? toward(P.a) : null; return i;
    };
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick); const dt = Math.min(0.05, (now - last) / 1000); last = now; if (stop.current || howtoOpen()) return;
      slow.current = Math.max(0, slow.current - dt); const rate = sc.stop > 0 ? 0 : slow.current > 0 ? 0.4 : 1;
      acc += dt * rate; let i: Input | null = null; while (acc >= DT) { acc -= DT; const was = g.over; i ??= input(); g.step(i); i = { mx: i.mx, my: i.my, roll: i.roll }; sc.hear(g.ev); hear(g.ev); if (!was && g.over) done = now; if (sc.stop > 0) { acc = 0; break; } }
      const w0 = performance.now(); sc.update(dt * (slow.current > 0 ? 0.55 : 1)); sc.draw();
      cost += (performance.now() - w0 - cost) * 0.02; if (cost > 13 && !sc.low) sc.low = true; // a slow device: fewer sparks and softer light, by itself
      if (g.over && !over.current && now - done > (g.over === 'win' ? 1900 : 1300)) { over.current = true; if (g.over === 'win') jingle('bw/victory_trainer'); onEnd(g); }
      if (now - hud > 80) { hud = now; redraw(v => v + 1); }
    };
    raf = requestAnimationFrame(tick); return () => { cancelAnimationFrame(raf); clearTimeout(later); seen.disconnect(); S.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  /** Whom a pulled button points at, seen from the trainer: what stands about, the copies or the boss, whoever lies nearest to that way. */
  const toward = (a: number) => { const h = g.hero, off = g.boss.gone || g.boss.air > 0.4, l: { x: number; y: number }[] = g.clones.length ? g.clones : [...g.things, ...(off ? [] : [g.boss])]; let best: { x: number; y: number } | null = null, d = 9; for (const q of l) { const v = Math.abs(Math.atan2(Math.sin(Math.atan2(q.y - h.y, q.x - h.x) - a), Math.cos(Math.atan2(q.y - h.y, q.x - h.x) - a))); if (v < d) { d = v; best = { x: q.x, y: q.y }; } } return best; };
  const order = (i: number, aim: { x: number; y: number } | null = null) => { want.current.order = { i, until: g.t + 0.35, aim }; };
  const next = (d: number) => { for (let k = 1; k < 3; k++) { const i = (((g.act + d * k) % g.team.length) + g.team.length) % g.team.length; if (i !== g.act && g.team[i]!.hp > 0) { want.current.swap = i; return; } } };
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (over.current || e.ctrlKey || e.metaKey || e.altKey || howtoOpen()) return; const c = e.code, q = want.current;
      const eat = () => { e.preventDefault(); e.stopImmediatePropagation(); };
      if (c === 'Escape') { eat(); if (!e.repeat) setAsk(v => !v); return; }
      if (stop.current) return;
      if (CODES[c] || dirOf(c)) { eat(); held.current.add(c); return; }
      const m = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(c) >= 0 ? Number(c[5]) - 1 : ['KeyU', 'KeyI', 'KeyO', 'KeyP'].indexOf(c);
      if (m >= 0) { eat(); if (!e.repeat) order(m); return; }
      if (e.repeat) { if (['Space', 'KeyQ', 'KeyE', 'KeyG', 'KeyR', 'Tab'].includes(c)) eat(); return; }
      if (c === 'Space' || c.startsWith('Shift')) { eat(); q.roll = g.t + 0.16; } else if (c === 'KeyQ') { eat(); next(-1); } else if (c === 'KeyE' || c === 'Tab') { eat(); next(1); } else if (c === 'KeyG') { eat(); q.mega = true; } else if (c === 'KeyR') { eat(); q.heal = true; } else if (c === 'Enter') eat();
    }, up = (e: KeyboardEvent) => { held.current.delete(e.code); }, off = () => { held.current.clear(); joy.current = { x: 0, y: 0 }; pull.current = null; if (!over.current && document.hidden) setAsk(true); };
    window.addEventListener('keydown', down, true); window.addEventListener('keyup', up, true); window.addEventListener('blur', off); document.addEventListener('visibilitychange', off);
    return () => { window.removeEventListener('keydown', down, true); window.removeEventListener('keyup', up, true); window.removeEventListener('blur', off); document.removeEventListener('visibilitychange', off); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // a tap on the controls makes no click afterwards: it would land on the window the tap has just opened
  useEffect(() => { const el = wrap.current; if (!el || !coarse) return; const f = (e: TouchEvent) => { if (!(e.target as Element).closest('.lg-ask, .lg-result') && e.cancelable) e.preventDefault(); }; el.addEventListener('touchend', f, { passive: false }); return () => el.removeEventListener('touchend', f); }, [coarse]);
  useEffect(() => { if (ask) { held.current.clear(); pull.current = null; if (S.current) S.current.pick = null; } }, [ask]);
  const setPad = (p: typeof prefs) => { pref.current = p; keepPad(p); setPrefs(p); refit.current(); };
  const b = g.boss, m = g.mon, spd = (t: number) => { const cur = S.current; if (cur) cur.aim = t < 0 ? null : cur.aim; };
  const point = (e: React.PointerEvent) => { if (e.pointerType !== 'mouse') return; const r = cv.current!.getBoundingClientRect(); if (S.current) S.current.aim = S.current.point((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); };
  const tap = (fn: () => void) => (e: React.PointerEvent) => { e.preventDefault(); if (!stop.current && !over.current) fn(); };
  const warn = g.haz.some(h => h.k === 'field' && !lit(h));
  const gauge = <button className={'lg-gauge' + (g.gauge >= GAUGE ? ' full' : '') + (g.mega > 0 || g.surge > 0 ? ' run' : '')} onPointerDown={tap(() => { want.current.mega = true; })}><i style={{ width: `${g.mega > 0 ? (g.mega / 28) * 100 : g.surge > 0 ? (g.surge / 14) * 100 : g.gauge}%` }} /><span>{!coarse && <Kbd k="G" />}{g.mega > 0 ? '메가진화 중' : g.surge > 0 ? '기세 상승 중' : g.megaForm() ? '메가진화' : '기세'}</span></button>;
  const heal = <button className="lg-heal" disabled={!g.heals} onPointerDown={tap(() => { want.current.heal = true; })}>{!coarse && <Kbd k="R" />}회복 {g.heals}</button>;
  const life = <div className={'lg-hp me' + (g.hero.hp <= 30 ? ' low' : '')}><i style={{ width: `${g.hero.hp}%` }} /></div>;
  const mons = g.team.map((a, i) => <button key={i} className={'lg-mon' + (i === g.act ? ' on' : '') + (a.hp <= 0 ? ' down' : '')} onPointerDown={tap(() => { want.current.swap = i; })}><img src={icon(a.form)} alt={koSpecies(a.form)} draggable={false} /><div className="lg-hp me"><i style={{ width: `${a.hp * 100}%`, background: a.hp > 0.5 ? undefined : a.hp > 0.2 ? '#f0b424' : '#e8574a' }} /></div></button>);
  const moves = m.moves.map((v, i) => ({ v, cd: m.cds[i]!, e: v.bp ? g.effOf(v, m) : 1 })), choice = g.clones.length > 0 || g.things.length > 0;
  /** On a phone: the team, the gauge and the potions (upright between the picture and the controls, sideways along the top), and the same stick and round buttons as in the maze. */
  const phone = () => <>
    <div className="lg-strip" style={lay.strip ? { bottom: lay.pan, height: lay.strip } : undefined}><div className="lg-hero"><span>나</span>{life}<b>{Math.ceil(g.hero.hp)}</b></div><div className="lg-row"><div className="lg-team">{mons}</div>{gauge}{heal}</div></div>
    <div className="mz-pad" style={lay.pan ? { height: lay.pan } : undefined}>
      <Stick lay={lay} left={prefs.left} onMove={(x, y) => { joy.current = { x, y }; }} />
      <Rounds rollFirst lay={lay} left={prefs.left} rollCool={Math.min(1, g.hero.rcd / (ROLL_T + ROLL_CD))} onRoll={() => { if (!stop.current && !over.current) want.current.roll = g.t + 0.16; }} onPull={q => { pull.current = q; if (!q && S.current) S.current.pick = null; }} onCast={(k, a) => { if (!stop.current && !over.current) order(k, a === null ? null : toward(a)); }}
        moves={moves.map(({ v, cd, e }, i) => ({ id: v.id, type: v.type, now: !choice || v.way === 'self', off: v.none, on: m.order?.slot === i, cool: [cd > 0 ? Math.min(1, cd / v.cd) : 0, cd > 0.05 ? cd.toFixed(1) : ''] as [number, string], mark: v.none ? '못 씀' : e > 1 ? '굉장' : e === 0 ? '없음' : e < 1 ? '별로' : undefined }))} /></div></>;
  return (
    <div className={'lg' + (coarse ? ` touch ${lay.shape}${prefs.left ? ' lefty' : ''}` : '')} style={{ ['--s' as string]: lay.s }} ref={wrap}>
      <div className="mz-stage" style={lay.pan ? { bottom: lay.pan + lay.strip } : undefined}>
      <canvas ref={cv} style={{ width: lay.w * lay.k, height: lay.h * lay.k }} onPointerMove={point} onPointerLeave={() => spd(-1)} />
      <div className={'lg-boss' + (b.exposed > 0 ? ' open' : '')}>
        <div className="lg-name"><b>{hard ? '우두머리 ' : ''}{koSpecies(b.form)}</b><span>{BOSSES[sp]!.title}</span>{b.ail && <i className={'ail ' + b.ail.k}>{{ brn: '화상', par: '마비', psn: '독', slow: '둔화' }[b.ail.k]}</i>}{b.exposed > 0 && <i className="ail open">빈틈!</i>}</div>
        <div className="lg-hp"><i style={{ width: `${b.hp * 100}%` }} /><u style={{ left: '33.3%' }} /><u style={{ left: '66.6%' }} /></div>
      </div>
      {cast && !g.over && <div key={cast.n} className={'lg-cast' + (cast.big ? ' big' : '')}>{cast.t}</div>}
      {warn && <div className="lg-warn">초록빛 발판 위로!</div>}
      {line && <div key={'l' + line.n} className="lg-line">{line.t}</div>}
      </div>
      {coarse ? !children && phone() : <>
      <div className="lg-me">
        <div className="lg-hero"><span>나</span>{life}<b>{Math.ceil(g.hero.hp)}</b>{heal}</div>
        <div className="lg-team">{mons}<span className="lg-keys"><Kbd k="Q" /><Kbd k="E" />교체</span></div>
      </div>
      <div className="lg-moves">{gauge}
        <div className="lg-grid">{moves.map(({ v, cd, e }, i) => (
          <button key={i} className={'lg-move' + (cd > 0 || v.none ? ' wait' : '') + (m.order?.slot === i ? ' now' : '')} style={{ ['--c' as string]: TYPE_COLOR[v.type] ?? '#888' }} onPointerDown={tap(() => order(i))}>
            <i style={{ width: `${v.none ? 100 : Math.min(1, cd / v.cd) * 100}%` }} /><Kbd k={MOVE_KEYS[i]!} /><b>{koMove(v.id)}</b>
            <small>{v.none ? '쓸 수 없음' : cd > 0 ? cd.toFixed(1) : `${WAY_KO[v.way]}${v.bp ? (e > 1 ? ' · 효과 굉장' : e === 0 ? ' · 효과 없음' : e < 1 ? ' · 효과 별로' : '') : ''}`}</small></button>))}</div>
        <span className="lg-keys"><Kbd k={keyName(keyFor('up'))} /><Kbd k={keyName(keyFor('left'))} /><Kbd k={keyName(keyFor('down'))} /><Kbd k={keyName(keyFor('right'))} />이동 <Kbd k="Space" />구르기</span>
      </div></>}
      {coarse && !children && <button className="lg-stop" aria-label="잠시 멈춤" onPointerDown={tap(() => { holdInput(300); setAsk(true); })}>Ⅱ</button>}
      {ask && !children && <div className="lg-ask box col"><h3>잠시 멈춤</h3><p>보스전을 그만둘까요? {foeId !== 'practice' ? `그만두어도 ${eun(koSpecies(sp))} 도망치지 않아요.` : '연습은 언제든 다시 할 수 있어요.'}</p><div className="row" data-numkeys><button className="btn primary" onClick={() => setAsk(false)}>계속하기</button><button className="btn" onClick={onQuit}>그만두기</button></div>{coarse && <PadSettings p={prefs} set={setPad} basic={false} />}</div>}
      {children}
    </div>
  );
}
/** WASD or whatever the player bound for walking (by the key's place, so a Korean keyboard state doesn't matter). */
function dirOf(code: string): [number, number] | null {
  const k = code.startsWith('Key') ? code.slice(3).toLowerCase() : code;
  return k === keyFor('up') ? [0, -1] : k === keyFor('down') ? [0, 1] : k === keyFor('left') ? [-1, 0] : k === keyFor('right') ? [1, 0] : null;
}
