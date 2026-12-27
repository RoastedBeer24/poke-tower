import { howtoOpen } from '../bits';
// 포켓슬론 (Smart Rotom 게임 app): three box Pokemon, three events. Rules and numbers: game/games/athlon.ts.
// Props are pokeemerald's own field objects (public/athlon: a fallen log as hurdles (PixelLab, never the Cut tree), the Rock Smash rock as blocks),
// the balls are the battle ball sprites, the runners the town's follower sprites, the backdrop PokeRogue's arenas.
import { useEffect, useMemo, useRef, useState } from 'react';
import { updateSlot } from '../../save';
import { sfx } from '../../audio';
import { koSpecies } from '../../../game/dex';
import { blockedWhy, startPlay } from '../../../game/games/common';
import { storageOf } from '../../../game/storage';
import {
  athlonPay, autoTeam, discMove, discPoints, discReach, DISC_TIME, hurdleJump, hurdlePoints, hurdles, hurdleSpeed, HURDLE_LEG, HURDLE_TRIP, HURDLE_AIR_SLOW, HURDLE_LAND,
  medalOf, smashHit, smashPoints, SMASH_REST, SMASH_TIME, smashTire, starsOf, starTotal, ATH_KO, ATH_STATS, BLOCK_HP, type Stars,
} from '../../../game/games/athlon';
import { arena, monStatic } from '../../assets';
import { followerSprite, loadFollowers } from '../../follow';
import { Sprite } from '../Sprite';
import { GameFrame, useMeta, useSeat, cornerResult, cornerCard, payRound } from './frame';
import { holdInput } from '../../inputGuard';
import { BEAT } from '../../beat';
import { askYes } from '../../ask';

const ATH = import.meta.env.BASE_URL + 'athlon/';
const BALLS = import.meta.env.BASE_URL + 'balls/';
type Ev = 'hurdle' | 'smash' | 'disc';
const EVENTS: { id: Ev; name: string; rule: string; keys: string }[] = [
  { id: 'hurdle', name: '허들 대시', rule: '세 마리가 이어 달려요. 나무 앞에서 점프! 걸리면 잠깐 멈춰요. (스피드·점프)', keys: 'Space · ↑ · 화면 누르기 = 점프' },
  { id: 'smash', name: '블록 스매시', rule: '바위를 마구 두드려 깨요. 지치면 약해지니 교대해 쉬게 해요. (파워·스태미나)', keys: 'Space · 화면 누르기 = 치기, Tab · 교대 버튼 = 교대' },
  { id: 'disc', name: '볼 캐치', rule: '떨어지는 볼을 받아요. 마스터볼은 큰 점수! (스피드·테크닉·점프)', keys: '←→ · 버튼 = 이동, Tab · 교대 버튼 = 교대' },
];
const imgCache = new Map<string, HTMLImageElement>();
const img = (src: string) => { let i = imgCache.get(src); if (!i) { i = new Image(); i.src = src; imgCache.set(src, i); } return i; };
const ok = (i: HTMLImageElement) => i.complete && i.naturalWidth > 0;

/** Draws a runner facing right (the follower sprite, else the battle picture). */
function drawMon(g: CanvasRenderingContext2D, id: string, x: number, y: number, step: number, size = 64) {
  const fs = followerSprite(id);
  if (fs) {
    const im = img(fs.url);
    if (ok(im)) {
      const f = fs.frame('right', step);
      g.save(); g.translate(x + size / 2, y); if (f.flip) g.scale(-1, 1);
      g.drawImage(im, f.sx, f.sy, fs.w, fs.h, -size / 2, -size, size, size);
      g.restore(); return;
    }
  }
  const im = img(monStatic(id));
  if (ok(im)) g.drawImage(im, x, y - size, size, size);
}
function drawBg(g: CanvasRenderingContext2D, biome: string, scroll: number, W: number, H: number) {
  const im = img(arena(biome).bg);
  if (!ok(im)) { g.fillStyle = '#9fd3ff'; g.fillRect(0, 0, W, H); return; }
  const k = H / im.naturalHeight, w = im.naturalWidth * k;
  const off = -((scroll * 0.4) % w);
  for (let x = off; x < W; x += w) g.drawImage(im, x, 0, w, H);
}
const keyIs = (e: KeyboardEvent, ...k: string[]) => k.includes(e.key.length === 1 ? e.key.toLowerCase() : e.key);

export function AthlonGame({ onClose }: { onClose: () => void }) {
  const meta = useMeta();
  const box = useMemo(() => [...new Set(storageOf(meta).mons.map(m => m.species))], [meta]);
  const [team, setTeam] = useState<string[]>(() => autoTeam(box));
  const [phase, setPhase] = useState<'idle' | 'team' | Ev | 'result'>('idle');
  const [sub, setSub] = useState<'intro' | 'count' | 'run' | 'done'>('intro');
  const [count, setCount] = useState(3);
  const [pts, setPts] = useState<Record<Ev, number>>({ hurdle: 0, smash: 0, disc: 0 });
  const [msg, setMsg] = useState('박스 포켓몬 셋이 세 종목에 나가요. 종족값이 높을수록 별(능력)이 많아요.');
  const [paid, setPaid] = useState(0);
  useSeat('athlon', phase !== 'idle' && phase !== 'team' && phase !== 'result' ? 0 : null);
  useEffect(() => { void loadFollowers(); for (const s of ['rock.png', 'log.png']) img(ATH + s); for (const b of ['pokeball', 'greatball', 'ultraball', 'masterball']) img(BALLS + b + '.png'); }, []);
  const stars = useMemo(() => team.map(starsOf), [team]);

  const toggle = (id: string) => setTeam(t => (t.includes(id) ? t.filter(x => x !== id) : t.length < 3 ? [...t, id] : t));
  const go = () => {
    const why = blockedWhy(meta, 'athlon');
    if (why) return setMsg(why);
    const t = autoTeam(team); setTeam(t);
    updateSlot(s => startPlay(s.meta, 'athlon'));
    setPts({ hurdle: 0, smash: 0, disc: 0 }); setPaid(0);
    setPhase('hurdle'); setSub('intro');
  };
  const countT = useRef<ReturnType<typeof setInterval>>();
  useEffect(() => () => clearInterval(countT.current), []);
  const begin = () => {
    setSub('count'); setCount(3);
    let n = 3;
    clearInterval(countT.current);
    countT.current = setInterval(() => { n--; setCount(n); sfx('select'); if (n <= 0) { clearInterval(countT.current); setSub('run'); sfx('confirm'); } }, 600);
  };
  const quit = async () => { if (!(await askYes('포켓슬론을 그만둘까요? 이번 판은 보상 없이 끝나요.'))) return; clearInterval(countT.current); setPhase('idle'); setSub('intro'); setMsg('그만두었어요. 다시 나가려면 팀을 고르세요.'); };
  const doneEvent = (ev: Ev, p: number) => {
    setPts(x => ({ ...x, [ev]: p })); setSub('done'); cornerCard(); holdInput(BEAT.step); // the event's score stays a moment
  };
  const next = () => {
    const order: Ev[] = ['hurdle', 'smash', 'disc'];
    const i = order.indexOf(phase as Ev);
    if (i < 2) { setPhase(order[i + 1]!); setSub('intro'); return; }
    const total = pts.hurdle + pts.smash + pts.disc;
    const { paid: got, free } = payRound('athlon', athlonPay(total));
    setPaid(free ? -1 : got); setPhase('result'); cornerResult(got, 0, free && total > 0);
  };
  const ev = EVENTS.find(e => e.id === phase);
  const total = pts.hurdle + pts.smash + pts.disc;

  return (
    <GameFrame id="athlon" onClose={onClose} wide>
      {(phase === 'idle' || phase === 'team') && (
        <div className="col" style={{ gap: 8 }}>
          <div className="row" style={{ gap: 6, justifyContent: 'center', flexWrap: 'wrap' }}>
            {Array.from({ length: 3 }, (_, k) => team[k]).map((id, k) => (
              <div key={k} className="ath-card">
                {id ? <>
                  <img src={monStatic(id)} alt="" />
                  <b>{koSpecies(id)}</b>
                  {ATH_STATS.map(s => <span key={s} className="ath-stat">{ATH_KO[s]} <i>{'★'.repeat(starsOf(id)[s])}<em>{'★'.repeat(5 - starsOf(id)[s])}</em></i></span>)}
                </> : <span className="muted">빈 자리</span>}
              </div>
            ))}
          </div>
          {phase === 'team' && (
            <div className="sh-pick">
              {box.length ? box.map(id => (
                <button key={id} className={'sh-pickmon' + (team.includes(id) ? ' on' : '')} onClick={() => toggle(id)} title={koSpecies(id)}>
                  <img src={monStatic(id)} alt="" /><span>★{starTotal(starsOf(id))}</span>
                </button>
              )) : <span className="muted" style={{ fontSize: 12 }}>박스에 포켓몬이 없어서 기본 포켓몬이 나가요.</span>}
            </div>
          )}
        </div>
      )}
      {ev && (
        <div className="col" style={{ gap: 6 }}>
          <div className="row" style={{ gap: 6, justifyContent: 'center', flexWrap: 'wrap' }}>
            {EVENTS.map((e, i) => <span key={e.id} className={'chip' + (e.id === phase ? ' warn' : '')}>{i + 1}. {e.name}{pts[e.id] ? ` ${pts[e.id]}점` : ''}</span>)}
          </div>
          {phase === 'hurdle' && <Hurdle team={team} stars={stars} live={sub === 'run'} onDone={p => doneEvent('hurdle', p)} />}
          {phase === 'smash' && <Smash team={team} stars={stars} live={sub === 'run'} onDone={p => doneEvent('smash', p)} />}
          {phase === 'disc' && <Disc team={team} stars={stars} live={sub === 'run'} onDone={p => doneEvent('disc', p)} />}
          {sub === 'count' && <div className="ath-count">{count || '시작!'}</div>}
          {sub === 'intro' && <><b style={{ textAlign: 'center' }}>{ev.name}</b><span className="muted" style={{ textAlign: 'center', fontSize: 12 }}>{ev.rule}<br />{ev.keys}</span>
            <button className="btn primary" data-numkeys onClick={begin}>준비 완료</button></>}
          {sub === 'done' && <><b style={{ textAlign: 'center' }}>{ev.name} {pts[ev.id]}점!</b><button className="btn primary" data-numkeys onClick={next}>{phase === 'disc' ? '결과 보기' : '다음 종목'}</button></>}
          <button className="btn small dark" style={{ alignSelf: 'center' }} onClick={quit}>그만두기</button>
        </div>
      )}
      {phase === 'result' && (
        <div className="col" style={{ gap: 4, alignItems: 'center' }}>
          {EVENTS.map(e => <span key={e.id}>{e.name} <b>{pts[e.id]}</b>점</span>)}
          <b style={{ fontSize: 18 }}>합계 {total}점 {medalOf(total) && `· ${medalOf(total)}!`}</b>
          <span>{paid < 0 ? '연습 판이라 TP는 없어요.' : `${paid.toLocaleString()} TP를 받았어요.`}</span>
        </div>
      )}
      {(phase === 'idle' || phase === 'team' || phase === 'result') && <b style={{ textAlign: 'center' }}>{phase === 'result' ? '' : msg}</b>}
      {(phase === 'idle' || phase === 'result') && (
        <div className="row" style={{ gap: 6, justifyContent: 'center' }} data-numkeys>
          <button className="btn" onClick={() => setPhase('team')}>출전 포켓몬 고르기</button>
          <button className="btn primary" onClick={go}>{phase === 'result' ? '한 번 더' : '출전!'}</button>
        </div>
      )}
      {phase === 'team' && (
        <div className="row" style={{ gap: 6, justifyContent: 'center' }} data-numkeys>
          <button className="btn primary" onClick={go}>이 셋으로 출전!</button>
        </div>
      )}
    </GameFrame>
  );
}

interface EvProps { team: string[]; stars: Stars[]; live: boolean; onDone: (points: number) => void }
/** A fixed-step (60 fps) loop while `live`. */
function useLoop(live: boolean, tick: () => boolean | void, draw: () => void) {
  const t = useRef(tick); t.current = tick;
  const d = useRef(draw); d.current = draw;
  useEffect(() => {
    let raf = 0, last = performance.now(), acc = 0, alive = true;
    const loop = (now: number) => {
      if (!alive) return;
      acc += howtoOpen() ? 0 : Math.min(200, now - last); last = now; // paused while its explanation is open
      while (live && acc >= 1000 / 60) { acc -= 1000 / 60; if (t.current()) { alive = false; break; } }
      if (!live) acc = 0;
      d.current();
      if (alive) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { alive = false; cancelAnimationFrame(raf); };
  }, [live]);
}

// ---- 허들 대시 ----
function Hurdle({ team, stars, live, onDone }: EvProps) {
  const cv = useRef<HTMLCanvasElement>(null);
  const st = useRef({ x: 0, air: 0, land: 0, trip: 0, frame: 0, hs: hurdles(), hit: new Set<number>(), cut: new Map<number, number>(), want: false });
  const jump = () => { st.current.want = true; };
  useEffect(() => {
    if (!live) return;
    const k = (e: KeyboardEvent) => { if (keyIs(e, ' ', 'ArrowUp', 'w', 'u', 'Enter')) { e.preventDefault(); e.stopPropagation(); jump(); } };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, [live]);
  const leg = () => Math.min(2, Math.floor(st.current.x / HURDLE_LEG));
  useLoop(live, () => {
    const s = st.current, S = stars[leg()]!;
    s.frame++;
    if (s.want && s.air <= 0 && s.land <= 0 && s.trip <= 0) { s.air = hurdleJump(S); sfx('jump'); }
    s.want = false;
    if (s.trip > 0) s.trip--;
    else s.x += hurdleSpeed(S) * (s.air > 0 ? HURDLE_AIR_SLOW : 1);
    if (s.land > 0) s.land--;
    if (s.air > 0 && --s.air === 0) s.land = HURDLE_LAND;
    const h = hurdleJump(S), up = s.air > 0 ? Math.sin(Math.PI * (1 - s.air / h)) : 0;
    for (const hx of s.hs) {
      if (s.hit.has(hx) || Math.abs(s.x - hx) > 8) continue;
      s.hit.add(hx);
      if (up < 0.35) { s.trip = HURDLE_TRIP; s.cut.set(hx, s.frame); sfx('hit'); }
    }
    if (s.x >= HURDLE_LEG * 3) { onDone(hurdlePoints(s.frame / 60)); return true; }
  }, () => {
    const c = cv.current; if (!c) return;
    const g = c.getContext('2d')!, W = c.width, H = c.height, s = st.current;
    g.imageSmoothingEnabled = false;
    drawBg(g, 'plains', s.x, W, H);
    const ground = H - 24, camX = s.x - 90;
    const log = img(ATH + 'log.png');
    for (const hx of s.hs) {
      const sx = hx - camX; if (sx < -60 || sx > W + 20) continue;
      // A log you crashed into rolls away and fades.
      const since = s.cut.has(hx) ? s.frame - s.cut.get(hx)! : -1;
      if (since > 24 || !ok(log)) continue;
      g.save();
      if (since >= 0) { g.globalAlpha = 1 - since / 24; g.translate(sx + since * 2, ground - 20); g.rotate(since * 0.12); g.translate(-sx, -(ground - 20)); }
      g.drawImage(log, sx - 20, ground - 40, 40, 40);
      g.restore();
    }
    for (let l = 1; l <= 3; l++) { const fx = l * HURDLE_LEG - camX; if (fx > -4 && fx < W) { g.fillStyle = l === 3 ? '#e63946' : '#ffffffaa'; g.fillRect(fx, ground - 70, 3, 70); } }
    const S = stars[leg()]!, h = hurdleJump(S), up = s.air > 0 ? Math.sin(Math.PI * (1 - s.air / h)) : 0;
    drawMon(g, team[leg()]!, 90 - 32, ground - up * 58, s.trip > 0 ? 0 : Math.floor(s.frame / 6));
    g.fillStyle = '#000a'; g.fillRect(6, 6, 150, 22); g.fillStyle = '#fff'; g.font = 'bold 13px sans-serif';
    g.fillText(`${(s.frame / 60).toFixed(1)}초 · ${leg() + 1}번 주자`, 12, 22);
  });
  return <canvas ref={cv} width={420} height={190} className="ath-cv" onPointerDown={e => { e.preventDefault(); jump(); }} />;
}

// ---- 블록 스매시 ----
function Smash({ team, stars, live, onDone }: EvProps) {
  const [who, setWho] = useState(0);
  const [tired, setTired] = useState([0, 0, 0]);
  const [hp, setHp] = useState(BLOCK_HP);
  const [broken, setBroken] = useState(0);
  const [left, setLeft] = useState(SMASH_TIME);
  const [crumble, setCrumble] = useState(0);
  const r = useRef({ who: 0, tired: [0, 0, 0], hp: BLOCK_HP, broken: 0, done: false });
  useEffect(() => {
    if (!live) return;
    let t0 = performance.now(), was = t0;
    const t = setInterval(() => {
      const nowT = performance.now();
      if (howtoOpen()) t0 += nowT - was; // paused while its explanation is open
      was = nowT;
      const s = r.current;
      if (!howtoOpen()) s.tired = s.tired.map((v, i) => (i === s.who ? v : Math.max(0, v - SMASH_REST / 10))); // no free rest while the explanation is open
      setTired(s.tired.slice());
      const l = Math.max(0, SMASH_TIME - (nowT - t0) / 1000);
      setLeft(l);
      if (l <= 0 && !s.done) { s.done = true; clearInterval(t); onDone(smashPoints(s.broken)); }
    }, 100);
    return () => clearInterval(t);
  }, [live]);
  const hit = () => {
    const s = r.current;
    if (!live || s.done) return;
    const S = stars[s.who]!;
    s.hp -= smashHit(S, s.tired[s.who]!);
    s.tired[s.who] = Math.min(1, s.tired[s.who]! + smashTire(S));
    if (s.hp <= 0) { s.broken++; s.hp = BLOCK_HP; setBroken(s.broken); setCrumble(c => c + 1); sfx('super'); } else sfx('hit');
    setHp(s.hp); setTired(s.tired.slice());
  };
  const swap = () => { const s = r.current; if (!live || s.done) return; s.who = (s.who + 1) % 3; setWho(s.who); sfx('select'); };
  useEffect(() => {
    if (!live) return;
    const k = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (keyIs(e, ' ', 'u', 'Enter')) { e.preventDefault(); e.stopPropagation(); hit(); }
      else if (keyIs(e, 'Tab', 'ArrowRight', 'd')) { e.preventDefault(); e.stopPropagation(); swap(); }
    };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, [live]);
  const frame = hp < BLOCK_HP / 2 ? 1 : 0;
  return (
    <div className="col" style={{ gap: 6 }}>
      <div className="ath-smash" onPointerDown={e => { e.preventDefault(); hit(); }} style={{ backgroundImage: `url(${arena('mountain').bg})` }}>
        <Sprite species={team[who]!} size={110} />
        <div className="ath-rock" style={{ backgroundImage: `url(${ATH}rock.png)`, backgroundPosition: `${(frame * 100) / 3}% 0` }} />
        {crumble > 0 && <div key={crumble} className="ath-rock gone" style={{ backgroundImage: `url(${ATH}rock.png)` }} />}
        <span className="ath-hud">⏱ {left.toFixed(1)} · 깬 바위 {broken}</span>
      </div>
      <div className="row" style={{ gap: 6, justifyContent: 'center' }}>
        {team.map((id, i) => (
          <div key={i} className={'ath-tired' + (i === who ? ' on' : '')}><img src={monStatic(id)} alt="" /><div className="sh-hp"><i style={{ width: `${(1 - tired[i]!) * 100}%`, background: tired[i]! > 0.5 ? '#e63946' : undefined }} /></div></div>
        ))}
        <button className="btn" disabled={!live} onClick={swap}>교대</button>
      </div>
    </div>
  );
}

// ---- 볼 캐치 ----
type Falling = { x: number; y: number; vx: number; vy: number; kind: number; caught?: number };
const BALL_KINDS = [{ id: 'pokeball', pts: 5 }, { id: 'greatball', pts: 8 }, { id: 'ultraball', pts: 12 }, { id: 'masterball', pts: 30 }];
function Disc({ team, stars, live, onDone }: EvProps) {
  const cv = useRef<HTMLCanvasElement>(null);
  const st = useRef({ x: 210, who: 0, frame: 0, balls: [] as Falling[], score: 0, left: false, right: false, swapCd: 0, pops: [] as { x: number; y: number; t: number; n: number }[] });
  const swap = () => { const s = st.current; if (s.swapCd > 0) return; s.who = (s.who + 1) % 3; s.swapCd = 30; sfx('select'); };
  useEffect(() => {
    if (!live) return;
    const set = (v: boolean) => (e: KeyboardEvent) => {
      const s = st.current;
      if (keyIs(e, 'ArrowLeft', 'a')) { s.left = v; e.preventDefault(); e.stopPropagation(); }
      else if (keyIs(e, 'ArrowRight', 'd')) { s.right = v; e.preventDefault(); e.stopPropagation(); }
      else if (v && keyIs(e, 'Tab', ' ', 'u')) { e.preventDefault(); e.stopPropagation(); swap(); }
    };
    const d = set(true), u = set(false);
    window.addEventListener('keydown', d, true); window.addEventListener('keyup', u, true);
    return () => { window.removeEventListener('keydown', d, true); window.removeEventListener('keyup', u, true); };
  }, [live]);
  const W = 420, H = 230, GROUND = H - 22;
  useLoop(live, () => {
    const s = st.current, S = stars[s.who]!;
    s.frame++; if (s.swapCd > 0) s.swapCd--;
    const v = discMove(S) * ((s.left ? -1 : 0) + (s.right ? 1 : 0));
    s.x = Math.max(20, Math.min(W - 20, s.x + v));
    if (s.frame % 50 === 0 || (s.frame % 25 === 0 && Math.random() < 0.3)) {
      const r = Math.random();
      s.balls.push({ x: 30 + Math.random() * (W - 60), y: -10, vx: (Math.random() - 0.5) * 4, vy: 1.2 + Math.random() * 1.2, kind: r < 0.05 ? 3 : r < 0.22 ? 2 : r < 0.5 ? 1 : 0 });
    }
    const reach = discReach(S);
    for (const b of s.balls) {
      if (b.caught !== undefined) continue;
      b.vy += 0.06; b.x += b.vx; b.y += b.vy;
      if (b.x < 10 || b.x > W - 10) b.vx = -b.vx;
      if (b.y > GROUND - 40 && b.y < GROUND - 14 && Math.abs(b.x - s.x) < reach) {
        b.caught = s.frame; s.score += BALL_KINDS[b.kind]!.pts; s.pops.push({ x: b.x, y: b.y, t: s.frame, n: BALL_KINDS[b.kind]!.pts });
        sfx(b.kind === 3 ? 'shiny' : 'ball');
      }
    }
    s.balls = s.balls.filter(b => (b.caught === undefined ? b.y < H : s.frame - b.caught < 12));
    s.pops = s.pops.filter(p => s.frame - p.t < 40);
    if (s.frame >= DISC_TIME * 60) { onDone(discPoints(s.score)); return true; }
  }, () => {
    const c = cv.current; if (!c) return;
    const g = c.getContext('2d')!, s = st.current;
    g.imageSmoothingEnabled = false;
    drawBg(g, 'grass', 0, W, H);
    for (const b of s.balls) {
      const im = img(BALLS + BALL_KINDS[b.kind]!.id + '.png');
      const a = b.caught !== undefined ? 1 - (s.frame - b.caught) / 12 : 1;
      g.globalAlpha = Math.max(0, a);
      if (ok(im)) g.drawImage(im, 0, 0, 16, 16, b.x - 12, b.y - 12, 24, 24);
      g.globalAlpha = 1;
    }
    drawMon(g, team[s.who]!, s.x - 32, GROUND, s.left || s.right ? Math.floor(s.frame / 6) : 0);
    g.strokeStyle = '#ffffff66'; g.beginPath(); g.ellipse(s.x, GROUND - 2, discReach(stars[s.who]!), 5, 0, 0, Math.PI * 2); g.stroke();
    g.font = 'bold 14px sans-serif';
    for (const p of s.pops) { g.fillStyle = '#ffd166'; g.fillText(`+${p.n}`, p.x - 8, p.y - (s.frame - p.t) * 0.6); }
    g.fillStyle = '#000a'; g.fillRect(6, 6, 170, 22); g.fillStyle = '#fff'; g.font = 'bold 13px sans-serif';
    g.fillText(`⏱ ${Math.max(0, DISC_TIME - s.frame / 60).toFixed(1)} · ${s.score}점 · ${koSpecies(team[s.who]!)}`, 12, 22);
  });
  const hold = (k: 'left' | 'right') => ({
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); st.current[k] = true; },
    onPointerUp: () => { st.current[k] = false; }, onPointerLeave: () => { st.current[k] = false; }, onPointerCancel: () => { st.current[k] = false; },
  });
  return (
    <div className="col" style={{ gap: 6 }}>
      <canvas ref={cv} width={W} height={H} className="ath-cv" />
      <div className="row" style={{ gap: 6, justifyContent: 'center' }}>
        <button className="btn pv-key" {...hold('left')}>◀</button>
        <button className="btn" disabled={!live} onClick={swap}>교대</button>
        <button className="btn pv-key" {...hold('right')}>▶</button>
      </div>
    </div>
  );
}
