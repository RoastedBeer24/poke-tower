// 포켓몬 타워 디펜스, one battle on the field: the stage is the real outdoor map (its below / above pictures cut to the view), the Pokemon
// are the town's walking sprites, hits the farm's pixelfx effects by type. Rules game/games/defense.ts; the run around it Defense.tsx.
import { useEffect, useMemo, useRef, useState } from 'react';
import { music, nowPlaying, playCry } from '../../audio';
import { koAbility, koItem, koMove, koSpecies, koType, species } from '../../../game/dex';
import { iga } from '../../../game/battle/josa';
import type { Mon } from '../../../game/types';
import {
  ABILITY, canPlace, cooldown, dps, FPS, isLastWave, LIVES, MAX_LV, moveNotes, movesOf, place, placeCost, posAt, rangeOf, recall, refund, setMove, startWave, TD_H, TD_W, tick, typeMult, upCost, upgrade, waveOf, weatherOf,
  type Stage, type TdEvent, type TdGame, type TdMonster, type Tower,
} from '../../../game/games/defense';
import { followerSprite, loadFollowers } from '../../follow';
import { TYPE_COLOR } from '../../battleAnim';
import { TYPE_FX } from '../../home/farmWork';
import { mini } from '../../miniFx';
import { fxOn } from '../../fxPlace';
import type { Playing } from '../../fxKit';
import { monIcon7, monStatic } from '../../assets';
import { howtoOpen, ItemIcon, TypeBadge } from '../bits';
import { Kbd } from '../Kbd';
import { plLand, plThud, plAlarm } from '../../plSound';
import { askYes } from '../../ask';

const BASE = import.meta.env.BASE_URL, K = 2, W = TD_W * 16 * K, H = TD_H * 16 * K;
const pics = new Map<string, HTMLImageElement>();
const pic = (src: string) => { let i = pics.get(src); if (!i) { i = new Image(); i.src = src; pics.set(src, i); } return i; };
export const mapPic = (s: Stage, part: 'below' | 'above') => `${BASE}region/asdal/${s.map}_${part}.png`;
export const WX: Record<string, string> = { sun: '☀️ 쾌청', rain: '🌧 비', sand: '🌪 모래바람', snow: '❄️ 눈', '': '맑음' };
export const Icon = ({ sp, size = 30 }: { sp: string; size?: number }) => <img src={monIcon7(species(sp).num)} alt="" width={size} height={size * 0.75} onError={e => { const i = e.currentTarget, f = monStatic(sp); if (i.src !== f) i.src = f; }} style={{ imageRendering: 'pixelated', objectFit: 'contain' }} />;
const DIRS = ['down', 'up', 'left', 'right'] as const;
interface Float { x: number; y: number; t: number; text: string; color: string; big?: boolean }
interface Fx { g: CanvasRenderingContext2D; lg: CanvasRenderingContext2D }

/** One frame of the field. */
function draw({ g, lg }: Fx, gm: TdGame, o: { sel: number | null; hover: [number, number] | null; hand: Mon | null; open: (x: number, y: number) => boolean; floats: Float[]; fx: Playing[]; now: number }) {
  const [ox, oy] = gm.stage.at, X = (x: number) => (x - ox) * 16 * K, Y = (y: number) => (y - oy) * 16 * K, C = 16 * K;
  g.imageSmoothingEnabled = false; g.clearRect(0, 0, W, H);
  const cut = (im: HTMLImageElement) => { if (im.complete && im.naturalWidth) g.drawImage(im, ox * 16, oy * 16, TD_W * 16, TD_H * 16, 0, 0, W, H); };
  cut(pic(mapPic(gm.stage, 'below')));
  // the way they come
  g.save(); g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath();
  gm.stage.path.forEach(([x, y], i) => (i ? g.lineTo(X(x) + C / 2, Y(y) + C / 2) : g.moveTo(X(x) + C / 2, Y(y) + C / 2)));
  g.strokeStyle = 'rgba(60,40,20,0.35)'; g.lineWidth = C * 0.92; g.stroke(); g.strokeStyle = 'rgba(255,240,200,0.28)'; g.lineWidth = C * 0.78; g.stroke();
  g.setLineDash([3, 17]); g.lineDashOffset = -(o.now / 40) % 20; g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 4; g.stroke(); g.restore();
  const end = gm.road[gm.road.length - 1]!;
  g.fillStyle = `rgba(255,80,60,${0.3 + 0.12 * Math.sin(o.now / 300)})`; g.fillRect(X(end[0]), Y(end[1]), C, C);
  const sel = gm.towers.find(t => t.id === o.sel), w = weatherOf(gm);
  const ring = (x: number, y: number, r: number, c: string) => { g.beginPath(); g.arc(X(x) + C / 2, Y(y) + C / 2, r * C, 0, 7); g.fillStyle = c; g.fill(); g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 2; g.stroke(); };
  if (sel) ring(sel.x, sel.y, rangeOf(sel, sel.move, w, gm), 'rgba(120,190,255,0.2)');
  if (o.hand) {
    for (let y = 0; y < TD_H; y++) for (let x = 0; x < TD_W; x++) if (canPlace(gm, o.open, ox + x, oy + y)) { g.fillStyle = 'rgba(255,255,255,0.13)'; g.fillRect(x * C + 1, y * C + 1, C - 2, C - 2); }
    if (o.hover) { const ok = canPlace(gm, o.open, ...o.hover), r = Math.max(...movesOf(o.hand).map(m => m.range)); ring(o.hover[0], o.hover[1], r, ok ? 'rgba(120,255,160,0.18)' : 'rgba(255,90,90,0.2)'); g.strokeStyle = ok ? '#fff' : '#f55'; g.lineWidth = 3; g.strokeRect(X(o.hover[0]) + 1, Y(o.hover[1]) + 1, C - 2, C - 2); }
  } else if (o.hover) { g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 2; g.strokeRect(X(o.hover[0]) + 1, Y(o.hover[1]) + 1, C - 2, C - 2); }
  const mon = (sp: string, x: number, y: number, dir: number, step: number, shiny: boolean, alpha = 1, k = 1) => {
    const s = followerSprite(sp); if (!s) return 32 * K;
    const f = s.frame(DIRS[dir]!, step, shiny), im = pic(s.url), w2 = s.w * K * k, h2 = s.h * K * k;
    if (im.complete && im.naturalWidth) { g.save(); g.globalAlpha = alpha; g.translate(x, y); if (f.flip) g.scale(-1, 1); g.drawImage(im, f.sx, f.sy, s.w, s.h, -w2 / 2, -h2, w2, h2); g.restore(); }
    return h2;
  };
  const shadow = (x: number, y: number, r: number) => { g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(x, y - 3, r, r * 0.4, 0, 0, 7); g.fill(); };
  const things: { y: number; f: () => void }[] = [];
  for (const t of gm.towers) things.push({ y: Y(t.y) + C, f: () => {
    const x = X(t.x) + C / 2, y = Y(t.y) + C + 2, l = t.lunge > 4 ? (t.move.contact ? 9 : -4) : 0, d = [[0, 1], [0, -1], [-1, 0], [1, 0]][t.dir]!;
    shadow(x, y, 13); const h = mon(t.mon.species, x + d[0]! * l, y + d[1]! * l, t.dir, t.stun > 0 ? 0 : Math.floor(o.now / 320), t.mon.shiny, t.stun > 0 ? 0.55 : 1);
    for (let i = 0; i < t.lv; i++) { g.fillStyle = '#ffd84a'; g.strokeStyle = '#5a3c00'; g.lineWidth = 1; g.beginPath(); g.arc(x - (t.lv - 1) * 4 + i * 8, y + 3, 3, 0, 7); g.fill(); g.stroke(); }
    if (t.stun > 0) for (let i = 0; i < 3; i++) { const a = o.now / 200 + i * 2.1; g.fillStyle = '#ffe14d'; g.beginPath(); g.arc(x + Math.cos(a) * 14, y - h * 0.75 + Math.sin(a) * 5, 3, 0, 7); g.fill(); }
  } });
  for (const f of gm.foes) { const p = posAt(gm, f.d); things.push({ y: Y(p.y) + C, f: () => {
    const x = X(p.x) + C / 2, y = Y(p.y) + C, boss = f.kind === 3; shadow(x, y, boss ? 20 : 12);
    const h = mon(f.sp, x, y, p.dir, f.stun > 0 ? 0 : Math.floor(o.now / (260 / f.v)), false, f.hit ? 0.6 : 1, boss ? 1.5 : 1), bw = boss ? 60 : 30, by = y - Math.min(h, boss ? 92 : 58) - 6;
    g.fillStyle = '#20242f'; g.fillRect(x - bw / 2 - 1, by - 1, bw + 2, boss ? 8 : 6); g.fillStyle = f.hp > f.max / 2 ? '#4fd06a' : f.hp > f.max / 5 ? '#f0c23c' : '#ea4a3c'; g.fillRect(x - bw / 2, by, Math.max(1, (bw * f.hp) / f.max), boss ? 6 : 4);
    ([[f.brn, '#ff7a2e'], [f.psn, '#b05ad0'], [f.slow, '#7fd4ff'], [f.armor, '#c0c0c0']] as const).filter(z => z[0] > 0).forEach(([, c], i) => { g.fillStyle = c; g.beginPath(); g.arc(x - bw / 2 + 3 + i * 8, by - 6, 3.2, 0, 7); g.fill(); });
  } }); }
  things.sort((a, b) => a.y - b.y).forEach(t => t.f());
  cut(pic(mapPic(gm.stage, 'above')));
  for (const s of gm.shots) if (!s.m.contact) { const f = s.t / s.len, x = X(s.x0 + (s.x - s.x0) * f) + C / 2, y = Y(s.y0 + (s.y - s.y0) * f) + C / 4 - Math.sin(f * Math.PI) * 8; g.fillStyle = TYPE_COLOR[s.type] ?? '#fff'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, s.m.area ? 7 : 5, 0, 7); g.fill(); g.stroke(); }
  if (gm.stage.night) { g.fillStyle = 'rgba(18,22,70,0.3)'; g.fillRect(0, 0, W, H); }
  lg.clearRect(0, 0, W, H);
  o.fx.splice(0, o.fx.length, ...mini.draw(g, lg, o.fx, o.now));
  g.textAlign = 'center'; g.lineJoin = 'round';
  for (const f of o.floats) { const a = (o.now - f.t) / 800; g.globalAlpha = Math.max(0, 1 - a * a); g.font = `bold ${f.big ? 20 : 13}px sans-serif`; g.strokeStyle = 'rgba(0,0,0,0.8)'; g.lineWidth = 4; const y = f.y - a * 24; g.strokeText(f.text, f.x, y); g.fillStyle = f.color; g.fillText(f.text, f.x, y); }
  g.globalAlpha = 1;
}

export const TypeLine = ({ sp }: { sp: string }) => <span className="row" style={{ gap: 3 }}>{species(sp).types.map(t => <TypeBadge key={t} type={t} />)}</span>;

/** `lost` = lives went down (written at once; true = the battle goes on after all, the 기합의띠), `keep` = nothing is coming: a state to go
 *  on from, `end` = the battle is over. */
export function DefenseField({ game, team, open, lost, keep, end, onRest }: { game: TdGame; team: TdMonster[]; open: (x: number, y: number) => boolean; lost: () => boolean; keep: () => void; end: () => void; onRest: () => void }) {
  const [msg, setMsg] = useState(game.wave ? '' : '포켓몬을 고른 뒤 길 옆에 세우고, 「물결 시작」을 눌러요.'), [, redraw] = useState(0);
  const cv = useRef<HTMLCanvasElement>(null), lcv = useRef<HTMLCanvasElement>(null);
  const [sel, setSel] = useState<number | null>(null), [hand, setHand] = useState<string | null>(null), [speed, setSpeed] = useState(1), [pause, setPause] = useState(false);
  const hover = useRef<[number, number] | null>(null), ui = useRef({ sel, hand: null as Mon | null, speed, pause }), cb = useRef({ lost, keep, end });
  cb.current = { lost, keep, end };
  ui.current = { sel, hand: team.find(m => m.uid === hand) ?? null, speed, pause };
  useEffect(() => { void loadFollowers().then(() => redraw(n => n + 1)); void mini.preload(); }, []);
  useEffect(() => { const back = nowPlaying(); music(game.stage.bgm); return () => { if (back) music(back); }; }, [game]);
  useEffect(() => {
    let raf = 0, last = performance.now(), acc = 0, alive = true, ui0 = 0;
    const fx: Fx = { g: cv.current!.getContext('2d')!, lg: lcv.current!.getContext('2d')! }, floats: Float[] = [], list: Playing[] = [];
    let ix: Record<string, { layers: Playing['layers'] }> = {}; void mini.fxIndex().then(x => { ix = x ?? {}; });
    const g = game, [ox, oy] = g.stage.at, C = 16 * K;
    const at = (x: number, y: number): [number, number] => [(x - ox) * C + C / 2, (y - oy) * C + C / 3];
    const play = (n: string, x: number, y: number, k = 1.1) => { const e = ix[n]; if (e && list.length < 26) list.push({ layers: e.layers.slice(0, 1), start: performance.now(), x, y: fxOn(e.layers[0]!, y + C * 0.67, C * 1.4), k }); }; // `at` = a third down the cell, the feet = its bottom line
    let snd = 0;
    const on = (ev: TdEvent[], now: number) => { for (const e of ev) {
      if (e.k === 'hit') { const [x, y] = at(e.x, e.y); if (e.mult) play(TYPE_FX[e.type as keyof typeof TYPE_FX] ?? 'dig_pick', x, y, e.area ? 1.5 : 1); if (now - snd > 90) { snd = now; plLand(); } if (floats.length < 30) floats.push({ x: x + (Math.random() - 0.5) * 16, y: y - 12, t: now, text: e.mult ? String(e.dmg) + (e.crit ? '!' : '') : '효과 없음', color: !e.mult ? '#aaa' : e.mult > 1 ? '#ffb13d' : e.mult < 1 ? '#a9b4c8' : '#fff', big: e.crit || e.dmg > 300 }); }
      else if (e.k === 'ko') { const [x, y] = at(e.x, e.y); play('dig_collapse', x, y, e.boss ? 1.6 : 0.7); if (e.boss) { playCry(e.sp); mini.sound('collapse'); } }
      else if (e.k === 'roar') { const [x, y] = at(e.x, e.y); play('catch_out', x, y, 2.2); playCry(e.sp); }
      else if (e.k === 'leak') { plThud(8); plAlarm(); }
      else if (e.k === 'wave') { mini.sound('sign'); const b = waveOf(g.fight, e.n, g.seed).find(z => z[2] === 3); if (b) { playCry(b[0]); setMsg(`${iga(koSpecies(b[0]))} 온다! 울부짖으면 가까운 포켓몬이 잠깐 멈춰요.`); } else setMsg(''); }
      else if (e.k === 'cleared') { mini.sound('coin', 0.7); setMsg(`${e.n}번째 물결을 막았다! 기운 +${e.gain}`); }
    } };
    const loop = (now: number) => {
      if (!alive) return;
      const u = ui.current;
      acc += howtoOpen() || u.pause || document.hidden ? 0 : Math.min(200, now - last) * u.speed; last = now;
      while (acc >= 1000 / FPS && !g.over) { acc -= 1000 / FPS; const ev = tick(g); on(ev, now); if (ev.some(e => e.k === 'leak') && cb.current.lost() && g.lives > 0 && ev.some(e => e.k === 'lose')) setMsg('기합의띠로 버텨 냈다! 지킬 힘 5'); }
      while (floats.length && now - floats[0]!.t > 800) floats.shift();
      draw(fx, g, { sel: u.sel, hover: hover.current, hand: u.hand, open, floats, fx: list, now });
      if (now - ui0 > 150) { ui0 = now; redraw(n => n + 1); if (!g.running && !g.over) cb.current.keep(); }
      if (g.over) { alive = false; cb.current.end(); return; }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { alive = false; cancelAnimationFrame(raf); };
  }, [game]); // eslint-disable-line react-hooks/exhaustive-deps

  const cellOf = (e: React.PointerEvent): [number, number] => { const r = cv.current!.getBoundingClientRect(), [ox, oy] = game.stage.at; return [ox + Math.floor(((e.clientX - r.left) / r.width) * TD_W), oy + Math.floor(((e.clientY - r.top) / r.height) * TD_H)]; };
  const press = (c: [number, number]) => {
    const g = game, h = ui.current.hand;
    const on = g.towers.find(t => t.x === c[0] && (t.y === c[1] || (t.y === c[1] + 1 && !h && !g.towers.some(o => o.x === c[0] && o.y === c[1]))));
    if (h) {
      if (on && on.y === c[1]) { setHand(null); setSel(on.id); return; }
      if (!canPlace(g, open, ...c)) return setMsg('거기에는 설 수 없어요. 길이 아닌 빈 땅에 세워요.');
      const t = place(g, h, ...c);
      if (!t) return setMsg('기운이 모자라요.');
      plLand(); playCry(h.species); setHand(null); setSel(t.id); setMsg('');
    } else setSel(on?.id ?? null);
  };
  const pickHand = (m: Mon) => { const g = game, t = g.towers.find(x => x.mon.uid === m.uid); if (t) { setHand(null); setSel(t.id); } else { setSel(null); setHand(h => (h === m.uid ? null : m.uid)); if (g.energy < placeCost(m.species)) setMsg(`${koSpecies(m.species)}: 기운 ${placeCost(m.species)}이 있어야 세울 수 있어요.`); } };
  const wave = () => { if (startWave(game)) setPause(false); };
  const act = useRef({ press, pickHand, wave, team }); act.current = { press, pickHand, wave, team };
  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || howtoOpen()) return;
      const g = game, a = act.current, n = /^(?:Digit|Numpad)([1-6])$/.exec(e.code), t = g.towers.find(x => x.id === ui.current.sel);
      const mv = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] } as Record<string, [number, number]>)[e.code];
      if (n) { if (e.repeat) return; const m = a.team[Number(n[1]) - 1]; if (m) a.pickHand(m); }
      else if (mv) { const [ox, oy] = g.stage.at, h = hover.current ?? [ox + 12, oy + 8]; hover.current = [Math.max(ox, Math.min(ox + TD_W - 1, h[0] + mv[0])), Math.max(oy, Math.min(oy + TD_H - 1, h[1] + mv[1]))]; }
      else if (e.repeat) return;
      else if ((e.code === 'Enter' || e.code === 'KeyU') && hover.current) a.press(hover.current);
      else if (e.code === 'Space') a.wave();
      else if (e.code === 'KeyF') setSpeed(s => (s % 3) + 1);
      else if (e.code === 'KeyP') setPause(p => !p);
      else if (e.code === 'KeyE' && t) { if (upgrade(g, t)) plLand(); }
      else if (e.code === 'Escape' && (ui.current.hand || t)) { setHand(null); setSel(null); }
      else return;
      e.preventDefault(); e.stopPropagation();
    };
    window.addEventListener('keydown', kd, true);
    return () => window.removeEventListener('keydown', kd, true);
  }, [game]);

  const g = game, t: Tower | undefined = g.towers.find(x => x.id === sel), wx = weatherOf(g), endless = g.fight.kind === 'endless';
  const next = useMemo(() => (g.running ? waveOf(g.fight, g.wave, g.seed) : isLastWave(g) ? [] : waveOf(g.fight, g.wave + 1, g.seed)), [g, g.running, g.wave]);
  const quit = async () => { if ((await askYes(endless ? '여기까지 하고 마칠까요? 막아 낸 물결만큼 TP를 받아요.' : '등반을 포기할까요? 이번 등반은 여기서 끝나요. 잠시 쉬려면 「쉬었다 하기」를 누르세요.'))) g.over = 'lose'; };
  return (
      <div className="td-wrap">
        <div className="col" style={{ gap: 6, minWidth: 0 }}>
          <div className="spread" style={{ gap: 6, flexWrap: 'wrap' }}>
            <div className="row wrap" style={{ gap: 6 }}><span className="chip">물결 {g.wave}{endless ? '' : ` / ${g.waves}`}</span><span className={'chip' + (g.lives <= LIVES / 2 ? ' warn' : '')}>지킬 힘 {g.lives}</span><span className="chip"><b>⚡ {g.energy}</b></span><span className="chip">{WX[wx]}</span></div>
            {<div className="row" style={{ gap: 6 }}><button className="btn small" onClick={() => setPause(p => !p)}><Kbd k="P" />{pause ? '계속' : '멈춤'}</button><button className="btn small" onClick={() => setSpeed(s => (s % 3) + 1)}><Kbd k="F" />속도 ×{speed}</button></div>}
          </div>
          <div className="td-field">
            <canvas ref={cv} width={W} height={H} onPointerMove={e => { hover.current = cellOf(e); }} onPointerLeave={() => { hover.current = null; }} onPointerDown={e => { hover.current = cellOf(e); press(hover.current); }} />
            <canvas ref={lcv} width={W} height={H} className="td-light" aria-hidden />
            {pause && <span className="td-pause">멈춤</span>}
          </div>
          <b style={{ minHeight: 20, textAlign: 'center' }}>{msg}</b>
        </div>
        <div className="td-side">
          <button className="btn primary" disabled={g.running} onClick={wave}><Kbd k="Space" />{g.running ? '막는 중…' : '물결 시작'}</button>
          <label className="row" style={{ gap: 6, fontSize: 12 }}><input type="checkbox" checked={g.auto} onChange={e => { g.auto = e.target.checked; redraw(n => n + 1); }} />다음 물결 자동으로</label>
          <div className="td-next"><span className="muted">{g.running ? '지금 물결' : '다음 물결'}</span>{next.map(([sp, n, k]) => <span key={sp} className="row" style={{ gap: 4 }}><Icon sp={sp} />{k === 3 ? <b>{koSpecies(sp)}</b> : koSpecies(sp)} ×{n}<TypeLine sp={sp} /></span>)}</div>
          <div className="td-team">{team.map((m, i) => { const on = g.towers.find(x => x.mon.uid === m.uid), cost = placeCost(m.species); return <button key={m.uid} type="button" className={'td-slot' + (hand === m.uid || (on && on.id === sel) ? ' on' : '') + (on ? ' placed' : g.energy < cost ? ' poor' : '')} onClick={() => pickHand(m)} title={koSpecies(m.species)}><span className="td-key">{i + 1}</span><Icon sp={m.species} size={36} /><span>{on ? `Lv.${on.lv}` : `⚡${cost}`}</span></button>; })}</div>
          {t ? <div className="td-info">
            <b className="row" style={{ gap: 4 }}>{koSpecies(t.mon.species)} Lv.{t.lv}{t.mon.item && <span title={koItem(t.mon.item)}><ItemIcon id={t.mon.item} size={20} /></span>}</b><TypeLine sp={t.mon.species} />
            {ABILITY[t.ab] && <span className="muted">{koAbility(t.ab)}: {ABILITY[t.ab]!.ko}</span>}
            <span className="muted">닿는 거리 {rangeOf(t, t.move, wx, g).toFixed(1)} · {(cooldown(g, t) / FPS).toFixed(1)}초마다 · 쓰러뜨림 {t.kos}</span>
            {t.moves.map(m => { const best = next.length ? Math.max(...next.map(([sp]) => typeMult(m.type, species(sp).types))) : 1; return <button key={m.id} type="button" className={'td-move' + (t.move === m ? ' on' : '')} style={{ borderLeftColor: TYPE_COLOR[m.type] }} onClick={() => { setMove(t, m.id); redraw(n => n + 1); }}><b>{koMove(m.id)}</b> <span className="muted">{koType(m.type)} · 세기 {dps(g, t, m)}{best > 1 ? ' · 굉장' : best === 0 ? ' · 효과 없음' : ''}</span><span className="muted">{moveNotes(m).join(' · ')}</span></button>; })}
            <div className="row" style={{ gap: 6 }}><button className="btn small primary" disabled={t.lv >= MAX_LV || g.energy < upCost(t, g)} onClick={() => { if (upgrade(g, t)) { plLand(); redraw(n => n + 1); } }}><Kbd k="E" />{t.lv >= MAX_LV ? '다 키웠어요' : `키우기 ⚡${upCost(t, g)}`}</button><button className="btn small" onClick={() => { recall(g, t); setSel(null); }}>불러들이기 +{refund(t, g)}</button></div>
          </div> : <span className="muted" style={{ fontSize: 12 }}>포켓몬을 고르고(<Kbd k="1-6" />) 길 옆 빈 땅을 누르면 세워져요. 세운 포켓몬을 누르면 기술을 바꾸거나 키울 수 있어요.</span>}
          <div className="row" style={{ gap: 6, marginTop: 'auto' }}><button className="btn small" title="이 물결의 처음부터 이어 할 수 있어요" onClick={onRest}>쉬었다 하기</button><button className="btn small" onClick={quit}>{endless ? '여기까지' : '포기'}</button></div>
        </div>
      </div>
  );
}
