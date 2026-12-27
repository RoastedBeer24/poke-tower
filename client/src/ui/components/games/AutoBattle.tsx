// 포켓몬 오토배틀 (게임기; owner's pick 14): shop and field between fights, then the fight plays by itself. Rules
// game/games/autobattle.ts. The game is kept on this device between fights (`pt:auto:<account>:<slot>`), so it can be left and gone on with.
import { useEffect, useMemo, useRef, useState } from 'react';
import { updateSlot } from '../../save';
import { useApp } from '../../store';
import { music, nowPlaying, playCry } from '../../audio';
import { koItem, koMove, koSpecies, koType } from '../../../game/dex';
import { eul, gwa, iga, ro } from '../../../game/battle/josa';
import { blockedWhy, startPlay } from '../../../game/games/common';
import {
  arrange, autoPay, buy, buyXp, BENCH, cleanAuto, COLS, copies, endRound, give, GRADES, HALF, income, isWild, ITEMS, lineOf, MAX_LEVEL, move, myFight, newAuto, noteAuto, ODDS, onField, REROLL, reroll, ROWS, sell, sellPrice,
  START_HP, statsOf, STEP, stepFight, SYNERGY, synCount, synStep, takePick, typesOf, wildTeam, XP_COST, xpNeed, type AutoGame, type Fight, type FightEvent, type Grade, type Unit,
} from '../../../game/games/autobattle';
import { followerSprite, loadFollowers } from '../../follow';
import { TYPE_COLOR } from '../../battleAnim';
import { TYPE_FX } from '../../home/farmWork';
import { mini } from '../../miniFx';
import { fxOn } from '../../fxPlace';
import type { Playing } from '../../fxKit';
import { howtoOpen, ItemIcon, TypeBadge } from '../bits';
import { Kbd } from '../Kbd';
import { holdInput } from '../../inputGuard';
import { plLand, plSwap } from '../../plSound';
import { GameFrame, useMeta, useSeat, cornerResult, payRound } from './frame';
import { askYes } from '../../ask';

const BASE = import.meta.env.BASE_URL, C = 64, GAP = 14, W = COLS * C, H = ROWS * C + GAP + C;
const pics = new Map<string, HTMLImageElement>();
const pic = (src: string) => { let i = pics.get(src); if (!i) { i = new Image(); i.src = src; pics.set(src, i); } return i; };
const DIRS = ['down', 'up', 'left', 'right'] as const, STAR = ['#c98d52', '#d5dce8', '#ffd13d'], COST = ['', '#8f9bb0', '#45a868', '#3f8fe0', '#b05fe0', '#f0a020'];
interface Float { x: number; y: number; t: number; text: string; color: string; big?: boolean }
const Face = ({ who }: { who: string }) => (who ? <img src={`${BASE}portraits/npc/${who}.png`} alt="" width={26} height={26} style={{ borderRadius: 5 }} /> : <span className="ab-me">나</span>);

function mon(g: CanvasRenderingContext2D, sp: string, x: number, y: number, dir: number, step: number, alpha = 1, k = 2) {
  const s = followerSprite(sp); if (!s) return;
  const f = s.frame(DIRS[dir]!, step, false), im = pic(s.url); if (!im.complete || !im.naturalWidth) return;
  g.save(); g.globalAlpha *= alpha; g.translate(x, y); if (f.flip) g.scale(-1, 1); g.drawImage(im, f.sx, f.sy, s.w, s.h, (-s.w / 2) * k, -s.h * k, s.w * k, s.h * k); g.restore();
}
const stars = (g: CanvasRenderingContext2D, x: number, y: number, s: number) => { for (let i = 0; i <= s; i++) { g.beginPath(); const cx = x - s * 5 + i * 10; for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, r = k % 2 ? 2.2 : 5; g[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); g.fillStyle = STAR[s]!; g.fill(); g.strokeStyle = '#3a2a10'; g.lineWidth = 1; g.stroke(); } };
/** The court: grass, the white lines of a battle court, the cells while you set up, the bench under it. */
function court(g: CanvasRenderingContext2D, cells: boolean) {
  g.imageSmoothingEnabled = false; g.clearRect(0, 0, W, H);
  const grass = pic(`${BASE}town/chars/farm_grass.png`); for (let y = 0; y < ROWS * 2; y++) for (let x = 0; x < COLS * 2; x++) if (grass.complete && grass.naturalWidth) g.drawImage(grass, x * 32, y * 32, 32, 32);
  g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 4; g.strokeRect(6, 6, W - 12, ROWS * C - 12); g.beginPath(); g.moveTo(6, HALF * C); g.lineTo(W - 6, HALF * C); g.moveTo(W / 2 + 56, HALF * C); g.arc(W / 2, HALF * C, 56, 0, 7); g.stroke();
  if (cells) for (let y = 0; y < HALF; y++) for (let x = 0; x < COLS; x++) { g.fillStyle = (x + y) % 2 ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.18)'; g.fillRect(x * C + 2, (HALF + y) * C + 2, C - 4, C - 4); }
  g.fillStyle = '#2b344e'; g.fillRect(0, ROWS * C, W, GAP + C);
  for (let x = 0; x < BENCH; x++) { g.fillStyle = 'rgba(255,255,255,0.09)'; g.beginPath(); g.roundRect(x * C + 3, ROWS * C + GAP - 3, C - 6, C - 2, 8); g.fill(); }
}
const cellXY = (x: number, y: number): [number, number] => [x * C + C / 2, y < HALF ? (HALF + y + 1) * C - 8 : H - 8];

export function AutoBattleGame({ onClose }: { onClose: () => void }) {
  const meta = useMeta(), name = useApp(s => (s.slot !== null ? s.slots[s.slot]!.character.name : '나'));
  const key = useApp(s => `pt:auto:${s.account?.username ?? 'offline'}:${s.slot ?? 0}`);
  const load = () => { try { return cleanAuto(JSON.parse(localStorage.getItem(key) ?? 'null')); } catch { return null; } };
  const [phase, setPhase] = useState<'menu' | 'prep' | 'fight' | 'after' | 'done'>('menu'), [msg, setMsg] = useState(''), [, redraw] = useState(0), [speed, setSpeed] = useState(1);
  const kept = useMemo(load, [phase]); // eslint-disable-line react-hooks/exhaustive-deps
  const G = useRef<AutoGame | null>(null), F = useRef<Fight | null>(null), cv = useRef<HTMLCanvasElement>(null), lcv = useRef<HTMLCanvasElement>(null), wrap = useRef<HTMLDivElement>(null);
  const [sel, setSel] = useState<number | null>(null), [item, setItem] = useState<number | null>(null);
  const drag = useRef<{ u: Unit; x: number; y: number; moved: boolean; sx: number; sy: number } | null>(null), hover = useRef<[number, number] | null>(null), ui = useRef({ speed, sel });
  ui.current = { speed, sel };
  useSeat('auto', phase === 'menu' || phase === 'done' ? null : 0);
  useEffect(() => { void loadFollowers().then(() => redraw(n => n + 1)); void mini.preload(); }, []);
  const playing = phase === 'prep' || phase === 'fight' || phase === 'after';
  useEffect(() => { if (!playing) return; const back = nowPlaying(); music(phase === 'prep' ? 'menu' : 'battle_trainer'); return () => { if (back) music(back); }; }, [playing, phase]);
  const store = () => { try { if (G.current && !G.current.over) localStorage.setItem(key, JSON.stringify(G.current)); else localStorage.removeItem(key); } catch { /* full or blocked: the game just isn't kept */ } };
  const change = () => { store(); redraw(n => n + 1); };

  const start = async (grade: Grade) => {
    const why = blockedWhy(meta, 'auto'); if (why) return setMsg(why);
    if (kept && !(await askYes('하던 시합을 접고 새로 시작할까요?'))) return;
    updateSlot(s => startPlay(s.meta, 'auto'));
    G.current = newAuto(name, grade, Math.floor(Math.random() * 2 ** 31)); enter('포켓몬을 사서 잔디 위로 옮겨 보세요. 셋을 모으면 진화해요!'); store();
  };
  const enter = (m: string) => { setSel(null); setItem(null); setMsg(m); setPhase('prep'); };
  const resume = () => { if (!kept) return; G.current = kept; enter('하던 시합을 이어서 해요.'); if (kept.busy) { F.current = myFight(kept); setMsg(''); setPhase('fight'); } };
  const me = () => G.current!.p[0]!;
  const doBuy = (i: number) => {
    if (phase !== 'prep') return; const r = buy(G.current!, me(), i);
    if (r === 'gold') return setMsg('코인이 모자라요.'); if (r === 'full') return setMsg('대기석이 가득 찼어요. 팔거나 잔디 위로 옮겨 주세요.'); if (!r) return;
    if (r.s) { const sp = lineOf(r.id).st[r.s]!; playCry(sp); mini.sound('shine'); setMsg(`${iga(koSpecies(lineOf(r.id).st[r.s - 1]!))} ${ro(koSpecies(sp))} 진화했다!`); const [x, y] = cellXY(r.x, r.y); spark.current?.('shiny', x, y); }
    else plLand();
    // room on the field: stand there at once, front for short reach, back for long
    if (r.y === HALF && onField(me()).length < me().lv) { const ys = lineOf(r.id).range <= 1 ? [0, 1, 2] : lineOf(r.id).range === 2 ? [1, 2, 0] : [2, 1, 0]; out: for (const y of ys) for (const x of [3, 4, 2, 5, 1, 6, 0, 7]) if (!me().units.some(u => u.x === x && u.y === y)) { move(me(), r, x, y); break out; } }
    change();
  };
  const doRoll = () => { if (phase !== 'prep') return; if (reroll(G.current!, me())) { plSwap(); change(); } else setMsg('코인이 모자라요.'); };
  const doXp = () => { if (phase !== 'prep') return; const lv = me().lv; if (buyXp(me())) { if (me().lv > lv) { mini.sound('sign'); setMsg(`레벨 ${me().lv}! 잔디 위에 ${me().lv}마리까지 세울 수 있어요.`); } else plSwap(); change(); } else setMsg(me().lv >= MAX_LEVEL ? '더 올릴 레벨이 없어요.' : '코인이 모자라요.'); };
  const doSell = (u: Unit) => { if (phase !== 'prep') return; sell(me(), u); mini.sound('coin', 0.5); setSel(null); change(); };
  const fight = () => {
    if (phase !== 'prep' || G.current!.pick) return;
    if (!onField(me()).length) return setMsg('잔디 위에 포켓몬을 한 마리는 세워야 해요.');
    G.current!.busy = true; store(); setSel(null); setItem(null); F.current = myFight(G.current!); setMsg(''); setPhase('fight');
  };
  const after = () => {
    const g = G.current!, foe = g.foe < 0 ? '야생 포켓몬' : g.p[g.foe]!.name, r = endRound(g, F.current!); delete g.busy;
    holdInput(500);
    if (g.over) return finish();
    store();
    setMsg(`${r.won ? `${eul(foe)} 이겼다!` : `${foe}에게 졌다… HP -${r.hurt}`} · 코인 +${r.gold}${r.out.length ? ` · 탈락: ${r.out.join(', ')}` : ''}`);
    F.current = null; setPhase('prep');
  };
  const finish = () => {
    const g = G.current!, pl = me().place; try { localStorage.removeItem(key); } catch { /* blocked */ }
    const { paid } = payRound('auto', autoPay(g), pl === 1); updateSlot(s => noteAuto(s.meta, g)); cornerResult(paid);
    setMsg(`${pl}등${pl === 1 ? '! 우승이다!' : ''} · ${g.round}라운드 · ${paid.toLocaleString()} TP`); F.current = null; setPhase('done');
  };
  const quit = async () => { if ((await askYes('이 시합을 그만둘까요? 지금 남은 사람 수로 등수가 정해져요.'))) { const g = G.current!; me().hp = 0; me().place = g.p.filter(p => !p.place).length; g.over = true; finish(); } };

  // drawing: the court, your team (or the fight), effects
  const spark = useRef<((n: string, x: number, y: number, k?: number) => void) | null>(null), acts = useRef({ after, fight, doBuy, doRoll, doXp, doSell }); acts.current = { after, fight, doBuy, doRoll, doXp, doSell };
  useEffect(() => {
    if (!playing) return;
    let raf = 0, last = performance.now(), acc = 0, alive = true, tail = 0, ended = false;
    const g = cv.current!.getContext('2d')!, lg = lcv.current!.getContext('2d')!, list: Playing[] = [], floats: Float[] = [];
    let ix: Record<string, { layers: Playing['layers'] }> = {}; void mini.fxIndex().then(x => { ix = x ?? {}; });
    const play = (n: string, x: number, y: number, k = 1.2) => { const e = ix[n]; if (e && list.length < 24) list.push({ layers: e.layers.slice(0, 1), start: performance.now(), x, y: fxOn(e.layers[0]!, y, 46), k }); }; // y = the feet
    spark.current = play;
    const at = (k: number): [number, number] => { const u = F.current!.units[k]!, f = u.mv / 6; return [(u.x + (u.px - u.x) * Math.min(1, f)) * C + C / 2, (u.y + (u.py - u.y) * Math.min(1, f) + 1) * C - 8]; };
    const on = (ev: FightEvent[], now: number) => { for (const e of ev) {
      if (e.k === 'hit') { const [x, y] = at(e.to); if (e.skill || Math.random() < 0.4) play(TYPE_FX[e.type as keyof typeof TYPE_FX] ?? 'dig_pick', x, y, e.skill ? 1.5 : 0.8); if (floats.length < 40) floats.push({ x: x + (Math.random() - 0.5) * 20, y: y - 44, t: now, text: `${e.dmg}${e.crit ? '!' : ''}`, color: e.mult > 1 ? '#ffb13d' : e.mult < 1 ? '#b4bfd2' : '#fff', big: e.skill || e.crit }); if (e.skill) plLand(); }
      else if (e.k === 'miss') { const [x, y] = at(e.to); floats.push({ x, y: y - 44, t: now, text: '회피', color: '#9fe0ff' }); }
      else if (e.k === 'skill') { const [x, y] = at(e.from); floats.push({ x, y: y - 62, t: now, text: koMove(e.move), color: TYPE_COLOR[e.type] ?? '#fff', big: true }); }
      else if (e.k === 'heal') { const [x, y] = at(e.to); floats.push({ x, y: y - 50, t: now, text: `+${e.n}`, color: '#7df09a' }); }
      else if (e.k === 'ko') { const [x, y] = at(e.to); play('dig_collapse', x, y, 0.9); }
      else if (e.k === 'end') { mini.sound(e.win ? 'lose' : 'coin'); tail = now + 1300; setMsg(e.win ? '졌다…' : '이겼다!'); }
    } };
    const loop = (now: number) => {
      if (!alive) return;
      const f = F.current, gm = G.current!, walk = Math.floor(now / 320);
      if (phase === 'fight' && f) {
        acc += howtoOpen() || document.hidden ? 0 : Math.min(200, now - last) * ui.current.speed;
        while (acc >= 1000 / STEP && f.win < 0) { acc -= 1000 / STEP; on(stepFight(f), now); }
        if (tail && now > tail && !ended) { ended = true; alive = false; acts.current.after(); return; }
      }
      last = now;
      court(g, phase === 'prep');
      const p = gm.p[0]!, d = drag.current;
      if (phase === 'fight' && f) {
        for (const u of [...f.units].filter(u => u.hp > 0).sort((a, b) => at(a.k)[1] - at(b.k)[1])) {
          const [x, y] = at(u.k), l = u.act > 3 && u.range <= 1 ? 8 : 0, v = [[0, 1], [0, -1], [-1, 0], [1, 0]][u.dir]!;
          g.fillStyle = u.side ? 'rgba(220,60,50,0.35)' : 'rgba(60,130,240,0.35)'; g.beginPath(); g.ellipse(x, y - 2, 20, 8, 0, 0, 7); g.fill();
          mon(g, u.sp, x + v[0]! * l, y + v[1]! * l, u.dir, u.stun > 0 ? 0 : walk, u.stun > 0 ? 0.6 : 1); stars(g, x, y + 2, u.s);
          const by = Math.max(9, y - 58); g.fillStyle = '#1b2030'; g.fillRect(x - 25, by, 50, 9); g.fillStyle = u.side ? '#e8604c' : '#4fd06a'; g.fillRect(x - 24, by + 1, (48 * u.hp) / u.max, 5); if (u.shield > 0) { g.fillStyle = 'rgba(255,255,255,0.75)'; g.fillRect(x - 24, by + 1, Math.min(48, (48 * u.shield) / u.max), 2); } g.fillStyle = '#58b8ff'; g.fillRect(x - 24, by + 6, (48 * u.pp) / 100, 2);
        }
      } else {
        for (const u of gm.foe < 0 ? wildTeam(gm.round) : onField(gm.p[gm.foe]!)) { const x = (COLS - 1 - u.x) * C + C / 2, y = (HALF - u.y) * C - 8; mon(g, lineOf(u.id).st[u.s]!, x, y, 0, walk, 0.62); stars(g, x, y + 2, u.s); }
        if (d?.moved && hover.current) { const [hx, hy] = hover.current; g.strokeStyle = '#fff'; g.lineWidth = 3; if (hy < HALF) g.strokeRect(hx * C + 3, (HALF + hy) * C + 3, C - 6, C - 6); else g.strokeRect(hx * C + 3, ROWS * C + GAP - 3, C - 6, C - 2); }
      }
      for (const u of p.units) {
        if (phase === 'fight' && u.y < HALF) continue;
        const [x, y] = cellXY(u.x, u.y), dr = d?.moved && d.u === u;
        if (u.u === ui.current.sel) { g.strokeStyle = '#ffe06a'; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y - 2, 25, 10, 0, 0, 7); g.stroke(); }
        g.fillStyle = COST[lineOf(u.id).cost]! + '88'; g.beginPath(); g.ellipse(x, y - 2, 21, 8, 0, 0, 7); g.fill();
        mon(g, lineOf(u.id).st[u.s]!, x, y, u.y < HALF ? 1 : 0, walk, dr ? 0.35 : 1); stars(g, x, y + 2, u.s);
        if (u.item) { g.fillStyle = '#fff'; g.strokeStyle = '#444'; g.lineWidth = 1; g.beginPath(); g.arc(x + 22, y - 44, 5, 0, 7); g.fill(); g.stroke(); }
      }
      if (d?.moved) mon(g, lineOf(d.u.id).st[d.u.s]!, d.x, d.y + 26, 0, walk, 0.9);
      lg.clearRect(0, 0, W, H); list.splice(0, list.length, ...mini.draw(g, lg, list, now));
      g.textAlign = 'center'; g.lineJoin = 'round'; while (floats.length && now - floats[0]!.t > 800) floats.shift();
      for (const q of floats) { const a = (now - q.t) / 800; g.globalAlpha = 1 - a * a; g.font = `bold ${q.big ? 17 : 12}px sans-serif`; g.strokeStyle = 'rgba(0,0,0,0.8)'; g.lineWidth = 4; g.strokeText(q.text, q.x, q.y - a * 22); g.fillStyle = q.color; g.fillText(q.text, q.x, q.y - a * 22); }
      g.globalAlpha = 1; raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { alive = false; cancelAnimationFrame(raf); spark.current = null; };
  }, [playing, phase]);

  // your field: press to choose, drag to move, drop on the shop to sell
  const spot = (e: React.PointerEvent): { x: number; y: number; cell: [number, number] | null } => { const r = cv.current!.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * H, cx = Math.floor(x / C); return { x, y, cell: cx < 0 || cx >= COLS || y < HALF * C || y > H ? null : y >= ROWS * C ? [cx, HALF] : [cx, Math.floor(y / C) - HALF] }; };
  const down = (e: React.PointerEvent) => {
    if (phase !== 'prep') return; const s = spot(e), u = s.cell && me().units.find(q => q.x === s.cell![0] && q.y === s.cell![1]);
    if (u && item !== null) { if (give(me(), u, item)) { plLand(); setMsg(`${koSpecies(lineOf(u.id).st[u.s]!)}에게 도구를 줬어요.`); } setItem(null); setSel(u.u); change(); return; }
    if (u) { cv.current!.setPointerCapture(e.pointerId); drag.current = { u, x: s.x, y: s.y, sx: e.clientX, sy: e.clientY, moved: false }; hover.current = s.cell; return; }
    const o = me().units.find(q => q.u === sel); if (o && s.cell) { if (move(me(), o, ...s.cell)) { plLand(); change(); } else setMsg(`레벨 ${me().lv}에는 ${me().lv}마리까지 세울 수 있어요.`); } setSel(null);
  };
  const drift = (e: React.PointerEvent) => { const d = drag.current; if (!d) return; const s = spot(e); d.x = s.x; d.y = s.y; hover.current = s.cell; if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 6) d.moved = true; };
  const up = (e: React.PointerEvent) => {
    const d = drag.current; drag.current = null; if (!d) return;
    if (!d.moved) { const o = me().units.find(q => q.u === sel); if (o && o !== d.u) { move(me(), o, d.u.x, d.u.y); plLand(); setSel(null); change(); } else setSel(s => (s === d.u.u ? null : d.u.u)); return; }
    const s = spot(e);
    if (s.cell) { if (move(me(), d.u, ...s.cell)) { plLand(); change(); } else setMsg(`레벨 ${me().lv}에는 ${me().lv}마리까지 세울 수 있어요.`); }
    else if (document.elementFromPoint(e.clientX, e.clientY)?.closest('.ab-shop')) doSell(d.u);
  };
  useEffect(() => {
    if (!playing) return;
    const kd = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || howtoOpen()) return;
      const a = acts.current, g = G.current!, n = /^(?:Digit|Numpad)([1-5])$/.exec(e.code);
      if (n) { if (g.pick) { if (Number(n[1]) <= 3) { takePick(g, Number(n[1]) - 1); change(); } } else a.doBuy(Number(n[1]) - 1); }
      else if (e.code === 'KeyR' || e.code === 'KeyD') a.doRoll(); else if (e.code === 'KeyF') a.doXp(); else if (e.code === 'Space' || e.code === 'Enter') a.fight();
      else if (e.code === 'KeyE') { const u = g.p[0]!.units.find(q => q.u === ui.current.sel); if (u) a.doSell(u); } else if (e.code === 'KeyV') setSpeed(s => (s === 4 ? 1 : s * 2)); else return;
      e.preventDefault(); e.stopPropagation();
    };
    window.addEventListener('keydown', kd, true); return () => window.removeEventListener('keydown', kd, true);
  }, [playing]); // eslint-disable-line react-hooks/exhaustive-deps

  const g = G.current, p = g?.p[0], u = p?.units.find(q => q.u === sel), count = p ? synCount(onField(p).map(x => x.id)) : {}, sv = meta.auto ?? {};
  const synRows = Object.entries(count).map(([t, n]) => ({ t, n, s: synStep(t, n) })).sort((a, b) => b.s - a.s || b.n - a.n);
  const foe = g && p ? (g.foe < 0 ? null : g.p[g.foe]!) : null;
  return (
    <GameFrame id="auto" onClose={onClose} wide>
      {phase === 'menu' && <div className="col" style={{ gap: 10 }}>
        <span>여덟 트레이너가 저마다 팀을 꾸려 겨뤄요. 포켓몬을 사고, 같은 포켓몬 셋을 모아 진화시키고, 타입 보너스를 맞춰 마지막까지 남아 보세요. 싸움은 알아서 벌어져요.</span>
        {kept && <button className="btn primary" onClick={resume}>하던 시합 이어 하기 ({GRADES[kept.grade].name} · {kept.round}라운드 · HP {kept.p[0]!.hp})</button>}
        <div className="row wrap" data-numkeys style={{ gap: 8 }}>{(Object.keys(GRADES) as Grade[]).map(k => <button key={k} className="btn" onClick={() => start(k)}>{GRADES[k].name}<span className="muted" style={{ fontSize: 11 }}> 우승 {GRADES[k].pay[0]!.toLocaleString()} TP{sv.best?.[k] ? ` · 최고 ${9 - sv.best[k]!}등` : ''}{sv.wins?.[k] ? ` · 우승 ${sv.wins[k]}번` : ''}</span></button>)}</div>
        {msg && <span>{msg}</span>}
      </div>}
      {g && p && phase !== 'menu' && <div className="ab-wrap" ref={wrap}>
        <div className="ab-side">
          <b>{g.round}라운드{isWild(g.round) ? ' · 야생' : ''}</b>
          {[...g.p].map((x, i) => ({ x, i })).sort((a, b) => (a.x.place || 0) - (b.x.place || 0) || b.x.hp - a.x.hp).map(({ x, i }) => <div key={i} className={'ab-player' + (i === g.foe && playing ? ' foe' : '') + (x.place > 1 || (x.place && !g.over) ? ' out' : '')}><Face who={x.who} /><span className="col" style={{ gap: 1, flex: 1, minWidth: 0 }}><span className="spread"><span>{x.name}</span><b>{x.place && (x.hp <= 0 || g.over) ? `${x.place}등` : x.hp}</b></span><span className="ab-hp"><i style={{ width: `${(100 * x.hp) / START_HP}%` }} /></span></span></div>)}
          {phase === 'prep' && <><button className="btn small" onClick={() => { store(); setPhase('menu'); setMsg('시합을 저장했어요. 언제든 이어서 할 수 있어요.'); }}>쉬었다 하기</button><button className="btn small" onClick={quit}>기권하기</button></>}
        </div>
        <div className="col" style={{ gap: 6, minWidth: 0 }}>
          <div className="ab-court"><canvas ref={cv} width={W} height={H} onPointerDown={down} onPointerMove={drift} onPointerUp={up} onPointerCancel={() => { drag.current = null; }} /><canvas ref={lcv} width={W} height={H} className="td-light" aria-hidden />
            {g.pick && phase === 'prep' && <div className="ab-pick"><b>도구를 하나 골라요</b><div className="row" style={{ gap: 8 }}>{g.pick.map((it, i) => <button key={it} className="ab-item big" onClick={() => { takePick(g, i); mini.sound('find'); change(); }}><Kbd k={String(i + 1)} /><ItemIcon id={it} size={36} /><b>{koItem(it)}</b><span>{ITEMS[it]}</span></button>)}</div></div>}
          </div>
          <b style={{ textAlign: 'center', minHeight: 20 }}>{msg || (phase === 'fight' ? `${gwa(foe ? foe.name : '야생 포켓몬')}의 싸움!` : '')}</b>
          {phase === 'done' ? <div className="row" data-numkeys style={{ gap: 8, justifyContent: 'center' }}><button className="btn primary" onClick={() => start(g.grade)}>한 판 더</button><button className="btn" onClick={() => { setMsg(''); setPhase('menu'); }}>처음으로</button></div> : <div className="ab-shop">
            <div className="spread" style={{ gap: 6, flexWrap: 'wrap' }}>
              <div className="row wrap" style={{ gap: 6 }}><span className="chip"><b>코인 {p.gold}</b></span><span className="chip">다음 수입 +{income(p)}</span><span className="chip">레벨 {p.lv}{p.lv < MAX_LEVEL ? ` (${p.xp}/${xpNeed(p.lv)})` : ''}</span><span className="chip">잔디 {onField(p).length}/{p.lv}</span></div>
              <div className="row" style={{ gap: 6 }}>{phase === 'prep' ? <><button className="btn small" onClick={doXp} disabled={p.lv >= MAX_LEVEL}><Kbd k="F" />경험 {XP_COST}</button><button className="btn small" onClick={doRoll}><Kbd k="R" />새로 {REROLL}</button><button className="btn small" onClick={() => { arrange(p); plSwap(); change(); }}>자동 배치</button><button className="btn small primary" onClick={fight} disabled={!!g.pick}><Kbd k="Space" />싸움 시작</button></> : <button className="btn small" onClick={() => setSpeed(s => (s === 4 ? 1 : s * 2))}><Kbd k="V" />속도 ×{speed}</button>}</div>
            </div>
            <div className="ab-cards">{p.shop.map((id, i) => { if (!id) return <span key={i} className="ab-card none" />; const l = lineOf(id), own = p.units.filter(x => x.id === id).reduce((n, x) => n + copies(x), 0); return <button key={i} type="button" className={'ab-card' + (p.gold < l.cost ? ' poor' : '')} style={{ borderColor: COST[l.cost] }} disabled={phase !== 'prep'} onClick={() => doBuy(i)}><span className="spread"><Kbd k={String(i + 1)} /><b style={{ color: COST[l.cost] }}>{l.cost}</b></span><Walk sp={l.st[0]} /><b>{koSpecies(id)}</b><span className="ab-types">{typesOf(id).map(t => <span key={t} className={count[t] ? 'have' : ''} style={{ background: TYPE_COLOR[t] }}>{koType(t)}</span>)}</span>{own > 0 && <span className="ab-own">{own}</span>}</button>; })}</div>
            <span className="muted" style={{ fontSize: 11 }}>등장 확률 {ODDS[p.lv - 1]!.map((o, i) => <span key={i} style={{ color: COST[i + 1], fontWeight: 700 }}>{i + 1}코인 {o}% </span>)}· 끌어서 여기에 놓으면 팔아요</span>
          </div>}
        </div>
        <div className="ab-side">
          <b>타입 보너스</b>
          {synRows.length ? synRows.map(({ t, n, s }) => <div key={t} className={'ab-syn' + (s ? ' on' : '')} title={SYNERGY[t]!.at.map((a, i) => `${a}마리: ${SYNERGY[t]!.ko[i]}`).join('\n')}><TypeBadge type={t} /><b>{n}/{SYNERGY[t]!.at.find(a => a > n) ?? SYNERGY[t]!.at[SYNERGY[t]!.at.length - 1]}</b><span className="muted">{s ? `${SYNERGY[t]!.who} ${SYNERGY[t]!.ko[s - 1]}` : `${SYNERGY[t]!.at[0]}마리: ${SYNERGY[t]!.ko[0]}`}</span></div>) : <span className="muted">잔디 위 포켓몬의 타입이 모이면 보너스가 붙어요.</span>}
          {p.items.length > 0 && <><b>도구</b><div className="row wrap" style={{ gap: 4 }}>{p.items.map((it, i) => <button key={i} type="button" className={'ab-item' + (item === i ? ' on' : '')} title={`${koItem(it)}: ${ITEMS[it]}`} disabled={phase !== 'prep'} onClick={() => { setItem(x => (x === i ? null : i)); setMsg(`${koItem(it)}: ${ITEMS[it]}. 줄 포켓몬을 눌러요.`); }}><ItemIcon id={it} size={26} /></button>)}</div></>}
          {u && phase === 'prep' && (() => { const l = lineOf(u.id), st = statsOf(u.id, u.s); return <div className="col ab-unit" style={{ gap: 3 }}><b>{koSpecies(l.st[u.s]!)}</b><span className="row" style={{ gap: 3 }}>{typesOf(u.id).map(t => <TypeBadge key={t} type={t} />)}</span><span className="muted">HP {st.hp} · 공격 {st.atk} · 방어 {st.def} · 거리 {l.range}</span><span>{koMove(l.move)}: {KIND_KO[l.kind]}</span>{u.item && <span>{koItem(u.item)}: {ITEMS[u.item]}</span>}<span className="muted">{u.s < 2 ? `${koSpecies(l.st[u.s + 1]!)}까지 ${3 - p.units.filter(x => x.id === u.id && x.s === u.s).length}마리 더` : '끝까지 진화했어요'}</span><button className="btn small" onClick={() => doSell(u)}><Kbd k="E" />팔기 +{sellPrice(u)}</button></div>; })()}
        </div>
      </div>}
    </GameFrame>
  );
}
const KIND_KO: Record<string, string> = { hit: '한 마리에게 큰 피해', area: '둘레까지 피해', line: '한 줄 모두에게 피해', stun: '피해를 주고 잠깐 멈추게 함', heal: '피해를 주고 다친 셋을 회복', shield: '자신과 곁에 보호막, 옆의 적에게 피해', rage: '피해를 주고 싸움이 끝날 때까지 세짐' };
/** A walking sprite in the page (the shop cards). */
function Walk({ sp }: { sp: string }) {
  const s = followerSprite(sp); if (!s) return <span style={{ height: 48 }} />;
  const k = 48 / Math.max(s.w, s.h) >= 1.5 ? 1.5 : 1;
  return <span style={{ width: s.w * k, height: s.h * k, backgroundImage: `url(${s.url})`, backgroundSize: `${s.w * 6 * k}px auto`, imageRendering: 'pixelated' }} />;
}
