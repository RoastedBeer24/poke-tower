// 포켓몬 불가사의 던전 (게임기): the screen round game/games/dungeon (rules) and dungeonScene.ts (the picture). Turn by turn: a key, a click or
// the walking helpers give one action, the scene plays what came of it, then the next. The run is kept on this device after every turn
// (`pt:dun:<account>:<slot>`); floors pay their TP as they are left.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../store';
import { updateSlot } from '../../save';
import { music, nowPlaying, playCry } from '../../audio';
import { koAbility, koMove, koSpecies, koType, species } from '../../../game/dex';
import { setSeat, startPlay } from '../../../game/games/common';
import { BOSSES, dmove, FLOORS, isTm, ITEMS, nextStage, PERKS, PICS, REACH_KO, STARTS, zoneOf } from '../../../game/games/dungeon/data';
import { ABILITY, act, answer, bagSize, cleanDungeon, clearedFloors, debt, hero, heroPool, inShop, itemName, moveNote, nameOf, needXp, newDungeon, noteDungeon, party, sees, sellPrice, settleFloors, startOpen, targets, typeMult, unitAt, useBlock, BLOW, movesFor, type Action, type Ask, type Dungeon, type Unit } from '../../../game/games/dungeon/engine';
import { aim, attackWith, exploreGoal, foesSeen, reaches, runDir, stepNear, throwDir, thrown } from '../../../game/games/dungeon/walk';
import { H, W } from '../../../game/games/dungeon/floor';
import { iga } from '../../../game/battle/josa';
import { TYPE_COLOR } from '../../battleAnim';
import { mini } from '../../miniFx';
import { holdInput } from '../../inputGuard';
import { howtoOpen, ItemIcon, TypeBadge } from '../bits';
import { Kbd } from '../Kbd';
import { cornerCard, cornerResult, GameFrame, payRound, useMeta, useSeat } from './frame';
import { COLS, drawMini, K, ROWS, Scene, T } from './dungeonScene';

const BASE = import.meta.env.BASE_URL;
/** A Pokemon's Mystery Dungeon face. */
export function Face({ sp, size = 40 }: { sp: string; size?: number }) {
  const i = PICS.portraits.indexOf(species(sp).num), k = size / 40; return <span className="dg-face" style={{ width: size, height: size, backgroundImage: `url(${BASE}dungeon/portraits.png)`, backgroundPosition: `${-(i % 16) * size}px ${-Math.floor(i / 16) * size}px`, backgroundSize: `${640 * k}px auto` }} />;
}
const Types = ({ sp }: { sp: string }) => <span className="row" style={{ gap: 3 }}>{species(sp).types.map(t => <TypeBadge key={t} type={t} />)}</span>;
const iconOf = (id: string) => (isTm(id) ? id : ITEMS[id]!.icon);
const Bar = ({ v, max, c, thin }: { v: number; max: number; c: string; thin?: boolean }) => <span className={'dg-bar' + (thin ? ' thin' : '')}><i style={{ width: `${Math.max(0, Math.min(100, (v / max) * 100))}%`, background: c }} /></span>;
const hpColor = (v: number, m: number) => (v > m / 2 ? '#4fc262' : v > m / 5 ? '#e8b532' : '#e2503c');
const lineOf = (sp: string) => { const l = [sp]; for (let n = nextStage(sp); n; n = nextStage(n[0])) l.push(n[0]); return l.map(koSpecies).join(' → '); };
type Auto = { k: 'go'; x: number; y: number; foes: Set<number>; hp: number; then?: 'stairs' } | { k: 'look'; foes: Set<number>; hp: number } | { k: 'run'; dir: number; first: boolean; foes: Set<number>; hp: number } | { k: 'rest'; foes: Set<number>; hp: number };
const KEYDIR: Record<string, [number, number]> = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], KeyQ: [-1, -1], KeyE: [1, -1], KeyZ: [-1, 1], KeyC: [1, 1] };
const dirOf = (x: number, y: number) => [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]].findIndex(d => d[0] === Math.sign(x) && d[1] === Math.sign(y));

export function DungeonGame({ onClose }: { onClose: () => void }) {
  const meta = useMeta(), rec = meta.dungeon ?? {}, key = useApp(s => `pt:dun:${s.account?.username ?? 'offline'}:${s.slot ?? 0}`);
  const kept = useMemo(() => { try { return cleanDungeon(JSON.parse(localStorage.getItem(key) ?? 'null')); } catch { return null; } }, [key]);
  const G = useRef<Dungeon | null>(kept), [on, setOn] = useState(false), [, redraw] = useState(0), [earned, setEarned] = useState(0);
  useSeat('dungeon', on ? 0 : null); // in the dungeon there is no 닫기, only 「쉬었다 하기」: the run is kept turn by turn
  const store = () => { try { const g = G.current; if (g && !g.over) localStorage.setItem(key, JSON.stringify(g)); else localStorage.removeItem(key); } catch { /* full or blocked: the run just isn't kept */ } };
  /** After each turn: keep the run, pay for floors left behind, note records. */
  const after = () => {
    const g = G.current!, n = settleFloors(g); store();
    if (n || g.over) { if (n) { const { paid } = payRound('dungeon', n, g.over === 'win'); setEarned(e => e + paid); if (!g.over) updateSlot(s => setSeat(s.meta, 'dungeon', 0)); } updateSlot(s => { noteDungeon(s.meta, g); if (g.over === 'win') s.meta.dungeon!.clears = (s.meta.dungeon!.clears ?? 0) + 1; }); store(); }
  };
  const begin = () => {
    if (G.current && !G.current.over && !confirm('하던 탐험을 접고 새로 떠날까요?')) return;
    const start = rec.start && startOpen(meta, rec.start) ? rec.start : 'apple'; updateSlot(s => { startPlay(s.meta, 'dungeon'); const d = (s.meta.dungeon ??= {}); d.runs = (d.runs ?? 0) + 1; });
    G.current = newDungeon(Math.floor(Math.random() * 2 ** 31), heroPool(meta), start); setEarned(0); store(); setOn(true);
  };
  const g = G.current;
  if (on && g) return <GameFrame id="dungeon" onClose={onClose} wide><Field key={g.seed} g={g} after={after} earned={earned} rest={() => { store(); setOn(false); }} quit={() => { g.over = 'lose'; g.why = '탐험을 그만두었다'; after(); redraw(n => n + 1); }} done={() => { cornerResult(0); setOn(false); }} again={() => { setOn(false); setTimeout(begin, 0); }} /></GameFrame>;
  const live = g && !g.over, start = rec.start && startOpen(meta, rec.start) ? rec.start : 'apple';
  return <GameFrame id="dungeon" onClose={onClose} wide><div className="dg-wrap" style={{ gridTemplateColumns: '1fr' }}><div className="col" style={{ gap: 12 }}>
    <span>들어갈 때마다 모습이 바뀌는 30층 던전이에요. 포켓몬 하나가 레벨 5로 들어가 싸우고, 자라고, 동료를 만나며 하늘탑 꼭대기까지 올라요. 쓰러지면 탐험은 끝나고 기록과 만난 인연만 남아요.</span>
    <div className="row wrap" style={{ gap: 8 }}><span className="chip">가장 높이 {rec.best ?? 0} / {FLOORS}층</span><span className="chip">완주 {rec.clears ?? 0}번</span><span className="chip">주인공 후보 {heroPool(meta).length}종</span></div>
    <div className="row wrap" style={{ gap: 6 }}>{[...new Set(heroPool(meta))].map(s => <span key={s} title={koSpecies(s)}><Face sp={s} size={36} /></span>)}</div>
    <div className="col" style={{ gap: 5 }}><b>가지고 떠날 도구</b><div className="row wrap" style={{ gap: 5 }}>{STARTS.map(s => { const ok = startOpen(meta, s.id); return <button key={s.id} className={'btn small' + (start === s.id ? ' primary' : '')} disabled={!ok} title={ok ? ITEMS[s.id]!.desc : `${s.from}층을 넘으면 열려요`} onClick={() => updateSlot(q => { (q.meta.dungeon ??= {}).start = s.id; })}><ItemIcon id={iconOf(s.id)} size={22} /> {ok ? ITEMS[s.id]!.ko : `${s.from}층`}</button>; })}</div><span className="muted" style={{ fontSize: 12 }}>{ITEMS[start]!.desc}</span></div>
    <div className="row" style={{ gap: 8 }}>{live && <button className="btn primary" data-numkeys onClick={() => setOn(true)}>이어 하기 ({Math.max(1, g.floor)}층{hero(g) ? ` · ${nameOf(hero(g))} Lv.${hero(g).lv}` : ''})</button>}<button className={'btn' + (live ? '' : ' primary')} data-numkeys={live ? undefined : true} onClick={begin}>새 탐험</button></div>
  </div></div></GameFrame>;
}

function Field({ g, after, rest, quit, done, again, earned }: { g: Dungeon; after: () => void; rest: () => void; quit: () => void; done: () => void; again: () => void; earned: number }) {
  const lite = useApp(s => !!s.settings.lowFx), cv = useRef<HTMLCanvasElement>(null), lcv = useRef<HTMLCanvasElement>(null), mm = useRef<HTMLCanvasElement>(null), logBox = useRef<HTMLDivElement>(null);
  const scene = useRef<Scene>(undefined as never); scene.current ??= new Scene(g, lite);
  const [, setN] = useState(0), redraw = () => setN(n => n + 1), [sel, setSel] = useState(0), [slot, setSlot] = useState<number | null>(null), [who, setWho] = useState<number | null>(null);
  const auto = useRef<Auto | null>(null), held = useRef(new Set<string>()), shift = useRef(false), since = useRef(0), hover = useRef<[number, number] | null>(null), idle = useRef(true), R = useRef({ sel }); R.current = { sel };
  const h = hero(g) as Unit | undefined, S = scene.current;
  const busy = () => !idle.current || performance.now() < S.busy;

  /** Play what happened, then keep the run and let the next turn begin. */
  const show = (ev: ReturnType<typeof act>, pace = 1) => {
    if (!ev.length) return redraw();
    idle.current = false; after(); S.play(g, ev, pace, () => { idle.current = true; if (g.over || g.asks.length) { auto.current = null; holdInput(260); } redraw(); });
  };
  const go = (a: Action, pace = 1): boolean => {
    if (busy() || g.over || g.asks.length) return false; const t = g.turn, ev = act(g, a);
    if (g.asks.length) auto.current = null; if (!ev.length) { S.sync(g); redraw(); return false; } setSlot(s => (s !== null && s >= g.bag.length ? null : s)); show(ev, pace); return g.turn !== t || ev.length > 0;
  };
  const reply = (v: number) => { if (busy()) return; cornerCard(); const first = g.asks[0]?.k === 'hero', ev = answer(g, v); if (first) { const x = hero(g); if (x) playCry(x.sp); S.sync(g); } if (ev.length) show(ev); else { after(); S.sync(g); redraw(); } };
  const mark = () => ({ foes: new Set(foesSeen(g).map(u => u.id)), hp: hero(g).hp });
  const attack = (s: number, at?: Unit) => { const m = s < 0 ? null : hero(g).moves[s]; if (s >= 0 && !m) return; if (m && m.pp <= 0) { S.say(`${koMove(m.id)}: PP가 없다!`); mini.sound('lose', 0.4); return; } setSel(s); auto.current = null; go(attackWith(s, aim(g, s, at))); };
  const under = () => { const u = hero(g); if (!u) return; auto.current = null; if (g.stairs?.[0] === u.x && g.stairs[1] === u.y) { if (debt(g) && inShop(g)) return; go({ k: 'stairs' }); return; } if (g.items.some(i => i.x === u.x && i.y === u.y)) { if (go({ k: 'take' })) S.sync(g); return; } S.say('발밑에는 아무것도 없다.'); };
  const look = () => { if (g.over || g.asks.length) return; if (foesSeen(g).length) { S.say('가까이에 적이 있어 둘러볼 수 없다.'); return; } auto.current = { k: 'look', ...mark() }; };

  // one frame: draw, then the next step of whatever is going on
  useEffect(() => {
    const back = nowPlaying(); let raf = 0, last = ''; S.onLog = () => { const b = logBox.current; if (!b) return; b.replaceChildren(...S.log.slice(-14).map((l, i, a) => { const d = document.createElement('div'); d.textContent = l.t; d.className = (l.hot ? 'hot' : '') + (i < a.length - 3 ? ' old' : ''); return d; })); b.scrollTop = b.scrollHeight; };
    S.onLog(); const c = cv.current!.getContext('2d')!, lg = lcv.current!.getContext('2d')!;
    const tick = () => {
      raf = requestAnimationFrame(tick); const now = performance.now(), bgm = !g.floor ? 'menu' : g.over ? '' : BOSSES[g.floor] && !g.bossDown ? BOSSES[g.floor]!.bgm : zoneOf(g.floor).bgm; if (bgm !== last && idle.current) { last = bgm; music(bgm); }
      if (g.floor) { const u = hero(g), calm = idle.current && !g.asks.length && !g.over, at = hover.current ? unitAt(g, ...hover.current) : undefined; let at2: [number, number][] = [], red = false; if (calm && at && at.side !== 0 && u && sees(g, u, at.x, at.y)) { const s = R.current.sel, m = s < 0 ? BLOW : dmove(u.moves[s]?.id ?? ''); if (m && reaches(g, s, at)) { at2 = targets(g, u, m, aim(g, s, at), g.perks.includes('range') ? 2 : 0).at; red = true; } } S.draw(c, lg, now, calm ? hover.current : null, { at: at2, red }); }
      if (!idle.current || now < S.busy || g.over || g.asks.length || howtoOpen()) return;
      const u = hero(g); if (!u) return;
      let x = 0, y = 0; for (const k of held.current) { const d = KEYDIR[k]; if (d) { x += d[0]; y += d[1]; } }
      if (x || y) { if (now - since.current < 55) return; const dir = dirOf(x, y); if (shift.current) { if (!auto.current) { auto.current = { k: 'run', dir, first: true, ...mark() }; held.current.clear(); } } else { auto.current = null; if (!go({ k: 'move', dir }) && u.dir !== dir) { u.dir = dir; S.sync(g); } return; } }
      if (held.current.has('KeyX')) { go({ k: 'wait' }, 0.6); return; }
      const a = auto.current; if (!a) return;
      const news = foesSeen(g).some(f => !a.foes.has(f.id)); if (news || u.hp < a.hp) { auto.current = null; return; } a.hp = u.hp;
      if (a.k === 'rest') { if (u.hp >= u.max || g.belly < 15 || u.c.psn) { auto.current = null; return; } go({ k: 'wait' }, 0.35); return; }
      let dir: number | null = null;
      if (a.k === 'run') { dir = runDir(g, a.dir, a.first); if (dir !== null) { a.dir = dir; a.first = false; } }
      else if (a.k === 'go') { dir = a.x === u.x && a.y === u.y ? null : stepNear(g, a.x, a.y); }
      else { const t = exploreGoal(g); if (!t) { S.say(g.stairs ? '이 층은 모두 둘러보았다.' : '더 둘러볼 곳이 없다.'); auto.current = null; return; } dir = stepNear(g, t.x, t.y); if (t.stairs && Math.max(Math.abs(t.x - u.x), Math.abs(t.y - u.y)) <= 1) { auto.current = null; S.say('이 층은 모두 둘러보았다. 계단이다. (F로 올라가기)', true); } }
      if (dir === null || !go({ k: 'move', dir }, 0.5)) auto.current = null;
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); if (back) music(back); };
  }, []);
  useEffect(() => { const c = mm.current?.getContext('2d'); if (c) drawMini(c, g, 5); });

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement; if (t?.tagName === 'INPUT' || e.ctrlKey || e.metaKey || e.altKey || howtoOpen()) return; shift.current = e.shiftKey;
      if (KEYDIR[e.code] || e.code === 'KeyX') { e.preventDefault(); if (g.asks.length || g.over) return; if (!e.repeat && !held.current.has(e.code)) { if (!held.current.size) since.current = performance.now(); held.current.add(e.code); } return; }
      if (e.repeat) return;
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyU') { if (g.asks.length || g.over) return; e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur?.(); if (!busy()) attack(R.current.sel); }
      else if (e.code === 'KeyF') { e.preventDefault(); if (!busy()) under(); } else if (e.code === 'KeyG') { e.preventDefault(); if (auto.current) auto.current = null; else look(); }
    }, up = (e: KeyboardEvent) => { shift.current = e.shiftKey; held.current.delete(e.code); }, off = () => held.current.clear();
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', off); return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', off); };
  }, []);
  const cell = (e: React.PointerEvent): [number, number] => { const r = cv.current!.getBoundingClientRect(), [cx, cy] = S.cam(performance.now()); return [Math.floor((((e.clientX - r.left) / r.width) * COLS * T + cx) / T), Math.floor((((e.clientY - r.top) / r.height) * ROWS * T + cy) / T)]; };
  const press = (e: React.PointerEvent) => {
    if (e.button !== 0 || busy() || g.over || g.asks.length || !h) { auto.current = null; return; } if (auto.current) { auto.current = null; return; }
    const [x, y] = cell(e), u = unitAt(g, x, y); if (x === h.x && y === h.y) { under(); return; }
    if (u && (u.side === 1 || (u.side === 2 && g.shop?.angry)) && sees(g, h, x, y)) { if (reaches(g, sel, u)) attack(sel, u); else { const d = stepNear(g, x, y); if (d !== null) go({ k: 'move', dir: d }); } return; }
    auto.current = { k: 'go', x, y, ...mark() };
  };

  const near = h && foesSeen(g).concat(g.units.filter(u => u.side === 1 && u.nap && sees(g, h, u.x, u.y))).sort((a, b) => Math.max(Math.abs(a.x - h.x), Math.abs(a.y - h.y)) - Math.max(Math.abs(b.x - h.x), Math.abs(b.y - h.y)))[0];
  const b = slot !== null ? g.bag[slot] : undefined, def = b && !isTm(b.id) ? ITEMS[b.id] : undefined, team = h ? party(g) : [], pick = team.find(u => u.id === who), foot = h && g.items.find(i => i.x === h.x && i.y === h.y), onStairs = h && g.stairs?.[0] === h.x && g.stairs[1] === h.y, owe = debt(g);
  const use = (a: Action) => { auto.current = null; if (go(a)) setSlot(null); };
  return <div className="dg-wrap">
    <div className="col" style={{ gap: 0, minWidth: 0 }}>
      <div className="dg-stage">
        <canvas ref={cv} width={COLS * T * K} height={ROWS * T * K} data-no-back onPointerDown={press} onPointerMove={e => { hover.current = cell(e); }} onPointerLeave={() => { hover.current = null; }} />
        <canvas ref={lcv} width={COLS * T * K} height={ROWS * T * K} className="dg-light" aria-hidden />
        {b && slot !== null && !g.over && !g.asks.length && <div className="dg-item"><b>{itemName(b.id, b.n)}{b.price ? ` (${b.price}코인, 값을 치르기 전)` : ''}</b><span>{def ? def.desc : (() => { const d = dmove(b.id.slice(3))!; return `${moveNote(d)} · ${REACH_KO[d.reach]} · 한 번 쓰면 사라진다.`; })()}</span>
          <span className="row wrap" style={{ gap: 4 }}>
            {!b.price && (def?.kind === 'held' ? team.map(u => <button key={u.id} className="btn small" onClick={() => { go({ k: 'give', i: slot, to: u.id }); setSlot(null); }}>{nameOf(u)}에게</button>) : (isTm(b.id) || (def?.kind === 'berry' && b.id !== 'x')) ? team.map(u => { const no = useBlock(g, slot, u.id); return <button key={u.id} className="btn small" disabled={!!no} title={no} onClick={() => use({ k: 'item', i: slot, to: u.id })}>{nameOf(u)}</button>; }) : !useBlock(g, slot) && <button className="btn small primary" onClick={() => use({ k: 'item', i: slot })}>{def?.kind === 'food' || def?.kind === 'seed' ? '먹기' : '쓰기'}</button>)}
            {!b.price && <button className={'btn small' + (thrown(b.id) ? ' primary' : '')} onClick={() => { if (!busy()) go({ k: 'throw', i: slot, dir: throwDir(g) }); }}>던지기</button>}
            {inShop(g) && !b.price && <button className="btn small" onClick={() => { go({ k: 'sell', i: slot }); setSlot(null); }}>팔기 {sellPrice(b)}</button>}
            <button className="btn small" disabled={!!foot} onClick={() => use({ k: 'drop', i: slot })}>내려놓기</button>
          </span></div>}
        {g.over ? <End g={g} earned={earned} done={done} again={again} /> : g.asks[0] && idle.current && <AskBox key={g.asks[0].k + g.turn + g.asks.length} g={g} a={g.asks[0]} reply={reply} />}
      </div>
      <div className="dg-log" ref={logBox} aria-live="polite" />
    </div>
    <div className="dg-side">
      <div className="spread" style={{ gap: 6 }}><b style={{ fontSize: 14 }}>{Math.max(1, g.floor)}층 {zoneOf(Math.max(1, g.floor)).name}</b><span className="row" style={{ gap: 4 }}><button className="btn small" disabled={!!g.over} onClick={rest}>쉬었다 하기</button><button className="btn small" disabled={!!g.over} onClick={() => { if (!busy() && confirm('탐험을 포기할까요? 이번 탐험은 여기서 끝나요.')) quit(); }}>포기</button></span></div>
      <canvas ref={mm} className="dg-mini" width={W * 5} height={H * 5} />
      <div className="row" style={{ gap: 8 }}><span title="배가 0이 되면 HP가 줄어요">배 <b style={{ color: g.belly <= 20 ? '#d8452e' : undefined }}>{Math.ceil(g.belly)}</b> / {g.bellyMax}</span><span>코인 <b>{g.money}</b></span>{owe > 0 && <span className="chip warn">치를 값 {owe}</span>}</div>
      {team.map(u => <button key={u.id} type="button" className={'dg-who' + (who === u.id ? ' on' : '')} onClick={() => setWho(w => (w === u.id ? null : u.id))}><Face sp={u.sp} size={u.id === 1 ? 40 : 28} /><span className="col" style={{ gap: 2, minWidth: 0 }}><span className="spread"><b>{nameOf(u)}</b><span>Lv.{u.lv}{u.item && <ItemIcon id={iconOf(u.item)} size={16} />}</span></span><Bar v={u.hp} max={u.max} c={hpColor(u.hp, u.max)} />{u.id === 1 && <span className="spread" style={{ fontSize: 11 }}><span>HP {u.hp} / {u.max}</span><span>{(['slp', 'par', 'brn', 'psn', 'conf', 'bind', 'fast'] as const).filter(c => u.c[c]).map(c => ({ slp: '잠듦', par: '마비', brn: '화상', psn: '독', conf: '혼란', bind: '속박', fast: '재빠름' })[c]).join(' ')}</span></span>}<Bar v={u.xp} max={needXp(u.lv)} c="#58a8e8" thin /></span></button>)}
      {pick && <div className="dg-item"><Types sp={pick.sp} /><span>{koAbility(pick.ab)}{ABILITY[pick.ab] ? `: ${ABILITY[pick.ab]}` : ''}</span>{pick.id !== 1 && <span>{pick.moves.map(m => `${koMove(m.id)} ${m.pp}`).join(' · ')}</span>}{nextStage(pick.sp) && <span className="muted">Lv.{nextStage(pick.sp)![1]}에 {koSpecies(nextStage(pick.sp)![0])}</span>}{pick.item && <span>{ITEMS[pick.item]!.ko}: {ITEMS[pick.item]!.desc}</span>}<span className="row wrap" style={{ gap: 4 }}>{pick.item && <button className="btn small" disabled={g.bag.length >= bagSize(g)} onClick={() => go({ k: 'strip', to: pick.id })}>도구 빼기</button>}{pick.id !== 1 && <button className="btn small" onClick={() => { if (confirm(`${nameOf(pick)}${josaWa(nameOf(pick))} 헤어질까요?`)) { go({ k: 'part', unit: pick.id }); setWho(null); } }}>헤어지기</button>}</span></div>}
      {h && <div className="dg-moves" data-numkeys={g.asks.length || g.over ? undefined : true}>{h.moves.map((m, i) => { const d = dmove(m.id)!, x = near && !d.status ? typeMult(d, near) : 1, hit = near && reaches(g, i); return <button key={m.id} type="button" className={'dg-move' + (sel === i ? ' on' : '') + (m.pp ? '' : ' empty')} style={{ borderLeftColor: TYPE_COLOR[d.type] }} title={`${moveNote(d)} · ${REACH_KO[d.reach]}`} onClick={() => { if (!busy()) attack(i); }}><b>{koMove(m.id)}</b><span>{d.status ? '변화' : Math.round(d.bp)} · {REACH_KO[d.reach]}</span><br /><span>PP {m.pp}/{d.pp}</span> <span className={hit ? 'reach' : 'muted'}>{near ? (d.reach === 'self' ? '나에게' : !hit ? '안 닿음' : x > 1 ? '굉장함' : !x ? '효과 없음' : x < 1 ? '별로' : '닿음') : koType(d.type)}</span></button>; })}</div>}
      <div className="dg-acts"><button className={'btn small' + (sel < 0 ? ' primary' : '')} onClick={() => { if (!busy()) attack(-1); }}>평타</button><button className={'btn small' + (onStairs || (foot && foot.price) ? ' primary' : '')} disabled={!onStairs && !foot} onClick={() => { if (!busy()) under(); }}><Kbd k="F" />{onStairs ? '올라가기' : foot?.price ? `집기 ${foot.price}` : '줍기'}</button><button className="btn small" onClick={look}><Kbd k="G" />둘러보기</button><button className="btn small" disabled={!h || h.hp >= h.max} onClick={() => { if (foesSeen(g).length) S.say('가까이에 적이 있어 쉴 수 없다.'); else auto.current = { k: 'rest', ...mark() }; }}><Kbd k="X" />쉬기</button>{owe > 0 && inShop(g) && <button className="btn small primary" disabled={g.money < owe} onClick={() => go({ k: 'pay' })}>값 치르기 {owe}</button>}</div>
      <div className="col" style={{ gap: 4 }}><span className="spread"><b>가방</b><span className="muted">{g.bag.length} / {bagSize(g)}</span></span><div className="dg-bag">{Array.from({ length: Math.max(bagSize(g), g.bag.length) }, (_, i) => { const it = g.bag[i]; return <button key={i} type="button" className={'dg-slot' + (slot === i ? ' on' : '') + (it?.price ? ' owe' : '')} disabled={!it} title={it ? itemName(it.id, it.n) : undefined} onClick={() => setSlot(s => (s === i ? null : i))}>{it && <ItemIcon id={iconOf(it.id)} size={24} />}{it?.n && <small>{it.n}</small>}</button>; })}</div></div>
      {g.perks.length > 0 && <span className="row wrap" style={{ gap: 3 }}>{g.perks.map(p => <span key={p} className="td-relic" title={`${PERKS[p]!.ko}: ${PERKS[p]!.desc}`}><ItemIcon id={PERKS[p]!.icon} size={20} /></span>)}</span>}
    </div>
  </div>;
}
const josaWa = (w: string) => { const c = w.charCodeAt(w.length - 1); return c >= 0xac00 && (c - 0xac00) % 28 ? '과' : '와'; };

/** What the dungeon asks: whom to be, what to forget, whom to take along, what to do about the bill. */
function AskBox({ g, a, reply }: { g: Dungeon; a: Ask; reply: (v: number) => void }) {
  const Move = ({ id, pp }: { id: string; pp?: number }) => { const d = dmove(id)!; return <span className="td-chip" style={{ borderLeftColor: TYPE_COLOR[d.type] }}>{koMove(id)} <span className="muted">{moveNote(d)} · {REACH_KO[d.reach]} · PP {pp ?? d.pp}</span></span>; };
  if (a.k === 'hero') return <div className="dg-ask"><div className="dg-box"><b style={{ fontSize: 16 }}>누구와 함께 던전에 들어갈까요?</b><div className="dg-cards" data-numkeys>{a.list.map((s, i) => <button key={s} type="button" className="dg-card" onClick={() => reply(i)}><Face sp={s} size={80} /><b>{koSpecies(s)}</b><Types sp={s} /><span className="col" style={{ gap: 3 }}>{movesFor(s, 5).map(m => <span key={m} className="td-chip" style={{ borderLeftColor: TYPE_COLOR[dmove(m)!.type] }}>{koMove(m)}</span>)}</span><span className="muted">{lineOf(s)}</span></button>)}</div></div></div>;
  if (a.k === 'perk') return <div className="dg-ask"><div className="dg-box"><b style={{ fontSize: 16 }}>신비한 힘이 느껴진다. 하나를 골라요.</b><div className="dg-cards" data-numkeys>{a.list.map((p, i) => <button key={p} type="button" className="dg-card" onClick={() => reply(i)}><ItemIcon id={PERKS[p]!.icon} size={44} /><b>{PERKS[p]!.ko}</b><span>{PERKS[p]!.desc}</span></button>)}</div></div></div>;
  if (a.k === 'learn') { const u = g.units.find(x => x.id === a.unit)!; return <div className="dg-ask"><div className="dg-box"><b style={{ fontSize: 15 }}>새 기술을 배울 수 있다. 어떤 기술을 잊을까요?</b><Move id={a.move} /><div className="col" style={{ gap: 5 }} data-numkeys>{u.moves.map((m, i) => <button key={m.id} type="button" className="btn" onClick={() => reply(i)}><Move id={m.id} pp={m.pp} /></button>)}<button type="button" className="btn" onClick={() => reply(-1)}>배우지 않는다</button></div></div></div>; }
  if (a.k === 'join') return <div className="dg-ask"><div className="dg-box" style={{ maxWidth: 440 }}><div className="row" style={{ gap: 10, flexWrap: 'nowrap' }}><Face sp={a.unit.sp} size={80} /><div className="col" style={{ gap: 4 }}><b style={{ fontSize: 15 }}>{koSpecies(a.unit.sp)} Lv.{a.unit.lv}</b><Types sp={a.unit.sp} /><span>동료가 되고 싶어 하는 눈치다!</span></div></div><span className="row wrap" style={{ gap: 3 }}>{a.unit.moves.map(m => <Move key={m.id} id={m.id} />)}</span><span className="muted">{koAbility(a.unit.ab)}{ABILITY[a.unit.ab] ? `: ${ABILITY[a.unit.ab]}` : ''} · 동료 {party(g).length - 1} / 3</span><div className="row" style={{ gap: 6 }} data-numkeys><button className="btn primary" onClick={() => reply(0)}>함께 간다</button><button className="btn" onClick={() => reply(1)}>혼자 돌려보낸다</button></div></div></div>;
  if (a.k === 'leave') { const n = debt(g); return <div className="dg-ask"><div className="dg-box" style={{ maxWidth: 440 }}><div className="row" style={{ gap: 10, flexWrap: 'nowrap' }}><Face sp="kecleon" size={80} /><span style={{ fontSize: 14 }}>「손님, 아직 값을 치르지 않으셨어요! 모두 {n}코인입니다.」<br /><span className="muted">가진 코인 {g.money}</span></span></div><div className="col" style={{ gap: 5 }} data-numkeys><button className="btn primary" disabled={g.money < n} onClick={() => reply(0)}>{n}코인을 치른다</button><button className="btn" onClick={() => { if (confirm('값을 치르지 않고 나가면 아주 센 켈리몬들이 쫓아와요. 정말 그냥 나갈까요?')) reply(1); }}>그냥 나간다</button><button className="btn" onClick={() => reply(2)}>더 둘러본다</button></div></div></div>; }
  return <div className="dg-ask"><div className="dg-box" style={{ maxWidth: 480 }}><div className="row" style={{ gap: 10, flexWrap: 'nowrap' }}><Face sp={a.sp} size={80} /><span style={{ fontSize: 14 }}><b>{koSpecies(a.sp)}</b><br />「{a.say}」</span></div><div className="col" data-numkeys><button className="btn primary" onClick={() => reply(0)}>맞선다</button></div></div></div>;
}
function End({ g, earned, done, again }: { g: Dungeon; earned: number; done: () => void; again: () => void }) {
  const h = hero(g), met = [...new Set(g.joined)], win = g.over === 'win'; useEffect(() => { mini.sound(win ? 'jackpot' : 'lose'); }, []);
  return <div className="dg-ask"><div className="dg-box" style={{ alignItems: 'center', textAlign: 'center', minWidth: 320 }}><b style={{ fontSize: 20 }}>{win ? '던전 완주!' : `${g.floor}층에서 탐험이 끝났다`}</b>{h && <Face sp={h.sp} size={80} />}{h && <span>{win ? `레벨 ${h.lv}의 ${iga(nameOf(h))} 하늘탑 꼭대기에 올랐다!` : `${nameOf(h)} Lv.${h.lv}${g.why ? ` · ${g.why}` : ''}`}</span>}<span className="row wrap" style={{ gap: 5, justifyContent: 'center' }}><span className="chip">지나온 층 {clearedFloors(g)}</span><span className="chip">쓰러뜨린 포켓몬 {g.kos}</span><span className="chip">{g.turn}턴</span>{earned > 0 && <span className="chip">{earned.toLocaleString()} TP</span>}</span>{met.length > 0 && <span className="col" style={{ gap: 4, alignItems: 'center' }}><span className="muted">이번에 만난 동료 (다음부터 주인공으로도 나와요)</span><span className="row wrap" style={{ gap: 4, justifyContent: 'center' }}>{met.map(s => <Face key={s} sp={s} size={36} />)}</span></span>}<div className="row" style={{ gap: 8 }} data-numkeys><button className="btn primary" onClick={again}>다시 떠난다</button><button className="btn" onClick={done}>처음 화면으로</button></div></div></div>;
}
