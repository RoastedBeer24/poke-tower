// 레이드: the fight on the screen (rules game/raid, picture ./scene.ts). The same controls as in the 전설 보스전, with three cheers instead of potions, the four trainers' list, the shell and the clock.
import { Children, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { getState } from '../../store';
import { GfxPick } from '../GfxPick';
import { fightLook, pacer } from '../../gfx';
import { chosenBattleTrack, legendaryTrack, jingle, music, playCry, sfx } from '../../audio';
import { moveSe, TYPE_COLOR } from '../../battleAnim';
import { monIcon7, monStaticNum } from '../../assets';
import { keyFor, keyName } from '../../keymap';
import { howtoOpen } from '../bits';
import { Kbd } from '../Kbd';
import { holdInput } from '../../inputGuard';
import { legendSe } from '../legend/se';
import { CHEER_KEYS, hands, MOVE_KEYS } from '../legend/controls';
import { keepPad, layOut, PadSettings, readPad, Rounds, Stick, type Pull } from '../maze/Pad';
import { GAUGE, ROLL_CD, ROLL_T, lit, type LEvent } from '../../../game/legend/engine';
import { WAY_KO } from '../../../game/legend/moves';
import { CHEER_KO, DYNA_T, LIMIT, type Raid } from '../../../game/raid/fight';
import type { RaidLink } from '../../../game/raid/link';
import { baseOf, modeOf, raidName } from '../../../game/raid/second';
import { Dex, koMove, koSpecies, species } from '../../../game/dex';
import { iga } from '../../../game/battle/josa';
import { RaidScene, SEAT_C } from './scene';
import '../../screens/legend.css';
import './raid.css';

export const monIcon = (sp: string) => { const s = species(sp), n = s.num; return n <= 809 && !s.forme ? monIcon7(n) : monStaticNum(n); };
const COARSE = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches, STRIP = 88, WIDE = 400;
const mmss = (t: number) => `${Math.floor(Math.max(0, t) / 60)}:${String(Math.floor(Math.max(0, t) % 60)).padStart(2, '0')}`;
export const CHEER_ICON = ['⚔', '🛡', '✚'];

export function RaidPlay({ link, title, hard, stars, note, onEnd, onQuit, children: inside }: { link: RaidLink; title: string; hard: boolean; stars: number; /** what the pause window says about leaving */ note: string; onEnd: (g: Raid) => void; onQuit: () => void; children?: ReactNode }) {
  const children = Children.toArray(inside).length ? inside : null;   // (`{a && b}{c && d}` is a list even when nothing is in it)
  const wrap = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null), g = link.g, me = link.me;
  const S = useRef<RaidScene | null>(null), slow = useRef(0), over = useRef(false), stop = useRef(false), pull = useRef<Pull | null>(null);
  const mode = modeOf(g.def.sp), zoom = mode === 'gmax' ? 1.32 : 1;   // a giant needs more of the place in the picture
  const [, redraw] = useState(0), [ask, setAsk] = useState(false), [cast, setCast] = useState<{ t: string; big?: boolean; n: number } | null>(null), [line, setLine] = useState<{ t: string; n: number } | null>(null), [prefs, setPrefs] = useState(readPad), [lay, setLay] = useState(() => layOut(innerWidth, innerHeight, COARSE, prefs.size, { wide: WIDE, strip: STRIP, zoom }));
  const coarse = COARSE, pref = useRef(prefs), refit = useRef<() => void>(() => undefined);
  stop.current = ask;
  const ctl = useMemo(() => hands({ g: () => g, off: () => stop.current, over: () => over.current, pause: () => setAsk(v => !v), hidden: () => { if (link.alone) setAsk(true); else link.sleep?.(); }, aim: () => S.current?.aim ?? null, cheers: true }), [g, link]);
  useEffect(() => {
    const el = wrap.current!, st = getState().settings, size = () => layOut(el.clientWidth, el.clientHeight, coarse, pref.current.size, { wide: WIDE, strip: STRIP, zoom }); let L = size(), sc!: RaidScene; setLay(L);
    const hook: Record<string, unknown> | undefined = /[?&]e2e/.test(location.search) ? { g, link, want: ctl.want } : undefined;
    const make = () => { sc = new RaidScene(cv.current!, g, me, L.w, L.h); S.current = sc; Object.assign(sc, fightLook(st.lowFx)); sc.calm = !!st.reduceMotion; sc.phone = coarse; sc.hud = L.shape === 'tall' ? [L.w + 1, 62 / L.k] : [L.w + 1, 46 / L.k]; if (hook) hook.sc = sc; }; make();
    const fit = () => { const was = L; L = size(); setLay(L); if (was.shape !== L.shape && !g.over && link.alone) setAsk(true); if (was.w !== L.w || was.h !== L.h) { make(); sc.draw(); } }; refit.current = fit;
    let later = 0; const seen = new ResizeObserver(() => { clearTimeout(later); later = window.setTimeout(fit, 120); }); seen.observe(el);
    (window as unknown as { __ptRaid?: unknown }).__ptRaid = hook;
    const sp = baseOf(g.def.sp); music(chosenBattleTrack('legend') ?? g.def.bgm ?? legendaryTrack(sp) ?? (mode === 'gmax' ? 'battle_final' : null) ?? 'battle_legendary_kanto'); playCry(sp); setLine({ t: g.def.intro, n: 0 });
    let raf = 0, last = performance.now(), hud = 0, n = 1, done = 0;
    const say = (t: string) => setLine({ t, n: n++ }), who = (w: number) => g.crew[w]?.name ?? '';
    const hear = (ev: LEvent[]) => { for (const e of ev) { const w = e.w ?? me, mine = w === me; switch (e.k) {
      case 'cast': if (e.move === 'doubleteam') legendSe('copies'); if (e.move === 'solarbeam') legendSe('charge'); setCast({ t: koMove(e.move), big: e.big, n: n++ }); break;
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
      case 'out': say(mine ? '싸울 수 있는 포켓몬이 없다. 이제 동료들을 믿고 지켜보자.' : `${who(w)}의 포켓몬이 모두 쓰러졌다!`); break;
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
  const life = <div className={'lg-hp me' + (c.hero.hp <= 30 ? ' low' : '')}><i style={{ width: `${Math.max(0, c.hero.hp)}%` }} /></div>;
  const mons = c.team.map((a, i) => <button key={i} className={'lg-mon' + (i === c.act ? ' on' : '') + (a.hp <= 0 ? ' down' : '')} onPointerDown={tap(() => { ctl.want.swap = i; })}><img src={monIcon(a.form)} alt={koSpecies(a.form)} draggable={false} /><div className="lg-hp me"><i style={{ width: `${a.hp * 100}%`, background: a.hp > 0.5 ? undefined : a.hp > 0.2 ? '#f0b424' : '#e8574a' }} /></div></button>);
  const moves = m.moves.map((v, i) => ({ v, cd: m.cds[i]!, e: v.bp ? g.effOf(v, m) : 1 })), choice = g.clones.length > 0 || g.things.length > 0;
  const cheers = <div className="rd-cheers">{CHEER_KO.map((t, i) => <button key={t} className={`rd-cheer c${i}`} disabled={c.cheers <= 0 || c.cheerCd > 0 || idle} title={`${t}: ${['15초 동안 모두의 공격이 25% 강해진다', '15초 동안 모두가 받는 피해가 30% 줄어든다', '모든 트레이너의 체력을 45 회복한다'][i]}`} onPointerDown={tap(() => { ctl.want.cheer = i; })}>{!coarse && <Kbd k={CHEER_KEYS[i]!} />}<b>{CHEER_ICON[i]}</b><span>{t.slice(0, 2)}</span></button>)}<em>{c.cheers}</em></div>;
  const mates = <div className="rd-mates">{g.crew.map((q, k) => k === me ? null : <div key={k} className={'rd-mate' + (q.out ? ' out' : q.down > 0 ? ' down' : '')} style={{ ['--c' as string]: SEAT_C[k] }}>
    <b>{q.name}</b>{q.out ? <small>지켜보는 중</small> : q.down > 0 ? <small>{Math.ceil(q.down)}초 뒤 복귀</small> : <div className={'lg-hp me' + (q.hero.hp <= 30 ? ' low' : '')}><i style={{ width: `${Math.max(0, q.hero.hp)}%` }} /></div>}
    <span>{q.team.map((a, i) => <img key={i} src={monIcon(a.form)} alt="" className={(a.hp <= 0 ? 'x' : '') + (i === q.act ? ' on' : '')} />)}</span></div>)}</div>;
  const buffs = <div className="rd-buffs">{g.atkT > 0 && <i className="c0">{CHEER_ICON[0]} {Math.ceil(g.atkT)}</i>}{g.defT > 0 && <i className="c1">{CHEER_ICON[1]} {Math.ceil(g.defT)}</i>}</div>;
  const phone = () => <>
    <div className="lg-strip" style={lay.strip ? { bottom: lay.pan, height: lay.strip } : undefined}><div className="lg-hero"><span>나</span>{life}<b>{Math.ceil(Math.max(0, c.hero.hp))}</b></div><div className="lg-row"><div className="lg-team">{mons}</div>{gauge}</div></div>
    <div className="mz-pad" style={lay.pan ? { height: lay.pan } : undefined}>
      <Stick lay={lay} left={prefs.left} onMove={(x, y) => { ctl.joy.x = x; ctl.joy.y = y; }} />
      <Rounds rollFirst lay={lay} left={prefs.left} rollCool={Math.min(1, c.hero.rcd / (ROLL_T + ROLL_CD))} onRoll={() => { if (!stop.current && !over.current) ctl.roll(); }} onPull={q => { pull.current = q; if (!q && S.current) S.current.pick = null; }} onCast={(k, a) => { if (!stop.current && !over.current) ctl.order(k, a === null ? null : ctl.toward(a)); }}
        moves={moves.map(({ v, cd, e }, i) => ({ id: v.id, type: v.type, now: !choice || v.way === 'self', off: v.none, on: m.order?.slot === i, cool: [cd > 0 ? Math.min(1, cd / v.cd) : 0, cd > 0.05 ? cd.toFixed(1) : ''] as [number, string], mark: v.none ? '못 씀' : e > 1 ? '굉장' : e === 0 ? '없음' : e < 1 ? '별로' : undefined }))} /></div></>;
  return (
    <div className={'lg rd' + (coarse ? ` touch ${lay.shape}${prefs.left ? ' lefty' : ''}` : '')} style={{ ['--s' as string]: lay.s }} ref={wrap}>
      <div className="mz-stage" style={lay.pan ? { bottom: lay.pan + lay.strip } : undefined}>
        <canvas ref={cv} style={{ width: lay.w * lay.k, height: lay.h * lay.k }} onPointerMove={point} onPointerLeave={() => { if (S.current) S.current.aim = null; }} />
        <div className={'lg-boss' + (b.exposed > 0 ? ' open' : '')}>
          <div className="lg-name"><b>{title}</b><span className="rd-stars">{mode && coarse ? `★${stars}` : '★'.repeat(stars)}</span>{hard && <i className="ail rd-hard">강적</i>}{g.bossMon.shiny && <i className="ail rd-shiny">✨ 이로치</i>}{b.ail && <i className={'ail ' + b.ail.k}>{{ brn: '화상', par: '마비', psn: '독', slow: '둔화' }[b.ail.k]}</i>}{b.exposed > 0 && <i className="ail open">빈틈!</i>}<em className={LIMIT - g.t < 60 ? 'hurry' : ''}>{mmss(LIMIT - g.t)}</em></div>
          <div className="lg-hp"><i style={{ width: `${b.hp * 100}%` }} /><u style={{ left: '33.3%' }} /><u style={{ left: '66.6%' }} /></div>
          {g.shell > 0 && <div className="lg-hp rd-shell"><i style={{ width: `${g.shell * 100}%` }} /><span>방벽</span></div>}
        </div>
        {mates}{buffs}
        {cast && !g.over && <div key={cast.n} className={'lg-cast' + (cast.big ? ' big' : '')}>{cast.t}</div>}
        {warn && <div className="lg-warn">초록빛 발판 위로!</div>}
        {idle && !g.over && <div className="rd-down">{c.out ? '지켜보는 중' : <>다시 일어나기까지 <b>{Math.ceil(c.down)}</b>초</>}</div>}
        {link.waiting && !g.over && <div className="lg-warn">다른 트레이너와 연결하는 중…</div>}
        {line && <div key={'l' + line.n} className="lg-line">{line.t}</div>}
        {coarse && !children && cheers}
      </div>
      {coarse ? !children && phone() : <>
        <div className="lg-me"><div className="lg-hero"><span style={{ color: SEAT_C[me] }}>●</span><span>나</span>{life}<b>{Math.ceil(Math.max(0, c.hero.hp))}</b></div><div className="lg-team">{mons}<span className="lg-keys"><Kbd k="Q" /><Kbd k="E" />교체</span></div></div>
        <div className="lg-moves">{cheers}{gauge}
          <div className="lg-grid">{moves.map(({ v, cd, e }, i) => (
            <button key={i} className={'lg-move' + (cd > 0 || v.none ? ' wait' : '') + (m.order?.slot === i ? ' now' : '')} style={{ ['--c' as string]: TYPE_COLOR[v.type] ?? '#888' }} onPointerDown={tap(() => ctl.order(i))}>
              <i style={{ width: `${v.none ? 100 : Math.min(1, cd / v.cd) * 100}%` }} /><Kbd k={MOVE_KEYS[i]!} /><b>{koMove(v.id)}</b>
              <small>{v.none ? '쓸 수 없음' : cd > 0 ? cd.toFixed(1) : `${WAY_KO[v.way]}${v.bp ? (e > 1 ? ' · 효과 굉장' : e === 0 ? ' · 효과 없음' : e < 1 ? ' · 효과 별로' : '') : ''}`}</small></button>))}</div>
          <span className="lg-keys"><Kbd k={keyName(keyFor('up'))} /><Kbd k={keyName(keyFor('left'))} /><Kbd k={keyName(keyFor('down'))} /><Kbd k={keyName(keyFor('right'))} />이동 <Kbd k="Space" />구르기</span>
        </div></>}
      {coarse && !children && <button className="lg-stop" aria-label="메뉴" onPointerDown={tap(() => { holdInput(300); setAsk(true); })}>Ⅱ</button>}
      {ask && !children && <div className="lg-ask box col"><h3>{link.alone ? '잠시 멈춤' : '레이드 진행 중'}</h3><p>{note}</p><div className="row" data-numkeys><button className="btn primary" onClick={() => setAsk(false)}>계속하기</button><button className="btn" onClick={onQuit}>그만두기</button></div><GfxPick fight />{coarse && <PadSettings p={prefs} set={setPad} basic={false} />}</div>}
      {children}
    </div>
  );
}
