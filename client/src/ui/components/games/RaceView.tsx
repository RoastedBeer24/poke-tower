// 포켓몬 레이스: the race on screen. Plays the positions the simulation gives (raceSim.ts): the town's walking sprites run on
// PokeRogue's arena, a small course map shows where everyone is, and a commentator calls it.
import { useEffect, useRef, useState } from 'react';
import { koMove, koSpecies } from '../../../game/dex';
import { eul, iga } from '../../../game/battle/josa';
import type { Race } from '../../../game/games/race';
import { RACE_SKILLS } from '../../../game/games/raceSkills';
import { hurdlesOf, showSecs, type Run } from '../../../game/games/raceSim';
import { arena, monStatic } from '../../assets';
import { followerSprite, loadFollowers } from '../../follow';
import { mini } from '../../miniFx';
import { howtoOpen } from '../bits';
import { BattleWeather } from '../battle/BattleWeather';

export const NUM_BG = ['#f5f5f5', '#e6b422', '#c8372d', '#222222', '#2f63c0', '#2e8b57', '#8a5a2b', '#d9689a', '#e07a1f', '#6a4fb3', '#3aa6b9', '#7a7f87', '#9bbf3b', '#5b1f3a'];
export const numFg = (i: number) => (i === 0 || i === 1 || i === 12 ? '#222' : '#fff');
const LOG = import.meta.env.BASE_URL + 'athlon/log.png';
const cache = new Map<string, HTMLImageElement>();
const img = (src: string) => { let i = cache.get(src); if (!i) { i = new Image(); i.src = src; cache.set(src, i); } return i; };
const ok = (i: HTMLImageElement) => i.complete && i.naturalWidth > 0;
const WX: Record<string, string> = { rain: 'RainDance', snow: 'Snowscape', sand: 'Sandstorm' };

/** `live` = everybody watches together (ui/screens/RaceRoom.tsx): seconds already gone when it opens; it never holds still, keeps up after
 * a hidden tab and can't be sped up. */
export function RaceView({ race, run, onEnd, live }: { race: Race; run: Required<Run>; onEnd: () => void; live?: number }) {
  const liveRef = useRef(live);
  const cv = useRef<HTMLCanvasElement>(null), [line, setLine] = useState('출발!'), [fast, setFast] = useState(false);
  const fastRef = useRef(fast); fastRef.current = fast;
  const end = useRef(onEnd); end.current = onEnd;
  useEffect(() => {
    const canvas = cv.current!, g = canvas.getContext('2d')!, D = race.card.dist, n = race.field.length, hurdles = hurdlesOf(race.card);
    void loadFollowers();
    const last = Math.max(...run.time), rate = run.time[run.order[0]!]! / showSecs(D);
    const lap = race.card.course.lap;
    let W = 900, dpr = 1; const H = 300;
    const fit = () => { dpr = Math.min(2, window.devicePixelRatio || 1); W = Math.max(330, canvas.clientWidth || 900); canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); };
    fit(); const ro = new ResizeObserver(fit); ro.observe(canvas);
    const name = (i: number) => `${i + 1}번 ${koSpecies(race.field[i]!.id)}`;
    const at = (i: number, t: number) => { const k = Math.min(run.pos.length - 1, Math.floor(t)), a = run.pos[k]![i]!, b = (run.pos[k + 1] ?? run.pos[k]!)[i]!; return a + (b - a) * Math.min(1, t - k); };
    let raf = 0, prev = performance.now(), t = Math.max(0, live ?? 0) * rate, cam = -20, leader = -1, saidAt = -9, stage = 0, trip = 0, ev = 0, evSaid = -9, done = false, step = 0;
    const say = (s: string) => { saidAt = t; setLine(s); };
    const trips = run.trips.map(x => ({ ...x, t: run.pos.findIndex(p => p[x.i]! >= x.at) })).sort((a, b) => a.t - b.t);
    const finishSoon = () => { if (!done) { done = true; setTimeout(() => end.current(), 700); } };
    const talk = (front: number[], x: number[]) => {
      const f = x[front[0]!]! / D;
      if (stage === 0 && f > 0.06) { stage = 1; leader = front[0]!; say(`${iga(name(leader))} 앞으로 나섭니다!`); return; }
      if (trips[trip] && t >= trips[trip]!.t) { const i = trips[trip++]!.i; mini.sound('lose', 0.25); say(`${iga(name(i))} 통나무에 걸렸습니다!`); return; }
      while (ev < run.events.length && t >= run.events[ev]!.t) {
        const e = run.events[ev++]!, big = !e.id || front.indexOf(e.i) < 3 || !!RACE_SKILLS[e.id]?.foe;
        if (e.id) mini.sound('card', 0.35);
        if (big && t - evSaid > 4.5 && f < 0.97) { evSaid = t; say(e.id ? `${name(e.i)}, ${eul(koMove(e.id))} 썼습니다!` : `${iga(name(e.i))} 흥분해서 폭주합니다!`); return; }
      }
      if (stage === 1 && f > 0.36) { stage = 2; say(`선두 ${name(front[0]!)}, 그 뒤로 ${name(front[1]!)}, ${name(front[2]!)}.`); leader = front[0]!; return; }
      if (stage === 2 && f > 0.67) { stage = 3; say(`승부처입니다! 선두는 ${name(front[0]!)}!`); leader = front[0]!; return; }
      if (stage === 3 && f > 0.88) { stage = 4; const gap = x[front[0]!]! - x[front[1]!]!; say(gap < 2.5 ? `${name(front[0]!)}, ${name(front[1]!)}! 나란히 달립니다!` : `${name(front[0]!)}, 거리를 벌립니다!`); leader = front[0]!; return; }
      if (stage >= 4 && f >= 1 && stage < 5) { stage = 5; const d = run.time[run.order[1]!]! - run.time[run.order[0]!]!; mini.sound('card'); say(d < 0.03 ? `거의 동시에 들어왔습니다! ${iga(name(run.order[0]!))} 한발 빨랐습니다!` : `${name(run.order[0]!)}, 1등으로 들어왔습니다!`); return; }
      if (stage < 5 && front[0] !== leader && t - saidAt > 7) { leader = front[0]!; say(`${iga(name(leader))} 선두를 빼앗습니다!`); }
    };
    const badge = (i: number, x: number, y: number, r: number) => {
      g.fillStyle = NUM_BG[i]!; g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 1;
      g.beginPath(); g.roundRect(x - r, y - r, r * 2, r * 2, 3); g.fill(); g.stroke();
      g.fillStyle = numFg(i); g.font = `700 ${Math.round(r * 1.5)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(i + 1), x, y + 0.5);
    };
    const draw = (x: number[], front: number[], now: number) => {
      const tm = t, words: [string, number, number, string][] = []; // move names go over everyone
      const P = W < 560 ? 5 : 7.5, size = W < 560 ? 44 : 54, top = 116, low = H - 12, gy = (i: number) => top + ((low - top) * (i + 0.5)) / n + 8, sx = (m: number) => (m - cam) * P;
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.imageSmoothingEnabled = false; g.lineJoin = 'round'; g.clearRect(0, 0, W, H);
      const bg = img(arena(race.card.course.arena).bg);
      if (ok(bg)) { // mirrored every other time, so the picture's ends meet
        const k = (H * 1.02) / bg.naturalHeight, w = bg.naturalWidth * k, off = cam * P * 0.45, from = Math.floor(off / w);
        for (let c = from; c * w - off < W; c++) { g.save(); g.translate(Math.round(c * w - off), 0); if (Math.abs(c) % 2) { g.translate(w, 0); g.scale(-1, 1); } g.drawImage(bg, 0, 0, w + 1, H * 1.02); g.restore(); }
      } else { g.fillStyle = '#7fb35f'; g.fillRect(0, 0, W, H); }
      // the course: distance marks, hurdles, the line
      g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(0, top, W, H - top);
      g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(0, top - 2, W, 2);
      for (let m = Math.ceil(Math.max(0, cam) / 200) * 200; m < Math.min(D, cam + W / P); m += 200) { const u = sx(m); g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(u, top, 2, H - top); if (D - m > 0 && m > 0) { g.fillStyle = '#fff'; g.font = '700 11px sans-serif'; g.textAlign = 'left'; g.textBaseline = 'bottom'; g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 3; g.strokeText(`남은 ${D - m}m`, u + 4, top - 3); g.fillText(`남은 ${D - m}m`, u + 4, top - 3); } }
      const fx = sx(D); if (fx < W + 20) for (let k = 0; k * 8 < H - top; k++) for (let c = 0; c < 2; c++) { g.fillStyle = (k + c) % 2 ? '#111' : '#fff'; g.fillRect(fx + c * 8, top + k * 8, 8, 8); }
      const log = img(LOG);
      for (let i = 0; i < n; i++) {
        const y = gy(i), px = sx(x[i]!);
        for (const h of hurdles) { const u = sx(h); if (u > -40 && u < W + 40 && ok(log)) { const k = 26 / log.naturalHeight; g.drawImage(log, u - (log.naturalWidth * k) / 2, y - 22, log.naturalWidth * k, 26); } }
        const near = hurdles.find(h => Math.abs(x[i]! - h) < 5), tripped = near !== undefined && run.trips.some(q => q.i === i && q.at === near);
        const hop = near !== undefined && !tripped ? 24 * (1 - (Math.abs(x[i]! - near) / 5) ** 2) : 0;
        if (px < -60 || px > W + 60) continue;
        g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(px, y, size * 0.27, 4, 0, 0, 7); g.fill();
        const id = race.field[i]!.id, fs = followerSprite(id), im = fs ? img(fs.url) : img(monStatic(id)), phase = Math.floor(step + i * 0.7);
        if (ok(im)) {
          g.save(); g.translate(px, y + 3 - hop - (phase % 2 && !hop ? 2 : 0)); if (tripped && now % 200 < 100) g.rotate(0.25);
          if (fs) { const f = fs.frame('right', phase); if (f.flip) g.scale(-1, 1); const s = size * (fs.w / 32); g.drawImage(im, f.sx, f.sy, fs.w, fs.h, -s / 2, -s * (fs.h / fs.w), s, s * (fs.h / fs.w)); } else g.drawImage(im, -size / 2, -size, size, size);
          g.restore();
        }
        const act = run.events.filter(e => e.i === i && tm >= e.t && tm < e.t + (e.id ? Math.max(5, e.s) : e.s)).pop();
        if (act) { // a move in use (its name over the runner) or running wild
          const word = act.id ? koMove(act.id) : '폭주!'; g.fillStyle = act.id ? (RACE_SKILLS[act.id]!.foe ? '#ffb3b3' : '#ffe27a') : '#ff7a5c';
          if (act.id && RACE_SKILLS[act.id]!.v) for (let k = 0; k < 4; k++) { const u = px - size * 0.5 - ((now / 3 + k * 23) % 60), w = 14 + (k % 2) * 8; g.save(); g.globalAlpha = 0.75; g.fillRect(u - w, y - 8 - k * 9, w, 2); g.restore(); }
          words.push([word, px, y - size * 0.86 - hop, g.fillStyle as string]);
        }
        badge(i, px - size * 0.42, y - 5, W < 560 ? 6 : 7);
      }
      g.font = `800 ${W < 560 ? 10 : 12}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'bottom'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.75)';
      for (const [w, a, b, c] of words) { g.fillStyle = c; g.strokeText(w, a, b); g.fillText(w, a, b); }
      // the order so far and what is left
      g.fillStyle = 'rgba(12,16,30,.72)'; g.beginPath(); g.roundRect(8, 8, 26 + Math.min(n, W < 560 ? 6 : 14) * 20, 26, 6); g.fill();
      front.slice(0, W < 560 ? 6 : 14).forEach((i, k) => badge(i, 26 + k * 20, 21, 8));
      const rest = Math.max(0, Math.ceil((D - x[front[0]!]!) / 10) * 10); g.font = '800 15px sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.65)'; g.fillStyle = '#fff'; const slope = race.card.course.hills.find(h => { const f = x[front[0]!]! / D; return f >= h[0] && f < h[1]; }); const txt = rest ? `남은 거리 ${rest}m${slope ? (race.card.course.surface === 'water' ? (slope[2] > 0 ? ' · 거스르는 해류' : ' · 밀어 주는 해류') : slope[2] > 0 ? ' · 오르막' : ' · 내리막') : ''}` : '결승!'; g.strokeText(txt, 12, 50); g.fillText(txt, 12, 50);
      // the course map: a lap as an oval; the finish at the middle of the near straight
      const mw = W < 560 ? 104 : 150, mh = W < 560 ? 48 : 62, mx = W - mw - 14, my = 12, r = mh / 2, straight = mw - mh, len = 2 * straight + Math.PI * mh;
      const spot = (m: number) => { let u = (((m - D) % lap) + lap) % lap / lap * len; u = (u + straight * 0.8) % len; // counter-clockwise from the near straight's left
        if (u < straight) return [mx + r + u, my + mh] as const; u -= straight; if (u < Math.PI * r) { const a = Math.PI / 2 - u / r; return [mx + mw - r + Math.cos(a) * r, my + r + Math.sin(a) * r] as const; } u -= Math.PI * r;
        if (u < straight) return [mx + mw - r - u, my] as const; u -= straight; const a = -Math.PI / 2 - u / r; return [mx + r + Math.cos(a) * r, my + r + Math.sin(a) * r] as const; };
      g.fillStyle = 'rgba(12,16,30,.72)'; g.beginPath(); g.roundRect(mx - 9, my - 9, mw + 18, mh + 18, r + 6); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 5; g.beginPath(); g.roundRect(mx, my, mw, mh, r); g.stroke();
      const [ex, ey] = spot(D); g.fillStyle = '#fff'; g.fillRect(ex - 1, ey - 6, 3, 12);
      front.slice().reverse().forEach(i => { const [a, b] = spot(Math.min(x[i]!, D)); g.fillStyle = NUM_BG[i]!; g.strokeStyle = '#000'; g.lineWidth = 1; g.beginPath(); g.arc(a, b, 4, 0, 7); g.fill(); g.stroke(); });
    };
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const together = liveRef.current !== undefined;
      const dt = Math.max(0, Math.min(together ? 60 : 0.1, (now - prev) / 1000)); prev = now;
      if (!together && howtoOpen()) return;
      const nowLead = Math.max(...race.field.map((_, i) => at(i, t)));
      const slow = nowLead > D * 0.92 && t < run.time[run.order[2]!]! ? 0.62 : 1; // the finish, a little slower
      if (t < last + 1) t += dt * rate * slow * (fastRef.current ? 3 : 1); else finishSoon();
      step += dt * (fastRef.current ? 16 : 10);
      const x = race.field.map((_, i) => at(i, t)), front = x.map((_, i) => i).sort((a, b) => (Math.min(run.time[a]!, t) - Math.min(run.time[b]!, t)) || x[b]! - x[a]!);
      const P = W < 560 ? 5 : 7.5, goal = Math.min(Math.max(...x) - (W * 0.72) / P, D - (W * 0.7) / P);
      cam += (Math.max(-((W * 0.18) / P), goal) - cam) * Math.min(1, dt * 5);
      talk(front, x); draw(x, front, now);
    };
    mini.sound('card'); raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [race, run]);
  return (
    <div className="rc-show">
      <div className={'rc-stage' + (race.card.weather === 'fog' ? ' foggy' : '')}><canvas ref={cv} style={{ height: 300 }} /><BattleWeather weather={WX[race.card.weather] ?? null} fog={race.card.weather === 'fog'} /></div>
      <div className="row" style={{ gap: 8, alignItems: 'center' }}>
        <b className="rc-line">🎙️ {line}</b>
        {live === undefined && <>
        <button className={'btn small' + (fast ? ' primary' : '')} onClick={() => setFast(f => !f)}>빨리 감기</button>
        <button className="btn small" onClick={() => end.current()}>결과 보기</button>
        </>}
      </div>
    </div>
  );
}
