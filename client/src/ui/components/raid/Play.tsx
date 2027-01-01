// 레이드: the fight on the screen (rules game/raid, picture ./scene.ts). The same controls as in the 전설 보스전, with a cheer that charges instead of potions, the four trainers' list, the shell and the clock.
import { Children, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { getState } from '../../store';
import { GfxPick } from '../GfxPick';
import { fightLook, pacer } from '../../gfx';
import { chosenBattleTrack, legendaryTrack, jingle, music, playCry, sfx } from '../../audio';
import { moveSe } from '../../battleAnim';
import { monIcon7, monStaticNum } from '../../assets';
import { howtoOpen } from '../bits';
import { Kbd } from '../Kbd';
import { holdInput } from '../../inputGuard';
import { legendSe } from '../legend/se';
import { CHEER_KEYS, hands } from '../legend/controls';
import { BossTop, Dock, Meter, Strip } from '../legend/Dock';
import { keepPad, layOut, PadSettings, readPad, Rounds, Stick, type Pull } from '../maze/Pad';
import { GAUGE, ROLL_CD, ROLL_T, lit, type LEvent } from '../../../game/legend/engine';
import { BACK_CUT, CHEER_KO, DYNA_T, LEFT_ATK, LEFT_CHARGE, LIMIT, REST_TO, type Raid } from '../../../game/raid/fight';
import type { RaidLink } from '../../../game/raid/link';
import { baseOf, modeOf, raidName } from '../../../game/raid/second';
import { Dex, koMove, koSpecies, species } from '../../../game/dex';
import { iga } from '../../../game/battle/josa';
import { RaidScene, SEAT_C } from './scene';
import '../../screens/legend.css';
import './raid.css';

export const monIcon = (sp: string) => { const s = species(sp), n = s.num; return n <= 809 && !s.forme ? monIcon7(n) : monStaticNum(n); };
const COARSE = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches, STRIP = 134, WIDE = 400;
const mmss = (t: number) => `${Math.floor(Math.max(0, t) / 60)}:${String(Math.floor(Math.max(0, t) % 60)).padStart(2, '0')}`;
export const CHEER_ICON = ['⚔', '🛡', '✚'];

export function RaidPlay({ link, title, hard, stars, note, onEnd, onQuit, children: inside }: { link: RaidLink; title: string; hard: boolean; stars: number; /** what the pause window says about leaving */ note: string; onEnd: (g: Raid) => void; onQuit: () => void; children?: ReactNode }) {
  const children = Children.toArray(inside).length ? inside : null;   // (`{a && b}{c && d}` is a list even when nothing is in it)
  const wrap = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null), g = link.g, me = link.me;
  const S = useRef<RaidScene | null>(null), slow = useRef(0), over = useRef(false), stop = useRef(false), pull = useRef<Pull | null>(null);
  const mode = modeOf(g.def.sp), zoom = mode === 'gmax' ? 1.6 : 1;   // a giant needs more of the place in the picture
  const [, redraw] = useState(0), [ask, setAsk] = useState(false), [cast, setCast] = useState<{ t: string; big?: boolean; n: number; at: number } | null>(null), [line, setLine] = useState<{ t: string; n: number } | null>(null), [prefs, setPrefs] = useState(readPad), [lay, setLay] = useState(() => layOut(innerWidth, innerHeight, COARSE, prefs.size, { wide: WIDE, strip: STRIP, zoom }));
  const coarse = COARSE, pref = useRef(prefs), refit = useRef<() => void>(() => undefined);
  stop.current = ask;
  const ctl = useMemo(() => hands({ g: () => g, off: () => stop.current, over: () => over.current, pause: () => setAsk(v => !v), hidden: () => { if (link.alone) setAsk(true); else link.sleep?.(); }, aim: () => S.current?.aim ?? null, cheers: true }), [g, link]);
  useEffect(() => {
    const el = wrap.current!, st = getState().settings, size = () => layOut(el.clientWidth, el.clientHeight, coarse, pref.current.size, { wide: WIDE, strip: STRIP, zoom }); let L = size(), sc!: RaidScene; setLay(L);
    const hook: Record<string, unknown> | undefined = /[?&]e2e/.test(location.search) ? { g, link, want: ctl.want } : undefined;
    const make = () => { sc = new RaidScene(cv.current!, g, me, L.w, L.h); S.current = sc; Object.assign(sc, fightLook(st.lowFx)); sc.calm = !!st.reduceMotion; sc.phone = coarse; sc.foot = (L.shape === 'pc' ? 128 : L.shape === 'land' ? 72 : 0) / L.k; sc.hud = L.shape === 'tall' ? [L.w + 1, 62 / L.k] : [L.w + 1, 46 / L.k]; if (hook) hook.sc = sc; }; make();
    const fit = () => { const was = L; L = size(); setLay(L); if (was.shape !== L.shape && !g.over && link.alone) setAsk(true); if (was.w !== L.w || was.h !== L.h) { make(); sc.draw(); } }; refit.current = fit;
    let later = 0; const seen = new ResizeObserver(() => { clearTimeout(later); later = window.setTimeout(fit, 120); }); seen.observe(el);
    (window as unknown as { __ptRaid?: unknown }).__ptRaid = hook;
    const sp = baseOf(g.def.sp); music(chosenBattleTrack('legend') ?? g.def.bgm ?? legendaryTrack(sp) ?? (mode === 'gmax' ? 'battle_final' : null) ?? 'battle_legendary_kanto'); playCry(sp); setLine({ t: g.def.intro, n: 0 });
    let raf = 0, last = performance.now(), hud = 0, n = 1, done = 0;
    const say = (t: string) => setLine({ t, n: n++ }), who = (w: number) => g.crew[w]?.name ?? '';
    const hear = (ev: LEvent[]) => { for (const e of ev) { const w = e.w ?? me, mine = w === me; switch (e.k) {
      case 'cast': if (e.move === 'doubleteam') legendSe('copies'); if (e.move === 'solarbeam') legendSe('charge'); setCast({ t: koMove(e.move), big: e.big, n: n++, at: g.t }); break;
      case 'crack': legendSe(e.broke ? 'broke' : 'crack'); break;
      case 'live': legendSe(e.h.look, e.h.look === 'shadow' ? 420 : e.h.look === 'psyring' ? 500 : 130); break;
      case 'blink': legendSe('blink'); break; case 'guard': if (mine) legendSe('guard'); break; case 'swap': if (mine) legendSe('swap'); break; case 'heal': if (mine) legendSe('heal', 300); break;
      case 'mega': if (mine) { legendSe('mega'); if (e.form) playCry(e.form); } { const m = g.crew[w]!.team[g.crew[w]!.act]!.mon.species; say(e.form ? `${iga(koSpecies(m))} 메가진화했다!` : `${koSpecies(m)}의 기세가 올랐다!`); } break;
      case 'evolve': legendSe('mega'); playCry(e.form); say(e.text); break;
      case 'dyna': { const m = koSpecies(g.crew[w]!.team[g.crew[w]!.act]!.mon.species); if (e.on) { legendSe('mega', 200); playCry(g.crew[w]!.team[g.crew[w]!.act]!.mon.species); say(`${mine ? '' : `${who(w)}의 `}${iga(m)} 다이맥스했다!`); } else if (mine) { legendSe('blink'); say('원래 크기로 돌아왔다!'); } break; }
      case 'order': if (mine) void moveSe(Dex.moves.get(e.move).name, 70); break;
      case 'hit': if (mine && e.last && !e.n && g.shell > 0) legendSe('crack', 90); if (mine && e.last && e.n) sfx(e.eff > 1 ? 'super' : e.eff < 1 ? 'weak' : 'hit'); break;
      case 'hurt': if (mine) sfx('hit'); break; case 'faint': if (mine) { sfx('faint'); say(`${iga(koSpecies(g.crew[w]!.team[e.i]!.mon.species))} 쓰러졌다!`); } break;
      case 'say': say(e.text); break; case 'no': if (mine) { sfx('error'); say(e.text); } break;
      case 'dodge': if (mine) { if (link.alone) slow.current = 0.18; sfx('jump'); } break;
      case 'expose': say(`${iga(mode === 'gmax' ? raidName(g.def.sp) : koSpecies(sp))} 지쳐서 빈틈을 보였다! 지금이 기회다!`); break;
      case 'phase': playCry(g.boss.form); setCast(null); break;
      case 'shell': if (e.on) { legendSe('guard'); say(`${iga(mode === 'gmax' ? raidName(g.def.sp) : koSpecies(sp))} 방벽을 둘렀다! 모두 함께 공격해서 부수자!`); } else { legendSe('broke'); say('방벽이 부서졌다! 지금이 기회다!'); } break;
      case 'down': sfx(mine ? 'faint' : 'hit'); say(mine ? `쓰러졌다! ${Math.ceil(e.t)}초 뒤에 다시 일어난다.` : `${iga(who(w))} 쓰러졌다!`); break;
      case 'up': if (mine) sfx('confirm'); say(mine ? '다시 일어섰다!' : `${iga(who(w))} 다시 일어섰다!`); break;
      case 'out': say(mine ? `싸울 수 있는 포켓몬이 없다! ${Math.ceil(e.t)}초 뒤에 한 마리가 다시 일어난다. 그동안 응원으로 도와주자!` : `${who(w)}의 포켓몬이 모두 쓰러졌다!${g.left > 0 && !g.crew[me]!.out ? ' 남은 사람들의 공격과 응원이 더 강해진다!' : ''}`); break;
      case 'back': { const m = koSpecies(g.crew[w]!.team[e.i]!.mon.species); if (mine) { sfx('confirm'); playCry(g.crew[w]!.team[e.i]!.mon.species); } say(mine ? `${iga(m)} 다시 일어섰다! 전투로 돌아가자!` : `${who(w)}의 ${iga(m)} 다시 일어섰다!`); break; }
      case 'cheer': legendSe('heal', 200); say(`${mine ? '' : `${who(w)}의 `}${CHEER_KO[e.c]}!`); break;
      case 'win': playCry(g.boss.form); music(''); break; case 'lose': music(''); break;
    } } };
    const input = () => { const i = ctl.input(), P = pull.current; sc.pick = P && P.a !== null ? ctl.toward(P.a) : null; return i; };
    const pace = pacer(() => Object.assign(sc, fightLook(st.lowFx)));   // (a slow device: 자동 goes a step down by itself)
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick); if (!pace.beat(now)) return; const dt = Math.min(link.alone ? 0.05 : 0.25, (now - last) / 1000); last = now; const held = stop.current || howtoOpen(); if (held && link.alone) return;
      slow.current = Math.max(0, slow.current - dt); const rate = !link.alone ? 1 : sc.stop > 0 ? 0 : slow.current > 0 ? 0.4 : 1, was = g.over;
      if (rate > 0) for (const ev of link.run(dt * rate, held ? () => ({ mx: 0, my: 0 }) : input)) { sc.hear(ev); hear(ev); }
      if (!was && g.over) done = now;
      sc.update(Math.min(0.05, dt) * (slow.current > 0 ? 0.55 : 1)); sc.draw();
      if (g.over && !over.current && now - done > (g.over === 'win' ? 2100 : 1500)) { over.current = true; if (g.over === 'win') jingle('bw/victory_trainer'); setAsk(false); onEnd(g); }
      if (now - hud > 80) { hud = now; redraw(v => v + 1); }
    };
    raf = requestAnimationFrame(tick); return () => { cancelAnimationFrame(raf); clearTimeout(later); seen.disconnect(); S.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => ctl.listen(), []); // eslint-disable-line react-hooks/exhaustive-deps
  // a tap on the controls makes no click afterwards: it would land on the window the tap has just opened
  useEffect(() => { const el = wrap.current; if (!el || !coarse) return; const f = (e: TouchEvent) => { if (!(e.target as Element).closest('.lg-ask, .rd-end') && e.cancelable) e.preventDefault(); }; el.addEventListener('touchend', f, { passive: false }); return () => el.removeEventListener('touchend', f); }, [coarse]);
  useEffect(() => { if (ask) { ctl.letGo(); pull.current = null; if (S.current) S.current.pick = null; } }, [ask, ctl]);
  const setPad = (p: typeof prefs) => { pref.current = p; keepPad(p); setPrefs(p); refit.current(); };
  const b = g.boss, c = g.crew[me]!, m = c.team[c.act]!, idle = c.out || c.down > 0;
  const point = (e: React.PointerEvent) => { if (e.pointerType !== 'mouse') return; const r = cv.current!.getBoundingClientRect(); if (S.current) S.current.aim = S.current.point((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); };
  const tap = (fn: () => void) => (e: React.PointerEvent) => { e.preventDefault(); if (!stop.current && !over.current) fn(); };
  const warn = g.haz.some(h => h.k === 'field' && !lit(h));
  const gauge = <button className={'lg-gauge' + (c.gauge >= GAUGE ? ' full' : '') + (c.dyn > 0 ? ' run dyna' : c.mega > 0 || c.surge > 0 ? ' run' : g.canGrow ? ' dyna' : '')} onPointerDown={tap(() => { ctl.want.mega = true; })}><i style={{ width: `${c.dyn > 0 ? (c.dyn / DYNA_T) * 100 : c.mega > 0 ? (c.mega / 28) * 100 : c.surge > 0 ? (c.surge / 14) * 100 : c.gauge}%` }} /><span>{!coarse && <Kbd k="G" />}{c.dyn > 0 ? '다이맥스 중' : c.mega > 0 ? '메가진화 중' : c.surge > 0 ? '기세 상승 중' : g.canGrow ? '다이맥스' : g.megaForm(m) ? '메가진화' : '기세'}</span></button>;
  const mons = c.team.map((a, i) => <button key={i} className={'lg-mon' + (i === c.act ? ' on' : '') + (a.hp <= 0 ? ' down' : i !== c.act && a.hp < REST_TO ? ' rest' : '')} title={a.hp > 0 && i !== c.act && a.hp < REST_TO ? '볼에서 쉬면서 회복하는 중' : undefined} onPointerDown={tap(() => { ctl.want.swap = i; })}><img src={monIcon(a.form)} alt={koSpecies(a.form)} draggable={false} /><div className="lg-hp me"><i style={{ width: `${a.hp * 100}%`, background: a.hp > 0.5 ? undefined : a.hp > 0.2 ? '#f0b424' : '#e8574a' }} /></div></button>);
  const moves = m.moves.map((v, i) => ({ v, cd: m.cds[i]!, e: v.bp ? g.effOf(v, m) : 1 })), choice = g.clones.length > 0 || g.things.length > 0;
  const ready = c.charge >= 1, few = g.left > 0 && g.left < g.crew.length, times = LEFT_CHARGE[g.left] ?? 1;
  const cheers = <><Meter v={c.charge} k="cheer" className={ready ? 'full' : ''}>{ready ? '응원할 수 있어요!' : `응원 ${Math.floor(c.charge * 100)}%`}</Meter>
    {!coarse && <small>{c.out ? '회복 응원을 하면 더 빨리 돌아와요' : few ? `${g.left}명 남음 · 충전 ${times}배` : '공격과 회피로 더 빨리 차요'}</small>}
    <div className="rd-cheers">{CHEER_KO.map((t, i) => <button key={t} className={`rd-cheer c${i}`} disabled={!ready} title={`${t}: ${['15초 동안 모두의 공격이 25% 강해진다', '15초 동안 모두가 받는 피해가 30% 줄어든다', '모두의 트레이너 HP를 45, 나와 있는 포켓몬 HP를 25% 회복한다. 포켓몬이 모두 쓰러진 사람은 8초 빨리 돌아온다'][i]}`} onPointerDown={tap(() => { ctl.want.cheer = i; })}>{!coarse && <Kbd k={CHEER_KEYS[i]!} />}<span><b>{CHEER_ICON[i]}</b>{t.slice(0, 2)}</span></button>)}</div></>;
  const mates = <div className="rd-mates">{g.crew.map((q, k) => k === me ? null : <div key={k} className={'rd-mate' + (q.out ? ' out' : q.down > 0 ? ' down' : '') + (q.aided ? ' aided' : '')} style={{ ['--c' as string]: SEAT_C[k] }}>
    <div><img src={monIcon(q.team[q.act]!.form)} alt="" /><b>{q.name}</b><span>{q.team.map((a, i) => <i key={i} className={a.hp <= 0 ? 'x' : ''} />)}</span><em>{q.out ? `복귀 ${Math.ceil(q.wait)}초` : q.down > 0 ? `${Math.ceil(q.down)}초` : Math.ceil(q.hero.hp)}</em></div>
    {!q.out && q.down <= 0 && <Meter v={q.hero.hp / 100} k={q.hero.hp <= 30 ? 'hp low' : 'hp'} />}</div>)}</div>;
  const buffs = (g.atkT > 0 || g.defT > 0 || few) && <div className="dk-buffs">{g.atkT > 0 && <i className="c0">{CHEER_ICON[0]} 공격 응원 {Math.ceil(g.atkT)}초</i>}{g.defT > 0 && <i className="c1">{CHEER_ICON[1]} 방어 응원 {Math.ceil(g.defT)}초</i>}{few && <i className="few">{g.left === 1 ? '혼자' : `${g.left}명`} 남음 · 공격 {LEFT_ATK[g.left]}배</i>}</div>;
  const after = g.marked.filter(k => !g.crew[k]!.out), aim = after.length && after.length < g.left ? after.map((k, i) => <span key={k}>{i > 0 && ' · '}<b className={k === me ? 'me' : ''}>{k === me ? '나' : g.crew[k]!.name}</b></span>) : after.length > 1 ? <b className="me">모두</b> : null, casting = cast && !g.over && (g.cur ? g.t - cast.at < 7 : g.t - cast.at < 1.5) ? cast : null;
  const phone = () => <>
    <Strip team={mons} hp={c.hero.hp} gauge={gauge} side={cheers} style={lay.strip ? { bottom: lay.pan, height: lay.strip } : undefined} />
    <div className="mz-pad" style={lay.pan ? { height: lay.pan } : undefined}>
      <Stick lay={lay} left={prefs.left} onMove={(x, y) => { ctl.joy.x = x; ctl.joy.y = y; }} />
      <Rounds rollFirst lay={lay} left={prefs.left} rollCool={Math.min(1, c.hero.rcd / (ROLL_T + ROLL_CD))} onRoll={() => { if (!stop.current && !over.current) ctl.roll(); }} onPull={q => { pull.current = q; if (!q && S.current) S.current.pick = null; }} onCast={(k, a) => { if (!stop.current && !over.current) ctl.order(k, a === null ? null : ctl.toward(a)); }}
        moves={moves.map(({ v, cd, e }, i) => ({ id: v.id, type: v.type, now: !choice || v.way === 'self', off: v.none, on: m.order?.slot === i, cool: [cd > 0 ? Math.min(1, cd / v.cd) : 0, cd > 0.05 ? cd.toFixed(1) : ''] as [number, string], mark: v.none ? '못 씀' : e > 1 ? '굉장' : e === 0 ? '없음' : e < 1 ? '별로' : undefined }))} /></div></>;
  return (
    <div className={'lg rd' + (coarse ? ` touch ${lay.shape}${prefs.left ? ' lefty' : ''}` : '')} style={{ ['--s' as string]: lay.s }} ref={wrap}>
      <div className="mz-stage" style={lay.pan ? { bottom: lay.pan + lay.strip } : undefined}>
        <canvas ref={cv} style={{ width: lay.w * lay.k, height: lay.h * lay.k }} onPointerMove={point} onPointerLeave={() => { if (S.current) S.current.aim = null; }} />
        <BossTop name={title} open={b.exposed > 0} time={mmss(LIMIT - g.t)} hurry={LIMIT - g.t < 60} hp={b.hp} shell={g.shell} cast={casting} aim={aim} buffs={buffs}
          chips={<><span className="rd-stars">{coarse || stars > 5 ? `★${stars}` : '★'.repeat(stars)}</span>{hard && <i className="ail rd-hard">강적</i>}{g.bossMon.shiny && <i className="ail rd-shiny">✨ 이로치</i>}{b.ail && <i className={'ail ' + b.ail.k}>{{ brn: '화상', par: '마비', psn: '독', slow: '둔화' }[b.ail.k]}</i>}{b.exposed > 0 && <i className="ail open">빈틈!</i>}</>}>{lay.shape === 'tall' && mates}</BossTop>
        {lay.shape !== 'tall' && mates}
        {warn && <div className="lg-warn">초록빛 발판 위로!</div>}
        {idle && !g.over && <div className="rd-down">{c.out ? <>포켓몬이 다시 일어나기까지 <b>{Math.ceil(c.wait)}</b>초<small> 회복 응원 한 번에 {BACK_CUT}초 단축</small></> : <>다시 일어나기까지 <b>{Math.ceil(c.down)}</b>초{c.aided && <small> 동료가 돕는 중!</small>}</>}</div>}
        {link.waiting && !g.over && <div className="lg-warn">다른 트레이너와 연결하는 중…</div>}
        {line && <div key={'l' + line.n} className="lg-line">{line.t}</div>}
      </div>
      {coarse ? !children && phone() : <>
        {!children && <Dock team={mons} hp={c.hero.hp} gauge={gauge} side={cheers} lost={idle} onMove={i => tap(() => ctl.order(i))} moves={moves.map(({ v, cd, e }, i) => ({ v, cd, e, now: m.order?.slot === i }))} />}</>}
      {coarse && !children && <button className="lg-stop" aria-label="메뉴" onPointerDown={tap(() => { holdInput(300); setAsk(true); })}>Ⅱ</button>}
      {ask && !children && <div className="lg-ask box col"><h3>{link.alone ? '잠시 멈춤' : '레이드 진행 중'}</h3><p>{note}</p><div className="row" data-numkeys><button className="btn primary" onClick={() => setAsk(false)}>계속하기</button><button className="btn" onClick={onQuit}>그만두기</button></div><GfxPick fight />{coarse && <PadSettings p={prefs} set={setPad} basic={false} />}</div>}
      {children}
    </div>
  );
}
