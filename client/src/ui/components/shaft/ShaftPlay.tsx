// 깊은 갱도: a trip on the screen (rules game/shaft.ts, friends game/shaftRoom.ts). The floors are drawn by the town's own engine (Town.tsx): rocks, veins, the ladder, the lift are its spots. A on a rock = the pickaxe goes on by itself until it breaks or you walk off;
// a second press just as a blow lands makes it a critical one.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast, useApp } from '../../store';
import { updateSlot } from '../../save';
import { battleTrack, music, sfx } from '../../audio';
import { fastTravel, Town, townFx, townFxReady, townPop, type Spot, type Talk, type TownPos, type Visitor } from '../../screens/Town';
import { BattleView, localFeed } from '../../screens/BattleView';
import { BattleController, type ControllerOutcome } from '../../../game/battle/controller';
import { mini } from '../../miniFx';
import { heroOf } from '../../avatars';
import { holdInput } from '../../inputGuard';
import { HowTo, howtoOpen, Modal } from '../bits';
import { GIcon } from '../RichText';
import { Kbd } from '../Kbd';
import { koSpecies } from '../../../game/dex';
import { eul, iga } from '../../../game/battle/josa';
import { levelUpText } from '../../../game/skills';
import { noteUse } from '../../../game/stats';
import type { Mon } from '../../../game/types';
import { beatShaftBoss, BLOW, bossDone, BOSS_TP, breakThing, CRIT, CRIT_WINDOW, crewOf, descend, floorOf, FLOORS, goUp, hasLift, isBossFloor, LAMP, ladderAt, powerOf, shaftOf, STRATA, stratumOf, teamOfRun, toughness, type ShaftRun, type Thing, type Got } from '../../../game/shaft';
import { shaftBattle } from '../../../game/shaftBattle';
import type { ShaftRoomState } from '../../../game/shaftRoom';
import { FindList, findName } from './parts';
import { popIcon } from './popIcon';

export interface ShaftNet { st: ShaftRoomState; me: string; send: (d: { t: string } & Record<string, unknown>) => void; walk: (p: TownPos) => void; others: () => Visitor[]; now: () => number; /** the trip is over: the room shows it (this screen goes with the trip) */ over: (e: TripEnd) => void }
export interface TripEnd { run: ShaftRun; why: 'oil' | 'up' }
const BGM = ['', 'cave', 'ice_cave', 'badlands', 'end'];
const wordsOf = (l: Got[]) => l.map(g => `${findName(g.find)}${g.n > 1 ? ` ${g.n}개` : ''}`).join(', ');

export function ShaftPlay({ net, onOver }: { net?: ShaftNet; onOver: () => void }) {
  useApp(s => s.slots); /* the save is changed in place: every step of it draws anew */ const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null))!, save = shaftOf(meta), run = save.run ?? null;
  const [ended, setEnded] = useState<{ run: ShaftRun; why: 'oil' | 'up' } | null>(null), [how, setHow] = useState(false), [bag, setBag] = useState(false), [fight, setFight] = useState(false), [notice, setNotice] = useState<Talk | null>(null), [, redraw] = useState(0);
  const f = run ? floorOf(run.seed, run.floor) : null, pos = useRef<TownPos | null>(null), netRef = useRef(net); netRef.current = net;
  const dig = useRef<{ i: number; x: number; y: number; at: number; crit: boolean; miss: boolean; px: number; py: number } | null>(null), hp = useRef(new Map<string, number>()), gauge = useRef<HTMLDivElement>(null), sent = useRef(new Set<string>()), over = useRef(false);
  /* (where the town begins: made once each time it is put up, or it would begin anew at every step) */
  const start = useMemo<TownPos | undefined>(() => (f ? (pos.current?.map === f.map ? pos.current : { map: f.map, x: f.start.x, y: f.start.y, dir: 'down' }) : undefined), [fight, !!f]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { townFxReady(['dig_pick', 'dig_hammer', 'dig_rock', 'dig_find', 'win']); if (!shaftOf(meta).run && !ended) onOver(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (f && !fight) music(BGM[f.stratum]!); }, [f?.stratum, fight]); // eslint-disable-line react-hooks/exhaustive-deps

  const up = useCallback((why: 'oil' | 'up') => { if (over.current) return; over.current = true; dig.current = null; let was: ShaftRun | null = null; updateSlot(s => { was = goUp(s.meta); }); netRef.current?.send({ t: 'sh-up', m: netRef.current.st.match, deep: save.deep }); if (was) { holdInput(500); sfx('confirm'); if (netRef.current) netRef.current.over({ run: was, why }); else setEnded({ run: was, why }); } else onOver(); }, [onOver, save]);
  /** A new floor: the town goes there, and what the abilities have to say about it. */
  const arrive = (n: number, found?: Got, by?: string) => {
    const r = shaftOf(meta).run!, q = floorOf(r.seed, n), c = crewOf(teamOfRun(meta, r)); dig.current = null; hp.current.clear(); sent.current.clear(); fastTravel(q.map, { x: q.start.x, y: q.start.y, dir: 'down' }); sfx('confirm');
    if (found && by) toast(`${iga(by)} ${eul(findName(found.find))} 주워 왔다!`); if (c.tricks.eyes && q.things.some(x => x.kind === 'chest')) toast(`${c.tricks.eyes}: 이 층 건너편에 상자가 있다!`); if (hasLift(n) && n === shaftOf(meta).deep) toast(`${n}층 승강기를 찾았다! 다음부터 여기서 시작할 수 있다.`);
  };
  const goDeeper = () => { let r: ReturnType<typeof descend> = null; updateSlot(s => { r = descend(s.meta); }); const d = r as ReturnType<typeof descend>; if (d) arrive(d.floor, d.found, d.by); return !!d; };
  const ladder = (): Talk | void => {
    const s = shaftOf(meta), r = s.run!; if (r.floor >= FLOORS) return { name: '', text: '더 내려가는 길은 없다. 이곳이 깊은 갱도의 끝이다!' }; if (!bossDone(s, r.floor)) return { name: '', text: '우두머리가 길을 막고 있다.' };
    if (!net) { goDeeper(); return; } if (net.st.wait.includes(net.me)) { net.send({ t: 'sh-stay', m: net.st.match }); return; } net.send({ t: 'sh-down', m: net.st.match, n: r.floor });
  };
  const askUp = (lift: boolean): Talk => ({ name: '', text: lift ? `승강기다. 여기까지 온 기록이 남아, 다음부터 ${f!.n}층에서 시작할 수 있다.\n\n지금 올라갈까?` : '위로 이어진 사다리다. 찾은 것을 모두 가지고 올라갈까?', choices: [{ label: '올라가기', run: () => up('up') }, { label: '더 캐기', run: () => undefined }] });

  // ---- breaking
  const broke = (i: number, mine: boolean) => {
    const q = f!.things.find(x => x.i === i); if (!q) return; let b: ReturnType<typeof breakThing> = null; updateSlot(s => { b = breakThing(s.meta, i, mine); }); const o = b as ReturnType<typeof breakThing>; if (!o) return;
    townFx(f!.map, q.x, q.y, q.kind === 'chest' ? 'dig_find' : 'dig_rock', 0, 0.4); mini.sound(q.kind === 'chest' ? 'find' : 'rock'); o.got.forEach((g, k) => void popIcon(g.find).then(u => u && townPop(f!.map, q.x, q.y, u, 120 + k * 160)));
    if (o.got.length && q.kind !== 'rock') mini.sound('find'); if (q.kind === 'chest') toast(`상자에서 ${eul(wordsOf(o.got))} 찾았다!`); if (o.ladder) { setTimeout(() => mini.sound('sign'), 200); toast('바위 밑에서 사다리가 나왔다!'); }
    if (o.lvUp) toast(levelUpText('miner', o.lvUp)); if (o.stood) toast(`${iga(o.stood)} 꺼져 가는 등불을 지켜 냈다! 조금 더 버틸 수 있다.`); if (o.out && mine) setTimeout(() => up('oil'), 900);
  };
  const done = (q: Thing) => { const k = `${run!.floor}:${q.i}`; if (sent.current.has(k)) return; if (!net) { broke(q.i, true); return; } sent.current.add(k); net.send({ t: 'sh-break', m: net.st.match, n: run!.floor, i: q.i }); setTimeout(() => sent.current.delete(k), 1500); };
  const strike = (q: Thing): void => {
    const now = performance.now(), d = dig.current; if (!run || run.lamp <= 0) return;
    if (d && d.i === q.i) { if (d.crit || d.miss) return; if (Math.abs(d.at - now) <= CRIT_WINDOW * 1000 || now - (d.at - BLOW * 1000) <= 70) { d.crit = true; if (gauge.current) gauge.current.dataset.s = 'crit'; } else { d.miss = true; if (gauge.current) gauge.current.dataset.s = 'miss'; } return; }
    dig.current = { i: q.i, x: q.x, y: q.y, at: now + BLOW * 600, crit: false, miss: false, px: pos.current?.x ?? f!.start.x, py: pos.current?.y ?? f!.start.y }; redraw(n => n + 1);
  };
  const live = useRef({ done, run, f, net }); live.current = { done, run, f, net };
  useEffect(() => {
    let id = 0; const tick = () => { id = requestAnimationFrame(tick); const d = dig.current, { run: r, f: fl } = live.current, el = gauge.current; if (!d || !r || !fl) { if (el) el.style.display = 'none'; return; } const q = fl.things.find(x => x.i === d.i);
      if (!q || r.broken.includes(d.i) || r.lamp <= 0 || !pos.current || pos.current.x !== d.px || pos.current.y !== d.py || howtoOpen()) { dig.current = null; return; }
      const now = performance.now(), full = toughness(fl, q), key = `${r.floor}:${d.i}`, left = hp.current.get(key) ?? full; if (el) { el.style.display = ''; (el.children[0]!.children[0] as HTMLElement).style.width = `${Math.max(0, left / full) * 100}%`; (el.children[1]!.children[1] as HTMLElement).style.left = `${Math.max(0, Math.min(1, 1 - (d.at - now) / (BLOW * 1000))) * 100}%`; }
      if (now < d.at) return; const m = currentMeta(), pw = powerOf(m, crewOf(teamOfRun(m, r))) * (d.crit ? CRIT : 1), n = left - pw; hp.current.set(key, n); townFx(fl.map, q.x, q.y, d.crit ? 'dig_hammer' : 'dig_pick', 0, d.crit ? 0.42 : 0.3); mini.sound(d.crit ? 'hammer' : 'pick', d.crit ? 1 : 0.7);
      if (n <= 0.001) { dig.current = null; live.current.done(q); return; } d.at = now + BLOW * 1000; d.crit = false; d.miss = false; if (el) el.dataset.s = '';
    }; const currentMeta = () => metaRef.current; id = requestAnimationFrame(tick); return () => cancelAnimationFrame(id);
  }, []);
  const metaRef = useRef(meta); metaRef.current = meta;

  // ---- with friends: what the room says happened
  const st = net?.st; useEffect(() => {
    if (!net || !st || !run || st.match !== run.id || over.current) return; if (!st.in.includes(net.me)) { up('up'); return; }
    if (st.floor > run.floor) { while (shaftOf(metaRef.current).run!.floor < st.floor) { const r = shaftOf(metaRef.current).run!, q = floorOf(r.seed, r.floor); if (!ladderAt(q, r.broken)) updateSlot(s => { const l = q.things.find(x => x.ladder); if (l) breakThing(s.meta, l.i, false); }); if (!goDeeper()) { up(r.lamp <= 0 ? 'oil' : 'up'); return; } } return; }
    if (st.floor === run.floor) for (const [i, who] of Object.entries(st.broken)) if (!run.broken.includes(Number(i))) broke(Number(i), who === net.me);
  }, [st?.v, run?.floor]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- what stands on the floor
  const crew = useMemo(() => crewOf(run ? teamOfRun(meta, run) : []), [run?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const beaten = f ? bossDone(save, f.n) : false, brokenKey = run?.broken.join(',') ?? '', doneRef = useRef({ strike, ladder, askUp }); doneRef.current = { strike, ladder, askUp };
  const world = useMemo<Record<string, Spot[]>>(() => {
    if (!f || !run) return {}; const l: Spot[] = [], none = (): Talk => ({ name: '', text: '' });
    for (const q of f.things) if (!run.broken.includes(q.i)) l.push({ id: `sh:${f.n}:${q.i}`, kind: 'npc', x: q.x, y: q.y, gfx: 'none', prefab: q.look, face: 'down', hint: q.kind === 'chest' ? 'none' : 'check', talk: none, ...(q.kind === 'chest' ? {} : { use: () => { doneRef.current.strike(q); } }), ...(q.ladder && crew.tricks.glow ? { label: '✦' } : {}) });
    const h = beaten ? ladderAt(f, run.broken) : null; if (h && f.n < FLOORS) l.push({ id: `sh:${f.n}:hole`, kind: 'npc', x: h[0], y: h[1], gfx: 'none', prefab: 'sh_hole', face: 'down', hint: 'check', talk: none, use: () => doneRef.current.ladder() });
    l.push({ id: `sh:${f.n}:up`, kind: 'sign', x: f.up[0], y: f.up[1], talk: () => doneRef.current.askUp(false) });
    if (hasLift(f.n)) l.push({ id: `sh:${f.n}:lift`, kind: 'npc', x: f.lift[0], y: f.lift[1], gfx: 'none', prefab: 'sh_lift', face: 'down', hint: 'check', talk: () => doneRef.current.askUp(true) });
    if (f.boss && !beaten) { const b = STRATA[f.stratum], name = koSpecies(b.boss); l.push({ id: `sh:${f.n}:boss`, kind: 'mon', x: f.boss[0], y: f.boss[1], species: b.boss, big: true, face: 'down', hint: 'talk', talk: () => (teamOfRun(metaRef.current, run).length ? { name: `우두머리 ${name}`, text: `${iga(name)} 아래로 내려가는 길을 지키고 있다! (Lv.${b.level})\n\n함께 온 포켓몬으로 맞설까?`, choices: [{ label: '배틀하기', run: () => { sfx('confirm'); setFight(true); } }, { label: '물러서기', run: () => undefined }] } : { name: `우두머리 ${name}`, text: `${iga(name)} 길을 막고 있다.\n\n함께 온 포켓몬이 없어서 맞설 수 없다. 포켓몬을 데리고 다시 오자.` }) }); }
    return { [f.map]: l };
  }, [f?.map, f?.n, brokenKey, beaten, run?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const chest = f?.things.find(q => q.kind === 'chest' && !run!.broken.includes(q.i));
  const useTile = (map: string, x: number, y: number, water: boolean): Talk | void | false => {
    if (!f || map !== f.map || !chest || !pos.current) return false; const d = Math.abs(x - chest.x) + Math.abs(y - chest.y), me = Math.abs(pos.current.x - chest.x) + Math.abs(pos.current.y - chest.y); if (!((d === 0 && me <= 7) || (water && d <= 4 && me <= 6))) return false;
    if (!crew.jobs.fly && !crew.tricks.float) return { name: '', text: '건너편에 상자가 있다. 비행 타입이 함께 왔다면 가져다줄 텐데…' }; done(chest);
  };
  const bossEnd = (o: ControllerOutcome) => { setFight(false); updateSlot(s => noteUse(s.meta, o.winner === 'p1' ? 'shaftWin' : 'shaftLose')); if (o.winner !== 'p1') { setNotice({ name: '', text: '졌다… 우두머리는 아직 그 자리에 버티고 있다. 몇 번이든 다시 도전할 수 있다.' }); return; }
    const t = f!.stratum; let g: Got[] | null = null; updateSlot(s => { g = beatShaftBoss(s.meta, t); }); net?.send({ t: 'sh-boss', k: t }); setNotice({ name: '', text: `우두머리 ${eul(koSpecies(STRATA[t].boss))} 이겼다! ${BOSS_TP[t].toLocaleString()} TP와 ${eul(wordsOf(g ?? []))} 받았다.\n\n${f!.n < FLOORS ? '아래로 내려가는 길이 열렸다!' : '깊은 갱도의 가장 깊은 곳까지 모두 돌파했다!'}` }); };
  if (location.search.includes('e2e')) (window as unknown as { __ptShaft?: unknown }).__ptShaft = { f, run, strike: (i: number) => strike(f!.things.find(q => q.i === i)!), broke: (i: number) => done(f!.things.find(q => q.i === i)!), ladder, up, fight: () => setFight(true), go: (x: number, y: number) => fastTravel(f!.map, { x, y, dir: 'up' }), pos: () => pos.current };
  if (ended) return <Over e={ended} onClose={onOver} />;
  if (!run || !f) return null;
  if (fight) return <BossFight team={teamOfRun(meta, run)} stratum={f.stratum} seed={run.seed} onEnd={bossEnd} />;
  const wait = net && net.st.wait.length > 0 ? net.st : null, left = Math.max(0, run.lamp);
  const menu = [
    { id: 'up', label: '올라가기', icon: '🪜', note: '찾은 것을 모두 가지고 돌아간다', run: () => setNotice(askUp(false)) }, { id: 'got', label: '찾은 것', icon: '⛏️', run: () => setBag(true) }, { id: 'how', label: '설명', icon: '❓', run: () => setHow(true) },
  ];
  return <div className="col lobby-big shaft">
    <Town world={world} player={`hero_${heroOf(meta)}`} visitors={net?.others() ?? []} onMove={p => { pos.current = p; net?.walk(p); }} start={start} menus={{ x: menu, y: menu }} notice={notice} useTile={useTile}
      place={k => (k === f.map ? { name: `${f.n}층 · ${STRATA[f.stratum].name}`, theme: 'stone' } : null)}
      hud={<div className="sh-hud"><b>{f.n}층 <small>{STRATA[f.stratum].name}</small></b><span className={'sh-lamp' + (left < 120 ? ' low' : '')}><GIcon id="sh_lamp" size={20} /><i><em style={{ width: `${Math.min(1, left / LAMP) * 100}%` }} /></i><small>{left}</small></span></div>} />
    <div ref={gauge} className="sh-gauge" style={{ display: 'none' }}><div className="hp"><i /></div><div className="beat"><u style={{ width: `${(CRIT_WINDOW / BLOW) * 100}%` }} /><i /></div><small><Kbd act="A" />곡괭이가 닿는 순간 한 번 더!</small></div>
    {wait && <div className="sh-wait">사다리 앞에서 기다리는 중: {wait.wait.map(p => wait.names[p] ?? p).join(', ')} <Until at={wait.until} now={net!.now} />{!wait.wait.includes(net!.me) && <small>{isBossFloor(f.n) ? '모두 우두머리를 이기고 사다리 앞에 서면 함께 내려가요.' : '시간이 되면 모두 함께 내려가요.'}</small>}</div>}
    {bag && <Modal title="이번에 찾은 것" onClose={() => setBag(false)}><FindList got={run.got} /></Modal>}
    {how && <HowTo id="shaft" title="깊은 갱도" onClose={() => setHow(false)} />}
  </div>;
}
function Until({ at, now }: { at: number; now: () => number }) { const [, t] = useState(0); useEffect(() => { const id = setInterval(() => t(n => n + 1), 250); return () => clearInterval(id); }, []); return at ? <b>{Math.max(0, Math.ceil((at - now()) / 1000))}초</b> : null; }
export function Over({ e, onClose }: { e: { run: ShaftRun; why: 'oil' | 'up' }; onClose: () => void }) {
  useEffect(() => { music('town'); }, []);
  return <Modal title={e.why === 'oil' ? '등불이 꺼졌다' : '깊은 갱도에서 돌아왔다'} onClose={onClose}><div className="col" style={{ gap: 10 }}><p>{e.why === 'oil' ? '기름이 다 떨어졌다. 찾은 것을 모두 챙겨 승강기를 타고 올라왔다.' : '찾은 것을 모두 챙겨 올라왔다. 남은 기름은 다시 통에 담았다.'}</p><b>{e.run.from}층 → {e.run.floor}층 ({STRATA[stratumOf(e.run.floor)].name}) · 깬 바위 {e.run.rocks}개</b><FindList got={e.run.got} /><button className="btn primary" data-numkeys onClick={onClose}>돌아가기</button></div></Modal>;
}
function BossFight({ team, stratum, seed, onEnd }: { team: Mon[]; stratum: 1 | 2 | 3 | 4; seed: number; onEnd: (o: ControllerOutcome) => void }) {
  const over = useRef(false), feed = useMemo(() => { music(battleTrack({ kind: 'wild', region: 'hoenn', stage: 8 })); return localFeed(new BattleController(shaftBattle(team, stratum, seed)), 'p1', ['', 'cave', 'ice_cave', 'volcano', 'cave'][stratum]!, undefined); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <BattleView feed={feed} onEnd={o => { if (over.current) return; over.current = true; onEnd(o); }} />;
}
