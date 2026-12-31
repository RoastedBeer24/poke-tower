// 포켓몬 오토배틀 (위수 협의 방식): the screen. Rules: game/games/auto (one game = game.ts; a fight = the shared battle, through
// arena.ts). The field and everything a fight shows is ../auto/Field.tsx (to be the shared battle's own scene later), the DOM
// pieces are ../auto/parts.tsx. A game is kept on this device after every step; TP is paid when it ends.
import { Rich, GIcon } from '../RichText';
import { useEffect, useMemo, useRef, useState } from 'react';
import { updateSlot } from '../../save';
import { getState, useApp } from '../../store';
import { music, nowPlaying, playCry } from '../../audio';
import { koItem, koSpecies } from '../../../game/dex';
import { eul, iga, ro } from '../../../game/battle/josa';
import { blockedWhy, startPlay } from '../../../game/games/common';
import {
  ARENA_STEP, autoPay, BAG, beginFight, BENCH, benchOf, isRoad, reachOf, typesOf, LEAK_CAP, bondOf, bondsOf, buy, buyItem, canStand, cardOf, cleanAuto, countsOf, DEX_ALL, equip, face, fieldCap, fieldOf, fightBlock, fightDone, fightResult, formOf, giveUp, handOver, HIDDEN_ROUND, hiddenNeed, duoFight, duoNext, syncDuo, DUO_KEY, type DuoState,
  itemOf, ITEM_PRICE, itemText, LEVELS, levelsOpen, lineOf, mapOf, newAuto, noteAuto, ODDS, openFight, PAY, payMult, place, planBlock, planCost, planOf, planText, priceOf, QUICK_PAY, QUICK_ROUNDS, reroll, REROLL, roundKind, ROUNDS, roundsOf, sell, setupOf, settle, stackSum, stepFight,
  stepsOf, takePick, toBench, toggleLock, toss, unequip, upgrade, usePlan, waveNow, type Auto, type Dir, type Live, type Note, type Unit, type Why,
} from '../../../game/games/auto';
import { autoLay, faceFor } from '../../../game/games/auto/bot';
import { autoRoom, hand, keepHand, payHand, sendBoard, sendReady, settleOldDuo } from '../../multi/auto';
import { mapH, mapW, MONS, SUBS } from '../../../game/games/front';
import { mini } from '../../miniFx';
import { howtoOpen, TypeBadge } from '../bits';
import { Kbd } from '../Kbd';
import { holdInput } from '../../inputGuard';
import { askYes } from '../../ask';
import { useHeld, useSideways, TurnCover } from './Landscape';
import { GameFrame, useMeta, useSeat, cornerResult, payRound } from './frame';
import { Field, type FieldHandle, type FieldView } from '../auto/Field';
import { BondChip, BondInfo, BondRow, Face, GRADE_COLOR, ItemChip, MonCard, MonPic, PlanBox, ROMAN, ToolIcon, UnitInfo, WaveList } from '../auto/parts';
import '../auto/auto.css';

const WHY: Record<Why, string> = { funds: '자금이 모자라요.', full: '자리가 없어요.', pick: '먼저 골라야 할 것이 있어요.', no: '그렇게는 할 수 없어요.', busy: '싸우는 중이에요.', cap: '필드가 가득 찼어요.', empty: '필드에 포켓몬이 없어요.', used: '이미 썼어요.', up: '이미 승급한 포켓몬이에요.', mate: '친구의 포켓몬이 서 있는 칸이에요.' };
const isWhy = (r: unknown): r is Why => typeof r === 'string' && r in WHY;
const KIND_KO = { pack: '무리', elite: '정예', boss: '우두머리' } as const;
const ARROW = ['▶', '▼', '◀', '▲'], STEP: [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1]];
type Carry = { kind: 'unit'; u: Unit } | { kind: 'item'; i: number } | { kind: 'cell'; x: number; y: number } | { kind: 'shop'; i: number } | { kind: 'held'; u: Unit; i: number };
const TURN_MSG = '바라볼 쪽으로 움직여 누르면 그쪽을 봐요. (그냥 두면 이대로)';
/** The way a pointer lies from a place, once it is far enough from it. */
const dirTo = (dx: number, dy: number): Dir => (Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3);
/** Why a round cost HP: who got through (by kind), who was still out there when the time ran out, who of ours fell. */
interface Lost { by: [string, number, number][]; late: number; lateCost: number; cost: number; downs: string[]; hp0: number }
const roundName = (r: number) => (r > ROUNDS ? '숨은 라운드' : `${r}라운드`);

/** 협동 (screens/AutoRoom.tsx): the room's state; this player's own game is `hand` (multi/auto.ts). `here` = the friend is connected. */
export interface DuoProps { st: DuoState; me: string; here: boolean }
export function AutoBattleGame({ onClose, onFriends, duo }: { onClose: () => void; onFriends?: () => void; duo?: DuoProps }) {
  const meta = useMeta();
  const key = useApp(s => `pt:auto:${s.account?.username ?? 'offline'}:${s.slot ?? 0}`);
  // a game the rules no longer read (the first 오토배틀's, or a broken one) is dropped
  const load = () => { if (duo) return null; try { const raw = localStorage.getItem(key), g = cleanAuto(JSON.parse(raw ?? 'null')); if (raw && !g) localStorage.removeItem(key); return g; } catch { try { localStorage.removeItem(key); } catch { /* blocked */ } return null; } };
  const [phase, setPhase] = useState<'menu' | 'play' | 'done'>(duo ? 'play' : 'menu'), [, redraw] = useState(0), [msg, setMsg] = useState(''), [speed, setSpeed] = useState(1), [dex, setDex] = useState(false);
  const [fighting, setFighting] = useState(false), [note, setNote] = useState<Note | null>(null), [paid, setPaid] = useState(0);
  const [quick, setQuick] = useState(false), [paused, setPaused] = useState(false), [lost, setLost] = useState<Lost | null>(null), [cur, setCur] = useState<[number, number] | null>(null), [peek, setPeek] = useState<string | null>(null), [hov, setHov] = useState<number | null>(null);
  const held = useHeld(); useSideways(!!duo); const [pane, setPane] = useState<'shop' | 'bond' | 'info'>('shop'); // on a phone only one of the three fits beside the field
  const [sel, setSel] = useState<number | null>(null), [selItem, setSelItem] = useState<number | null>(null), [bond, setBond] = useState<string | null>(null), [armed, setArmed] = useState(false), [carry, setCarry] = useState<Carry | null>(null);
  const kept = useMemo(load, [phase]); // eslint-disable-line react-hooks/exhaustive-deps
  const own1 = useRef<Auto | null>(null), G: { current: Auto | null } = duo ? hand : own1, dst = duo?.st, L = useRef<Live | null>(null), field = useRef<FieldHandle>(null), ghost = useRef<HTMLDivElement>(null);
  const view = useRef<FieldView>({ map: 'meadow', units: [], live: null, sel: null, speed: 1, drag: null });
  const drag = useRef<{ what: Carry; sx: number; sy: number; moved: boolean } | null>(null), cancelDrag = useRef<(() => void) | null>(null), dropAt = useRef(0), lastClick = useRef({ u: -1, t: 0 });
  /** 준비: what was done (for 「되돌리기」), the warning the start button has shown, and who got through in the fight going on */
  /** a Pokemon just set down by hand: until the next press its facing follows the pointer round it (`d` = the way it was given by itself) */
  const turn = useRef<{ u: Unit; d: Dir } | null>(null);
  const hist = useRef<string[]>([]), sure = useRef(0), leaks = useRef<{ sp: string; n: number }[]>([]);
  useEffect(() => setPane(fighting ? 'info' : 'shop'), [fighting]);
  useSeat('auto', fighting ? 0 : null); // only a fight in progress has no 닫기: everywhere else the game is kept as it stands
  useEffect(() => { if (phase !== 'play') return; const back = nowPlaying(); music(fighting ? 'battle_trainer' : 'menu'); return () => { if (back) music(back); }; }, [phase, fighting]);
  useEffect(() => { void mini.preload(); if (!duo) { const tp = settleOldDuo(getState().account?.username ?? ''); if (tp) setMsg(`끝을 보지 못한 협동 판의 ${tp.toLocaleString()} TP를 받았다.`); } }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const store = () => { if (duo) { keepHand(); sendBoard(); return; } try { const g = G.current; if (g && !g.over) localStorage.setItem(key, JSON.stringify(g)); else localStorage.removeItem(key); } catch { /* full or blocked: the game just isn't kept */ } };
  /** Leave the facing as it was given (a press round the Pokemon keeps the pointer's instead: `turnBy`). */
  const endTurn = () => { const t = turn.current; if (!t) return; turn.current = null; if (t.u.d !== t.d) { t.u.d = t.d; redraw(n => n + 1); } };
  const change = (m?: string) => { endTurn(); store(); sure.current = 0; if (m !== undefined) setMsg(m); redraw(n => n + 1); };
  const fail = (w: Why, m?: string) => { setMsg(m ?? WHY[w]); mini.sound('rock', 0.3); return false; };
  const clear = () => { endTurn(); setSel(null); setSelItem(null); setArmed(false); setBond(null); setCarry(null); setCur(null); setPeek(null); setHov(null); cancelDrag.current?.(); view.current.drag = null; drag.current = null; };

  // ---------------- a game: start, go on, end ----------------
  const pay = (g: Auto) => { const r = payRound('auto', autoPay(g), !!g.won && !g.quick); updateSlot(s => noteAuto(s.meta, g)); return r.paid; };
  const finish = () => { const g = G.current!; if (!duo) try { localStorage.removeItem(key); } catch { /* blocked */ } const p = duo ? payHand() : pay(g); if (p || !duo) cornerResult(p); setPaid(duo ? hand.paid : p); // (협동: the room's news may bring us here again)
    L.current = null; view.current.live = null; setFighting(false); clear(); setPhase('done'); };
  const start = async (level: number, short = quick) => {
    const why = blockedWhy(meta, 'auto'); if (why) return setMsg(why);
    if (kept) { if (!(await askYes(`하던 판(${roundName(kept.round)})을 끝내고 새로 시작할까요? 그 판은 지금까지 번 ${autoPay(kept).toLocaleString()} TP를 받고 끝나요.`))) return; giveUp(kept); pay(kept); }
    updateSlot(s => startPlay(s.meta, 'auto'));
    G.current = newAuto(level, Math.floor(Math.random() * 2 ** 31), short); L.current = null; hist.current = []; clear(); setNote(null); setSpeed(1); setMsg(''); setPhase('play'); store();
  };
  const openLive = () => { const g = G.current!; L.current = openFight(dst ? duoFight(dst) : setupOf(g)); fightOf.current = g.round; view.current.live = L.current; leaks.current = []; hist.current = []; clear(); setNote(null); setLost(null); setPaused(false); setFighting(true); };
  const resume = () => { const g = load(); if (!g) return; G.current = g; hist.current = []; clear(); setNote(null); setMsg(''); setPhase('play'); if (g.busy) openLive(); };
  const quit = async () => { const g = G.current; if (!g || fighting) return; if (await askYes(`이 판을 그만둘까요? 지금까지 번 ${autoPay(g).toLocaleString()} TP는 받아요.`)) { giveUp(g); setNote(null); finish(); } };
  /** What would be wasted if the fight started now. */
  const warnOf = (g: Auto) => { const free = Math.min(fieldCap(g) - fieldOf(g).length, benchOf(g).length); return [g.funds > 0 ? `${iga(`자금 ${g.funds}`)} 남았어요(전투가 시작되면 사라져요)` : '', free > 0 ? `필드에 ${free}자리가 비었어요` : ''].filter(Boolean); };
  const begin = () => {
    endTurn(); const g = G.current; if (!g || fighting || note || ready || g.over) return; const b = fightBlock(g);
    if (b) return void fail(b, b === 'empty' ? '필드에 포켓몬을 한 마리는 세워야 해요.' : undefined);
    const w = warnOf(g); if (w.length && performance.now() > sure.current) { sure.current = performance.now() + 6000; mini.sound('rock', 0.25); return void setMsg(`${w.join(', ')}. 그대로 시작하려면 한 번 더 눌러요.`); }
    if (dst) { if (dst.phase !== 'prep') return void setMsg('친구가 아직 앞 라운드를 보고 있어요. 준비를 계속하다가 조금 뒤에 눌러요.'); sure.current = 0; clear(); mini.sound('sign', 0.4); setMsg(''); return sendReady(true); }
    sure.current = 0; beginFight(g); store(); holdInput(300); mini.sound('sign', 0.6); setMsg(''); openLive();
  };
  const stepOnce = (f: Live, show: boolean) => { const ev = stepFight(f); for (const e of ev) if (e.k === 'leak') leaks.current.push({ sp: e.sp, n: e.n }); if (show) field.current?.feed(ev); };
  const skip = () => { const f = L.current; if (!f || !fighting) return; let n = 0; while (!fightDone(f) && n++ < 400000) stepOnce(f, false); };
  const ends = useRef(() => {});
  ends.current = () => {
    const g = G.current!, f = L.current!, res = fightResult(f), hp0 = g.hp, names = new Map(f.s.units.map(u => [u.key, koSpecies(formOf(u.id, u.up))])), after = dst?.after, n = after ? after.last! : settle(g, res); if (after) duoNext(g, after);
    const by = new Map<string, [number, number]>(); for (const l of leaks.current) { const q = by.get(l.sp) ?? [0, 0]; q[0]++; q[1] += l.n; by.set(l.sp, q); }
    const through = leaks.current.reduce((a, l) => a + l.n, 0);
    setLost({ by: [...by].map(([sp, q]) => [sp, q[0], q[1]]), late: res.leaks - leaks.current.length, lateCost: res.cost - through, cost: res.cost, downs: res.downs.map(k => names.get(k) ?? '').filter(Boolean), hp0 });
    holdInput(500); L.current = null; view.current.live = null; setFighting(false); setPaused(false); store(); mini.sound(n.clean ? 'coin' : n.lost ? 'lose' : 'find', 0.6);
    if (g.over) seen(); setNote(n); if (g.over) finish(); else redraw(x => x + 1);
  };
  const seen = () => { if (dst?.phase === 'fight') autoRoom.send({ t: 'ad-seen', m: dst.match, r: dst.team!.round }); };
  const ui = useRef({ speed, paused }); ui.current = { speed, paused };
  useEffect(() => {
    if (!fighting) return; let raf = 0, last = performance.now(), acc = 0, alive = true;
    const tick = (now: number) => {
      if (!alive) return; raf = requestAnimationFrame(tick); const f = L.current; if (!f) return;
      const dt = howtoOpen() || ui.current.paused ? 0 : Math.min(0.1, (now - last) / 1000); last = now; acc += dt * ui.current.speed * ARENA_STEP;
      let n = 0; while (acc >= 1 && n++ < 24 && !fightDone(f)) { acc -= 1; stepOnce(f, true); } if (acc > 2) acc = 0; view.current.frac = acc;
      if (fightDone(f)) { alive = false; ends.current(); }
    };
    raf = requestAnimationFrame(tick); const iv = window.setInterval(() => redraw(n => n + 1), 250);
    return () => { alive = false; cancelAnimationFrame(raf); clearInterval(iv); };
  }, [fighting]);

  // ---------------- 협동: what the room says ----------------
  const fightOf = useRef(0), ready = !!dst && dst.phase === 'prep' && !!dst.ready[duo!.me];
  useEffect(() => {
    const g = G.current; if (!dst || !g || phase !== 'play') return; if (hand.say) { setMsg(hand.say); hand.say = ''; }
    if (g.over) { L.current = null; view.current.live = null; return finish(); }
    if (fighting && g.round !== fightOf.current) { L.current = null; view.current.live = null; setFighting(false); setLost(null); setNote(g.last ?? null); setMsg('시간이 다 되어 다음 라운드의 준비로 넘어갔다.'); } // the room did not wait for this screen
    else if (!fighting && dst.phase === 'fight' && g.round === dst.team!.round) { holdInput(300); mini.sound('sign', 0.6); setMsg(''); openLive(); }
    else redraw(n => n + 1);
  }, [dst, phase]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!duo) return; const t = setInterval(() => redraw(n => n + 1), 500); return () => clearInterval(t); }, [!duo]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------------- what the player does in 준비 ----------------
  const idle = () => !!G.current && phase === 'play' && !fighting && !note && !ready && !G.current.over;
  /** One thing done in 준비. It is kept for 「되돌리기」 unless it showed something new (a draw was made: the shop rolled, a free choice came up). */
  const run = <T,>(fn: (g: Auto) => T): T => { endTurn(); const g = G.current!, was = JSON.stringify(g), rng = g.rng, r = fn(g); if (isWhy(r)) return r; if (g.rng !== rng) hist.current = []; else { hist.current.push(was); if (hist.current.length > 40) hist.current.shift(); } return r; };
  const undo = () => { endTurn(); if (!idle()) return; const s = hist.current.pop(), g = s ? cleanAuto(JSON.parse(s)) : null; if (!g) return void setMsg('되돌릴 것이 없어요. (가게를 새로 고치거나 무언가를 뽑은 뒤로는 되돌릴 수 없어요)'); G.current = g; if (dst) syncDuo(g, dst, duo!.me, -1); clear(); mini.sound('card', 0.4); change('방금 한 일을 되돌렸다.'); };
  const unitAt = (x: number, y: number) => G.current?.units.find(u => u.f && u.x === x && u.y === y);
  /** The friend's Pokemon as they stand on the field (numbers from DUO_KEY up). */
  const mates = (): Unit[] => (G.current?.duo?.mate ?? []).map(u => ({ u: u.key % DUO_KEY + DUO_KEY, id: u.id, up: u.up, n: 1, f: true, x: u.x, y: u.y, d: u.d, items: u.items }));
  const mateAt = (x: number, y: number) => mates().find(u => u.x === x && u.y === y);
  const ownN = (id: string) => G.current!.units.filter(u => u.id === id && !u.up).length;
  const whereText = (id: string) => { const w = SUBS[MONS[id]!.sub]!.where; return w === 'high' ? '이 포켓몬은 언덕(초록 칸)에만 설 수 있어요.' : w === 'ground' ? '이 포켓몬은 길 위에만 설 수 있어요.' : '그곳에는 설 수 없어요.'; };
  const promoted = (u: Unit) => { const sp = formOf(u.id, true); playCry(sp); mini.sound('shine'); if (u.f) field.current?.spark('shiny', u.x, u.y); change(`${iga(koSpecies(formOf(u.id, false)))} ${ro(koSpecies(sp))} 승급했다! 축하로 한 마리를 골라 데려가요.`); };
  /** Buy the shop's i-th Pokemon; `to` = straight onto a field cell or a bench place (dragged there). */
  const doBuy = (i: number, to?: { cell?: [number, number]; slot?: number }) => {
    const g = G.current!; if (!idle() || (!to && performance.now() < dropAt.current)) return; const id = g.shop[i]; if (!id) return; const n = g.promos, c = to?.cell;
    if (c) { if (!canStand(g.map, id, c[0], c[1])) return void fail('no', whereText(id)); if (mateAt(c[0], c[1])) return void fail('mate'); if (!unitAt(c[0], c[1]) && fieldOf(g).length >= fieldCap(g) && ownN(id) < 2) return void fail('cap', `필드에는 ${fieldCap(g)}마리까지 설 수 있어요. 벤치로 끌어다 놓아요.`); }
    const r = run(g => { const u = buy(g, i); if (isWhy(u)) return u; if (g.promos === n && !u.f) { if (c) place(g, u, c[0], c[1], faceFor(g, u.id, u.up, c[0], c[1])); else if (to?.slot !== undefined) toBench(g, u, to.slot); } return u; });
    if (isWhy(r)) return void fail(r, r === 'full' ? '벤치가 가득 찼어요. 누군가를 필드에 세우거나 팔아요.' : r === 'funds' ? `자금이 모자라요. (${priceOf(g, id)} 필요)` : undefined);
    mini.sound('coin', 0.4); setPeek(null); if (g.promos > n) promoted(r); else { if (r.f) { setSel(r.u); field.current?.spark('find', r.x, r.y); } change(`${eul(koSpecies(formOf(id, false)))} 데려왔다.${ownN(id) === 2 ? ' 한 마리만 더 모으면 승급!' : ''}`); if (r.f && c) startTurn(r); }
  };
  const doItem = () => { if (!idle()) return; const r = run(g => buyItem(g)); if (isWhy(r)) return void fail(r, r === 'full' ? `도구는 ${BAG}개까지 들고 있을 수 있어요.` : undefined); mini.sound('coin', 0.4); change(`${eul(koItem(r.id))} 샀다. 포켓몬에게 끌어다 주세요.`); };
  const doRoll = () => { if (!idle()) return; const r = run(g => reroll(g)); if (isWhy(r)) return void fail(r); mini.sound('card', 0.5); change(''); };
  const doUp = () => { const g = G.current!; if (!idle()) return; const r = run(g => upgrade(g)); if (isWhy(r)) return void fail(r, r === 'no' ? '가게가 이미 가장 높은 등급이에요.' : r === 'funds' ? `자금이 모자라요. (${g.upCost} 필요)` : undefined); mini.sound('shine', 0.5); change(`가게가 ${ROMAN[g.tier]}등급이 되었다. 더 좋은 포켓몬과 도구가 나와요.`); };
  const doLock = () => { const g = G.current!; if (!idle()) return; const all = g.shop.every((id, i) => !id || g.lock[i]); g.shop.forEach((id, i) => { if (id && !!g.lock[i] === all) toggleLock(g, i); }); change(all ? '잠금을 풀었다.' : '진열된 포켓몬을 잠갔다. 새로 고쳐도 남아요.'); };
  const doSell = async (u: Unit) => {
    if (!idle()) return; if (u.up && !(await askYes(`승급한 ${eul(koSpecies(formOf(u.id, u.up)))} 팔까요? 자금 1만 받아요.${u.items.length ? ' 지닌 도구는 돌려받아요.' : ''}`))) return;
    if (!idle() || !G.current!.units.includes(u)) return; const r = run(g => sell(g, u)); if (isWhy(r)) return void fail(r); setSel(null); setHov(null); mini.sound('coin', 0.3); change(`${eul(koSpecies(formOf(u.id, u.up)))} 돌려보냈다. 자금 +1 (잘못 팔았다면 Z로 되돌려요)`);
  };
  const doPlace = (u: Unit, x: number, y: number, d?: Dir, hand?: boolean) => {
    const g = G.current!; if (!idle()) return; if (u.f && u.x === x && u.y === y) return;
    const r = run(g => place(g, u, x, y, d ?? faceFor(g, u.id, u.up, x, y)));
    if (isWhy(r)) return void fail(r, r === 'no' ? whereText(u.id) : r === 'cap' ? `필드에는 ${fieldCap(g)}마리까지 설 수 있어요. 필드의 포켓몬 위에 놓으면 자리를 바꿔요.` : r === 'full' ? '벤치가 가득 차서 자리를 바꿀 수 없어요.' : undefined);
    mini.sound('pick', 0.3); setSel(u.u); change(''); if (hand && d === undefined) startTurn(u);
  };
  const doBench = (u: Unit, slot: number) => { if (!idle()) return; if (!u.f && (slot < 0 || u.x === slot)) return; const r = run(g => toBench(g, u, slot)); if (isWhy(r)) return void fail(r, r === 'full' ? '벤치가 가득 찼어요.' : r === 'no' ? '그 자리의 포켓몬은 여기에 설 수 없어서 자리를 바꿀 수 없어요.' : undefined); mini.sound('pick', 0.2); change(''); };
  const doEquip = (i: number, u: Unit) => { const g = G.current!; if (!idle()) return; const h = g.bag[i], n = g.promos; if (!h) return; const r = run(g => equip(g, i, u)); if (isWhy(r)) return void fail(r, r === 'full' ? '도구는 둘까지 지닐 수 있어요. 오른쪽에서 하나를 떼고 주세요.' : undefined); setSelItem(null); mini.sound('find', 0.4); if (g.promos > n) promoted(u); else change(`${koSpecies(formOf(u.id, u.up))}에게 ${eul(koItem(h.id))} 주었다.`); };
  const doUnequip = (u: Unit, i: number) => { if (!idle()) return; const r = run(g => unequip(g, u, i)); if (isWhy(r)) fail(r, `도구는 ${BAG}개까지 들고 있을 수 있어요.`); else change(''); };
  const doHand = (u: Unit, i: number, to: Unit) => { if (!idle() || u === to) return; const h = u.items[i], name = koSpecies(formOf(to.id, to.up)); if (!h) return; const r = run(g => handOver(g, u, i, to)); if (isWhy(r)) return void fail(r, r === 'full' ? `${iga(name)} 이미 도구를 둘 지니고 있어요.` : undefined); mini.sound('find', 0.4); change(`${name}에게 ${eul(koItem(h.id))} 넘겨주었다.`); };
  const doToss = async (u: Unit | null, i: number) => { const g = G.current!; if (!idle()) return; const h = (u ? u.items : g.bag)[i]; if (!h || !(await askYes(`${eul(koItem(h.id))} 버릴까요?`))) return; if (!idle() || (u ? u.items : G.current!.bag)[i] !== h) return; const r = run(g => toss(g, u, i)); if (isWhy(r)) return void fail(r); setSelItem(null); change(r ? `${eul(koItem(h.id))} 썼다: ${r}` : `${eul(koItem(h.id))} 버렸다.`); };
  const doPlan = (u?: Unit) => {
    const g = G.current!; if (!idle()) return; const p = planOf(g.plan);
    if (p.kind === 'drag' && !u) { const b = planBlock(g); if (b) return void fail(b); setArmed(a => !a); return; }
    const n = g.promos, r = run(g => usePlan(g, u)); setArmed(false); if (isWhy(r)) return void fail(r, r === 'full' ? '벤치가 가득 찼어요.' : r === 'empty' ? '데려올 포켓몬이 없어요.' : undefined);
    mini.sound('shine', 0.6); if (g.promos > n && r[0]) promoted(r[0]); else change(`작전 「${p.name}」: ${r.map(x => koSpecies(formOf(x.id, x.up))).join(', ') || '완료'}`);
  };
  const doPick = (i: number) => { const g = G.current!; if (phase !== 'play' || fighting || note) return; const p = g.picks[0]; if (!p) return; if (dst && p.kind === 'plan') autoRoom.send({ t: 'ad-plan', m: dst.match, id: p.opts[i] }); const n = g.promos, id = p.opts[i]!, r = takePick(g, i); if (isWhy(r)) return void fail(r, r === 'full' ? '벤치가 가득 찼어요. 자리를 비운 뒤에 골라요.' : undefined); hist.current = []; mini.sound('find', 0.6); holdInput(250); if (typeof r === 'object' && g.promos > n) promoted(r); else change(p.kind === 'plan' ? `${ro(`작전 「${planOf(id).name}」`)} 시작! ${matchMedia('(pointer: coarse)').matches ? '가게의 포켓몬을 누르면 벤치로 와요. 벤치에서 필드로 끌거나, 두 번 눌러 세워 보세요.' : '가게의 포켓몬을 필드로 끌어다 놓아 보세요.'}` : p.kind === 'card' ? `사건 카드: ${cardOf(id).name}` : `${eul(koSpecies(formOf(id, false)))} 데려왔다.`); };
  const doAuto = () => { const g = G.current!; if (!idle() || g.picks.length) return; if (!g.units.length) return void fail('empty', '세울 포켓몬이 없어요. 가게에서 먼저 데려와요.'); run(g => { autoLay(g); return true; }); mini.sound('pick', 0.4); setCur(null); change('알아서 세웠다. 마음에 안 들면 끌어서 옮기거나 Z로 되돌려요.'); };
  const doFace = (u: Unit, d: Dir) => { endTurn(); if (!idle() || u.d === d) return; run(g => { face(g, u, d); return true; }); change(); };
  /** The free cell where a Pokemon would do most: the most road in reach, on the road itself for those who block, near the others. */
  const bestCell = (u: Unit): [number, number] | null => {
    const g = G.current!, m = mapOf(g.map); let best: [number, number] | null = null, top = -1;
    for (let y = 0; y < mapH(m); y++) for (let x = 0; x < mapW(m); x++) { if (!canStand(g.map, u.id, x, y) || unitAt(x, y) || mateAt(x, y)) continue; const s = reachOf(g.map, u.id, u.up, x, y, faceFor(g, u.id, u.up, x, y)).filter(c => isRoad(g.map, c[0], c[1])).length + (isRoad(g.map, x, y) ? 0.5 : 0) + fieldOf(g).filter(a => Math.abs(a.x - x) + Math.abs(a.y - y) <= 2).length * 0.3; if (s > top) { top = s; best = [x, y]; } }
    return best;
  };
  const doBest = (u: Unit) => { const c = bestCell(u); if (!c) return void fail('no', '설 수 있는 빈 칸이 없어요.'); doPlace(u, c[0], c[1]); };

  // ---------------- pointer: click to choose, drag to move ----------------
  const startTurn = (u: Unit) => { if (!G.current!.picks.length) { turn.current = { u, d: u.d }; setMsg(m => (m ? m + ' ' : '') + TURN_MSG); } };
  /** Turn mode: the pointer round the Pokemon just set down. 'off' = gone from it, 'near' = still on it, else the way it points (shown at once). */
  const turnTo = (px: number, py: number): 'off' | 'near' | Dir => {
    const t = turn.current, c = document.querySelector('.au-field canvas')?.getBoundingClientRect(), g = G.current; if (!t || !c || !g) return 'off'; const cw = c.width / mapW(mapOf(g.map)), dx = (px - c.left) / cw - t.u.x - 0.5, dy = (py - c.top) / cw - t.u.y - 0.5, far = Math.hypot(dx, dy);
    const r = far > 2.2 ? 'off' : far < 0.5 ? 'near' : dirTo(dx, dy), d = typeof r === 'number' ? r : t.d; if (t.u.d !== d) { t.u.d = d; redraw(n => n + 1); } return r;
  };
  /** A press while turning: beside the Pokemon it settles the facing (a finger may slide on until it lets go); on somebody else, or away from it, it is an ordinary press. True = taken. */
  const turnBy = (e: React.PointerEvent, cell: [number, number] | null) => {
    const t = turn.current; if (!t || e.button > 0) return false; const at = cell && unitAt(cell[0], cell[1]); if (at || typeof turnTo(e.clientX, e.clientY) !== 'number') { endTurn(); return false; }
    e.preventDefault(); const move = (ev: PointerEvent) => { turnTo(ev.clientX, ev.clientY); }, off = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); cancelDrag.current = null; };
    const up = () => { off(); const q = turn.current; if (!q) return; q.d = q.u.d; mini.sound('pick', 0.2); change(''); };
    cancelDrag.current = () => { off(); endTurn(); }; window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up); return true;
  };
  useEffect(() => { const m = (e: PointerEvent) => { if (turn.current && !cancelDrag.current && e.pointerType !== 'touch' && turnTo(e.clientX, e.clientY) === 'off') { endTurn(); setMsg(m => m.replace(TURN_MSG, '').trim()); } }; window.addEventListener('pointermove', m); return () => window.removeEventListener('pointermove', m); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const clickUnit = (u: Unit) => {
    if (armed) return doPlan(u); if (selItem !== null) return doEquip(selItem, u);
    const now = performance.now(), twice = lastClick.current.u === u.u && now - lastClick.current.t < 450; lastClick.current = { u: twice ? -1 : u.u, t: now };
    if (twice) { if (u.f) { doBench(u, -1); setSel(null); } else doBest(u); return; } // pressed twice: off to the bench / onto the best free cell
    setBond(null); setCur(null); setSel(s => (s === u.u ? null : u.u));
  };
  const drop = (c: Carry, px: number, py: number) => {
    const g = G.current!, cell = field.current?.cellFrom(px, py) ?? null, zone = (document.elementFromPoint(px, py) as HTMLElement | null)?.closest('[data-drop]')?.getAttribute('data-drop') ?? '';
    const slot = zone.startsWith('bench:') ? +zone.slice(6) : -1, there = cell ? unitAt(cell[0], cell[1]) : slot >= 0 ? g.units.find(u => !u.f && u.x === slot) : undefined;
    if (c.kind === 'unit') { if (cell) doPlace(c.u, cell[0], cell[1], undefined, true); else if (slot >= 0) doBench(c.u, slot); else if (zone === 'sell') void doSell(c.u); }
    else if (c.kind === 'item') { if (there) doEquip(c.i, there); else if (zone === 'sell') void doToss(null, c.i); }
    else if (c.kind === 'held') { if (there) doHand(c.u, c.i, there); else if (zone === 'bag') doUnequip(c.u, c.i); else if (zone === 'sell') void doToss(c.u, c.i); }
    else if (c.kind === 'shop') { if (cell) doBuy(c.i, { cell }); else if (slot >= 0) doBuy(c.i, { slot }); }
  };
  const grab = (e: React.PointerEvent, what: Carry) => {
    if (!idle() || e.button > 0 || (what.kind === 'shop' && e.pointerType === 'touch' && held === 'no')) return; e.preventDefault(); endTurn(); cancelDrag.current?.(); dropAt.current = 0; drag.current = { what, sx: e.clientX, sy: e.clientY, moved: false };
    const move = (ev: PointerEvent) => {
      const d = drag.current, g = G.current; if (!d || !g) return;
      if (d.what.kind === 'cell') { // a cell pressed for the chosen Pokemon: slide away from it = the way it will face
        const u = g.units.find(q => q.u === st.current.sel), dx = ev.clientX - d.sx, dy = ev.clientY - d.sy; if (!u || !canStand(g.map, u.id, d.what.x, d.what.y)) return;
        view.current.drag = Math.hypot(dx, dy) < 14 ? null : { id: u.id, up: u.up, x: ev.clientX, y: ev.clientY, cell: [d.what.x, d.what.y], d: dirTo(dx, dy), u: u.u }; return;
      }
      if (!d.moved) { if (Math.hypot(ev.clientX - d.sx, ev.clientY - d.sy) < 7) return; d.moved = true; setCarry(d.what); setCur(null); setPeek(null); setHov(null); if (d.what.kind === 'unit') setSel(d.what.u.u); }
      if (ghost.current) ghost.current.style.transform = `translate(${ev.clientX}px, ${ev.clientY}px)`;
      const w = d.what, id = w.kind === 'unit' ? w.u.id : w.kind === 'shop' ? g.shop[w.i] : null;
      if (id) { const up = w.kind === 'unit' && w.u.up, cell = field.current?.cellFrom(ev.clientX, ev.clientY) ?? null; view.current.drag = { id, up, x: ev.clientX, y: ev.clientY, cell, d: cell ? faceFor(g, id, up, cell[0], cell[1]) : 2, ...(w.kind === 'unit' ? { u: w.u.u } : {}) }; }
    };
    const off = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); cancelDrag.current = null; drag.current = null; view.current.drag = null; setCarry(null); };
    const up = (ev: PointerEvent) => {
      const d = drag.current, slid = d?.what.kind === 'cell' ? view.current.drag?.d : undefined; off(); if (!d || ev.type === 'pointercancel') return;
      if (d.moved) { dropAt.current = performance.now() + 120; return drop(d.what, ev.clientX, ev.clientY); }
      const w = d.what, g = G.current!;
      if (w.kind === 'unit') clickUnit(w.u);
      else if (w.kind === 'item') { setSel(null); setSelItem(s => (s === w.i ? null : w.i)); setMsg(`${koItem(g.bag[w.i]!.id)}: ${itemText(g.bag[w.i]!)} (포켓몬을 눌러 주거나 끌어다 놓아요)`); }
      else if (w.kind === 'held') return;
      else if (w.kind === 'cell') { const u = g.units.find(q => q.u === sel); if (u && !armed && selItem === null) { doPlace(u, w.x, w.y, slid, true); setCur(null); } else { setSel(null); setSelItem(null); setArmed(false); setCur(null); } }
    };
    cancelDrag.current = () => { const moved = !!drag.current?.moved; off(); if (moved) { dropAt.current = Infinity; setMsg('집었던 것을 제자리에 두었다.'); } }; // let go of where it was: the click that follows the release buys nothing
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  };
  const fieldDown = (e: React.PointerEvent, cell: [number, number] | null) => {
    if (!cell) return; const u = unitAt(cell[0], cell[1]);
    const m = mateAt(cell[0], cell[1]); if (m && !drag.current && !armed && selItem === null && (fighting || sel === null || sel >= DUO_KEY || ready)) { endTurn(); setBond(null); setSel(s => (s === m.u ? null : m.u)); return; } // the friend's: only to look
    if (fighting) { setBond(null); setSel(s => (u && s !== u.u ? u.u : null)); return; } // in a fight: only to look
    if (turnBy(e, cell)) return;
    grab(e, u ? { kind: 'unit', u } : { kind: 'cell', x: cell[0], y: cell[1] });
  };
  /** Esc / right click: put back what is held, then leave 「옮기기」, then let go of what is chosen. False = nothing to cancel (the window's own Esc goes on). */
  const cancel = () => { if (turn.current) { if (cancelDrag.current) cancelDrag.current(); else endTurn(); setMsg(''); return true; } if (cancelDrag.current && drag.current?.moved) { cancelDrag.current(); return true; } if (cur) { setCur(null); return true; } if (armed || selItem !== null || sel !== null || bond) { setArmed(false); setSelItem(null); setSel(null); setBond(null); return true; } return false; };
  /** The keyboard's way through one's Pokemon: the field (row by row), then the bench. */
  const cycle = (dir: number) => { const g = G.current!, l = [...fieldOf(g).sort((a, b) => a.y - b.y || a.x - b.x), ...benchOf(g).sort((a, b) => a.x - b.x)]; if (!l.length) return; const i = l.findIndex(u => u.u === st.current.sel), u = l[(i < 0 ? (dir > 0 ? 0 : l.length - 1) : i + dir + l.length) % l.length]!; setBond(null); setCur(null); setSelItem(null); st.current.sel = u.u; setSel(u.u); };
  /** Enter: start 「옮기기」 for the chosen Pokemon (a cell is offered), or set it down on the cell chosen. */
  const enter = () => { const g = G.current!, u = g.units.find(q => q.u === sel); if (!u || !idle()) return false; if (armed) { doPlan(u); return true; } if (cur) { doPlace(u, cur[0], cur[1]); setCur(null); return true; } const c: [number, number] | null = u.f ? [u.x, u.y] : bestCell(u); if (!c) return fail('no', '설 수 있는 빈 칸이 없어요.'), true; setCur(c); setMsg('방향키로 칸을 고르고 Enter로 세워요. Esc = 그만두기'); return true; };
  const moveCur = (dx: number, dy: number) => { const g = G.current!, m = mapOf(g.map); setCur(c => (c ? [Math.max(0, Math.min(mapW(m) - 1, c[0] + dx)), Math.max(0, Math.min(mapH(m) - 1, c[1] + dy))] : c)); };
  const giveTool = () => { const g = G.current!, u = g.units.find(q => q.u === sel); if (!u) return void setMsg('도구를 줄 포켓몬을 먼저 골라요. (Tab)'); if (!g.bag.length) return void setMsg('가진 도구가 없어요.'); doEquip(selItem ?? 0, u); };

  // ---------------- keys ----------------
  const next = () => { if (note && !G.current?.over) { seen(); setNote(null); setLost(null); holdInput(200); } };
  const acts = useRef({ begin, doRoll, doUp, doLock, doAuto, doSell, doFace, doBench, undo, cancel, cycle, enter, moveCur, giveTool, skip, next });
  acts.current = { begin, doRoll, doUp, doLock, doAuto, doSell, doFace, doBench, undo, cancel, cycle, enter, moveCur, giveTool, skip, next };
  const st = useRef({ sel, note, fighting, phase, cur }); st.current = { sel, note, fighting, phase, cur };
  useEffect(() => {
    if (phase !== 'play') return;
    const kd = (e: KeyboardEvent) => {
      if (howtoOpen() || e.metaKey || e.altKey || (e.target as HTMLElement | null)?.closest?.('input, textarea')) return;
      const g = G.current, a = acts.current, s = st.current, k = e.code; if (!g) return; let did = true;
      const prep = !s.fighting && !s.note && !g.picks.length, u = g.units.find(q => q.u === s.sel);
      if (e.repeat) { if (prep && s.cur && k.startsWith('Arrow')) { e.preventDefault(); e.stopPropagation(); } return; }
      if (e.ctrlKey) { if (k !== 'KeyZ' || !prep) return; a.undo(); }
      else if (k === 'Escape') did = a.cancel();
      else if (k === 'KeyV') setSpeed(v => (v >= 4 ? 1 : v * 2));
      else if (s.fighting) { if (k === 'Space' || k === 'KeyP') setPaused(p => !p && !duo); else if (k === 'KeyN') a.skip(); else did = false; }
      else if (s.note) { if (k === 'Space' || k === 'Enter' || k === 'NumpadEnter') a.next(); else did = false; }
      else if (g.picks.length) did = false;
      else if (k === 'Tab') a.cycle(e.shiftKey ? -1 : 1);
      else if (k === 'Enter' || k === 'NumpadEnter') did = a.enter();
      else if (k === 'Space') a.begin(); else if (k === 'KeyR') a.doRoll(); else if (k === 'KeyF') a.doUp(); else if (k === 'KeyL') a.doLock(); else if (k === 'KeyG') a.doAuto(); else if (k === 'KeyZ') a.undo(); else if (k === 'KeyT') a.giveTool();
      else if (k === 'KeyE') { if (u) void a.doSell(u); else did = false; }
      else if (k === 'KeyB') { if (u?.f) a.doBench(u, -1); else did = false; }
      else if (k === 'KeyQ') { if (u?.f) a.doFace(u, ((u.d + 1) % 4) as Dir); else did = false; }
      else if (k.startsWith('Arrow')) { const d = ({ ArrowRight: 0, ArrowDown: 1, ArrowLeft: 2, ArrowUp: 3 } as Record<string, Dir>)[k]!; if (s.cur) a.moveCur(STEP[d]![0], STEP[d]![1]); else if (u?.f) a.doFace(u, d); else did = false; }
      else did = false;
      if (did) { e.preventDefault(); e.stopPropagation(); }
    };
    window.addEventListener('keydown', kd, true); return () => window.removeEventListener('keydown', kd, true);
  }, [phase]);
  useEffect(() => () => cancelDrag.current?.(), []);
  useEffect(() => {
    (window as unknown as { __ptAuto?: unknown }).__ptAuto = /[?&]e2e/.test(location.search) ? { get g() { return G.current; }, get live() { return L.current; }, start: (lv: number, seed: number, short?: boolean) => { G.current = newAuto(lv, seed, short); L.current = null; hist.current = []; clear(); setNote(null); setPhase('play'); store(); }, pick: doPick, buy: doBuy, lay: doAuto, begin: () => { sure.current = Infinity; begin(); }, speed: setSpeed, skip, undo, next, place: (u: number, x: number, y: number) => doPlace(G.current!.units.find(q => q.u === u)!, x, y), sel: setSel, redraw: () => redraw(n => n + 1), can: (id: string, x: number, y: number) => canStand(G.current!.map, id, x, y), cellAt: (x: number, y: number) => { const c = document.querySelector('.au-field canvas')!.getBoundingClientRect(), m = mapOf(G.current!.map); return [c.left + ((x + 0.5) / mapW(m)) * c.width, c.top + ((y + 0.5) / mapH(m)) * c.height]; } } : undefined;
  });

  // ---------------- the screen ----------------
  const g = G.current, sv = meta.auto ?? {}, qv = sv.quick ?? {}, rec = quick ? qv : sv, open = levelsOpen(meta);
  if (g) { view.current.map = g.map; view.current.units = g.duo ? [...g.units, ...mates()] : g.units; view.current.mate = duo ? k => (view.current.live ? (k >= DUO_KEY) !== (hand.current?.duo?.me === 1) : k >= DUO_KEY) : undefined; } view.current.sel = sel; view.current.speed = paused ? 0 : speed; view.current.live = L.current; view.current.cur = cur; view.current.peek = carry ? null : peek; view.current.faceAt = (id, up, x, y) => (G.current ? faceFor(G.current, id, up, x, y) : 2);
  const menu = (
    <div className="col" style={{ gap: 10 }}>
      <span>판마다 뽑히는 타입의 포켓몬을 가게에서 사서 길목에 세우고, 몰려오는 적을 {quick ? '여섯' : '열두'} 라운드 동안 막아 내는 게임이에요. 같은 포켓몬 셋을 모으면 승급하고, 같은 타입·포지션을 모으면 <b>유대</b>가 깨어나요. 싸움은 알아서 벌어져요.</span>
      {onFriends && <button className="btn" onClick={onFriends}>친구와 함께 (2인 협동)</button>}
      {kept && <button className="btn primary" onClick={resume}>하던 {kept.quick ? '빠른 ' : ''}판 이어 하기 (난이도 {kept.level} · {roundName(kept.round)} · HP {kept.hp || '-'})</button>}
      <div className="row wrap" role="tablist" style={{ gap: 6 }}>{[false, true].map(q => <button key={String(q)} role="tab" aria-selected={quick === q} className={'btn' + (quick === q ? ' primary' : '')} onClick={() => setQuick(q)}><b>{q ? '빠른 판' : '보통 판'}</b>&nbsp;{q ? `${QUICK_ROUNDS}라운드 · 5~10분` : `${ROUNDS}라운드 · 10~20분`}</button>)}</div>
      {quick && <span>시간이 없을 때 하는 짧은 판이에요. 자금을 넉넉히 받고, 가게가 빨리 오르고, 축적이 두 배로 쌓이는 대신 적도 빨리 강해져요. 3 · 5라운드에 정예가, 마지막 6라운드에 가장 큰 우두머리가 나와요. 기록은 따로 남고, 난이도는 보통 판을 깨야 열려요.</span>}
      <div className="au-levels" data-numkeys>{Array.from({ length: LEVELS }, (_, i) => i + 1).map(lv => <button key={lv} className="btn" disabled={lv > open} onClick={() => start(lv)}><b>난이도 {lv}</b><span className="muted">{lv > open ? '보통 판의 앞 난이도를 깨면 열려요' : `TP ×${payMult(lv)}${rec.clears?.[lv] ? ` · ${rec.clears[lv]}번 클리어` : rec.best?.[lv] ? ` · 최고 ${rec.best[lv]}라운드` : ''}`}</span></button>)}</div>
      <span className="muted" style={{ fontSize: 12 }}>{quick ? <>라운드를 넘길 때마다 {QUICK_PAY.round} TP, 한 마리도 놓치지 않으면 +{QUICK_PAY.clean}, 정예 라운드 +{QUICK_PAY.elite}, 우두머리 +{QUICK_PAY.boss}, 끝까지 막으면 남은 HP 1마다 +{QUICK_PAY.hp}. 난이도가 오를수록 전부 늘어요.</> : <>라운드를 넘길 때마다 {PAY.round} TP, 한 마리도 놓치지 않으면 +{PAY.clean}, 정예 라운드 +{PAY.elite}, 6라운드 우두머리 +{PAY.boss6}, 12라운드 우두머리 +{PAY.boss12}, 숨은 라운드 +{PAY.hidden}, 끝까지 막으면 남은 HP 1마다 +{PAY.hp}. 난이도가 오를수록 전부 늘어요.</>}</span>
      <div className="row wrap" style={{ gap: 6 }}><span className="chip">{quick ? '빠른 판' : '플레이'} {rec.plays ?? 0}판</span>{quick ? <span className="chip">클리어 {Object.values(qv.clears ?? {}).reduce((a, b) => a + b, 0)}번</span> : <><span className="chip">가장 높이 깬 난이도 {sv.top ?? 0}</span><span className="chip">숨은 라운드 {sv.hidden ?? 0}번</span></>}<button className="btn small" onClick={() => setDex(d => !d)}>유대 도감 {(sv.dex ?? []).filter(x => DEX_ALL.includes(x)).length}/{DEX_ALL.length}</button></div>
      {dex && <div className="au-dex">{[...new Set(DEX_ALL.map(x => x.split(':')[0]!))].map(id => <div key={id} className="au-dexrow"><BondChip id={id} />{stepsOf(id).map((_, i) => { const got = (sv.dex ?? []).includes(`${id}:${i + 1}`); return <span key={i} className={got ? 'on' : 'off'} title={got ? bondOf(id).text[i] : '아직 깨운 적 없음'}>{i + 1}단계 {got ? '✓' : '?'}</span>; })}</div>)}</div>}
      {msg && <b>{msg}</b>}
    </div>
  );
  const frame = (x: React.ReactNode) => (duo && held !== 'no' ? <div className="overlay"><div className="modal box land-win">{held === 'tall' && <TurnCover name="포켓몬 오토배틀 · 협동" />}<div className="col game-win wide" style={{ gap: 8, alignItems: 'stretch' }}>{x}</div></div></div> : duo ? <div className="box col game-win wide au-duo" style={{ gap: 8, alignItems: 'stretch' }}>{x}</div> : <GameFrame id="auto" onClose={onClose} wide land quit={{ text: '전투 중에 나갈까요?\n이 판은 그대로 남아요. 다시 열면 이번 전투를 처음부터 다시 해요.', on: onClose }}>{x}</GameFrame>);
  if (duo && !g) return null; if (!g || phase === 'menu') return frame(menu);

  const pick = !fighting && !note && !g.over ? g.picks[0] : undefined, counts = countsOf(g), on = bondsOf(g), wave = waveNow(g), W = mapW(mapOf(g.map)), H = mapH(mapOf(g.map));
  const mt = duo ? mates() : [], su = [...g.units, ...mt].find(u => u.u === sel), ours = !!su && su.u < DUO_KEY, prep = !fighting && !note && !g.over && !pick && !ready, live = L.current, cap = fieldCap(g), nField = fieldOf(g).length;
  const bondRows = Object.keys(counts).filter(id => counts[id]! > 0).sort((a, b) => (on[b] ? 1 : 0) - (on[a] ? 1 : 0) || counts[b]! / stepsOf(b, g.at)[0]! - counts[a]! / stepsOf(a, g.at)[0]! || a.localeCompare(b));
  const own = ownN, hu = carry ? undefined : [...g.units, ...mt].find(u => u.u === hov), pu: Unit | undefined = !carry && peek ? { u: -1, id: peek, up: false, n: 1, f: false, x: 99, y: 0, d: 2, items: [] } : undefined, shown = pu ?? hu ?? su;
  const warn = prep ? warnOf(g) : [], canUndo = prep && hist.current.length > 0;
  /** A kind in the shop that would add to a 유대 already begun on the field (and is not out there yet). */
  const fits = (id: string) => !g.units.some(u => u.id === id) && [...typesOf(id), lineOf(id).pos as string].some(b => (counts[b] ?? 0) > 0);

  const timeLeft = dst && dst.until ? Math.max(0, Math.ceil((dst.until - autoRoom.now()) / 1000)) : null, mate = dst?.order.find(p => p !== duo!.me) ?? '', mateName = dst?.names[mate] ?? mate, mateGone = !!dst?.gone.includes(mate);
  const mateDoes = !dst ? '' : mateGone ? '나감' : !duo!.here ? '연결 끊김' : dst.phase === 'plan' ? (dst.plans[mate] ? '작전 고름' : '작전 고르는 중') : dst.phase === 'prep' ? (dst.ready[mate] ? '준비 완료' : '준비 중') : dst.phase === 'fight' ? (dst.seen[mate] ? '다음 라운드 준비 중' : '전투 보는 중') : '함께 있음';
  // the 작전 is still to be chosen: the whole board is that choice
  if (pick?.kind === 'plan') return frame(
      <div className="col" style={{ gap: 8 }}>
        <div className="spread wrap" style={{ gap: 8 }}><b>{g.quick ? '빠른 판 · ' : ''}난이도 {g.level} · 작전을 하나 골라요{timeLeft !== null ? ` (${timeLeft}초)` : ''}</b><span className="row wrap" style={{ gap: 4 }}><span className="muted">이번 판의 타입</span>{g.types.map(t => <TypeBadge key={t} type={t} />)}<span className="muted"> · 길: {mapOf(g.map).ko} · 우두머리: {(g.quick ? [g.foes.bosses[1]] : g.foes.bosses).map(b => koSpecies(b)).join(' → ')}</span></span></div>
        <div className="au-plans" data-numkeys>{pick.opts.map((id, i) => { const p = planOf(id); return <button key={id} className="au-plancard" data-num onClick={() => doPick(i)}><span className="row" style={{ gap: 6 }}><Face who={p.face} /><span className="col" style={{ gap: 0, alignItems: 'flex-start' }}><b>{p.name}</b><span className="muted">{p.who} · HP {p.hp}</span></span></span><span><Rich t={planText(id, g.quick)} g="ab" lines /></span></button>; })}</div>
        <span className="muted" style={{ fontSize: 12 }}>작전은 한 판 내내 따라다니는 규칙이에요. HP가 많은 작전일수록 고유 규칙이 수수해요.{duo ? ' 협동에서는 작전이 저마다의 포켓몬에게만 통하고, 둘의 HP를 평균 내어 함께 써요.' : ''}</span>
      </div>
  );

  const stat = live ? { left: Math.max(0, Math.ceil(live.s.wave.limit - live.b.t)), foes: live.b.foes.filter(f => f.hp > 0).length + (live.b.spawns.length - live.b.si), lost: live.res.cost, boss: live.b.foes.find(f => f.d.tier === 3 && f.hp > 0) ?? null } : null;
  return frame(<>
      <div className="au-top">
        <span className="chip"><b>{roundName(g.round)}{g.round <= roundsOf(g) ? `/${roundsOf(g)}` : ''}</b> · {KIND_KO[roundKind(g.round, g.quick)]}</span>
        <span className={'chip au-big au-hp' + (g.hp <= g.hpMax * 0.3 ? ' low' : '')} title="적이 지키는 곳까지 들어오면 깎여요. 0이 되면 끝나요."><GIcon id="res_life" size={18} /> <b>HP {g.hp}</b>/{g.hpMax}<i style={{ width: `${(g.hp / Math.max(1, g.hpMax)) * 100}%` }} /></span>
        <span className={'chip au-big' + (prep && g.funds > 0 ? ' au-left' : '')} title="전투가 시작되면 남은 자금은 사라져요."><GIcon id="res_fund" size={18} /> <b>자금 {g.funds}</b>{g.next ? ` (다음 +${g.next})` : ''}{g.free ? ` · 공짜 새로 고침 ${g.free}` : ''}</span>
        <span className={'chip' + (prep && nField < cap && benchOf(g).length > 0 ? ' au-left' : '')}>필드 <b>{nField}</b>/{cap}</span>
        <span className="chip au-minor">{g.quick ? '빠른 판 · ' : ''}난이도 {g.level} · {g.tp.toLocaleString()} TP</span>
        {duo && <span className={'chip' + (dst!.phase === 'prep' && dst!.ready[mate] ? ' primary' : '')} title={mateGone ? '친구가 나가서 혼자 계속해요. 적이 줄고, 필드에 세울 수 있는 수가 늘어요. 친구가 돌아오면 다시 함께해요.' : undefined}><i className="au-mate" />{mateName}: {mateDoes}</span>}
        {!g.quick && <span className="chip au-minor" title={`타입 유대 둘이 깨어 있고 축적 합이 ${hiddenNeed(g)} 이상, HP 2 이상이면 12라운드 뒤에 숨은 라운드가 열려요.`}>축적 {Math.round(stackSum(g))}/{hiddenNeed(g)}</span>}
        <span style={{ flex: 1 }} />
        {stat?.boss && <span className="au-boss"><i style={{ width: `${Math.max(0, Math.min(100, (100 * stat.boss.hp) / stat.boss.max))}%` }} /><b>{koSpecies(stat.boss.d.sp)} {Math.ceil((100 * stat.boss.hp) / stat.boss.max)}%</b></span>}
        {stat && <span className="chip warn">남은 시간 {stat.left}초 · 남은 적 {stat.foes}{stat.lost ? ` · HP -${stat.lost}` : ''}</span>}
        {duo && !fighting && timeLeft !== null && dst!.phase !== 'fight' && <span className={'chip' + (timeLeft <= 20 ? ' warn' : '')}>{ready ? '친구를 기다리는 중' : '준비'} {timeLeft}초</span>}
        {fighting && !duo && <button className={'btn small' + (paused ? ' primary' : '')} onClick={() => setPaused(p => !p)}><Kbd k="Space" />{paused ? '이어 하기' : '멈춤'}</button>}
        <button className="btn small" onClick={() => setSpeed(v => (v >= 4 ? 1 : v * 2))}><Kbd k="V" />{speed}배속</button>
        {fighting && <button className="btn small" onClick={skip} title="이 전투를 끝까지 한 번에 돌려 결과만 봐요"><Kbd k="N" />결과만 보기</button>}
        {!duo && !fighting && phase === 'play' && <button className="btn small" onClick={quit}>그만두기</button>}
      </div>
      <div className={'au-wrap p-' + pane + (carry && carry.kind !== 'shop' && carry.kind !== 'cell' ? ' selling' : '')}>
        <div className="au-tabs" role="tablist">{([['shop', '가게'], ['bond', `유대 ${bondRows.filter(id => on[id]).length || ''}`], ['info', bond || shown ? '고른 것' : '이번 라운드']] as const).map(([id, ko]) => <button key={id} role="tab" aria-selected={pane === id} className={'btn small' + (pane === id ? ' primary' : '')} onClick={() => setPane(id)}>{ko}</button>)}</div>
        <div className="au-side left">
          <div className="row wrap" style={{ gap: 3 }}>{g.types.map(t => <span key={t} className={counts[t] ? '' : 'au-dim'}><TypeBadge type={t} /></span>)}</div>
          <b>유대</b>
          {bondRows.length === 0 && <span className="muted">같은 타입 {g.at[g.types[0]!]?.[0] ?? 2}마리, 같은 포지션 2마리를 필드에 세우면 깨어나요.</span>}
          {bondRows.map(id => <BondRow key={id} id={id} n={counts[id]!} stack={g.stacks[id] ?? 0} at={g.at} on={bond === id} onClick={() => { setSel(null); setBond(b => (b === id ? null : id)); if (held !== 'no') setPane('info'); }} />)}
          {g.rules.length > 0 && <><b><GIcon id="cat_card" size={16} /> 이번 판의 규칙</b>{g.rules.map(r => <span key={r} title={cardOf(r).text}><b>{cardOf(r).name}</b> <span className="muted"><Rich t={cardOf(r).text} g="ab" lines /></span></span>)}</>}
        </div>
        <div className="col au-mid" style={{ gap: 6, minWidth: 0 }}>
          <Field ref={field} view={view} onDown={fieldDown} onHover={c => { const u = c && !drag.current?.moved ? unitAt(c[0], c[1]) ?? mateAt(c[0], c[1]) : undefined; setHov(u ? u.u : null); }}>
            {prep && ours && su?.f && !carry && !cur && STEP.map(([dx, dy], d) => <button key={d} className={'au-face' + (su.d === d ? ' on' : '')} style={{ left: `${((su.x + 0.5 + dx * 0.78) / W) * 100}%`, top: `${((su.y + 0.5 + dy * 0.78) / H) * 100}%` }} onClick={() => doFace(su, d as Dir)} title="바라보는 방향">{ARROW[d]}</button>)}
            {pick && <div className="au-over"><b>{pick.kind === 'card' ? '사건 카드: 하나를 골라요' : pick.kind === 'promo' ? '승급 축하! 한 마리를 데려가요' : `${pick.why ?? '선물'}: 한 마리를 데려가요`}</b>
              <div className="au-opts" data-numkeys>{pick.opts.map((id, i) => pick.kind === 'card' ? <button key={id} className="au-eventcard" data-num onClick={() => doPick(i)}><Kbd k={String(i + 1)} /><b><GIcon id="cat_card" size={16} /> {cardOf(id).name}</b><span><Rich t={cardOf(id).text} g="ab" /></span>{cardOf(id).rule && <span className="au-tag">남은 판 내내</span>}</button> : <MonCard key={id + i} id={id} own={own(id)} k={String(i + 1)} data-num onClick={() => doPick(i)} />)}</div></div>}
            {note && !g.over && <div className="au-over"><b>{roundName(note.round)} {note.clean ? '완벽하게 막았다!' : note.lost ? `${note.leaks}마리를 놓쳤다 · HP -${note.lost}` : '막아 냈다!'}</b>
              {lost && note.leaks > 0 && <div className="au-why">
                <span className="row wrap" style={{ gap: 6, justifyContent: 'center' }}>{lost.by.map(([sp, n, c]) => <span key={sp} className="au-leak"><MonPic sp={sp} box={26} k={1} />{koSpecies(sp)}{n > 1 ? ` ×${n}` : ''} <b>{c ? `-${c}` : '±0'}</b></span>)}{lost.late > 0 && <span className="au-leak">시간 안에 못 쓰러뜨린 적 {lost.late}마리 <b>{lost.lateCost ? `-${lost.lateCost}` : '±0'}</b></span>}</span>
                <span>HP <b>{lost.hp0}</b> → <b>{g.hp}</b>{note.lost < lost.cost ? ` (우두머리 라운드가 아니면 한 라운드에 ${LEAK_CAP}까지만 잃어요)` : ''}</span>
              </div>}
              {lost && lost.downs.length > 0 && <span className="au-downs">쓰러진 포켓몬: {lost.downs.join(', ')} <span style={{ opacity: 0.7 }}>(다음 라운드에 돌아와요)</span></span>}
              <div className="row wrap" style={{ gap: 6, justifyContent: 'center' }}><span className="chip">+{note.tp.toLocaleString()} TP</span><span className="chip">{Math.round(note.secs)}초</span>{note.best && <span className="chip">가장 활약: {koSpecies(note.best[0])} ({note.best[1].toLocaleString()})</span>}{Object.entries(note.gains).map(([t, n]) => <span key={t} className="chip"><BondChip id={t} /> 축적 +{Math.round(n)}</span>)}</div>
              {g.hidden && g.round === HIDDEN_ROUND && <b className="au-hidden">유대의 힘이 넘쳐 숨은 라운드가 열렸다!</b>}
              <button className="btn primary" onClick={next}><Kbd k="Space" />{roundName(g.round)} 준비</button></div>}
            {phase === 'done' && <div className="au-over"><b>{g.hiddenWon ? '숨은 라운드까지 막아 냈다! 완벽한 승리!' : g.won ? `${g.quick ? '여섯' : '열두'} 라운드를 모두 막아 냈다!` : g.hp > 0 ? `${roundName(Math.min(g.round, HIDDEN_ROUND))}에서 그만두었다.` : `${roundName(Math.min(g.round, HIDDEN_ROUND))}에서 무너졌다…`}</b>
              <div className="row wrap" style={{ gap: 6, justifyContent: 'center' }}><span className="chip">{g.quick ? '빠른 판 · ' : ''}난이도 {g.level}</span><span className="chip">넘긴 라운드 {g.held}</span><span className="chip">남은 HP {g.hp}</span><span className="chip"><b>{paid.toLocaleString()} TP</b></span></div>
              {duo ? <button className="btn primary" data-numkeys onClick={onClose}>방으로 돌아가기</button> : <div className="row" data-numkeys style={{ gap: 8 }}><button className="btn primary" onClick={() => start(g.level, !!g.quick)}>한 판 더</button>{g.won && g.level < open && <button className="btn" onClick={() => start(g.level + 1, !!g.quick)}>난이도 {g.level + 1} 도전</button>}<button className="btn" onClick={() => { G.current = null; setMsg(''); setPhase('menu'); }}>처음으로</button></div>}</div>}
          </Field>
          <div className="au-foot">
            {phase === 'play' && <span className="row" style={{ gap: 5 }}><button className="btn small" disabled={!canUndo} onClick={undo} title="방금 한 일을 되돌려요 (사기, 팔기, 옮기기, 자동 배치…). 가게를 새로 고치거나 무언가를 뽑은 뒤로는 되돌릴 수 없어요."><Kbd k="Z" />되돌리기</button><button className="btn small" disabled={!prep || !g.units.length} onClick={doAuto} title="필드의 포켓몬은 남기고 벤치에서 센 순서로 채워, 알아서 자리와 방향을 잡아요."><Kbd k="G" />자동 배치</button></span>}
  <b className="au-msg">{msg || (ready ? '준비를 마쳤어요. 친구도 준비하면 전투가 시작돼요.' : duo && prep && dst!.phase === 'plan' ? '친구가 작전을 고르는 중이에요. 먼저 준비하고 있어요.' : fighting ? (paused ? '멈춰 있어요. 포켓몬을 누르면 정보를 볼 수 있어요.' : '싸움은 알아서 벌어져요. 지켜보세요!') : prep ? (cur ? '방향키로 칸을 고르고 Enter로 세워요.' : su && !su.f ? '빛나는 칸을 누르면 그곳에 서요. (두 번 누르면 알아서 서요)' : nField ? '준비가 되면 시작을 눌러요.' : g.units.length ? '벤치의 포켓몬을 필드로 끌어다 놓아요. (G = 알아서 세우기)' : '가게의 포켓몬을 누르면 벤치로, 필드로 끌어다 놓으면 바로 그 칸에 서요.') : '')}</b>
          </div>
          {phase === 'play' && <div className={'au-shop' + (prep ? '' : ' off')}>
            <div className="spread wrap au-shophead" style={{ gap: 6 }}>
              <span className="col" style={{ gap: 1 }}><span className="muted" style={{ fontSize: 11 }}>가게 <b>{ROMAN[g.tier]}</b> · 등장 확률 {ODDS[g.tier]!.map((o, i) => (o ? <span key={i} style={{ color: GRADE_COLOR[i + 1], fontWeight: 700 }}>{ROMAN[i + 1]} {o}% </span> : null))}</span>{warn.length > 0 && <span className="au-warn">! {[g.funds > 0 ? `남은 자금 ${g.funds}` : '', nField < cap && benchOf(g).length ? `빈 자리 ${Math.min(cap - nField, benchOf(g).length)}` : ''].filter(Boolean).join(' · ')}</span>}</span>
              <span className="row wrap" style={{ gap: 5 }}>
                <button className="btn small" disabled={!prep} onClick={doLock}><Kbd k="L" />잠금</button>
                <button className={'btn small' + (prep && g.tier < 6 && g.funds < g.upCost ? ' au-poor' : '')} disabled={!prep || g.tier >= 6} onClick={doUp}><Kbd k="F" />가게 올리기 {g.tier >= 6 ? '' : <b className="au-cost">{g.upCost}</b>}</button>
                <button className={'btn small' + (prep && !g.free && g.funds < REROLL ? ' au-poor' : '')} disabled={!prep} onClick={doRoll}><Kbd k="R" />새로 고침 <b className="au-cost">{g.free ? '공짜' : REROLL}</b></button>
                <button className={'btn primary au-go' + (warn.length ? ' warn' : '')} disabled={!prep && !ready} onClick={() => (ready ? sendReady(false) : begin())}><Kbd k="Space" />{!duo ? '전투 시작' : ready ? '준비 취소' : '준비 완료'}</button>
              </span>
            </div>
            <div className="au-cardwrap">
              <div className="au-cards" data-numkeys={prep ? '' : undefined}>
                {g.shop.map((id, i) => (id ? <MonCard key={i} id={id} price={priceOf(g, id)} own={own(id)} lock={!!g.lock[i]} poor={g.funds < priceOf(g, id)} hot={own(id) >= 2} fit={fits(id)} disabled={!prep} data-num onPointerDown={e => grab(e, { kind: 'shop', i })} onPointerEnter={e => { if (e.pointerType !== 'touch' && !drag.current) setPeek(id); }} onPointerLeave={() => setPeek(p => (p === id ? null : p))} style={{ opacity: carry?.kind === 'shop' && carry.i === i ? 0.4 : undefined }} onClick={() => doBuy(i)} onLock={() => { toggleLock(g, i); change(); }} /> : null))}
                {g.shopItem ? <button type="button" className={'au-card item' + (g.funds < ITEM_PRICE[itemOf(g.shopItem).tier]! ? ' poor' : '') + (g.itemLock ? ' lock' : '')} disabled={!prep} onClick={doItem}><span className="spread"><span className="au-grade" style={{ background: GRADE_COLOR[itemOf(g.shopItem).tier] }}>도구</span><b className="au-price">{ITEM_PRICE[itemOf(g.shopItem).tier]}</b></span><ToolIcon id={g.shopItem} size={32} /><b className="au-name">{koItem(g.shopItem)}</b><span className="au-sub"><Rich t={itemText({ id: g.shopItem })} g="ab" /></span><span role="button" tabIndex={-1} className="au-lock" onPointerDown={e => e.stopPropagation()} onClick={e => { e.stopPropagation(); toggleLock(g, -1); change(); }}>{g.itemLock ? '🔒' : '🔓'}</span></button> : null}
                {Array.from({ length: Math.max(0, 6 - g.shop.filter(Boolean).length - (g.shopItem ? 1 : 0)) }, (_, i) => <span key={'n' + i} className="au-card none" />)}
              </div>
              {carry && (carry.kind === 'unit' || carry.kind === 'item' || carry.kind === 'held') && <div className="au-sell" data-drop="sell"><b>{carry.kind !== 'unit' ? '여기에 놓으면 도구를 버려요' : '여기에 놓으면 팔아요 · 자금 +1'}</b><span>{held === 'no' ? 'Esc · 우클릭 = 제자리에 두기' : '빈 곳에 놓으면 제자리로 돌아가요'}</span></div>}
            </div>
            <div className="au-benchrow">
              <div className="au-bench">{Array.from({ length: BENCH }, (_, i) => { const u = g.units.find(q => !q.f && q.x === i); return <div key={i} className={'au-slot' + (u ? ' has' : '') + (u && u.u === sel ? ' sel' : '') + (u?.up ? ' up' : '') + (carry && carry.kind !== 'item' && carry.kind !== 'held' ? ' open' : '')} data-drop={`bench:${i}`} onPointerDown={e => (u ? grab(e, { kind: 'unit', u }) : undefined)} onPointerEnter={e => { if (u && e.pointerType !== 'touch' && !drag.current) setHov(u.u); }} onPointerLeave={() => { if (u) setHov(h => (h === u.u ? null : h)); }} onClick={() => { if (!u && su && prep) doBench(su, i); }} style={{ borderColor: u ? GRADE_COLOR[lineOf(u.id).grade] : '', opacity: u && carry?.kind === 'unit' && carry.u === u ? 0.35 : 1 }}>{u && <><MonPic sp={formOf(u.id, u.up)} box={40} />{u.up && <i className="au-star">★</i>}{u.items.map((_, k) => <i key={k} className="au-dot" style={{ right: 2 + k * 7 }} />)}{own(u.id) >= 2 && !u.up && <i className="au-pair">{own(u.id)}/3</i>}</>}</div>; })}</div>
              <div className={'au-bag' + (carry?.kind === 'held' ? ' open' : '')} data-drop="bag" title="도구: 포켓몬에게 끌어다 주거나, 눌러서 고른 뒤 포켓몬을 눌러요">{Array.from({ length: BAG }, (_, i) => { const h = g.bag[i]; return h ? <ItemChip key={i} h={h} on={selItem === i} onPointerDown={e => grab(e, { kind: 'item', i })} style={{ opacity: carry?.kind === 'item' && carry.i === i ? 0.35 : 1 }} /> : <span key={i} className="au-item none" />; })}</div>
            </div>
            {prep && <span className="au-keys"><Kbd k="Tab" />포켓몬 고르기 <Kbd k="Enter" />옮기기 <Kbd k="←↑↓→" />방향 <Kbd k="Q" />돌리기 <Kbd k="B" />벤치로 <Kbd k="E" />팔기 <Kbd k="T" />도구 주기 · 두 번 누르기 = 바로 세우기 / 벤치로</span>}
          </div>}
        </div>
        <div className="au-side right">
          {bond ? <BondInfo id={bond} n={counts[bond] ?? 0} stack={g.stacks[bond] ?? 0} at={g.at} />
            : shown ? <UnitInfo g={g} u={shown} busy={!prep || shown !== su || !ours} shop={shown === pu} onUnequip={i => doUnequip(shown, i)} onToss={i => void doToss(shown, i)} onSell={() => void doSell(shown)} onHold={shown.u >= DUO_KEY ? undefined : (e, i) => grab(e, { kind: 'held', u: shown, i })} held={carry?.kind === 'held' && carry.u === shown ? carry.i : undefined} />
              : <><PlanBox g={g} armed={armed} why={planBlock(g)} cost={planCost(g)} onUse={() => doPlan()} /><WaveList g={g} wave={live ? live.s.wave : wave} /><span className="muted" style={{ fontSize: 11 }}>놓친 적은 HP를 깎아요: 보통 1, 정예 3, 우두머리 12{roundKind(g.round, g.quick) === 'boss' ? '' : ' (우두머리 라운드가 아니면 한 라운드에 10까지)'}. 길 위에는 길을 막는 포지션, 언덕(초록 칸)에는 멀리서 쏘거나 돕는 포지션이 서요.</span></>}
        </div>
      </div>
      {carry && carry.kind !== 'cell' && <div className="au-ghost" ref={ghost}>{carry.kind === 'unit' ? <MonPic sp={formOf(carry.u.id, carry.u.up)} box={48} /> : carry.kind === 'shop' ? <MonPic sp={formOf(g.shop[carry.i] ?? 'eevee', false)} box={48} /> : <ToolIcon id={(carry.kind === 'held' ? carry.u.items : g.bag)[carry.i]?.id ?? ''} size={32} />}</div>}
    </>);
}
