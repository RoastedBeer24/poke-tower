// 포켓몬 오토배틀 (위수 협의 방식): the screen. Rules: game/games/auto (one game = game.ts; a fight = the shared battle, through
// arena.ts). The field and everything a fight shows is ../auto/Field.tsx (to be the shared battle's own scene later), the DOM
// pieces are ../auto/parts.tsx. A game is kept on this device after every step; TP is paid when it ends.
import { Rich, GIcon } from '../RichText';
import { useEffect, useMemo, useRef, useState } from 'react';
import { updateSlot } from '../../save';
import { useApp } from '../../store';
import { music, nowPlaying, playCry } from '../../audio';
import { koItem, koSpecies } from '../../../game/dex';
import { eul, iga, ro } from '../../../game/battle/josa';
import { blockedWhy, startPlay } from '../../../game/games/common';
import {
  ARENA_STEP, autoPay, BAG, beginFight, BENCH, bondOf, bondsOf, buy, buyItem, canStand, cardOf, cleanAuto, countsOf, DEX_ALL, equip, face, fieldCap, fieldOf, fightBlock, fightDone, fightResult, formOf, giveUp, HIDDEN_ROUND, HIDDEN_STACKS,
  itemOf, ITEM_PRICE, itemText, LEVELS, levelsOpen, lineOf, mapOf, newAuto, noteAuto, ODDS, openFight, PAY, payMult, place, planBlock, planCost, planOf, priceOf, reroll, REROLL, roundKind, ROUNDS, sell, setupOf, settle, stackSum, stepFight,
  stepsOf, takePick, toBench, toggleLock, toss, unequip, upgrade, usePlan, waveNow, type Auto, type Dir, type Live, type Note, type Unit, type Why,
} from '../../../game/games/auto';
import { autoLay, faceFor } from '../../../game/games/auto/bot';
import { mapH, mapW, MONS, SUBS } from '../../../game/games/front';
import { mini } from '../../miniFx';
import { howtoOpen, TypeBadge } from '../bits';
import { Kbd } from '../Kbd';
import { holdInput } from '../../inputGuard';
import { askYes } from '../../ask';
import { GameFrame, useMeta, useSeat, cornerResult, payRound } from './frame';
import { Field, type FieldHandle, type FieldView } from '../auto/Field';
import { BondChip, BondInfo, BondRow, Face, GRADE_COLOR, ItemChip, MonCard, MonPic, PlanBox, ROMAN, ToolIcon, UnitInfo, WaveList } from '../auto/parts';
import '../auto/auto.css';

const WHY: Record<Why, string> = { funds: '자금이 모자라요.', full: '자리가 없어요.', pick: '먼저 골라야 할 것이 있어요.', no: '그렇게는 할 수 없어요.', busy: '싸우는 중이에요.', cap: '필드가 가득 찼어요.', empty: '필드에 포켓몬이 없어요.', used: '이미 썼어요.', up: '이미 승급한 포켓몬이에요.' };
const isWhy = (r: unknown): r is Why => typeof r === 'string' && r in WHY;
const KIND_KO = { pack: '무리', elite: '정예', boss: '우두머리' } as const;
const ARROW = ['▶', '▼', '◀', '▲'], STEP: [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1]];
type Carry = { kind: 'unit'; u: Unit } | { kind: 'item'; i: number } | { kind: 'cell'; x: number; y: number };
const roundName = (r: number) => (r > ROUNDS ? '숨은 라운드' : `${r}라운드`);

export function AutoBattleGame({ onClose }: { onClose: () => void }) {
  const meta = useMeta();
  const key = useApp(s => `pt:auto:${s.account?.username ?? 'offline'}:${s.slot ?? 0}`);
  // a game the rules no longer read (the first 오토배틀's, or a broken one) is dropped
  const load = () => { try { const raw = localStorage.getItem(key), g = cleanAuto(JSON.parse(raw ?? 'null')); if (raw && !g) localStorage.removeItem(key); return g; } catch { try { localStorage.removeItem(key); } catch { /* blocked */ } return null; } };
  const [phase, setPhase] = useState<'menu' | 'play' | 'done'>('menu'), [, redraw] = useState(0), [msg, setMsg] = useState(''), [speed, setSpeed] = useState(1), [dex, setDex] = useState(false);
  const [fighting, setFighting] = useState(false), [note, setNote] = useState<Note | null>(null), [paid, setPaid] = useState(0);
  const [sel, setSel] = useState<number | null>(null), [selItem, setSelItem] = useState<number | null>(null), [bond, setBond] = useState<string | null>(null), [armed, setArmed] = useState(false), [carry, setCarry] = useState<Carry | null>(null);
  const kept = useMemo(load, [phase]); // eslint-disable-line react-hooks/exhaustive-deps
  const G = useRef<Auto | null>(null), L = useRef<Live | null>(null), field = useRef<FieldHandle>(null), ghost = useRef<HTMLDivElement>(null);
  const view = useRef<FieldView>({ map: 'meadow', units: [], live: null, sel: null, speed: 1, drag: null });
  const drag = useRef<{ what: Carry; sx: number; sy: number; moved: boolean } | null>(null);
  useSeat('auto', fighting ? 0 : null); // only a fight in progress has no 닫기: everywhere else the game is kept as it stands
  useEffect(() => { if (phase !== 'play') return; const back = nowPlaying(); music(fighting ? 'battle_trainer' : 'menu'); return () => { if (back) music(back); }; }, [phase, fighting]);
  useEffect(() => { void mini.preload(); }, []);

  const store = () => { try { const g = G.current; if (g && !g.over) localStorage.setItem(key, JSON.stringify(g)); else localStorage.removeItem(key); } catch { /* full or blocked: the game just isn't kept */ } };
  const change = (m?: string) => { store(); if (m !== undefined) setMsg(m); redraw(n => n + 1); };
  const fail = (w: Why, m?: string) => { setMsg(m ?? WHY[w]); mini.sound('rock', 0.3); return false; };
  const clear = () => { setSel(null); setSelItem(null); setArmed(false); setBond(null); setCarry(null); view.current.drag = null; drag.current = null; };

  // ---------------- a game: start, go on, end ----------------
  const pay = (g: Auto) => { const r = payRound('auto', autoPay(g), !!g.won); updateSlot(s => noteAuto(s.meta, g)); return r.paid; };
  const finish = () => { const g = G.current!; try { localStorage.removeItem(key); } catch { /* blocked */ } const p = pay(g); cornerResult(p); setPaid(p); L.current = null; view.current.live = null; setFighting(false); clear(); setPhase('done'); };
  const start = async (level: number) => {
    const why = blockedWhy(meta, 'auto'); if (why) return setMsg(why);
    if (kept) { if (!(await askYes(`하던 판(${roundName(kept.round)})을 끝내고 새로 시작할까요? 그 판은 지금까지 번 ${autoPay(kept).toLocaleString()} TP를 받고 끝나요.`))) return; giveUp(kept); pay(kept); }
    updateSlot(s => startPlay(s.meta, 'auto'));
    G.current = newAuto(level, Math.floor(Math.random() * 2 ** 31)); L.current = null; clear(); setNote(null); setSpeed(1); setMsg(''); setPhase('play'); store();
  };
  const openLive = () => { const g = G.current!; L.current = openFight(setupOf(g)); view.current.live = L.current; clear(); setNote(null); setFighting(true); };
  const resume = () => { const g = load(); if (!g) return; G.current = g; clear(); setNote(null); setMsg(''); setPhase('play'); if (g.busy) openLive(); };
  const quit = async () => { const g = G.current; if (!g || fighting) return; if (await askYes(`이 판을 그만둘까요? 지금까지 번 ${autoPay(g).toLocaleString()} TP는 받아요.`)) { giveUp(g); setNote(null); finish(); } };
  const begin = () => {
    const g = G.current; if (!g || fighting || note || g.over) return; const b = fightBlock(g);
    if (b) return void fail(b, b === 'empty' ? '필드에 포켓몬을 한 마리는 세워야 해요.' : undefined);
    beginFight(g); store(); holdInput(300); mini.sound('sign', 0.6); setMsg(''); openLive();
  };
  const ends = useRef(() => {});
  ends.current = () => {
    const g = G.current!, f = L.current!, n = settle(g, fightResult(f));
    holdInput(500); L.current = null; view.current.live = null; setFighting(false); store(); mini.sound(n.clean ? 'coin' : n.lost ? 'lose' : 'find', 0.6);
    setNote(n); if (g.over) finish(); else redraw(x => x + 1);
  };
  const ui = useRef({ speed }); ui.current = { speed };
  useEffect(() => {
    if (!fighting) return; let raf = 0, last = performance.now(), acc = 0, alive = true;
    const tick = (now: number) => {
      if (!alive) return; raf = requestAnimationFrame(tick); const f = L.current; if (!f) return;
      const dt = howtoOpen() ? 0 : Math.min(0.1, (now - last) / 1000); last = now; acc += dt * ui.current.speed * ARENA_STEP;
      let n = 0; while (acc >= 1 && n++ < 24 && !fightDone(f)) { acc -= 1; field.current?.feed(stepFight(f)); } if (acc > 2) acc = 0; view.current.frac = acc;
      if (fightDone(f)) { alive = false; ends.current(); }
    };
    raf = requestAnimationFrame(tick); const iv = window.setInterval(() => redraw(n => n + 1), 250);
    return () => { alive = false; cancelAnimationFrame(raf); clearInterval(iv); };
  }, [fighting]);

  // ---------------- what the player does in 준비 ----------------
  const idle = () => !!G.current && phase === 'play' && !fighting && !note && !G.current.over;
  const promoted = (u: Unit) => { const sp = formOf(u.id, true); playCry(sp); mini.sound('shine'); if (u.f) field.current?.spark('shiny', u.x, u.y); change(`${iga(koSpecies(formOf(u.id, false)))} ${ro(koSpecies(sp))} 승급했다! 축하로 한 마리를 골라 데려가요.`); };
  const doBuy = (i: number) => { const g = G.current!; if (!idle()) return; const n = g.promos, id = g.shop[i], r = buy(g, i); if (isWhy(r)) return void fail(r, r === 'full' ? '벤치가 가득 찼어요. 누군가를 필드에 세우거나 팔아요.' : undefined); mini.sound('coin', 0.4); if (g.promos > n) promoted(r); else change(`${eul(koSpecies(formOf(id!, false)))} 데려왔다.`); };
  const doItem = () => { const g = G.current!; if (!idle()) return; const r = buyItem(g); if (isWhy(r)) return void fail(r, r === 'full' ? `도구는 ${BAG}개까지 들고 있을 수 있어요.` : undefined); mini.sound('coin', 0.4); change(`${eul(koItem(r.id))} 샀다. 포켓몬에게 끌어다 주세요.`); };
  const doRoll = () => { const g = G.current!; if (!idle()) return; const r = reroll(g); if (isWhy(r)) return void fail(r); mini.sound('card', 0.5); change(''); };
  const doUp = () => { const g = G.current!; if (!idle()) return; const r = upgrade(g); if (isWhy(r)) return void fail(r, r === 'no' ? '가게가 이미 가장 높은 등급이에요.' : undefined); mini.sound('shine', 0.5); change(`가게가 ${ROMAN[g.tier]}등급이 되었다. 더 좋은 포켓몬과 도구가 나와요.`); };
  const doLock = () => { const g = G.current!; if (!idle()) return; const all = g.shop.every((id, i) => !id || g.lock[i]); g.shop.forEach((id, i) => { if (id && !!g.lock[i] === all) toggleLock(g, i); }); change(all ? '잠금을 풀었다.' : '진열된 포켓몬을 잠갔다. 새로 고쳐도 남아요.'); };
  const doSell = async (u: Unit) => { const g = G.current!; if (!idle()) return; if ((u.up || u.items.length > 0) && !(await askYes(`${eul(koSpecies(formOf(u.id, u.up)))} 팔까요? 자금 1을 받고${u.items.length ? ', 지닌 도구는 돌려받아요.' : ' 돌려보내요.'}`))) return; const r = sell(g, u); if (isWhy(r)) return void fail(r); setSel(null); mini.sound('coin', 0.3); change(`${eul(koSpecies(formOf(u.id, u.up)))} 돌려보냈다. 자금 +1`); };
  const doPlace = (u: Unit, x: number, y: number) => {
    const g = G.current!; if (!idle()) return; const r = place(g, u, x, y, faceFor(g, u.id, u.up, x, y));
    if (isWhy(r)) { const w = SUBS[MONS[u.id]!.sub]!.where; return void fail(r, r === 'no' ? (w === 'high' ? '이 포켓몬은 언덕(초록 칸)에만 설 수 있어요.' : w === 'ground' ? '이 포켓몬은 길 위에만 설 수 있어요.' : '그곳에는 설 수 없어요.') : r === 'cap' ? `필드에는 ${fieldCap(g)}마리까지 설 수 있어요.` : undefined); }
    mini.sound('pick', 0.3); setSel(u.u); change('');
  };
  const doBench = (u: Unit, slot: number) => { const g = G.current!; if (!idle()) return; const r = toBench(g, u, slot); if (isWhy(r)) return void fail(r, r === 'full' ? '벤치가 가득 찼어요.' : undefined); change(''); };
  const doEquip = (i: number, u: Unit) => { const g = G.current!; if (!idle()) return; const h = g.bag[i], n = g.promos, r = equip(g, i, u); if (isWhy(r)) return void fail(r, r === 'full' ? '도구는 둘까지 지닐 수 있어요.' : undefined); setSelItem(null); mini.sound('find', 0.4); if (g.promos > n) promoted(u); else change(`${koSpecies(formOf(u.id, u.up))}에게 ${eul(koItem(h!.id))} 주었다.`); };
  const doToss = async (u: Unit | null, i: number) => { const g = G.current!; if (!idle()) return; const h = (u ? u.items : g.bag)[i]; if (!h || !(await askYes(`${eul(koItem(h.id))} 버릴까요?`))) return; const r = toss(g, u, i); if (isWhy(r)) return void fail(r); setSelItem(null); change(r ? `${eul(koItem(h.id))} 썼다: ${r}` : `${eul(koItem(h.id))} 버렸다.`); };
  const doPlan = (u?: Unit) => {
    const g = G.current!; if (!idle()) return; const p = planOf(g.plan);
    if (p.kind === 'drag' && !u) { const b = planBlock(g); if (b) return void fail(b); setArmed(a => !a); return; }
    const n = g.promos, r = usePlan(g, u); setArmed(false); if (isWhy(r)) return void fail(r, r === 'full' ? '벤치가 가득 찼어요.' : r === 'empty' ? '데려올 포켓몬이 없어요.' : undefined);
    mini.sound('shine', 0.6); if (g.promos > n && r[0]) promoted(r[0]); else change(`작전 「${p.name}」: ${r.map(x => koSpecies(formOf(x.id, x.up))).join(', ') || '완료'}`);
  };
  const doPick = (i: number) => { const g = G.current!; if (phase !== 'play' || fighting || note) return; const p = g.picks[0]; if (!p) return; const n = g.promos, id = p.opts[i]!, r = takePick(g, i); if (isWhy(r)) return void fail(r, r === 'full' ? '벤치가 가득 찼어요. 자리를 비운 뒤에 골라요.' : undefined); mini.sound('find', 0.6); holdInput(250); if (typeof r === 'object' && g.promos > n) promoted(r); else change(p.kind === 'plan' ? `작전 「${planOf(id).name}」(으)로 시작! 포켓몬을 사서 필드에 세워 보세요.` : p.kind === 'card' ? `사건 카드: ${cardOf(id).name}` : `${eul(koSpecies(formOf(id, false)))} 데려왔다.`); };
  const doAuto = () => { const g = G.current!; if (!idle() || g.picks.length) return; autoLay(g); mini.sound('pick', 0.4); change('알아서 세웠다. 마음에 안 들면 끌어서 옮겨요.'); };
  const doFace = (u: Unit, d: Dir) => { const g = G.current!; if (!idle()) return; face(g, u, d); change(); };

  // ---------------- pointer: click to choose, drag to move ----------------
  const unitAt = (x: number, y: number) => G.current?.units.find(u => u.f && u.x === x && u.y === y);
  const clickUnit = (u: Unit) => { if (armed) return doPlan(u); if (selItem !== null) return doEquip(selItem, u); setBond(null); setSel(s => (s === u.u ? null : u.u)); };
  const drop = (c: Carry, px: number, py: number) => {
    const g = G.current!, cell = field.current?.cellFrom(px, py) ?? null, zone = (document.elementFromPoint(px, py) as HTMLElement | null)?.closest('[data-drop]')?.getAttribute('data-drop') ?? '';
    const slot = zone.startsWith('bench:') ? +zone.slice(6) : -1, there = cell ? unitAt(cell[0], cell[1]) : slot >= 0 ? g.units.find(u => !u.f && u.x === slot) : undefined;
    if (c.kind === 'unit') { if (cell) doPlace(c.u, cell[0], cell[1]); else if (slot >= 0) doBench(c.u, slot); else if (zone === 'sell') void doSell(c.u); }
    else if (c.kind === 'item') { if (there) doEquip(c.i, there); else if (zone === 'sell') void doToss(null, c.i); }
  };
  const grab = (e: React.PointerEvent, what: Carry) => {
    if (!idle() || e.button > 0) return; e.preventDefault(); drag.current = { what, sx: e.clientX, sy: e.clientY, moved: false };
    const move = (ev: PointerEvent) => {
      const d = drag.current; if (!d) return;
      if (!d.moved) { if (Math.hypot(ev.clientX - d.sx, ev.clientY - d.sy) < 7 || d.what.kind === 'cell') return; d.moved = true; setCarry(d.what); if (d.what.kind === 'unit') setSel(d.what.u.u); }
      if (ghost.current) ghost.current.style.transform = `translate(${ev.clientX}px, ${ev.clientY}px)`;
      if (d.what.kind === 'unit') { const u = d.what.u, cell = field.current?.cellFrom(ev.clientX, ev.clientY) ?? null; view.current.drag = { id: u.id, up: u.up, x: ev.clientX, y: ev.clientY, cell, d: cell && G.current ? faceFor(G.current, u.id, u.up, cell[0], cell[1]) : u.d }; }
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      const d = drag.current; drag.current = null; view.current.drag = null; setCarry(null); if (!d || ev.type === 'pointercancel') return;
      if (d.moved) return drop(d.what, ev.clientX, ev.clientY);
      const w = d.what, g = G.current!;
      if (w.kind === 'unit') clickUnit(w.u);
      else if (w.kind === 'item') { setSel(null); setSelItem(s => (s === w.i ? null : w.i)); setMsg(`${koItem(g.bag[w.i]!.id)}: ${itemText(g.bag[w.i]!)} (포켓몬을 눌러 주거나 끌어다 놓아요)`); }
      else { const u = g.units.find(q => q.u === sel); if (u && !armed && selItem === null) doPlace(u, w.x, w.y); else { setSel(null); setSelItem(null); setArmed(false); } }
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  };
  const fieldDown = (e: React.PointerEvent, cell: [number, number] | null) => { if (!cell) return; const u = unitAt(cell[0], cell[1]); grab(e, u ? { kind: 'unit', u } : { kind: 'cell', x: cell[0], y: cell[1] }); };

  // ---------------- keys ----------------
  const acts = useRef({ begin, doRoll, doUp, doLock, doAuto, doSell, doFace, next: () => {} });
  acts.current = { begin, doRoll, doUp, doLock, doAuto, doSell, doFace, next: () => { if (note && !G.current?.over) { setNote(null); holdInput(200); } } };
  const st = useRef({ sel, note, fighting, phase }); st.current = { sel, note, fighting, phase };
  useEffect(() => {
    if (phase !== 'play') return;
    const kd = (e: KeyboardEvent) => {
      if (e.repeat || howtoOpen() || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement | null)?.closest?.('input, textarea')) return;
      const g = G.current, a = acts.current, s = st.current, k = e.code; if (!g) return; let did = true;
      if (k === 'KeyV') setSpeed(v => (v >= 4 ? 1 : v * 2));
      else if (s.fighting) did = false;
      else if (s.note) { if (k === 'Space' || k === 'Enter') a.next(); else did = false; }
      else if (g.picks.length) did = false;
      else if (k === 'Space') a.begin(); else if (k === 'KeyR') a.doRoll(); else if (k === 'KeyF') a.doUp(); else if (k === 'KeyL') a.doLock(); else if (k === 'KeyG') a.doAuto();
      else if (k === 'KeyE') { const u = g.units.find(q => q.u === s.sel); if (u) void a.doSell(u); else did = false; }
      else if (k.startsWith('Arrow')) { const u = g.units.find(q => q.u === s.sel && q.f); if (u) a.doFace(u, ({ ArrowRight: 0, ArrowDown: 1, ArrowLeft: 2, ArrowUp: 3 } as Record<string, Dir>)[k]!); else did = false; }
      else did = false;
      if (did) { e.preventDefault(); e.stopPropagation(); }
    };
    window.addEventListener('keydown', kd, true); return () => window.removeEventListener('keydown', kd, true);
  }, [phase]);
  useEffect(() => {
    (window as unknown as { __ptAuto?: unknown }).__ptAuto = /[?&]e2e/.test(location.search) ? { get g() { return G.current; }, get live() { return L.current; }, start: (lv: number, seed: number) => { G.current = newAuto(lv, seed); L.current = null; clear(); setNote(null); setPhase('play'); store(); }, pick: doPick, buy: doBuy, lay: doAuto, begin, speed: setSpeed, next: () => acts.current.next(), place: (u: number, x: number, y: number) => doPlace(G.current!.units.find(q => q.u === u)!, x, y), sel: setSel, redraw: () => redraw(n => n + 1), can: (id: string, x: number, y: number) => canStand(G.current!.map, id, x, y) } : undefined;
  });

  // ---------------- the screen ----------------
  const g = G.current, sv = meta.auto ?? {}, open = levelsOpen(meta);
  if (g) { view.current.map = g.map; view.current.units = g.units; } view.current.sel = sel; view.current.speed = speed; view.current.live = L.current;
  const menu = (
    <div className="col" style={{ gap: 10 }}>
      <span>판마다 뽑히는 타입의 포켓몬을 가게에서 사서 길목에 세우고, 몰려오는 적을 열두 라운드 동안 막아 내는 게임이에요. 같은 포켓몬 셋을 모으면 승급하고, 같은 타입·포지션을 모으면 <b>유대</b>가 깨어나요. 싸움은 알아서 벌어져요.</span>
      {kept && <button className="btn primary" onClick={resume}>하던 판 이어 하기 (난이도 {kept.level} · {roundName(kept.round)} · HP {kept.hp || '-'})</button>}
      <div className="au-levels" data-numkeys>{Array.from({ length: LEVELS }, (_, i) => i + 1).map(lv => <button key={lv} className="btn" disabled={lv > open} onClick={() => start(lv)}><b>난이도 {lv}</b><span className="muted">{lv > open ? '앞 난이도를 깨면 열려요' : `TP ×${payMult(lv)}${sv.clears?.[lv] ? ` · ${sv.clears[lv]}번 클리어` : sv.best?.[lv] ? ` · 최고 ${sv.best[lv]}라운드` : ''}`}</span></button>)}</div>
      <span className="muted" style={{ fontSize: 12 }}>라운드를 넘길 때마다 {PAY.round} TP, 한 마리도 놓치지 않으면 +{PAY.clean}, 정예 라운드 +{PAY.elite}, 6라운드 우두머리 +{PAY.boss6}, 12라운드 우두머리 +{PAY.boss12}, 숨은 라운드 +{PAY.hidden}, 끝까지 막으면 남은 HP 1마다 +{PAY.hp}. 난이도가 오를수록 전부 늘어요.</span>
      <div className="row wrap" style={{ gap: 6 }}><span className="chip">플레이 {sv.plays ?? 0}판</span><span className="chip">가장 높이 깬 난이도 {sv.top ?? 0}</span><span className="chip">숨은 라운드 {sv.hidden ?? 0}번</span><button className="btn small" onClick={() => setDex(d => !d)}>유대 도감 {(sv.dex ?? []).filter(x => DEX_ALL.includes(x)).length}/{DEX_ALL.length}</button></div>
      {dex && <div className="au-dex">{[...new Set(DEX_ALL.map(x => x.split(':')[0]!))].map(id => <div key={id} className="au-dexrow"><BondChip id={id} />{stepsOf(id).map((_, i) => { const got = (sv.dex ?? []).includes(`${id}:${i + 1}`); return <span key={i} className={got ? 'on' : 'off'} title={got ? bondOf(id).text[i] : '아직 깨운 적 없음'}>{i + 1}단계 {got ? '✓' : '?'}</span>; })}</div>)}</div>}
      {msg && <b>{msg}</b>}
    </div>
  );
  if (!g || phase === 'menu') return <GameFrame id="auto" onClose={onClose} wide>{menu}</GameFrame>;

  const pick = !fighting && !note && !g.over ? g.picks[0] : undefined, counts = countsOf(g), on = bondsOf(g), wave = waveNow(g), W = mapW(mapOf(g.map)), H = mapH(mapOf(g.map));
  const su = g.units.find(u => u.u === sel), prep = !fighting && !note && !g.over && !pick, live = L.current, cap = fieldCap(g), nField = fieldOf(g).length;
  const bondRows = Object.keys(counts).filter(id => counts[id]! > 0).sort((a, b) => (on[b] ? 1 : 0) - (on[a] ? 1 : 0) || counts[b]! / stepsOf(b, g.at)[0]! - counts[a]! / stepsOf(a, g.at)[0]! || a.localeCompare(b));
  const own = (id: string) => g.units.filter(u => u.id === id && !u.up).length;

  // the 작전 is still to be chosen: the whole board is that choice
  if (pick?.kind === 'plan') return (
    <GameFrame id="auto" onClose={onClose} wide>
      <div className="col" style={{ gap: 8 }}>
        <div className="spread wrap" style={{ gap: 8 }}><b>난이도 {g.level} · 작전을 하나 골라요</b><span className="row wrap" style={{ gap: 4 }}><span className="muted">이번 판의 타입</span>{g.types.map(t => <TypeBadge key={t} type={t} />)}<span className="muted"> · 길: {mapOf(g.map).ko} · 우두머리: {g.foes.bosses.map(b => koSpecies(b)).join(' → ')}</span></span></div>
        <div className="au-plans" data-numkeys>{pick.opts.map((id, i) => { const p = planOf(id); return <button key={id} className="au-plancard" data-num onClick={() => doPick(i)}><span className="row" style={{ gap: 6 }}><Face who={p.face} /><span className="col" style={{ gap: 0, alignItems: 'flex-start' }}><b>{p.name}</b><span className="muted">{p.who} · HP {p.hp}</span></span></span><span><Rich t={p.text} g="ab" lines /></span></button>; })}</div>
        <span className="muted" style={{ fontSize: 12 }}>작전은 한 판 내내 따라다니는 규칙이에요. HP가 많은 작전일수록 고유 규칙이 수수해요.</span>
      </div>
    </GameFrame>
  );

  const stat = live ? { left: Math.max(0, Math.ceil(live.s.wave.limit - live.b.t)), foes: live.b.foes.filter(f => f.hp > 0).length + (live.b.spawns.length - live.b.si), lost: live.res.cost, boss: live.b.foes.find(f => f.d.tier === 3 && f.hp > 0) ?? null } : null;
  return (
    <GameFrame id="auto" onClose={onClose} wide>
      <div className="au-top">
        <span className="chip"><b>{roundName(g.round)}{g.round <= ROUNDS ? `/${ROUNDS}` : ''}</b> · {KIND_KO[roundKind(g.round)]}</span>
        <span className="chip au-hp"><GIcon id="res_life" size={14} /> <b>HP {g.hp}</b>/{g.hpMax}<i style={{ width: `${(g.hp / Math.max(1, g.hpMax)) * 100}%` }} /></span>
        <span className="chip"><GIcon id="res_fund" size={14} /> <b>자금 {g.funds}</b>{g.next ? ` (다음 +${g.next})` : ''}{g.free ? ` · 공짜 새로 고침 ${g.free}` : ''}</span>
        <span className="chip">필드 {nField}/{cap}</span>
        <span className="chip">난이도 {g.level} · {g.tp.toLocaleString()} TP</span>
        <span className="chip" title={`타입 유대 둘이 깨어 있고 축적 합이 ${HIDDEN_STACKS} 이상, HP 2 이상이면 12라운드 뒤에 숨은 라운드가 열려요.`}>축적 {Math.round(stackSum(g))}/{HIDDEN_STACKS}</span>
        <span style={{ flex: 1 }} />
        {stat?.boss && <span className="au-boss"><i style={{ width: `${Math.max(0, Math.min(100, (100 * stat.boss.hp) / stat.boss.max))}%` }} /><b>{koSpecies(stat.boss.d.sp)} {Math.ceil((100 * stat.boss.hp) / stat.boss.max)}%</b></span>}
        {stat && <span className="chip warn">남은 시간 {stat.left}초 · 남은 적 {stat.foes}{stat.lost ? ` · HP -${stat.lost}` : ''}</span>}
        <button className="btn small" onClick={() => setSpeed(v => (v >= 4 ? 1 : v * 2))}><Kbd k="V" />{speed}배속</button>
        {!fighting && phase === 'play' && <button className="btn small" onClick={quit}>그만두기</button>}
      </div>
      <div className="au-wrap">
        <div className="au-side">
          <div className="row wrap" style={{ gap: 3 }}>{g.types.map(t => <span key={t} className={counts[t] ? '' : 'au-dim'}><TypeBadge type={t} /></span>)}</div>
          <b>유대</b>
          {bondRows.length === 0 && <span className="muted">같은 타입 {g.at[g.types[0]!]?.[0] ?? 2}마리, 같은 포지션 2마리를 필드에 세우면 깨어나요.</span>}
          {bondRows.map(id => <BondRow key={id} id={id} n={counts[id]!} stack={g.stacks[id] ?? 0} at={g.at} on={bond === id} onClick={() => { setSel(null); setBond(b => (b === id ? null : id)); }} />)}
          {g.rules.length > 0 && <><b><GIcon id="cat_card" size={16} /> 이번 판의 규칙</b>{g.rules.map(r => <span key={r} title={cardOf(r).text}><b>{cardOf(r).name}</b> <span className="muted"><Rich t={cardOf(r).text} g="ab" lines /></span></span>)}</>}
        </div>
        <div className="col" style={{ gap: 6, minWidth: 0 }}>
          <Field ref={field} view={view} onDown={fieldDown}>
            {prep && su?.f && !carry && STEP.map(([dx, dy], d) => <button key={d} className={'au-face' + (su.d === d ? ' on' : '')} style={{ left: `${((su.x + 0.5 + dx * 0.78) / W) * 100}%`, top: `${((su.y + 0.5 + dy * 0.78) / H) * 100}%` }} onClick={() => doFace(su, d as Dir)} title="바라보는 방향">{ARROW[d]}</button>)}
            {pick && <div className="au-over"><b>{pick.kind === 'card' ? '사건 카드: 하나를 골라요' : pick.kind === 'promo' ? '승급 축하! 한 마리를 데려가요' : `${pick.why ?? '선물'}: 한 마리를 데려가요`}</b>
              <div className="au-opts" data-numkeys>{pick.opts.map((id, i) => pick.kind === 'card' ? <button key={id} className="au-eventcard" data-num onClick={() => doPick(i)}><Kbd k={String(i + 1)} /><b><GIcon id="cat_card" size={16} /> {cardOf(id).name}</b><span><Rich t={cardOf(id).text} g="ab" /></span>{cardOf(id).rule && <span className="au-tag">남은 판 내내</span>}</button> : <MonCard key={id + i} id={id} own={own(id)} k={String(i + 1)} data-num onClick={() => doPick(i)} />)}</div></div>}
            {note && !g.over && <div className="au-over"><b>{roundName(note.round)} {note.clean ? '완벽하게 막았다!' : note.lost ? `${note.leaks}마리를 놓쳤다 · HP -${note.lost}` : '막아 냈다!'}</b>
              <div className="row wrap" style={{ gap: 6, justifyContent: 'center' }}><span className="chip">+{note.tp.toLocaleString()} TP</span><span className="chip">{Math.round(note.secs)}초</span>{note.best && <span className="chip">가장 활약: {koSpecies(note.best[0])} ({note.best[1].toLocaleString()})</span>}{Object.entries(note.gains).map(([t, n]) => <span key={t} className="chip"><BondChip id={t} /> 축적 +{Math.round(n)}</span>)}</div>
              {g.hidden && g.round === HIDDEN_ROUND && <b className="au-hidden">유대의 힘이 넘쳐 숨은 라운드가 열렸다!</b>}
              <button className="btn primary" onClick={() => acts.current.next()}><Kbd k="Space" />{roundName(g.round)} 준비</button></div>}
            {phase === 'done' && <div className="au-over"><b>{g.hiddenWon ? '숨은 라운드까지 막아 냈다! 완벽한 승리!' : g.won ? '열두 라운드를 모두 막아 냈다!' : g.hp > 0 ? `${roundName(Math.min(g.round, HIDDEN_ROUND))}에서 그만두었다.` : `${roundName(Math.min(g.round, HIDDEN_ROUND))}에서 무너졌다…`}</b>
              <div className="row wrap" style={{ gap: 6, justifyContent: 'center' }}><span className="chip">난이도 {g.level}</span><span className="chip">넘긴 라운드 {g.held}</span><span className="chip">남은 HP {g.hp}</span><span className="chip"><b>{paid.toLocaleString()} TP</b></span></div>
              <div className="row" data-numkeys style={{ gap: 8 }}><button className="btn primary" onClick={() => start(g.level)}>한 판 더</button>{g.won && g.level < LEVELS && <button className="btn" onClick={() => start(g.level + 1)}>난이도 {g.level + 1} 도전</button>}<button className="btn" onClick={() => { G.current = null; setMsg(''); setPhase('menu'); }}>처음으로</button></div></div>}
          </Field>
          <b className="au-msg">{msg || (fighting ? '싸움은 알아서 벌어져요. 지켜보세요!' : prep ? (nField ? '준비가 되면 시작을 눌러요.' : '가게에서 포켓몬을 사서 필드로 끌어다 놓아요.') : '')}</b>
          {phase === 'play' && <div className={'au-shop' + (prep ? '' : ' off')} data-drop="sell">
            <div className="spread wrap" style={{ gap: 6 }}>
              <span className="muted" style={{ fontSize: 11 }}>가게 {ROMAN[g.tier]} · 등장 확률 {ODDS[g.tier]!.map((o, i) => (o ? <span key={i} style={{ color: GRADE_COLOR[i + 1], fontWeight: 700 }}>{ROMAN[i + 1]} {o}% </span> : null))}{carry ? <b> · 여기에 놓으면 {carry.kind === 'item' ? '버려요' : '팔아요'}</b> : null}</span>
              <span className="row" style={{ gap: 5 }}>
                <button className="btn small" disabled={!prep || g.tier >= 6} onClick={doUp}><Kbd k="F" />가게 올리기 {g.tier >= 6 ? '' : g.upCost}</button>
                <button className="btn small" disabled={!prep} onClick={doRoll}><Kbd k="R" />새로 고침 {g.free ? '공짜' : REROLL}</button>
                <button className="btn small" disabled={!prep} onClick={doLock}><Kbd k="L" />잠금</button>
                <button className="btn small" disabled={!prep} onClick={doAuto}><Kbd k="G" />자동 배치</button>
                <button className="btn primary" disabled={!prep} onClick={begin}><Kbd k="Space" />시작</button>
              </span>
            </div>
            <div className="au-cards" data-numkeys={prep ? '' : undefined}>
              {g.shop.map((id, i) => (id ? <MonCard key={i} id={id} price={priceOf(g, id)} own={own(id)} lock={!!g.lock[i]} poor={g.funds < priceOf(g, id)} hot={own(id) >= 2} disabled={!prep} data-num onClick={() => doBuy(i)} onLock={() => { toggleLock(g, i); change(); }} /> : <span key={i} className="au-card none" />))}
              {g.shopItem ? <button type="button" className={'au-card item' + (g.funds < ITEM_PRICE[itemOf(g.shopItem).tier]! ? ' poor' : '') + (g.itemLock ? ' lock' : '')} disabled={!prep} onClick={doItem}><span className="spread"><span className="au-grade" style={{ background: GRADE_COLOR[itemOf(g.shopItem).tier] }}>도구</span><b className="au-price">{ITEM_PRICE[itemOf(g.shopItem).tier]}</b></span><ToolIcon id={g.shopItem} size={32} /><b className="au-name">{koItem(g.shopItem)}</b><span className="au-sub"><Rich t={itemText({ id: g.shopItem })} g="ab" /></span><span role="button" tabIndex={-1} className="au-lock" onPointerDown={e => e.stopPropagation()} onClick={e => { e.stopPropagation(); toggleLock(g, -1); change(); }}>{g.itemLock ? '🔒' : '🔓'}</span></button> : <span className="au-card none item" />}
            </div>
            <div className="au-benchrow">
              <div className="au-bench">{Array.from({ length: BENCH }, (_, i) => { const u = g.units.find(q => !q.f && q.x === i); return <div key={i} className={'au-slot' + (u && u.u === sel ? ' sel' : '') + (u?.up ? ' up' : '')} data-drop={`bench:${i}`} onPointerDown={e => (u ? grab(e, { kind: 'unit', u }) : undefined)} onClick={() => { if (!u && su && prep) doBench(su, i); }} style={u ? { borderColor: GRADE_COLOR[lineOf(u.id).grade], opacity: carry?.kind === 'unit' && carry.u === u ? 0.35 : 1 } : undefined}>{u && <><MonPic sp={formOf(u.id, u.up)} box={40} />{u.up && <i className="au-star">★</i>}{u.items.map((_, k) => <i key={k} className="au-dot" style={{ right: 2 + k * 7 }} />)}{own(u.id) >= 2 && !u.up && <i className="au-pair">{own(u.id)}/3</i>}</>}</div>; })}</div>
              <div className="au-bag" title="도구: 포켓몬에게 끌어다 주거나, 눌러서 고른 뒤 포켓몬을 눌러요">{Array.from({ length: BAG }, (_, i) => { const h = g.bag[i]; return h ? <ItemChip key={i} h={h} on={selItem === i} onPointerDown={e => grab(e, { kind: 'item', i })} style={{ opacity: carry?.kind === 'item' && carry.i === i ? 0.35 : 1 }} /> : <span key={i} className="au-item none" />; })}</div>
            </div>
          </div>}
        </div>
        <div className="au-side right">
          {bond ? <BondInfo id={bond} n={counts[bond] ?? 0} stack={g.stacks[bond] ?? 0} at={g.at} />
            : su ? <UnitInfo g={g} u={su} busy={!prep} onUnequip={i => { const r = unequip(g, su, i); if (isWhy(r)) fail(r, `도구는 ${BAG}개까지 들고 있을 수 있어요.`); else change(''); }} onToss={i => void doToss(su, i)} onSell={() => void doSell(su)} />
              : <><PlanBox g={g} armed={armed} why={planBlock(g)} cost={planCost(g)} onUse={() => doPlan()} /><WaveList g={g} wave={live ? live.s.wave : wave} /><span className="muted" style={{ fontSize: 11 }}>놓친 적은 HP를 깎아요: 보통 1, 정예 3, 우두머리 12{roundKind(g.round) === 'boss' ? '' : ' (우두머리 라운드가 아니면 한 라운드에 10까지)'}. 길 위에는 길을 막는 포지션, 언덕(초록 칸)에는 멀리서 쏘거나 돕는 포지션이 서요.</span></>}
        </div>
      </div>
      {carry && carry.kind !== 'cell' && <div className="au-ghost" ref={ghost}>{carry.kind === 'unit' ? <MonPic sp={formOf(carry.u.id, carry.u.up)} box={48} /> : <ToolIcon id={g.bag[carry.i]?.id ?? ''} size={32} />}</div>}
    </GameFrame>
  );
}
