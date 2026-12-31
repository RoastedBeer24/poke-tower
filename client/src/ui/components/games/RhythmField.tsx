// One song of 포켓몬 리듬 스테이지 being played: the four lanes (a canvas), the stage beside them with the dancers, what one has so far. The same for one alone and for a room
// (`startAt`, `rows`). Rules: game/games/rhythm.ts; sound: ui/rhythmAudio.ts; the stage: rhythmStage.ts.
import { useEffect, useRef, useState } from 'react';
import { getState } from '../../store';
import { vol } from '../../audio';
import { howtoOpen } from '../bits';
import { Kbd } from '../Kbd';
import { Sprite } from '../Sprite';
import { loadFollowers } from '../../follow';
import { buzz } from '../../miniFx';
import { chartOf, JUDGE_KO, LANES, Play, resultOf, songOf, sourceOf, WINDOW, type Hit, type Judge, type Level, type RhythmResult } from '../../../game/games/rhythm';
import { clap, codeKo, rhythmCtx, rhythmSet, SongPlayer } from '../../rhythmAudio';
import { FLOOR, SH, Stage, SW } from './rhythmStage';

export interface Dancer { key: string; sp: string; shiny?: boolean; /** (a room) whose it is */ name?: string }
export interface Live { score: number; combo: number }
const COL = ['#ff6f91', '#ffd257', '#5cc8ff', '#8be36f'], DARK = ['#9c2f4e', '#a07518', '#1f6fa8', '#3d8a2b'], JCOL: Record<Judge, string> = { perfect: '#ffe37a', great: '#7fe3ff', good: '#a9f08c', miss: '#ff8a8a' };
const LINE = 0.85, MORE: Record<string, number> = { arrowleft: 0, arrowdown: 1, arrowup: 2, arrowright: 3 };
interface Spark { x: number; y: number; vx: number; vy: number; t: number; c: string; s: number }

export function RhythmField({ song, level, buf, dancers, startAt, rows, onLive, onEnd, onQuit }: {
  song: string; level: Level; buf: AudioBuffer; dancers: Dancer[]; /** `performance.now()` at which the song begins (a room); nothing can be paused then */ startAt?: number;
  rows?: () => { key: string; score: number; combo: number }[]; onLive?: (l: Live) => void; onEnd: (r: RhythmResult) => void; onQuit?: (r: RhythmResult) => void;
}) {
  const cv = useRef<HTMLCanvasElement>(null), st = useRef<HTMLCanvasElement>(null), score = useRef<HTMLElement>(null), combo = useRef<HTMLDivElement>(null), word = useRef<HTMLDivElement>(null), bar = useRef<HTMLDivElement>(null), dance = useRef<(HTMLDivElement | null)[]>([]), tags = useRef<(HTMLElement | null)[]>([]);
  const [paused, setPaused] = useState(false), pauseRef = useRef<(on: boolean) => void>(() => undefined), quitRef = useRef<() => RhythmResult | null>(() => null), cb = useRef({ onLive, onEnd, rows }); cb.current = { onLive, onEnd, rows };
  const info = songOf(song)!, solo = startAt === undefined;
  useEffect(() => {
    const c = cv.current!, g = c.getContext('2d')!, set = rhythmSet(), adj = set.adj / 1000, ctx = rhythmCtx(), play = new Play(chartOf(song, level)), snd = new SongPlayer(ctx, buf, info, set.lat), low = !!(getState().settings.reduceMotion || getState().settings.lowFx);
    let stage: Stage | null = null; void loadFollowers().then(() => { if (alive && st.current) stage = new Stage(st.current, song.length * 97 + level); });
    let alive = true, raf = 0, W = 0, H = 0, D = 1, flash = [0, 0, 0, 0], sparks: Spark[] = [], jt = -9, offs: { d: number; j: Judge; t: number }[] = [], told = 0, stumble = -9, over = false, wait = 0, pausing = false, shown = -1, last = performance.now();
    const beatS = 60 / info.bpm; snd.start(solo ? 2.6 : Math.max(0.05, (startAt! - performance.now()) / 1000), solo ? 0 : Math.max(0, (performance.now() - startAt!) / 1000 + 0.05));
    const size = () => { const r = c.getBoundingClientRect(); D = Math.min(2, window.devicePixelRatio || 1); W = Math.max(1, Math.round(r.width * D)); H = Math.max(1, Math.round(r.height * D)); c.width = W; c.height = H; }; size(); const ro = new ResizeObserver(size); ro.observe(c);
    const laneX = (l: number) => (W * l) / LANES, y0 = () => H * LINE, v = () => H * (0.34 + 0.115 * set.speed);
    const say = (h: Hit) => {
      if (!h.tail && h.judge !== 'miss') { offs.push({ d: h.off, j: h.judge, t: performance.now() }); if (offs.length > 14) offs.shift(); }
      if (h.judge === 'miss') { stumble = performance.now(); if (!h.tail) buzz(12); } else { clap(h.judge); flash[h.lane] = 1; if (!low) for (let i = 0; i < (h.judge === 'perfect' ? 9 : 5); i++) { const a = -Math.PI * (0.15 + 0.7 * Math.random()), q = (160 + Math.random() * 260) * D; sparks.push({ x: laneX(h.lane + 0.5) + (Math.random() - 0.5) * W * 0.14, y: y0(), vx: Math.cos(a) * q, vy: Math.sin(a) * q, t: 0, c: i % 3 ? COL[h.lane]! : '#ffffff', s: (2 + Math.random() * 3) * D }); } }
      if (h.tail && h.judge !== 'miss') return; const w = word.current; if (w) { w.textContent = h.judge === 'miss' || h.judge === 'perfect' ? JUDGE_KO[h.judge] : `${JUDGE_KO[h.judge]} ${h.off < 0 ? '빠름' : '느림'}`; w.style.color = JCOL[h.judge]; } jt = performance.now();
    };
    const press = (l: number, at: number) => { if (pausing || over || play.down[l]) return; const h = play.press(l, snd.time(at) - adj); if (h) say(h); else flash[l] = Math.max(flash[l]!, 0.35); }, release = (l: number, at: number) => { if (!play.down[l]) return; if (pausing || over) { play.down[l] = false; return; } const h = play.release(l, snd.time(at) - adj); if (h) say(h); };
    const laneOf = (e: KeyboardEvent) => { const i = set.keys.indexOf(e.code); return i >= 0 ? i : MORE[e.key.toLowerCase()] ?? -1; };
    const kd = (e: KeyboardEvent) => { if (howtoOpen()) return; const l = laneOf(e); if (l >= 0 && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) press(l, e.timeStamp); } else if ((e.key === ' ' || e.key === 'Escape') && solo) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) pauseRef.current(!pausing); } }, ku = (e: KeyboardEvent) => { const l = laneOf(e); if (l >= 0) release(l, e.timeStamp); };
    const touch = new Map<number, number>(), pd = (e: PointerEvent) => { const r = c.getBoundingClientRect(), slack = r.width / LANES * 0.6; if ((e.target as HTMLElement).closest?.('button') || e.clientX < r.left - slack || e.clientX > r.right + slack) return; const l = Math.max(0, Math.min(LANES - 1, Math.floor(((e.clientX - r.left) / r.width) * LANES))); e.preventDefault(); touch.set(e.pointerId, l); press(l, e.timeStamp); }, pu = (e: PointerEvent) => { const l = touch.get(e.pointerId); if (l === undefined) return; touch.delete(e.pointerId); if (![...touch.values()].includes(l)) release(l, e.timeStamp); };
    window.addEventListener('keydown', kd, true); window.addEventListener('keyup', ku, true); const zone = c.closest<HTMLElement>('.ry-wrap')!; zone.addEventListener('pointerdown', pd); window.addEventListener('pointerup', pu); window.addEventListener('pointercancel', pu);
    const stop = (on: boolean) => { if (!solo || over || on === pausing) return; if (on) { snd.pause(); pausing = true; setPaused(true); } else { pausing = false; setPaused(false); wait = 1.6; snd.resume(wait); } }; pauseRef.current = stop; const hide = () => { if (document.hidden) stop(true); }; document.addEventListener('visibilitychange', hide);
    quitRef.current = () => { if (over) return null; over = true; return resultOf(song, level, play); };
    let pad: boolean[] = []; const pollPad = (now: number) => { const p = navigator.getGamepads?.()[0]; if (!p) return; [[14, 4], [13, 12, 6], [2, 3, 7], [1, 0, 5]].forEach((b, l) => { const on = b.some(i => p.buttons[i]?.pressed); if (on && !pad[l]) press(l, now); if (!on && pad[l]) release(l, now); pad[l] = on; }); };
    const frame = (now: number) => {
      if (!alive) return; raf = requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000); last = now; if (howtoOpen() && !pausing) stop(true); snd.sync(); const t = snd.time(now); if (!pausing) { pollPad(now); for (const h of play.tick(t)) say(h); }
      const beat = (t - info.off) / beatS - info.bar, n = play.notes.length, heat = Math.min(1, play.combo / 60);
      // ---- the lanes
      g.clearRect(0, 0, W, H); const w = W / LANES, base = y0(), sp = v();
      for (let l = 0; l < LANES; l++) { g.fillStyle = l % 2 ? 'rgba(20,18,38,.92)' : 'rgba(26,23,48,.92)'; g.fillRect(laneX(l), 0, w + 1, H); flash[l] = Math.max(0, flash[l]! - dt * (play.down[l] ? 2 : 5)); const k = Math.max(flash[l]! * 0.55, play.down[l] ? 0.22 : 0); if (k > 0.01) { const q = g.createLinearGradient(0, base, 0, base - H * 0.55); q.addColorStop(0, COL[l]! + Math.round(k * 255).toString(16).padStart(2, '0')); q.addColorStop(1, COL[l]! + '00'); g.fillStyle = q; g.fillRect(laneX(l), base - H * 0.55, w, H * 0.55); } }
      g.fillStyle = 'rgba(255,255,255,.09)'; for (let l = 1; l < LANES; l++) g.fillRect(Math.round(laneX(l)), 0, Math.max(1, D), H);
      for (let b = Math.ceil((t - info.off - 0.4) / beatS); ; b++) { const y = base - (info.off + b * beatS - t) * sp; if (y < -4) break; if (y < H) { const first = (((b - info.bar) % 4) + 4) % 4 === 0; g.fillStyle = first ? 'rgba(255,255,255,.2)' : 'rgba(255,255,255,.07)'; g.fillRect(0, Math.round(y), W, Math.max(1, D)); } }
      const r = Math.round(H * 0.0165), nh = r * 2; g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(0, Math.round(base - D), W, Math.round(D * 2)); for (let l = 0; l < LANES; l++) { g.fillStyle = play.down[l] ? COL[l]! : DARK[l]!; g.globalAlpha = play.down[l] ? 0.9 : 0.55; g.fillRect(Math.round(laneX(l) + w * 0.07), Math.round(base - r), Math.round(w * 0.86), nh); g.globalAlpha = 1; }
      const note = (l: number, y: number, a = 1) => { const x = Math.round(laneX(l) + w * 0.07), ww = Math.round(w * 0.86), yy = Math.round(y - r), e = Math.max(1, Math.round(r * 0.32)); g.globalAlpha = a; g.fillStyle = DARK[l]!; g.fillRect(x, yy, ww, nh); g.fillStyle = COL[l]!; g.fillRect(x + e, yy, ww - e * 2, nh - e); g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(x + e * 2, yy + e, ww - e * 4, e); g.globalAlpha = 1; };
      for (let i = n - 1; i >= 0; i--) {
        const q = play.notes[i]!, s = play.state[i]!, y = base - (q.t - t) * sp, yt = base - (q.to - t) * sp; if (s === 2 || y < -nh && yt < -nh || yt > H + nh) continue;
        if (q.to > q.t) { const x = laneX(q.lane) + w * 0.2, y1 = s === 1 || s === 4 ? Math.min(base, y) : y; g.globalAlpha = s === 3 ? 0.18 : s === 1 ? 0.75 : s === 4 ? 0.35 : 0.5; g.fillStyle = COL[q.lane]!; g.fillRect(Math.round(x), Math.round(yt), Math.round(w * 0.6), Math.round(y1 - yt)); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(Math.round(x), Math.round(yt), Math.round(w * 0.6), Math.max(2, r * 0.5)); g.globalAlpha = 1; if (s === 1) { note(q.lane, base); if (!low && Math.random() < 0.5) sparks.push({ x: laneX(q.lane + 0.5) + (Math.random() - 0.5) * w * 0.7, y: base, vx: (Math.random() - 0.5) * 90 * D, vy: -(120 + Math.random() * 160) * D, t: 0.1, c: COL[q.lane]!, s: 2.4 * D }); continue; } }
        const yh = s === 1 || s === 4 ? Math.min(base, y) : y; if (yh > -nh && yh < H + nh) note(q.lane, yh, s === 3 ? 0.22 : s === 4 ? 0.5 : 1);
      }
      sparks = sparks.filter(q => (q.t += dt) < 0.45); for (const q of sparks) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 900 * D * dt; const k = q.s * (1 - q.t / 0.45); g.fillStyle = q.c; g.fillRect(Math.round(q.x - k / 2), Math.round(q.y - k / 2), Math.ceil(k), Math.ceil(k)); }
      // ---- how early (left) or late (right) the last presses were
      if (offs.length) { const mx = W / 2, my = Math.round(base - H * 0.075), half = W * 0.2, mh = Math.max(3, Math.round(4 * D)); g.globalAlpha = 0.55; g.fillStyle = '#0b0a16'; g.fillRect(Math.round(mx - half), my - mh / 2, Math.round(half * 2), mh); g.fillStyle = JCOL.perfect; const pk = half * WINDOW.perfect / WINDOW.good; g.globalAlpha = 0.3; g.fillRect(Math.round(mx - pk), my - mh / 2, Math.round(pk * 2), mh);
        for (const o of offs) { g.globalAlpha = Math.max(0.12, 1 - (now - o.t) / 3500); g.fillStyle = JCOL[o.j]; g.fillRect(Math.round(mx + (o.d / WINDOW.good) * half - D), my - mh * 1.4, Math.round(2 * D), Math.round(mh * 2.8)); } g.globalAlpha = 0.9; g.fillStyle = '#fff'; g.fillRect(Math.round(mx - D / 2), my - mh, Math.max(1, D), mh * 2); g.globalAlpha = 1; }
      // ---- the count before it, the word, the numbers
      const word1 = word.current; if (word1) { const k = (now - jt) / 1000; word1.style.opacity = String(k < 0.5 ? 1 : Math.max(0, 1 - (k - 0.5) * 5)); word1.style.transform = `translate(-50%,0) scale(${low ? 1 : 1 + Math.max(0, 0.16 - k) * 1.6})`; }
      const cm = combo.current; if (cm) { const x = play.combo >= 5 ? String(play.combo) : ''; if (cm.dataset.n !== x) { cm.dataset.n = x; cm.firstElementChild!.textContent = x; cm.style.opacity = x ? '1' : '0'; } }
      const lead = pausing ? -1 : t < 0 ? Math.ceil(-t) : -1; if (lead !== shown) { shown = lead; const q = c.parentElement?.querySelector<HTMLElement>('.ry-count'); if (q) q.textContent = lead > 0 && lead <= 3 ? String(lead) : ''; }
      if (now - told > 120) { told = now; if (score.current) score.current.textContent = play.score.toLocaleString(); if (bar.current) bar.current.style.width = `${Math.max(0, Math.min(100, (t / info.end) * 100))}%`; cb.current.onLive?.({ score: play.score, combo: play.combo }); const l = cb.current.rows?.(); if (l) dancers.forEach((d, i) => { const e = tags.current[i], o = l.find(q => q.key === d.key); if (e && o) { e.textContent = o.score.toLocaleString(); if (o.combo >= 10) e.dataset.c = `${o.combo}콤보`; else delete e.dataset.c; } }); }
      // ---- the stage: the dancers hop on the beat, turn on every bar, stumble at a miss
      stage?.draw(beat, heat, low);
      dance.current.forEach((e, i) => { if (!e) return; const own = !cb.current.rows || i === 0, fall = own && now - stumble < 420 ? 1 - (now - stumble) / 420 : 0, b = beat < 0 ? 0 : beat + (heat > 0.6 ? 0 : i * 0.0), f = b - Math.floor(b), hop = low || beat < 0 ? 0 : Math.sin(Math.min(1, f * 1.25) * Math.PI) * (6 + heat * 13) * (fall ? 0.2 : 1), sq = low || beat < 0 ? 0 : f < 0.14 ? (1 - f / 0.14) * 0.09 : f > 0.86 ? ((f - 0.86) / 0.14) * 0.07 : 0, turn = heat > 0.35 && Math.floor(b / 4) % 2 ? -1 : 1, tilt = low ? 0 : fall ? Math.sin(fall * 14) * 9 * fall : Math.sin(b * Math.PI) * (2 + heat * 5); e.style.transform = `translateY(${(-hop).toFixed(1)}px) rotate(${tilt.toFixed(1)}deg) scale(${((1 + sq) * turn).toFixed(3)},${(1 - sq).toFixed(3)})`; });
      if (!over && !pausing && t > info.end + 0.1) { over = true; cb.current.onEnd(resultOf(song, level, play)); }
    };
    raf = requestAnimationFrame(frame); (window as { __ptRhythm?: unknown }).__ptRhythm = /[?&]e2e/.test(location.search) ? { play, snd, press, release, stop } : undefined;
    return () => { alive = false; cancelAnimationFrame(raf); snd.stop(); ro.disconnect(); window.removeEventListener('keydown', kd, true); window.removeEventListener('keyup', ku, true); zone.removeEventListener('pointerdown', pd); window.removeEventListener('pointerup', pu); window.removeEventListener('pointercancel', pu); document.removeEventListener('visibilitychange', hide); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const size = dancers.length > 3 ? 21 : 26;
  return (
    <div className="ry-wrap">
      <div className="ry-lanes"><canvas ref={cv} /><b className="ry-count" /><div ref={word} className="ry-word" /><div ref={combo} className="ry-combo"><b /><small>콤보</small></div>
        <div className="ry-keys">{rhythmSet().keys.map((k, i) => <Kbd key={i} k={codeKo(k)} />)}</div>
        {paused && <div className="ry-pause"><b>잠시 멈춤</b><div className="row" data-numkeys style={{ gap: 8 }}><button className="btn primary" onClick={() => pauseRef.current(false)}>이어서 하기</button>{onQuit && <button className="btn" onClick={() => { const r = quitRef.current(); if (r) onQuit(r); }}>그만두기</button>}</div></div>}
      </div>
      <div className="ry-side">
        <div className="ry-stage" style={{ aspectRatio: `${SW} / ${SH}` }}><canvas ref={st} />
          <div className="ry-dancers" style={{ bottom: `${((SH - FLOOR - 14) / SH) * 100}%` }}>{dancers.map((d, i) => <div key={d.key} className="ry-dancer" style={{ width: `${size}%` }}><div ref={e => { dance.current[i] = e; }}><Sprite species={d.sp} shiny={d.shiny} size={132} fit /></div>{d.name && <span className="ry-tag"><b>{d.name}</b><i ref={e => { tags.current[i] = e; }}>0</i></span>}</div>)}</div>
        </div>
        <div className="ry-info"><div className="spread"><span className="ry-what"><b>{info.name}</b><small>{sourceOf(info)}</small></span><b ref={score} className="num ry-score">0</b></div><div className="ry-bar"><div ref={bar} /></div>
          {vol('bgm') <= 0 && <span className="chip warn">설정에서 배경음악 소리가 꺼져 있어요</span>}
          {solo && !paused && <button className="btn small ry-hold" aria-label="잠시 멈추기" onClick={() => pauseRef.current(true)}><Kbd k="Space" />잠시 멈추기</button>}
        </div>
      </div>
    </div>
  );
}
