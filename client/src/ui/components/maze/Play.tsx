// 시공의 미궁: the room on screen and everything laid over it, for one player and for two (`drive` = who works the rules: game/games/maze/net.ts). The picture is scene.ts; saving, paying and what comes after are the caller's.
import { Rich } from '../RichText';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getState } from '../../store';
import { GfxPick } from '../GfxPick';
import { fightLook, pacer } from '../../gfx';
import { chosenBattleTrack, legendaryTrack, music, playCry, sfx } from '../../audio';
import { moveSe, TYPE_COLOR } from '../../battleAnim';
import { keyFor } from '../../keymap';
import { Kbd } from '../Kbd';
import { HowTo, howtoOpen, ItemIcon } from '../bits';
import { Sprite } from '../Sprite';
import { legendSe } from '../legend/se';
import { MazeScene } from './scene';
import { gets, keepPad, layOut, PadSettings, readPad, Rounds, Stick, type Pull } from './Pad';
import { holdInput } from '../../inputGuard';
import { useWhole } from '../games/Landscape';
import { BuildSheet, gateKo, moveLine, monPic, OfferCards, OfferPic, offerText, typesHeld } from './parts';
import { cdOf, DT, ROLL_CD, ROLL_CD_FINAL, warps, type Input, type MEvent } from '../../../game/games/maze/engine';
import { clear as sees } from '../../../game/games/maze/rooms';
import { BOONS, FUSIONS, GEM, ITEMS, type GemType } from '../../../game/games/maze/boons';
import { EVENTS, finalIn, peaceful, rerollCost, resonances, STEPS, zoneOf } from '../../../game/games/maze/run';
import { DEVS, TRIALS } from '../../../game/games/maze/devs';
import { ELITES, ROLES } from '../../../game/games/maze/foes';
import { mmove } from '../../../game/games/maze/moves';
import type { Drive } from '../../../game/games/maze/net';
import type { SEvent } from '../../../game/games/maze/session';
import { Dex, koMove, koSpecies } from '../../../game/dex';
import { eul, iga, ro } from '../../../game/battle/josa';

const ARROWS: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
const SLOT_KEYS: Record<string, number> = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, KeyU: 0, KeyI: 1, KeyO: 2, KeyP: 3, KeyQ: 2, KeyE: 3 };
/** WASD or whatever is bound for walking, by the key's place (a Korean keyboard state doesn't matter). */
function dirOf(code: string): [number, number] | null { const k = code.startsWith('Key') ? code.slice(3).toLowerCase() : code; return ARROWS[code] ?? (k === keyFor('up') ? [0, -1] : k === keyFor('down') ? [0, 1] : k === keyFor('left') ? [-1, 0] : k === keyFor('right') ? [1, 0] : null); }
type Panel = { k: 'prize' } | { k: 'ware'; n: number } | { k: 'event'; e: number } | { k: 'build' } | null;
interface Show { t: string; sub?: string; n: number }

/** Traits and jobs already explained in a run (once each). */
const TOLD = new Set<string>(); let toldAt = -1e9; // one line at a time: what comes in the same breath is explained the next time it shows up
export function MazePlay({ drive, names, onEvents, onRoom, onQuit, quitText, children }: { drive: Drive; /** both players' names (co-op) */ names?: string[]; onEvents: (l: SEvent[]) => void; /** another room, or a choice made: time to keep the run */ onRoom?: () => void; onQuit: () => void; quitText: string; children?: React.ReactNode }) {
  const wrap = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null), panelEl = useRef<HTMLDivElement>(null), S = useRef<MazeScene | null>(null), D = useRef(drive); D.current = drive;
  const held = useRef(new Set<string>()), joy = useRef({ x: 0, y: 0 }), pad = useRef(new Set<number>()), want = useRef({ roll: 0, use: false, cast: null as { k: number; until: number; a?: number | null; f?: number } | null, fire: false }), pull = useRef<Pull | null>(null), mouse = useRef(false), stop = useRef(false), panelOn = useRef(false), over = useRef(false), cb = useRef({ onEvents, onRoom }); cb.current = { onEvents, onRoom };
  const [, redraw] = useState(0), [ask, setAsk] = useState(false), [panel, setPanel] = useState<Panel>(null), [slot, setSlot] = useState<number | null>(null), [line, setLine] = useState<Show | null>(null), [zone, setZone] = useState<Show | null>(null), [evo, setEvo] = useState<{ from: string; to: string; n: number } | null>(null), [cast, setCast] = useState<Show | null>(null), [how, setHow] = useState(false), [pad2, setPad2] = useState(readPad), [lay, setLay] = useState(() => layOut(innerWidth, innerHeight, typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches, pad2.size)), n = useRef(1);
  const coarse = useMemo(() => typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches, []), two = !!names, prefs = useRef(pad2), refit = useRef<() => void>(() => undefined); useWhole(coarse);
  over.current = !!children; panelOn.current = !!panel; stop.current = (ask || !!panel && panel.k === 'build' || how || !!evo) && !two;
  const say = useCallback((t: string, sub?: string) => setLine({ t, sub, n: n.current++ }), []), close = useCallback(() => { setPanel(null); setSlot(null); }, []);
  const sigRef = useRef(''), barEls = useRef<{ hp?: HTMLElement | null; ar?: HTMLElement | null; mate?: HTMLElement | null; boss?: HTMLElement | null; cd: (HTMLElement | null)[]; no: (HTMLElement | null)[]; roll?: HTMLElement | null; was: Record<string, string> }>({ cd: [], no: [], was: {} });
  /** Everything the HUD shows that is not a bar: when this text changes, it is laid out again. */
  const sign = () => { const d = D.current, g = d.g, r = d.r; if (!g || !r) return ''; const me = g.heroes[d.me]!, p = r.ps[d.me], mate = g.heroes[1 - d.me], boss = g.foes.find(f => f.d.title);
    return [r.zone, r.step, r.cleared ? 1 : 0, r.coins, r.asc, d.lag ? 1 : 0, boss ? boss.sp + boss.d.title + (g.arena?.open ? 'o' : '') : '', r.gate.kind, me.b.sp, Math.ceil(me.hp), me.max, me.down > 0 ? 1 : 0, me.armor + me.veil > 0 ? 1 : 0, mate ? `${mate.gone ? 1 : 0}${mate.down > 0 ? 1 : 0}${mate.hp <= mate.max * 0.3 ? 1 : 0}${r.ps[1 - d.me]?.ready ? 1 : 0}` : '', p ? JSON.stringify(p.gems) + p.fus.join() + p.items.join() + p.moves.join() + p.ups.join() + (p.ready ? 1 : 0) + (p.ev ? 1 : 0) + p.offers.length : '', me.cds.map(c => (c > 0.05 ? 1 : 0)).join(''), me.rcd > 0 ? 1 : 0, S.current?.prompt ?? '', g.phase, r.gates.length, r.ps.every(q => q.ready) ? 1 : 0, g.trial ? `${Math.ceil(g.trial.left)}${g.trial.ok}` : ''].join('|'); };
  /** The bars and the cooldowns, every frame, only where the number moved. */
  const bars = () => { const d = D.current, g = d.g, E = barEls.current; if (!g) return; const me = g.heroes[d.me]!, mate = g.heroes[1 - d.me], boss = g.foes.find(f => f.d.title), put = (k: string, el: HTMLElement | null | undefined, prop: 'width' | 'height', v: number) => { if (!el) return; const q = `${Math.round(v * 1000) / 10}%`; if (E.was[k] !== q) { E.was[k] = q; if (coarse && prop === (k === 'roll' ? 'height' : 'width') && (k === 'roll' || k.startsWith('cd'))) { el.style.setProperty('--p', q); el.parentElement!.classList.toggle('wait', v > 0); } else el.style[prop] = q; } };
    put('hp', E.hp, 'width', Math.max(0, me.hp / me.max)); put('ar', E.ar, 'width', Math.min(1, (me.armor + me.veil) / me.max)); if (mate) put('mate', E.mate, 'width', Math.max(0, mate.hp / mate.max)); if (boss) put('boss', E.boss, 'width', Math.max(0, boss.hp / boss.max)); put('roll', E.roll, 'height', Math.min(1, me.rcd / (g.room.final ? ROLL_CD_FINAL : ROLL_CD)));
    for (let k = 1; k < 4; k++) { const cd = me.cds[k] ?? 0; put('cd' + k, E.cd[k], 'width', Math.min(1, cd / (cdOf(me, k) || 1))); const el = E.no[k], t = cd > 0.05 ? cd.toFixed(1) : ''; if (el && E.was['no' + k] !== t) { E.was['no' + k] = t; el.textContent = t; } } };
  // after every layout: where the bars are now (the elements may be new ones)
  useEffect(() => { const w = wrap.current, E = barEls.current; if (!w) return; const q = (c: string) => w.querySelector<HTMLElement>(c); E.hp = q('.mz-bars > .lg-hp > i'); E.ar = q('.mz-bars > .lg-hp > s'); E.mate = q('.mz-mate .lg-hp > i'); E.boss = q('.mz-boss .lg-hp > i'); E.roll = q('.mz-roll > i, .mz-rb.roll > i'); E.cd = []; E.no = []; for (const m of w.querySelectorAll<HTMLElement>('[data-slot]')) { const k = Number(m.dataset.slot); E.cd[k] = m.querySelector<HTMLElement>(':scope > i'); E.no[k] = m.querySelector<HTMLElement>(':scope > em'); } E.was = {}; bars(); });
  const tune = useCallback(() => { const r = D.current.r, z = zoneOf(r), fin = finalIn(r); music(fin && !r.cleared ? chosenBattleTrack('maze') ?? legendaryTrack(fin) ?? 'battle_legendary_kanto' : r.gate.kind === 'boss' && !r.cleared ? chosenBattleTrack('maze') ?? z.bossBgm : z.bgm); }, []);
  useEffect(() => {
    let sc: MazeScene | null = null, seenRoom = -1, seenZone = -1; const el = wrap.current!, st = getState().settings;
    let L = layOut(el.clientWidth, el.clientHeight, coarse, prefs.current.size); setLay(L);
    // the window changed (a phone turned, the browser's bars gone): the picture is made anew at its new size
    const fit = () => { const was = L; L = layOut(el.clientWidth, el.clientHeight, coarse, prefs.current.size); setLay(L); if (was.shape !== L.shape && !two && !over.current && !panelOn.current && D.current.g?.phase === 'fight') setAsk(true); if (sc && (was.w !== L.w || was.h !== L.h)) make().draw(); };
    const make = (): MazeScene => { const d = D.current; sc = new MazeScene(cv.current!, d.g, d.r, L.w, L.h); S.current = sc; sc.me = d.me; Object.assign(sc, fightLook(st.lowFx)); sc.calm = !!st.reduceMotion; sc.phone = coarse; sc.hud = L.shape === 'tall' ? [L.w + 1, 104 / L.k] : [250 / L.k, 106 / L.k]; return sc; };
    let later = 0; const ro3 = new ResizeObserver(() => { clearTimeout(later); later = window.setTimeout(fit, 120); }); ro3.observe(el); refit.current = fit;
    (window as unknown as { __ptMaze?: unknown }).__ptMaze = /[?&]e2e/.test(location.search) ? { get d() { return D.current; }, get sc() { return sc; } } : undefined;
    let raf = 0, last = performance.now(), acc = 0, hud = 0; const pace = pacer(() => { if (sc) Object.assign(sc, fightLook(st.lowFx)); });
    const hear = (ev: MEvent[]) => { const d = D.current; for (const e of ev) switch (e.k) {
      case 'live': if (e.h.look !== 'none' && !(e.h.own >= 0 && e.h.slot === 0 && e.h.own !== d.me)) legendSe(e.h.look, e.h.own >= 0 && e.h.slot === 0 ? 200 : 130); break;
      case 'legend': { const q = e.e; if (q.k === 'crack') legendSe(q.broke ? 'broke' : 'crack'); else if (q.k === 'blink') legendSe('blink'); else if (q.k === 'pop') legendSe(q.real ? 'broke' : 'crack'); break; } // a 최종 보스's own: what it set up breaks, it is gone and back, a copy bursts
      case 'cast': if (e.slot > 0) { void moveSe(Dex.moves.get(e.m).name, e.i === d.me ? 60 : 35); if (e.i === d.me) sfx('confirm'); } break;
      case 'foecast': { const f = d.g.foes.find(q => q.id === e.id); if (f?.d.title) { if (d.g.room.final) { if (e.move === 'doubleteam') legendSe('copies'); if (e.move === 'solarbeam') legendSe('charge'); } setCast({ t: koMove(e.move), sub: e.big ? 'big' : undefined, n: n.current++ }); } break; }
      case 'hit': if (e.by === d.me && !e.dot) sfx(e.eff > 1 ? 'super' : e.eff < 1 ? 'weak' : 'hit'); break;
      case 'kill': if (e.boss) playCry(e.sp); else sfx('faint'); break;
      case 'hurt': if (e.i === d.me) sfx('hit'); break; case 'roll': if (warps(d.g!.heroes[e.i]!)) legendSe('blink'); else if (e.i === d.me) sfx('jump'); break; case 'block': legendSe('guard'); break; case 'heal': if (e.n >= 5) legendSe('heal', 400); break;
      case 'phase': { legendSe('mega'); const f = d.g.foes.find(q => q.id === e.id); if (f) playCry(f.sp); break; }
      case 'spawn': { const f = d.g.foes.find(q => q.sp === e.sp && q.x === e.x && q.y === e.y), id = f?.elite || f?.d.role, key = `${d.r.seed}:${id}`; if (f && id && !f.d.title && !TOLD.has(key) && performance.now() - toldAt > 5000) { TOLD.add(key); toldAt = performance.now(); const el = f.elite ? ELITES[f.elite] : null, ro2 = ROLES[f.d.role ?? '']; if (el) say(`${el.ko} ${koSpecies(f.sp)}: ${el.say}`); else if (ro2) say(`${koSpecies(f.sp)} (${ro2.ko}): ${ro2.say}`); } break; }
      case 'say': say(e.text); break; case 'down': legendSe('broke'); say(e.i === d.me ? '쓰러졌다! 친구가 곁에 서면 일으켜 줄 수 있어요.' : `${iga(names?.[e.i] ?? '친구')} 쓰러졌다! 곁에 서서 일으켜 주세요.`); break; case 'up': legendSe('heal'); break;
      case 'wave': if (e.n > 1) setCast({ t: `물결 ${e.n} / ${e.of}`, n: n.current++ }); break; case 'clear': sfx('confirm'); break; case 'link': legendSe('swap'); break; case 'trial': if (e.ok) legendSe('heal', 300); else { legendSe('broke'); setCast({ t: '도전 실패', n: n.current++ }); } break;
    } };
    const told = (l: SEvent[]) => { const d = D.current; for (const e of l) {
      if (e.k === 'said' && e.i === d.me) { say(e.text); sfx('select'); close(); cb.current.onRoom?.(); } else if (e.k === 'said') cb.current.onRoom?.();
      else if (e.k === 'open' && e.i === d.me) { sfx('select'); if (coarse) holdInput(300); setSlot(null); setPanel(e.id === 'prize' ? { k: 'prize' } : e.id.startsWith('shop') ? { k: 'ware', n: Number(e.id.slice(4)) } : { k: 'event', e: e.id === 'event2' ? 1 : 0 }); }
      else if (e.k === 'wait' && e.i === d.me) say('보상은 이미 골랐다. 친구가 고르기를 기다리자.');
      else if (e.k === 'cleared') { tune(); const p = d.r.ps[d.me]; if (p?.offers.length) say('방을 정리했다!', '가운데의 보상을 골라야 문이 열려요.'); }
      else if (e.k === 'moved') { close(); const v = e.m.evolved?.find(q => q.i === d.me); if (v && v.from !== v.to) { setEvo({ from: v.from, to: v.to, n: n.current++ }); playCry(v.from); setTimeout(() => { legendSe('mega'); playCry(v.to); }, 1500); if (v.learn) setTimeout(() => say(`${v.lost ? `${eul(koMove(v.lost))} 잊고 ` : ''}${eul(koMove(v.learn!))} 배웠다!`), 3600); } else if (v) say(`${iga(koSpecies(v.to))} 한층 강해졌다!`); }
    } if (l.length) cb.current.onEvents(l); };
    const input = (): Input => {
      const q = want.current, d = D.current, g = d.g, me = g.heroes[d.me]!, i: Input = { mx: joy.current.x, my: joy.current.y }; for (const c of held.current) { const v = dirOf(c); if (v) { i.mx += v[0]; i.my += v[1]; } }
      let aim: { x: number; y: number } | null = mouse.current ? sc!.aimAt : null, fire = q.fire;
      const gp = navigator.getGamepads?.().find(Boolean); if (gp) {
        const [ax = 0, ay = 0, bx = 0, by = 0] = gp.axes, b = (k: number) => !!gp.buttons[k]?.pressed, hit = (k: number, f: () => void) => { if (b(k)) { if (!pad.current.has(k)) { pad.current.add(k); f(); } } else pad.current.delete(k); };
        if (Math.hypot(ax, ay) > 0.25) { i.mx += ax; i.my += ay; mouse.current = false; } if (Math.hypot(bx, by) > 0.35) { mouse.current = false; aim = { x: me.x + bx * 130, y: me.y + by * 130 }; }
        hit(0, () => { if (g.spotBy(me) && g.phase === 'open') q.use = true; else q.roll = g.t + 0.24; }); hit(1, () => { q.roll = g.t + 0.24; }); if (b(7) || b(2)) fire = true; hit(5, () => { q.cast = { k: 1, until: g.t + 0.3 }; }); hit(4, () => { q.cast = { k: 2, until: g.t + 0.3 }; }); hit(6, () => { q.cast = { k: 3, until: g.t + 0.3 }; }); hit(3, () => { q.use = true; });
      }
      const P = pull.current, basic = me.b.moves[0] ? mmove(me.b.moves[0]) : null; if (P && P.k === 0 && P.a !== null) aim = { x: me.x + Math.cos(P.a) * 130, y: me.y + Math.sin(P.a) * 130 }; // the basic attack's button pulled: that way
      if (!aim) { let best = 1e9, near = false; for (const f of g.foes) { if (f.born > g.t || f.air > 0.8) continue; const e = Math.hypot(f.x - me.x, f.y - me.y) + (sees(g.room.fly, me.x, me.y, f.x, f.y) ? 0 : 220); if (e < best) { best = e; aim = { x: f.x, y: f.y }; } if (basic && gets(basic, e, f.d.body)) near = true; } if (best > 340) aim = null; if (coarse && prefs.current.auto && near && g.phase === 'fight') fire = true; }
      const guide = P && P.k > 0 ? mmove(me.b.moves[P.k] ?? '') : null; sc!.guide = guide ? { m: guide, a: P!.a ?? (aim ? Math.atan2(aim.y - me.y, aim.x - me.x) : me.face), d: P!.a !== null ? 24 + P!.f * Math.max(0, guide.len - 24) : aim ? Math.min(guide.len, Math.hypot(aim.x - me.x, aim.y - me.y)) : guide.len } : null;
      if (q.cast && q.cast.a != null) { const m = mmove(me.b.moves[q.cast.k] ?? ''), d2 = 24 + (q.cast.f ?? 1) * Math.max(0, (m?.len ?? 120) - 24); aim = { x: me.x + Math.cos(q.cast.a) * d2, y: me.y + Math.sin(q.cast.a) * d2 }; } // aimed by hand
      if (aim) { i.aim = Math.atan2(aim.y - me.y, aim.x - me.x); i.ad = Math.hypot(aim.x - me.x, aim.y - me.y); } if (q.roll > g.t) { if (me.roll > 0) q.roll = 0; else i.roll = true; } /* asked for until it happens (a press during a dash or just before the roll is ready again was lost) */
      if (q.cast && q.cast.until < g.t) q.cast = null; if (q.cast) { i.cast = q.cast.k; if (me.cds[q.cast.k]! <= 0.18) q.cast = null; } else if (fire) i.cast = 0; if (q.use) { i.use = true; q.use = false; } return i;
    };
    const idle: Input = { mx: 0, my: 0 };
    const run = (dt: number) => {
      const d = D.current; if (!d.g) return; const sc = S.current ?? make();
      const still = panelOn.current || over.current || ask0(); if (still) sc!.guide = null; acc = Math.min(acc + (sc.stop > 0 && !two ? 0 : dt), 1.2); let i: Input | null = null;
      while (acc >= DT) { acc -= DT; i ??= still ? idle : input(); const ev = d.step(i); i = { ...i, roll: false, use: false, cast: i.cast === 0 ? 0 : null }; if (ev.length) { sc.tell(ev); hear(ev); } const l = d.drain(); if (l.length) told(l); if (d.roomNo !== seenRoom) break; if (sc.stop > 0 && !two) { acc = 0; break; } }
      if (d.g && d.roomNo !== seenRoom) { seenRoom = d.roomNo; sc.run = d.r; sc.enter(d.g); close(); tune(); cb.current.onRoom?.(); const z = zoneOf(d.r); const fin = finalIn(d.r); if (fin && !d.r.cleared) setZone({ t: '시공의 끝', sub: `미궁의 마지막 상대, ${koSpecies(fin)}`, n: n.current++ }); else if (d.r.zone !== seenZone) { seenZone = d.r.zone; setZone({ t: z.ko, sub: z.say, n: n.current++ }); } if ((d.r.gate.kind === 'boss' || fin) && !d.r.cleared) { const b = d.g.o.waves[0]?.[0]?.[0]; if (b) setTimeout(() => playCry(b), 500); } else if (peaceful(d.r)) say(d.r.gate.kind === 'shop' ? '상점이다. 물건 앞에 서서 살펴보자.' : d.r.gate.kind === 'rest' ? '조용한 쉼터다. 샘물로 HP를 회복할 수 있다.' : d.r.gate.kind === 'secret' ? '벽 뒤에 숨겨진 방이 있었다! 가운데의 보물 가운데 하나를 가져가자.' : '무언가 있다. 가까이 가 보자.');
        else if (!d.r.cleared) { const T = d.g.trial, dv = [...new Set(d.g.spots.filter(q => q.k === 'dev').map(q => q.tag ?? ''))].filter(k => DEVS[k]), devs = dv.map(k => `${DEVS[k]!.ko}: ${DEVS[k]!.say}`).join(' '); if (T) say(`${TRIALS[T.k].ko}: ${TRIALS[T.k].say(T.n)}`, devs || undefined); else if (devs) say('이 방에는 장치가 있다. 적도 함께 휘말린다.', devs); } }
      sc.run = d.r;
    };
    const ask0 = () => (two && askRef.current);
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick); if (!pace.beat(now)) return; const dt = Math.min(0.05, (now - last) / 1000); last = now; if (stop.current || (howtoOpen() && !two)) return; run(dt); if (!sc) return;
      const d = D.current, me = d.g.heroes[d.me]!; sc.prompt = d.g.phase === 'open' ? d.g.spotBy(me)?.id ?? null : null; sc.update(dt); sc.draw();
      // the HUD is laid out again only when something it shows changes; what moves every frame (bars, cooldowns) is written straight to the page
      if (now - hud > 50) { hud = now; const q = sign(); if (q !== sigRef.current) { sigRef.current = q; redraw(v => v + 1); } } bars();
    };
    raf = requestAnimationFrame(tick);
    const bg = setInterval(() => { if (!document.hidden || !two) return; const now = performance.now(), dt = Math.min(1.1, (now - last) / 1000); last = now; run(dt); }, 250); // two players: a covered tab goes on, or the friend would stand still
    return () => { cancelAnimationFrame(raf); clearInterval(bg); clearTimeout(later); ro3.disconnect(); S.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const askRef = useRef(false); askRef.current = ask;
  useEffect(() => { if (!evo) return; const t = setTimeout(() => setEvo(null), 3600); return () => clearTimeout(t); }, [evo]);
  const go = (k: number, a: number | null = null, f = 0) => { want.current.cast = { k, until: (D.current.g?.t ?? 0) + 0.3, a, f }; }, roll = () => { want.current.roll = (D.current.g?.t ?? 0) + 0.24; };
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (over.current || e.ctrlKey || e.metaKey || e.altKey || howtoOpen()) return; const c = e.code, eat = () => { e.preventDefault(); e.stopImmediatePropagation(); };
      if (c === 'Escape' || (c === 'Tab' && panelOn.current)) { eat(); if (e.repeat) return; if (panelOn.current) { if (slotRef.current !== null) setSlot(null); else close(); } else setAsk(v => !v); return; }
      if (askRef.current || panelOn.current) return; const v = dirOf(c); if (v) { eat(); held.current.add(c); return; }
      if (c === 'Tab') { eat(); if (!e.repeat) setPanel({ k: 'build' }); return; }
      const m = SLOT_KEYS[c]; if (m !== undefined) { eat(); if (m === 0) want.current.fire = true; else if (!e.repeat) go(m); return; }
      if (c === 'Space' || c.startsWith('Shift')) { eat(); if (!e.repeat) roll(); } else if (c === 'KeyF' || c === 'Enter') { eat(); if (!e.repeat) want.current.use = true; }
    }, up = (e: KeyboardEvent) => { held.current.delete(e.code); if (SLOT_KEYS[e.code] === 0) want.current.fire = false; }, off = () => { held.current.clear(); joy.current = { x: 0, y: 0 }; want.current.fire = false; if (!over.current && document.hidden && !two) setAsk(true); }, rel = (e: PointerEvent) => { if (e.pointerType === 'mouse') want.current.fire = false; }; // a finger's own button lets go of it
    window.addEventListener('keydown', down, true); window.addEventListener('keyup', up, true); window.addEventListener('blur', off); window.addEventListener('pointerup', rel); document.addEventListener('visibilitychange', off);
    return () => { window.removeEventListener('keydown', down, true); window.removeEventListener('keyup', up, true); window.removeEventListener('blur', off); window.removeEventListener('pointerup', rel); document.removeEventListener('visibilitychange', off); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const slotRef = useRef<number | null>(null); slotRef.current = slot;
  useEffect(() => { if (panel || ask) { held.current.clear(); want.current.fire = false; pull.current = null; } }, [panel, ask]);
  // a tap on the controls makes no click afterwards: it would land on the window the tap has just opened (and take what lies under the thumb)
  useEffect(() => { const el = wrap.current; if (!el || !coarse) return; const f = (e: TouchEvent) => { if ((e.target as Element).closest('.mz-pad, .mz-use, .mz-face, .mz-stop') && e.cancelable) e.preventDefault(); }; el.addEventListener('touchend', f, { passive: false }); return () => el.removeEventListener('touchend', f); }, [coarse]);
  const setPad = (p: typeof pad2) => { prefs.current = p; keepPad(p); setPad2(p); refit.current(); };
  // a gamepad in the windows: the d-pad or stick moves along the buttons, A presses, B closes
  useEffect(() => {
    if (!panel && !ask && !children) return; let on = new Set<string>(['a', 'b']); const t = setInterval(() => {
      const gp = navigator.getGamepads?.().find(Boolean), box = wrap.current; if (!gp || !box) return; const b = (k: number) => !!gp.buttons[k]?.pressed, [ax = 0, ay = 0] = gp.axes, now = new Set<string>(); if (b(0)) now.add('a'); if (b(1)) now.add('b'); if (b(14) || b(12) || ax < -0.6 || ay < -0.6) now.add('p'); if (b(15) || b(13) || ax > 0.6 || ay > 0.6) now.add('n');
      const l = [...box.querySelectorAll<HTMLButtonElement>('.mz-win button:not(:disabled)')], at = l.indexOf(document.activeElement as HTMLButtonElement), fresh = (k: string) => now.has(k) && !on.has(k);
      if (fresh('n')) l[(at + 1) % l.length]?.focus(); if (fresh('p')) l[(at - 1 + l.length) % l.length]?.focus(); if (fresh('a')) (at >= 0 ? l[at] : l[0])?.click(); if (fresh('b') && !children) { if (slotRef.current !== null) setSlot(null); else { close(); setAsk(false); } } on = now;
    }, 40); return () => clearInterval(t);
  }, [panel, ask, children, close]);
  const point = (e: React.PointerEvent) => { if (e.pointerType !== 'mouse') return; mouse.current = true; const r = cv.current!.getBoundingClientRect(); if (S.current) S.current.aimAt = S.current.point((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); };
  const press = (e: React.PointerEvent) => { if (e.pointerType !== 'mouse') return; e.preventDefault(); point(e); if (e.button === 2) go(1); else if (e.button === 0) { if (S.current?.prompt) want.current.use = true; else want.current.fire = true; } };
  const tap = (f: () => void) => (e: React.PointerEvent) => { e.preventDefault(); e.stopPropagation(); if (!over.current && !ask) f(); };
  const g = drive.g as Drive['g'] | undefined, r = drive.r as Drive['r'] | undefined;
  const hud = () => {
    if (!g || !r) return <div className="mz-load">친구의 미궁에 들어가는 중…</div>;
    const me = g.heroes[drive.me]!, p = r.ps[drive.me], mate = two ? g.heroes[1 - drive.me] : undefined, z = zoneOf(r), boss = g.foes.find(f => f.d.title), res = p ? resonances(p) : [], held2 = p ? typesHeld(p) : new Set<GemType>(), spot = S.current?.prompt && !panel ? g.spots.find(s => s.id === S.current!.prompt) : null, gate = spot?.k === 'door' ? r.gates[Number(spot.tag)] : null, ware = spot?.k === 'ware' ? r.shop[Number(spot.id.slice(4))] : null;
    if (!p) return null; const what = !spot ? '' : gate ? `${ro(gateKo(gate))} 가기` : ware ? '물건 살펴보기' : spot.k === 'prize' ? (p.ready ? '친구를 기다리는 중' : '보상 고르기') : spot.k === 'spring' ? (p.ev ? '이미 마신 샘물' : '샘물 마시기 (HP 절반 회복)') : spot.k === 'secret' ? '벽의 틈으로 들어가기' : p.ev ? '조용하다' : '살펴보기';
    return <><div className="mz-head">
      <div className="mz-top"><b>{g.room.final ? '시공의 끝' : z.ko}</b><span className="mz-dots">{Array.from({ length: STEPS }, (_, i) => <i key={i} className={g.room.final || i < r.step || (i === r.step && r.cleared) ? 'done' : i === r.step ? 'now' : ''} />)}{g.room.final && <i className={'fin ' + (r.cleared ? 'done' : 'now')} />}</span><span className="mz-coin"><ItemIcon id="amuletcoin" size={18} />{r.coins}</span>{r.asc > 0 && <span>난이도 {r.asc}</span>}{g.trial && <span className={'mz-trial' + (g.trial.ok === true ? ' ok' : g.trial.ok === false ? ' no' : '')}>{TRIALS[g.trial.k].short} · {g.trial.ok === true ? '성공' : g.trial.ok === false ? '실패' : g.trial.k === 'clean' ? `여유 ${Math.max(0, Math.ceil(g.trial.left))}` : `${Math.ceil(g.trial.left)}초`}</span>}{drive.lag && <span className="mz-lag">연결이 느려요…</span>}</div>
      {boss && <div className={'lg-boss mz-boss' + (g.arena?.open ? ' open' : '')}><div className="lg-name"><b>{koSpecies(boss.sp)}</b><span>{boss.d.title}</span></div><div className="lg-hp"><i style={{ width: `${Math.max(0, (boss.hp / boss.max) * 100)}%` }} />{g.room.final ? <><u style={{ left: '33.33%' }} /><u style={{ left: '66.67%' }} /></> : <u style={{ left: '50%' }} />}</div></div>}
      <div className="mz-me">
        <button className="mz-face" onPointerDown={tap(() => setPanel({ k: 'build' }))} title="지금까지 모은 것 (Tab)"><img src={monPic(me.b.sp)} alt="" draggable={false} /></button>
        <div className="mz-bars"><div className="mz-nm"><b>{koSpecies(me.b.sp)}</b><span>{Math.ceil(me.hp)} / {me.max}</span></div><div className={'lg-hp me' + (me.hp <= me.max * 0.3 ? ' low' : '')}><i style={{ width: `${Math.max(0, (me.hp / me.max) * 100)}%` }} /><s style={{ width: `${Math.min(100, ((me.armor + me.veil) / me.max) * 100)}%` }} /></div>
          {mate && !mate.gone && <div className="mz-mate"><span>{names![1 - drive.me]}</span><div className={'lg-hp me' + (mate.hp <= mate.max * 0.3 ? ' low' : '')}><i style={{ width: `${Math.max(0, (mate.hp / mate.max) * 100)}%` }} /></div>{mate.down > 0 && <em>쓰러짐</em>}{r.cleared && r.ps[1 - drive.me]?.ready && <em className="ok">준비</em>}</div>}
        </div>
        <div className="mz-gems">{[...held2].map(t => <span key={t} className={res.includes(t) ? 'res' : ''} title={Object.keys(p.gems).filter(id => BOONS[id]!.type === t).map(id => `${BOONS[id]!.ko} Lv.${p.gems[id]}: ${BOONS[id]!.desc(BOONS[id]!.n[p.gems[id]! - 1]!)}`).join('\n') + (res.includes(t) ? `\n공명: ${GEM[t].res}` : '')}><ItemIcon id={`${GEM[t].type.toLowerCase()}gem`} size={20} /><i>{Object.keys(p.gems).filter(id => BOONS[id]!.type === t).length}</i></span>)}{p.fus.map(f => <span key={f} className="fus" title={`${FUSIONS[f]!.ko}: ${FUSIONS[f]!.desc}`}>{FUSIONS[f]!.ko}</span>)}{p.items.filter(i => ITEMS[i]).map(i => <span key={i} title={ITEMS[i]!.ko}><ItemIcon id={i} size={20} /></span>)}</div>
      </div>
      </div>
      {spot && <button className="mz-use" onPointerDown={tap(() => { want.current.use = true; })}>{!coarse && <Kbd k="F" />}{what}</button>}
      {gate && gate.kind === 'elite' && <div className="mz-hint">강한 적이 기다린다. 보상도 한 단계 높다.</div>}
      {gate && gate.kind === 'final' && <div className="mz-hint">미궁의 끝이다. 전설의 포켓몬이 마지막으로 기다린다. 들어가면 HP를 조금 되찾는다.</div>}
      {gate && gate.kind === 'trial' && gate.trial && <div className="mz-hint">{TRIALS[gate.trial].door}</div>}
      {!spot && g.phase === 'open' && !panel && !line && <div className="mz-hint">{peaceful(r) || p.ready ? (r.ps.every(q => q.ready) || peaceful(r) ? '빛나는 문으로 나아가자.' : '친구가 보상을 고르고 있다.') : '가운데의 보상을 골라야 문이 열려요.'}</div>}
      {me.down > 0 && <div className="mz-hint big">쓰러졌다… 친구가 곁에서 일으켜 주기를 기다리자.</div>}
    </>;
  };
  /** The moves and the roll: a row of buttons, or a phone's own controls. */
  const hands = () => {
    const me = g?.heroes[drive.me], p = r?.ps[drive.me]; if (!g || !me || !p) return null;
    if (coarse) return <div className="mz-pad" style={lay.pan ? { height: lay.pan } : undefined}>
      <Stick lay={lay} left={pad2.left} onMove={(x, y) => { joy.current = { x, y }; if (x || y) mouse.current = false; }} />
      <Rounds moves={p.moves.map((id, k) => { const m = id ? mmove(id) : null; return m && { id: id!, type: m.type, now: m.way === 'self', up: p.ups[k] }; })} lay={lay} left={pad2.left} onRoll={() => { if (!over.current) roll(); }} onPull={q => { pull.current = q; }} onCast={(k, a, f) => { if (!over.current && !ask && !panel) go(k, a, f); }}
        onFire={on => { if (on && (over.current || ask || panel)) return; if (on && S.current?.prompt) { want.current.use = true; return; } want.current.fire = on; mouse.current = false; }} /></div>;
    return <div className="mz-moves">{p.moves.map((id, k) => { const m = id ? mmove(id) : null, cd = me.cds[k] ?? 0, full = m ? (k ? cdOf(me, k) : 1) : 1; return <button key={k} data-slot={k} className={'lg-move mz-move' + (k && cd > 0 ? ' wait' : '') + (m ? '' : ' none')} style={{ ['--c' as string]: m ? TYPE_COLOR[m.type] : '#555' }} title={m ? moveLine(m, k, p) : undefined} onPointerDown={tap(() => { if (k) go(k); else { want.current.fire = true; mouse.current = false; } })}>
        <i style={{ width: k ? `${Math.min(1, cd / full) * 100}%` : 0 }} /><span className="mz-key">{['좌클릭', '우클릭', 'Q', 'E'][k]}</span><b>{m ? koMove(id!) : '빈 자리'}{p.ups[k] ? ` +${p.ups[k]}` : ''}</b>{k > 0 && <em>{cd > 0.05 ? cd.toFixed(1) : ''}</em>}</button>; })}
        <button className={'mz-roll' + (me.rcd > 0 ? ' wait' : '')} onPointerDown={tap(roll)}><i style={{ height: `${Math.min(1, me.rcd / ROLL_CD) * 100}%` }} /><span><Kbd k="Space" />구르기</span></button></div>;
  };
  const p = r?.ps[drive.me], evId = panel?.k === 'event' && r ? (panel.e ? r.ev2 : r.ev) : undefined, EV = evId ? EVENTS[evId] : null, W = panel?.k === 'ware' && r ? r.shop[panel.n] : null;
  const win = () => {
    if (!panel || !r || !p) return null; const foot = <div className="row mz-foot"><span className="mz-coin"><ItemIcon id="amuletcoin" size={18} />{r.coins}</span><button className="btn" onClick={close}><Kbd k="Esc" />닫기</button></div>;
    if (panel.k === 'build') return <div className="mz-win box col wide" ref={panelEl}><h3>지금까지 모은 것</h3><BuildSheet p={p} h={g?.heroes[drive.me]} />{foot}</div>;
    if (panel.k === 'prize') { if (!p.offers.length) return null; const can = p.offers.length > 1 && r.gate.prize !== 'up' && r.gate.kind !== 'secret' && slot === null, c = rerollCost(r); return <div className="mz-win box col wide"><h3>{slot !== null ? '어느 자리에 배울까요?' : '보상 하나를 고르세요'}</h3><OfferCards p={p} slot={slot} setSlot={setSlot} onPick={(k, s) => drive.ask({ k: 'choose', n: k, slot: s })} />
      <div className="row mz-foot"><span className="mz-coin"><ItemIcon id="amuletcoin" size={18} />{r.coins}</span>{slot !== null ? <button className="btn" onClick={() => setSlot(null)}><Kbd k="Esc" />다른 보상 보기</button> : <>{can && <button className="btn" disabled={r.coins < c} onClick={() => drive.ask({ k: 'reroll' })}>다시 뽑기 (코인 {c})</button>}<button className="btn" onClick={() => drive.ask({ k: 'skip' })}>고르지 않고 코인 15개</button><button className="btn" onClick={close}><Kbd k="Esc" />닫기</button></>}</div></div>; }
    if (panel.k === 'ware' && W) { const t = offerText(W.o, p), sold = W.by?.[drive.me], have = W.o.k === 'item' && p.items.includes(W.o.id); return <div className="mz-win box col"><div className="mz-ware"><OfferPic o={W.o} p={p} size={44} /><div><small>{t.tag}</small><h3>{t.name}</h3></div></div><p><Rich t={t.desc} g="mz" lines /></p>{t.note && <p className="mz-note"><Rich t={t.note} g="mz" /></p>}<div className="row mz-foot" data-numkeys><span className="mz-coin"><ItemIcon id="amuletcoin" size={18} />{r.coins}</span><button className="btn primary" disabled={sold || have || r.coins < W.price} onClick={() => drive.ask({ k: 'buy', n: panel.n })}>{sold ? '이미 샀다' : have ? '이미 지녔다' : `코인 ${W.price}개로 산다`}</button><button className="btn" onClick={close}><Kbd k="Esc" />닫기</button></div></div>; }
    if (panel.k === 'event' && EV) return <div className="mz-win box col"><div className="mz-ware"><ItemIcon id={EV.icon} size={44} /><div><small>뜻밖의 만남</small><h3>{EV.title}</h3></div></div><p><Rich t={EV.text} g="mz" /></p>{p.ev ? <p className="mz-note">{p.ev === evId ? <Rich t={p.said} g="mz" /> : '이미 다른 쪽을 골랐다. 이 방에서는 둘 가운데 하나만 고를 수 있다.'}</p> : <>{r.ev2 && <p className="muted" style={{ fontSize: 12 }}>이 방의 두 만남 가운데 하나만 고를 수 있어요.</p>}<div className="col" data-numkeys style={{ gap: 6 }}>{EV.opts.map((o, i) => <button key={i} className="btn" disabled={o.can && !o.can(r, p)} onClick={() => drive.ask({ k: 'answer', n: i, e: panel.e })}><Rich t={o.ko} g="mz" /></button>)}</div></>}{foot}</div>;
    return null;
  };
  return (
    <div className={'lg mz' + (coarse ? ` touch ${lay.shape}${pad2.left ? ' lefty' : ''}` : '')} style={{ ['--s' as string]: lay.s }} ref={wrap} onContextMenu={e => { e.preventDefault(); e.stopPropagation(); }}>
      <div className="mz-stage" style={lay.pan ? { bottom: lay.pan } : undefined}>
      <canvas ref={cv} style={{ width: lay.w * lay.k, height: lay.h * lay.k }} onPointerMove={point} onPointerDown={press} />
      {hud()}
      {cast && <div key={cast.n} className={'lg-cast mz-cast' + (cast.sub ? ' big' : '')}>{cast.t}</div>}
      {line && <div key={'l' + line.n} className="lg-line mz-line" onAnimationEnd={() => setLine(null)}>{line.t}{line.sub && <small>{line.sub}</small>}</div>}
      {zone && !evo && <div key={'z' + zone.n} className="mz-zone" onAnimationEnd={() => setZone(null)}><b>{zone.t}</b><span>{zone.sub}</span></div>}
      </div>
      {!children && hands()}
      {evo && <div key={'e' + evo.n} className="mz-evo"><div className="a"><Sprite species={evo.from} size={150} /></div><div className="b"><Sprite species={evo.to} size={150} /></div><p>{koSpecies(evo.from)}의 모습이… {ro(koSpecies(evo.to))} 진화했다!</p></div>}
      {!children && <button className="lg-stop mz-stop" onPointerDown={tap(() => setAsk(true))}>Ⅱ</button>}
      {!children && win()}
      {ask && !children && <div className="mz-win box col"><h3>{two ? '메뉴' : '잠시 멈춤'}</h3><p>{quitText}</p><div className="col" data-numkeys style={{ gap: 6 }}><button className="btn primary" onClick={() => setAsk(false)}>계속하기</button><button className="btn" onClick={() => { setAsk(false); setPanel({ k: 'build' }); }}>지금까지 모은 것 보기</button><button className="btn" onClick={() => setHow(true)}>설명 보기</button><button className="btn" onClick={onQuit}>그만두기</button></div><GfxPick fight />{coarse && <PadSettings p={pad2} set={setPad} />}</div>}
      {how && <HowTo id="maze" title="시공의 미궁" onClose={() => setHow(false)} />}
      {children}
    </div>
  );
}
