// One 작전 of the tower defense on screen: the field (ui/components/front/scene.ts), what is in hand, and the hands. The battle is game/games/front; nothing here decides anything.
//   Placing: press a Pokemon below (or its number), press a lit cell, then say which way it looks: drag away from the cell, press once more on that side, or use the arrow keys.
//   Time runs slowly while a Pokemon is in hand. Press a Pokemon that stands to see its 기술 and to take it back.
import { Rich, GIcon } from '../RichText';
import { useEffect, useMemo, useRef, useState } from 'react';
import { koMove, koSpecies } from '../../../game/dex';
import { cellAt, DT, mapH, mapW, newBattle, open, place, placeProblem, POS_KO, priceOf, reachCells, ready, result, retreat, setAuto, skillText, step, unitStats, useSkill, type Battle, type BattleCfg, type Result, type Unit } from '../../../game/games/front';
import { mmove } from '../../../game/games/maze/moves';
import { playCry } from '../../audio';
import { TYPE_COLOR } from '../../battleAnim';
import { askYes } from '../../ask';
import { howtoOpen } from '../bits';
import { Kbd } from '../Kbd';
import { CELL, FrontScene, type Hint } from '../front/scene';
import { MonPic, RangeGrid, Stars, whereKo } from '../front/parts';
import { legendSe } from '../legend/se';
import { ELEMENT } from '../../../game/games/maze/moves';

const BASE = import.meta.env.BASE_URL, KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '='];
const WAY_SE: Record<string, string> = { arc: 'cut', dash: 'cut', beam: 'beam', cone: 'breath', burst: 'wave', fall: 'fall', bolt: 'shot', self: 'shot' };
/** The way a Pokemon put on a cell would look if nobody said: where most of the road it reaches lies. */
function bestDir(b: Battle, i: number, x: number, y: number): number { const c = b.bench[i]!; let best = 0, top = -1; for (let d = 0; d < 4; d++) { const n = reachCells(b.map, c.sub, b.rules.rangeCut ? 0 : c.m.e, x, y, d).filter(([a, q]) => cellAt(b.map, a, q).walk).length; if (n > top) { top = n; best = d; } } return best; }
const WHY: Record<string, string> = { cost: '배치 코스트가 모자라요.', limit: '더는 내보낼 수 없어요 (배치 상한).', wait: '아직 돌아오는 중이에요.', out: '이미 나가 있어요.', cell: '그 칸에는 설 수 없어요.', busy: '누가 서 있는 칸이에요.' };

export function DefenseField({ cfg, title, note, onLives, onEnd }: { cfg: BattleCfg; title: string; note?: string; onLives: (lives: number) => void; onEnd: (res: Result) => void }) {
  const cv = useRef<HTMLCanvasElement>(null), B = useRef<Battle | null>(null), S = useRef<FrontScene | null>(null), [, redraw] = useState(0), [msg, setMsg] = useState('');
  const ui = useRef({ hold: -1, put: null as { i: number; x: number; y: number; dir: number; down: [number, number] | null } | null, sel: 0, over: null as [number, number] | null, speed: 1, paused: false, drag: false, done: false, endAt: 0 });
  if (!B.current) B.current = newBattle(cfg);
  const b = B.current, U = ui.current, picture = `${BASE}front/maps/${b.map.id}.png`;
  const say = (m: string) => { setMsg(m); if (m) setTimeout(() => setMsg(q => (q === m ? '' : q)), 1800); };
  const spots = useMemo(() => new Map<number, [number, number][]>(), []);
  const spotsOf = (i: number) => { const key = i * 1000 + b.units.length; let l = spots.get(key); if (!l) { l = []; for (let y = 0; y < mapH(b.map); y++) for (let x = 0; x < mapW(b.map); x++) { const p = placeProblem(b, i, x, y, true); if (!p) l.push([x, y]); } if (spots.size > 80) spots.clear(); spots.set(key, l); } return l; };
  /** What the field shows of the hands. */
  const hint = (): Hint => {
    if (U.put) { const p = U.put, c = b.bench[p.i]!; return { reach: reachCells(b.map, c.sub, b.rules.rangeCut ? 0 : c.m.e, p.x, p.y, p.dir), ghost: { form: c.mon.stages[c.m.e]!, x: p.x, y: p.y, dir: p.dir } }; }
    if (U.hold >= 0) { const c = b.bench[U.hold]!, l = spotsOf(U.hold), o = U.over, okAt = o && l.some(q => q[0] === o[0] && q[1] === o[1]); if (o && okAt) { const d = bestDir(b, U.hold, o[0], o[1]); return { spots: l, reach: reachCells(b.map, c.sub, b.rules.rangeCut ? 0 : c.m.e, o[0], o[1], d), ghost: { form: c.mon.stages[c.m.e]!, x: o[0], y: o[1], dir: d } }; } return { spots: l, ghost: o && cellAt(b.map, o[0], o[1]).put ? { form: c.mon.stages[c.m.e]!, x: o[0], y: o[1], dir: 0, bad: true } : null }; }
    const u = b.units.find(q => q.id === U.sel); if (u) return { sel: u.id, reach: u.cells.map(c => [c % b.w, Math.floor(c / b.w)] as [number, number]) }; return {};
  };
  const drop = () => { U.hold = -1; U.put = null; U.drag = false; };
  const hand = (i: number) => { const c = b.bench[i]; if (!c || b.over) return; if (c.state === 'out') { drop(); U.sel = c.uid; redraw(n => n + 1); return; } if (c.state === 'wait') return say(WHY.wait!); if (U.hold === i && !U.put) { drop(); redraw(n => n + 1); return; } if (b.units.length >= b.limit) return say(WHY.limit!); U.put = null; U.hold = i; U.sel = 0; redraw(n => n + 1); };
  const setDown = (dir: number) => { const p = U.put; if (!p) return; const why = placeProblem(b, p.i, p.x, p.y); if (why) { say(WHY[why] ?? ''); if (why !== 'cost') drop(); redraw(n => n + 1); return; } if (place(b, p.i, p.x, p.y, dir)) { const c = b.bench[p.i]!; playCry(c.mon.stages[c.m.e]!); U.sel = c.uid; drop(); redraw(n => n + 1); } };
  const cast = (slot: 3 | 4) => { const u = b.units.find(q => q.id === U.sel); if (u && useSkill(b, u.id, slot)) redraw(n => n + 1); };
  const back = () => { const u = b.units.find(q => q.id === U.sel); if (u && retreat(b, u.id)) { U.sel = 0; redraw(n => n + 1); } };

  // the frames
  useEffect(() => {
    const sc = new FrontScene(cv.current!, b, picture); S.current = sc; sc.synced(); let raf = 0, last = performance.now(), acc = 0, shown = 0;
    const e2e = /[?&]e2e/.test(location.search); (window as unknown as { __ptTd?: unknown }).__ptTd = e2e ? { ...((window as unknown as { __ptTd?: object }).__ptTd ?? {}), b, sc, ui: U, hand, setDown, cell: (x: number, y: number) => { U.over = [x, y]; if (U.hold >= 0 && spotsOf(U.hold).some(q => q[0] === x && q[1] === y)) U.put = { i: U.hold, x, y, dir: bestDir(b, U.hold, x, y), down: null }; } } : undefined;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000); last = now; if (howtoOpen()) return;
      const k = U.paused ? 0 : U.hold >= 0 || U.put ? 0.12 : U.speed; acc += dt * k; let lives = b.lives;
      while (acc >= DT && !b.over) { const ev = step(b); acc -= DT; sc.synced(); sc.tell(ev);
        for (const e of ev) { if (e.k === 'skill' && e.slot >= 3) { const m = mmove(e.move); if (m) legendSe(`${WAY_SE[m.way] ?? 'shot'}.${ELEMENT[m.type] ?? 'normal'}`, 180); } else if (e.k === 'atk' && e.slot <= 2) { const m = mmove(e.move); if (m) legendSe(`${WAY_SE[m.way] ?? 'shot'}.${ELEMENT[m.type] ?? 'normal'}`, 900); } else if (e.k === 'phase') { legendSe('mega'); const f = b.foes.find(q => q.id === e.f); if (f) playCry(f.d.sp); } else if (e.k === 'leak' && e.n > 0) legendSe('broke'); else if (e.k === 'boom') legendSe('blast.fire', 300); else if (e.k === 'kill' && e.tier === 3) legendSe('quake'); else if (e.k === 'spawn') { const f = b.foes.find(q => q.id === e.f); if (f && f.d.tier === 3) playCry(f.d.sp); } }
        if (b.lives < lives) { lives = b.lives; onLives(Math.max(0, b.lives)); } }
      if (b.over) acc = 0; sc.alpha = b.over ? 1 : acc / DT; sc.hint = hint(); sc.step(dt * (U.paused ? 0 : Math.max(k, 0.12))); sc.draw();
      if (b.over && !U.endAt) { U.endAt = now + 1500; drop(); redraw(n => n + 1); } if (U.endAt && now >= U.endAt && !U.done) { U.done = true; onEnd(result(b)); }
      if (now - shown > 110) { shown = now; redraw(n => n + 1); }
    };
    raf = requestAnimationFrame(frame); return () => { cancelAnimationFrame(raf); S.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // the hands: the pointer anywhere (a Pokemon dragged up from below is followed too), keys
  useEffect(() => {
    const cellOf = (e: { clientX: number; clientY: number }): { c: [number, number] | null; px: number; py: number } => { const r = cv.current!.getBoundingClientRect(), px = ((e.clientX - r.left) / r.width) * mapW(b.map) * CELL, py = ((e.clientY - r.top) / r.height) * mapH(b.map) * CELL, x = Math.floor(px / CELL), y = Math.floor(py / CELL); return { c: px >= 0 && py >= 0 && x < mapW(b.map) && y < mapH(b.map) ? [x, y] : null, px, py }; };
    const dirTo = (p: { x: number; y: number }, px: number, py: number, min = 12): number | null => { const dx = px - (p.x + 0.5) * CELL, dy = py - (p.y + 0.5) * CELL; if (Math.hypot(dx, dy) < min) return null; return Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3; };
    const move = (e: PointerEvent) => { const q = cellOf(e); U.over = q.c; if (U.put) { const d = dirTo(U.put, q.px, q.py); if (d !== null) U.put.dir = d; } };
    const up = (e: PointerEvent) => { const q = cellOf(e);
      if (U.put?.down) { const far = Math.hypot(q.px - U.put.down[0], q.py - U.put.down[1]) > 12; U.put.down = null; if (far) setDown(U.put.dir); return; }
      if (U.drag && U.hold >= 0 && !U.put) { U.drag = false; if (q.c && spotsOf(U.hold).some(s => s[0] === q.c![0] && s[1] === q.c![1])) { U.put = { i: U.hold, x: q.c[0], y: q.c[1], dir: bestDir(b, U.hold, q.c[0], q.c[1]), down: null }; redraw(n => n + 1); } } };
    const down = (e: PointerEvent) => { if (e.button === 2) return; const q = cellOf(e); if (!q.c || b.over) return; e.preventDefault();
      if (U.put) { const d = dirTo(U.put, q.px, q.py, 10); setDown(d ?? U.put.dir); return; }
      const at = b.units.find(u => u.x === q.c![0] && u.y === q.c![1]);
      if (U.hold >= 0) { if (spotsOf(U.hold).some(s => s[0] === q.c![0] && s[1] === q.c![1])) { U.put = { i: U.hold, x: q.c[0], y: q.c[1], dir: bestDir(b, U.hold, q.c[0], q.c[1]), down: [q.px, q.py] }; redraw(n => n + 1); } else if (at) { drop(); U.sel = at.id; redraw(n => n + 1); } else say(WHY[placeProblem(b, U.hold, q.c[0], q.c[1], true) ?? 'cell'] ?? ''); return; }
      U.sel = at ? at.id : 0; redraw(n => n + 1); };
    const menu = (e: MouseEvent) => { if (U.hold >= 0 || U.put || U.sel) { e.preventDefault(); e.stopPropagation(); if (U.put) U.put = null; else if (U.hold >= 0) drop(); else U.sel = 0; redraw(n => n + 1); } };
    const key = (e: KeyboardEvent) => { if (e.repeat || howtoOpen() || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key, i = KEYS.indexOf(k); let on = true;
      if (i >= 0 && i < b.bench.length) hand(i);
      else if (U.put && ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'd', 's', 'a', 'w'].includes(k)) setDown(['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'd', 's', 'a', 'w'].indexOf(k) % 4);
      else if (U.put && (k === 'Enter' || k === ' ')) setDown(U.put.dir);
      else if (k === ' ') { U.paused = !U.paused; redraw(n => n + 1); } else if (k === 'f') { U.speed = U.speed === 1 ? 2 : 1; redraw(n => n + 1); }
      else if (k === 'Escape') { if (U.put) U.put = null; else if (U.hold >= 0) drop(); else if (U.sel) U.sel = 0; else on = false; redraw(n => n + 1); }
      else if (k === 'z') cast(3); else if (k === 'x') cast(4); else if (k === 'r') back(); else if (k === 'c') { const u = b.units.find(q => q.id === U.sel); if (u) { setAuto(b, u.id, !u.auto3); redraw(n => n + 1); } }
      else if (k === 'Tab') { const l = [...b.units].sort((a, c) => a.i - c.i); if (l.length) { const j = l.findIndex(u => u.id === U.sel); drop(); U.sel = l[(j + 1) % l.length]!.id; redraw(n => n + 1); } }
      else on = false; if (on) { e.preventDefault(); e.stopPropagation(); } };
    const c = cv.current!; c.addEventListener('pointerdown', down); window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); c.addEventListener('contextmenu', menu); window.addEventListener('keydown', key, true);
    return () => { c.removeEventListener('pointerdown', down); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); c.removeEventListener('contextmenu', menu); window.removeEventListener('keydown', key, true); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const sel = b.units.find(q => q.id === U.sel) ?? null, held = U.put ? b.bench[U.put.i]! : U.hold >= 0 ? b.bench[U.hold]! : null, left = b.total - b.kills - b.leaked, cost = Math.floor(b.cost);
  return <div className="tdx-field">
    <div className="tdx-top">
      <span className="tdx-title"><b>{title}</b>{note && <span className="muted"> · {note}</span>}</span>
      <span className={'chip' + (b.lives <= 2 ? ' warn' : '')} title="목숨: 적을 놓치면 줄어들고, 0이 되면 끝나요."><GIcon id="res_life" size={14} /> {Math.max(0, b.lives)}</span>
      <span className="chip tdx-cost" title="배치 코스트: 1초에 1씩 차요."><i style={{ width: `${(b.cost - cost) * 100}%` }} /><b>코스트 {cost}</b></span>
      <span className="chip" title="한 번에 서 있을 수 있는 수">배치 {b.units.length} / {b.limit}</span>
      <span className="chip" title="남은 적">적 {left} / {b.total}</span>
      <span className="row" style={{ gap: 4, marginLeft: 'auto' }}><button className={'btn small' + (U.paused ? ' primary' : '')} onClick={() => { U.paused = !U.paused; redraw(n => n + 1); }}><Kbd k="Space" /> {U.paused ? '이어서' : '멈춤'}</button><button className={'btn small' + (U.speed === 2 ? ' primary' : '')} onClick={() => { U.speed = U.speed === 1 ? 2 : 1; redraw(n => n + 1); }}><Kbd k="F" /> {U.speed}배속</button>
        <button className="btn small" onClick={async () => { const was = U.paused; U.paused = true; if (await askYes('작전을 포기할까요? 이번 도전이 여기서 끝나요.')) { if (!U.done) { U.done = true; onEnd({ ...result(b), win: false, over: true, lives: 0 }); } } else U.paused = was; }}>포기</button></span>
    </div>
    <div className="tdx-stage" style={{ aspectRatio: `${mapW(b.map)} / ${mapH(b.map)}`, maxWidth: `calc((100vh - 400px) * ${(mapW(b.map) / mapH(b.map)).toFixed(3)})` }}>
      <canvas ref={cv} />
      {(held || msg) && <div className="tdx-tip">{msg || (U.put ? '어느 쪽을 볼까요? 그쪽으로 끌거나 한 번 더 눌러요.' : `${koSpecies(held!.mon.stages[held!.m.e]!)}: 빛나는 칸을 눌러요 (${whereKo(held!.sub)}).`)}</div>}
      {U.paused && !b.over && <div className="tdx-banner">멈춤</div>}
      {b.over && <div className={'tdx-banner ' + b.over}>{b.over === 'win' ? '작전 성공!' : '막아 내지 못했다…'}</div>}
    </div>
    <div className="tdx-bench">{b.bench.map((c, i) => { const form = c.mon.stages[c.m.e]!, price = priceOf(b, i), u = c.state === 'out' ? b.units.find(q => q.id === c.uid) : null, cant = c.state === 'ready' && (b.cost < price || b.units.length >= b.limit);
      return <button key={i} type="button" className={'tdx-unit ' + c.state + (U.hold === i || U.put?.i === i ? ' held' : '') + (u && u.id === U.sel ? ' sel' : '') + (cant ? ' cant' : '')} onPointerDown={e => { if (e.button !== 0) return; hand(i); U.drag = U.hold === i; }} title={`${koSpecies(form)} · ${POS_KO[c.sub.pos]} ${c.sub.ko}`}>
        <span className="tdx-key"><Kbd k={KEYS[i] ?? ''} /></span><MonPic sp={form} size={44} /><span className="tdx-uname">{koSpecies(form)}</span>
        {c.state === 'wait' ? <span className="tdx-wait">{Math.ceil(c.wait)}초</span> : u ? <span className="tdx-hp"><i style={{ width: `${Math.max(0, (u.hp / u.max) * 100)}%` }} /></span> : <span className={'tdx-price' + (b.cost < price ? ' no' : '')}>{price}</span>}
      </button>; })}</div>
    <div className="tdx-info">{sel ? <UnitInfo b={b} u={sel} cast={cast} back={back} auto={() => { setAuto(b, sel.id, !sel.auto3); redraw(n => n + 1); }} />
      : held ? (() => { const e = held.m.e, st = unitStats(held.mon, e, held.m.k); return <div className="row" style={{ gap: 10, alignItems: 'center', flexWrap: 'wrap' }}><MonPic sp={held.mon.stages[e]!} size={48} /><div className="col" style={{ gap: 1 }}><b>{koSpecies(held.mon.stages[e]!)} <Stars e={e} /></b><span><GIcon id={`pos_${held.sub.pos}`} size={16} /> {POS_KO[held.sub.pos]} · {held.sub.ko} · {whereKo(held.sub)} · 저지 {st.block}</span><span className="muted" style={{ fontSize: 12 }}><Rich t={held.sub.desc} g="td" /></span></div><RangeGrid sub={held.sub} e={b.rules.rangeCut ? 0 : e} cell={10} /><span className="muted" style={{ fontSize: 12 }}><Kbd k="Esc" /> 내려놓기 · 방향은 <Kbd k="←↑→↓" /></span></div>; })()
      : <span className="muted" style={{ fontSize: 13 }}>아래 포켓몬을 누르고(또는 숫자 키) 빛나는 칸에 세운 뒤 볼 방향을 정해요. 지상 칸에 선 포켓몬은 저지 수만큼 적을 막아서고, 언덕 칸에 선 포켓몬은 막지 않고 멀리서 공격해요. 서 있는 포켓몬을 누르면 기술을 쓰거나 철수시킬 수 있어요. 포켓몬을 든 동안에는 시간이 천천히 흘러요.</span>}</div>
  </div>;
}

/** A Pokemon that stands on the field: its gauges, its charged 기술, the way back. */
function UnitInfo({ b, u, cast, back, auto }: { b: Battle; u: Unit; cast: (s: 3 | 4) => void; back: () => void; auto: () => void }) {
  const c = b.bench[u.i]!, base = c.m.cost ?? unitStats(c.mon, c.m.e, c.m.k).cost;
  return <div className="tdx-sel">
    <div className="row" style={{ gap: 8, alignItems: 'center', minWidth: 0 }}><MonPic sp={u.form} size={48} /><div className="col" style={{ gap: 1, minWidth: 0 }}><b>{koSpecies(u.form)} <Stars e={u.e} /></b><span style={{ fontSize: 12 }}><GIcon id={`pos_${u.sub.pos}`} size={16} /> {POS_KO[u.sub.pos]} · {u.sub.ko} · 저지 {u.by.length} / {u.block}</span><span style={{ fontSize: 12 }}>HP {Math.max(0, Math.ceil(u.hp))} / {u.max}</span></div></div>
    <div className="tdx-skills">{([2, 3, 4] as const).map(slot => { const s = u.sk[slot - 1]!, g = u.g[slot - 2]!, on = open(u, slot), full = ready(u, slot), k = g.on > 0 && s.dur > 0 ? g.on / s.dur : Math.min(1, g.sp / Math.max(1, s.sp)), byHand = slot === 4 || (slot === 3 && !u.auto3);
      return <div key={slot} className={'tdx-skill' + (on ? '' : ' shut') + (g.on > 0 ? ' live' : full ? ' full' : '')} style={{ borderLeftColor: TYPE_COLOR[s.type] }} title={on ? skillText(s, u.sub) : ''}>
        <span className="tdx-sname"><b>기술{slot} {koMove(s.move)}</b>{slot === 3 && on && <button className="btn small tdx-auto" onClick={auto}><Kbd k="C" /> {u.auto3 ? '자동' : '수동'}</button>}</span>
        <span className="tdx-gauge"><i style={{ width: `${Math.round(k * 100)}%` }} /></span>
        {on ? (slot >= 3 && byHand ? <button className={'btn small' + (full ? ' primary' : '')} disabled={!full} onClick={() => cast(slot as 3 | 4)}><Kbd k={slot === 3 ? 'Z' : 'X'} /> {g.on > 0 ? '쓰는 중' : full ? '쓰기' : `${Math.floor(g.sp)} / ${s.sp}`}</button> : <span className="muted" style={{ fontSize: 11 }}>{g.on > 0 ? '쓰는 중' : '저절로 써요'}</span>) : <span className="muted" style={{ fontSize: 11 }}>승급 {slot === 3 ? 1 : 2}에 열려요</span>}
      </div>; })}</div>
    <button className="btn small" onClick={back} title="철수: 배치 코스트의 절반을 돌려받고, 잠시 뒤 다시 내보낼 수 있어요."><Kbd k="R" /> 철수 (+{Math.floor(base * 0.5 * (b.rules.refund ?? 1))})</button>
  </div>;
}
