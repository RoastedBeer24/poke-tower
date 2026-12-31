// 야생 포획 (game/catch.ts): a Pokemon GO style throw (owner's call, 2026-12 remake). The wild Pokemon stands on its plate
// inside a white circle and now and then jumps or attacks; hold the ball and a coloured ring starts shrinking, circle the
// ball to wind up a curve, flick it upward to throw. Everything about the throw is settled as it leaves the hand (the
// ring's size too); game/catchThrow.ts has the physics. The roll is made and saved the moment the ball arrives (throwBall),
// then the ball opens, takes the Pokemon in, drops, bounces and shakes 0-3 times. The ball, the rings and the Pokemon are
// drawn straight from a frame loop (two canvases and a style on the sprite), never through React, so the ball stays on the
// pointer.
import { hasBoss } from '../../game/legend/list';
import { claimOf, raidBlock, raidChance, throwRaid, type RaidClaim } from '../../game/raid/reward';
import type { Meta } from '../../game/types';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Modal, howtoOpen } from './bits';
import { Sprite } from './Sprite';
import { useMeta } from './games/frame';
import { koSpecies } from '../../game/dex';
import { iga, eul } from '../../game/battle/josa';
import { BALL_IDS, CATCH_BALLS, ballMult, CATCH_BERRIES, CATCH_BERRY_IDS, MARKS, TEMPERS, ballCount, berryCount, catchBlock, catchChance, catchClass, chanceExtra, throwsMade, feedBerry, fedBerry, sizeKo, heightCm, weightTenths, kgText, actsOf, temperNow, throwOf, throwBall, throwsLeft, pickCatchForm, alphaSure, ALPHA_SURE, THROW_KO, type BallId, type CatchBerry, type Throw, type ThrowResult } from '../../game/catch';
import { STAGE_W as W, STAGE_H as H, CX, CY, R, REST_X, REST_Y, PLATE_Y, MIN_FLICK, SPIN_MIN, SPIN_FULL, ACT_MS, flickOf, launch, launchAt, arrival, ballAt, judge, loosen, stepLoose, nextAct, poseAt, ringAt, project, ACT_WIND, type Act, type Loose, type Shot, type Sample } from '../../game/catchThrow';
import { TypeIcon } from './TypeIcon';
import { species } from '../../game/dex';
import type { WildPlace } from '../../game/townLife';
import { arena } from '../assets';
import { updateSlot } from '../save';
import { getState } from '../store';
import { sfx, playCry } from '../audio';
import { holdInput } from '../inputGuard';
import { levelUpText } from '../../game/skills';
import { canStage3d, Stage3d, type BallShow, type P3 } from './catch/stage3d';
import { gfxLevel, lowerGfx, slowFps } from '../gfx';
import { useHeld, useWhole } from './games/Landscape';
import { buzz, mini, useFxOverlay, type MiniFx } from '../miniFx';

const BALL_IMG = (b: BallId) => `${import.meta.env.BASE_URL}catch/${CATCH_BALLS[b].item}.png`;
const SHEET = (b: BallId) => `${import.meta.env.BASE_URL}balls/${CATCH_BALLS[b].item}.png`;
const ARENA: Record<WildPlace, string> = { mauville: 'plains', 'asdal/beach': 'beach', 'asdal/underground': 'cave', 'asdal/forest': 'forest', 'asdal/desert': 'desert', 'asdal/volcano': 'volcano', 'asdal/swamp': 'swamp', 'asdal/ruins': 'ruins', 'asdal/skypillar': 'mountain', 'asdal/snowfield': 'snowy_forest', 'asdal/icecave': 'ice_cave', 'asdal/island': 'island', 'asdal/moonwood': 'fairy_cave', 'asdal/flowerhill': 'tall_grass', 'asdal/seafloor': 'seabed', 'asdal/trench': 'abyss', 'asdal/newmauville': 'power_plant', 'asdal/crater_top': 'grass', 'asdal/crater_mid': 'cave', 'asdal/crater_low': 'fairy_cave' };
// The stage is upright like a phone (owner's call: Pokemon GO's screen): 180 x 320 units. PokeRogue's arena backdrop (320 x
// 180) covers it at x K, its middle showing; the foe's plate is drawn at the same scale under the Pokemon.
const K = H / 180;                // the arena pictures' scale on this stage
const MON_UNITS = 100;            // the Pokemon's sprite box, in stage units (an alpha x1.35)
const GRAB_R = 46, BALL = 30;     // how near the ball a press grabs it; the ball's size in the hand
// after a hit: the ball opens and takes it in, drops and bounces, then shakes; a break-out
const ABSORB_MS = 520, FALL_MS = 330, BOUNCES = [[14, 270], [5, 170]] as const, DROP_MS = FALL_MS + 270 + 170 + 220, SHAKE_MS = 720, OUT_MS = 420, GONE_MS = 520;
const REST_BALL_Y = PLATE_Y - 9;  // where a landed ball lies
/** 레이드 (game/raid/reward.ts): its own balls, thrown till they run out; nothing runs away, nothing is fed. */
const RAID_BALL = 'premierball', RAID_BALL_KO = '프레미어볼';
const THROW_POP: Record<Throw, string> = { miss: '', hit: '', nice: 'Nice!', great: 'Great!', excellent: 'Excellent!' };
const RING_COLOR = (c: number) => (c >= 0.5 ? '#5fd35f' : c >= 0.25 ? '#f2d03b' : c >= 0.1 ? '#f29a3b' : '#e84a3b');
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** The ball's height above where it lies, `t` ms into its drop from `from` units up. */
function dropAt(t: number, from: number): number {
  if (t < FALL_MS) return from * (1 - (t / FALL_MS) ** 2);
  let q = t - FALL_MS;
  for (const [h, ms] of BOUNCES) { if (q < ms) return h * 4 * (q / ms) * (1 - q / ms); q -= ms; }
  return 0;
}

type Phase = 'aim' | 'fly' | 'shake' | 'end';
type Mode = 'aim' | 'fly' | 'absorb' | 'drop' | 'shake' | 'caught' | 'out' | 'gone' | 'idle';
/** The frame loop's state. */
interface Anim {
  mode: Mode; t0: number; shot: Shot | null; ball: BallId; hx: number; hy: number; bx: number; res: ThrowResult | null; q: Throw;
  shook: number; bounced: number; act: Act | null; wasBusy: boolean; loose: { b: Loose; at: number; ball: BallId; spin: number; z0?: number }[]; trail: number; ready: number;
  hx0: number; hy0: number; /** in the round: where the ball hangs open, how near the eye is to it, when it began, cried, ate */ hang: P3 | null; close: number; t3: number; cry: number; fed: number; roll: number; fps: number[];
}
interface Hold { on: boolean; key: boolean; x: number; y: number; samples: Sample[]; spin: number; ang: number | null; t0: number }
const images = new Map<string, HTMLImageElement>();
const image = (src: string) => { let im = images.get(src); if (!im) { im = new Image(); im.src = src; images.set(src, im); } return im; };

export function CatchGame({ id, sp, shiny, place, w, alpha, at, raid: isRaid, onClose }: { id: string; sp: string; shiny: boolean; place: WildPlace; w: number; alpha?: boolean; /** where on its map one meets it (cells) */ at?: { x: number; y: number } | null; /** the catch chance of a raid won (meta.raid.claim) */ raid?: boolean; onClose: () => void }) {
  const meta = useMeta();
  const [raid] = useState(() => (isRaid ? claimOf(meta) : null)), blockNow = (m: Meta) => (isRaid ? raidBlock(m) : catchBlock(m, id, w, alpha, sp)), ballKo = (b: BallId) => (isRaid ? RAID_BALL_KO : CATCH_BALLS[b].name);
  const name = koSpecies(sp);
  const cls = catchClass(sp, place);
  const [ball, setBall] = useState<BallId>(() => BALL_IDS.find(b => ballCount(meta, b) > 0) ?? 'poke');
  const [phase, setPhase] = useState<Phase>(() => (blockNow(meta) ? 'end' : 'aim'));
  const [holding, setHolding] = useState(false);
  const [shot, setShot] = useState<{ x: number; y: number; t: Throw; res: ThrowResult; curve: boolean } | null>(null);
  const [line, setLine] = useState(() => blockNow(meta) ?? (isRaid ? `힘이 다한 ${iga(name)} 숨을 고르고 있다! ${RAID_BALL_KO}로 잡자!` : `${hasBoss(sp) ? `보스전에서 지친 ${iga(name)} 숨을 고르고 있다!` : `${alpha ? '지친 우두머리' : '야생'} ${iga(name)} 나타났다!`}${TEMPERS[temperNow(meta, id, w)].line ? `\n${TEMPERS[temperNow(meta, id, w)].line}` : ''}`));
  const over = useFxOverlay(mini);
  const back = useRef<HTMLCanvasElement>(null), front = useRef<HTMLCanvasElement>(null), monEl = useRef<HTMLDivElement>(null);
  const hold = useRef<Hold>({ on: false, key: false, x: REST_X, y: REST_Y, samples: [], spin: 0, ang: null, t0: 0 });
  const an = useRef<Anim>({ mode: phase === 'end' ? 'idle' : 'aim', t0: 0, shot: null, ball, hx: CX, hy: CY, bx: CX, res: null, q: 'miss', shook: 0, bounced: 0, act: null, wasBusy: false, loose: [], trail: 0, ready: 0, hx0: REST_X, hy0: REST_Y, hang: null, close: 0, t3: 0, cry: 0, fed: -1e9, roll: 0, fps: [] });
  const clock = useRef({ now: 0, prev: 0 });
  const legend = cls === 'legend';

  // the place in the round, once it is ready (catch/stage3d.ts); a machine without it keeps the flat stage
  const bite = useRef<HTMLImageElement | null>(null);
  const cv3 = useRef<HTMLCanvasElement>(null), st = useRef<Stage3d | null>(null), [view, setView] = useState<'wait' | '3d' | 'flat'>(() => (canStage3d(sp) ? 'wait' : 'flat')), viewNow = useRef(view); viewNow.current = view;
  useEffect(() => {
    if (view !== 'wait') return; Stage3d.balls(isRaid ? [RAID_BALL] : BALL_IDS.map(b => CATCH_BALLS[b].item)); let live = true; const late = setTimeout(() => { if (live) { live = false; setView('flat'); } }, 9000);
    void Stage3d.open(cv3.current!, { sp, shiny, place, at, raid: isRaid, n: [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7), big: alpha ? 1.22 : 1 }).then(s => { clearTimeout(late); if (!live) { s?.free(); return; } st.current = s; an.current.t3 = an.current.cry = clock.current.now; setView(s ? '3d' : 'flat'); });
    return () => { live = false; clearTimeout(late); };   // eslint-disable-line
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { st.current?.free(); st.current = null; }, []);
  const held = useHeld(), full = held !== 'no', slim = useSlim(), small = slim || held === 'land', [tray, setTray] = useState<'ball' | 'berry' | null>(null); useWhole(full);
  useEffect(() => { if (view !== 'wait') playCry(sp); }, [sp, view === 'wait']);   // eslint-disable-line react-hooks/exhaustive-deps

  const throwNo = throwsMade(meta, id) + 1;
  const multOf = (b: BallId) => ballMult(b, sp, place, Date.now(), throwNo);
  const chanceNow = raid ? raidChance(raid, 'hit', false) : alphaSure(sp, place, shiny, !!alpha) || hasBoss(sp) ? ALPHA_SURE : catchChance(cls, ball, 'hit', false, chanceExtra(meta, id, w, cls, false, sp), multOf(ball), sp);
  const shown = BALL_IDS.filter(b => ballCount(meta, b) > 0 || b === ball);
  const own = shown.filter(b => ballCount(meta, b) > 0);
  const raidLeft = isRaid ? claimOf(meta)?.left ?? 0 : 0, haveBall = isRaid ? raidLeft > 0 : ballCount(meta, ball) > 0;
  // the stage's width on screen, so the Pokemon's sprite grows with the window
  const [box, setBox] = useState<[number, number]>([360, 640]), px = box[0];
  useEffect(() => {
    const b = over.box.current;
    if (!b) return;
    const ro = new ResizeObserver(() => setBox([b.clientWidth || 360, b.clientHeight || 640]));
    ro.observe(b);
    setBox([b.clientWidth || 360, b.clientHeight || 640]);
    return () => ro.disconnect();
  }, [over.box]);
  // the stage is 180 units wide; on a phone it is higher than 320: more sky above, room for the buttons below
  const u = px / W, HU = Math.max(H, box[1] / u), oy = (HU - H) * 0.42; st.current?.fit(HU, oy);
  /** an effect at a place of the stage; `w` = the place in the round it belongs to (seen from wherever the eye is) */
  const fx = (n: MiniFx, x: number, y: number, k = 1, w?: P3) => { const q = w && st.current ? st.current.see(w) : null; over.play(n, (q ? q.x : x) * u, ((q ? q.y : y) + oy) * u, k * (px / 280) * (q ? Math.min(1.7, q.k) : 1)); };
  const mood = temperNow(meta, id, w);
  const fed = fedBerry(meta, id, w);
  const feed = (b: CatchBerry) => {
    if (phase !== 'aim' || isRaid) return;
    let why: string | null = null;
    updateSlot(s => { why = feedBerry(s.meta, id, w, b); });
    if (why) { sfx('error'); setLine(why); return; }
    sfx('select');
    window.setTimeout(() => fx('catch_nice', CX + aside(), CY + 10, 0.9), FEED_MS);
    { const g = CATCH_BERRIES[b].good; bite.current = g ? new Image() : null; if (bite.current) bite.current.src = `${import.meta.env.BASE_URL}home/items/${g}.png`; }
    an.current.act = null; an.current.fed = clock.current.now;   // it calms down at once
    setLine(`${name}${CATCH_BERRIES[b].line.startsWith(CATCH_BERRIES[b].name) ? '에게 ' : ' '}${CATCH_BERRIES[b].line}`);
  };
  const left = throwsLeft(meta, id, w, sp, place, !!alpha, shiny);

  const letGo = () => { const h = hold.current; Object.assign(h, { on: false, key: false, samples: [], spin: 0, ang: null }); setHolding(false); };
  const canHold = () => phase === 'aim' && an.current.mode === 'aim' && haveBall && clock.current.now >= an.current.ready && view !== 'wait' && (!st.current || clock.current.now - an.current.t3 > 700);
  /** The ball leaves the hand. */
  const release = (s: Shot) => {
    const a = an.current;
    if (a.mode !== 'aim') return;
    sfx('ball');
    Object.assign(a, { mode: 'fly', t0: clock.current.now, shot: s, ball, trail: 0 });
    // it doesn't start anything new while the ball is on its way (what it already does goes on)
    const at = clock.current.now + arrival(s).t;
    if (a.act && a.act.t0 > clock.current.now && a.act.t0 < at + 150) a.act = { ...a.act, t0: at + 150 };
    setPhase('fly');
    setShot(null);
  };
  /** The ball has come to the Pokemon (or to the ground before it): decided and saved now. */
  const land = () => {
    const a = an.current, s = a.shot!, now = clock.current.now, end = arrival(s);
    const p0 = poseAt(a.act, now), j = judge(s, { ...p0, side: p0.side + aside() }), curved = Math.abs(s.turns) >= SPIN_MIN;
    const t = j.knocked ? 'miss' : throwOf(j.dist, s.ring);
    if (location.search.includes('e2e')) (window as unknown as { __ptCatch?: unknown }).__ptCatch = { x: Math.round(end.x), y: Math.round(end.y), short: end.short, dist: +j.dist.toFixed(2), knocked: j.knocked, ring: +s.ring.toFixed(2), turns: +s.turns.toFixed(2), t };
    let res: ThrowResult | null = null;
    updateSlot(x => { res = isRaid ? throwRaid(x.meta, t, curved) : throwBall(x.meta, { id, sp, shiny, place, w, ball: a.ball, t, curve: curved, alpha }); });
    if (!res) { a.mode = 'idle'; setPhase('end'); setLine(blockNow(meta) ?? '볼을 던질 수 없다.'); return; }
    const r = res as ThrowResult;
    setShot({ x: end.x, y: end.y, t, res: r, curve: curved });
    if (t === 'miss') {
      a.loose.push({ b: loosen(s, end.t, j.knocked ? (end.x >= CX ? 1 : -1) : 0), at: now, ball: a.ball, spin: 0 });
      if (j.knocked) { fx('catch_knock', end.x, end.y, 1.1); buzz(40); }
      sfx('error');
      const why = j.knocked ? `${iga(name)} 볼을 쳐 냈다!` : end.short ? '볼이 앞에 떨어졌다!' : end.y < CY - R ? '볼이 넘어가 버렸다!' : '볼이 빗나갔다!';
      if (r.kind === 'out') { Object.assign(a, { mode: 'gone', t0: now + 250 }); setLine(isRaid ? `${why}\n${RAID_BALL_KO}을 다 썼다… ${iga(name)} 어디론가 떠나 버렸다.` : `${why}\n시간이 다 됐다… ${iga(name)} 도망쳐 버렸다!`); setPhase('end'); holdInput(400); }
      else { Object.assign(a, { mode: 'aim', ready: now + 380 }); setLine(why); setPhase('aim'); }
      return;
    }
    setLine(`${THROW_KO[t]}${curved ? ' 커브볼!' : ''} ${ballKo(a.ball)}에 들어갔다!`);
    { const p = st.current?.world(end.x, end.y, 1); Object.assign(a, { mode: 'absorb', t0: now, hx: end.x, hy: end.y, bx: end.x, res: r, q: t, shook: 0, bounced: 0, act: null, hang: p ?? null }); }
    if (t !== 'hit') fx(`catch_${t}`, end.x, end.y, t === 'excellent' ? 1.7 : 1.3);
    if (t === 'excellent') { mini.sound('shine', 0.7); buzz([20, 40, 20]); }
    window.setTimeout(() => fx('catch_open', end.x, end.y - 12, 1, a.hang ? hung(a.hang, 1) : undefined), 90);
    setPhase('shake');
  };
  /** The shaking is over: caught, or it comes out. */
  const settle = () => {
    const a = an.current, r = a.res!, now = clock.current.now;
    holdInput(400);
    if (r.kind === 'caught') {
      Object.assign(a, { mode: 'caught', t0: now });
      sfx('catch');
      [0, 130, 260].forEach((ms, i) => window.setTimeout(() => { const q = st.current && a.hang ? st.current.see(st.current.lie(a.hang)) : null; fx('catch_star', (q?.x ?? a.bx) + (i - 1) * 24, (q?.y ?? REST_BALL_Y) - (q ? 30 : 20) - (i === 1 ? 14 : 0), 0.9); }, ms));
      if (shiny) window.setTimeout(() => { fx('shiny', CX, CY, 2.6); mini.sound('jackpot', 0.7); }, 420);
      setLine(`신난다! ${eul(name)} 잡았다!${shiny ? ' 빛나는 모습 그대로다!' : ''}\n박스로 바로 보냈다.${r.mon?.evoPick ? '\n진화시킬 모습을 골라 주세요.' : r.mon && r.mon.species !== sp ? `\n진화한 ${koSpecies(r.mon.species)}의 모습으로 데려왔다!` : ''}${r.lvUp ? `\n${levelUpText('explorer', r.lvUp)}` : ''}`);
      setPhase('end');
      return;
    }
    Object.assign(a, { mode: 'out', t0: now });
    fx('catch_out', a.bx, REST_BALL_Y - 8, 1.1, a.hang && st.current ? st.current.lie(a.hang) : undefined); a.cry = now;
    playCry(sp);
    if (r.kind === 'broke') setLine((['아앗! 볼에서 나와 버렸다!', '아깝다! 조금만 더였는데!', '으윽, 거의 잡았는데!'][r.shakes] ?? '볼에서 나와 버렸다!') + (r.woke ? `\n${iga(name)} 잠에서 깨어났다!` : ''));
    else { sfx('flee'); setLine(r.kind === 'fled' ? `${iga(name)} 볼에서 나와 도망쳐 버렸다…` : isRaid ? `${iga(name)} 볼에서 나왔다…\n${RAID_BALL_KO}을 다 썼다. ${iga(name)} 어디론가 떠나 버렸다.` : `${iga(name)} 볼에서 나왔다…\n시간이 다 됐다. ${iga(name)} 도망쳐 버렸다!`); setPhase('end'); }
  };

  /** how far it has walked aside of its own accord (the circle and the judging go with it) */
  const aside = () => st.current?.aside ?? 0;
  /** where the ball hangs open after a hit, `p` of the way there: it springs back off the Pokemon and up */
  const hung = (h: P3, p: number): P3 => { const e = 1 - (1 - p) ** 2, r = st.current?.r ?? 2; return { x: h.x, y: h.y + 6 * r * e, z: h.z + 2.6 * r * e }; };
  /** One frame: move everything on and draw it. */
  const frame = (dt: number) => {
    const a = an.current, h = hold.current, now = clock.current.now, bc = back.current, fc = front.current;
    if (!bc || !fc) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1), cw = Math.round(px * dpr), ch = Math.round((px * HU * dpr) / W), S = view === '3d' ? st.current : null;
    for (const c of [bc, fc]) if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
    const bg = bc.getContext('2d')!, fg = fc.getContext('2d')!, k = cw / W;
    for (const g of [bg, fg]) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cw, ch); g.setTransform(k, 0, 0, k, 0, oy * k); g.imageSmoothingEnabled = false; }
    // the state machine
    const t = now - a.t0;
    if (a.mode === 'fly' && t >= arrival(a.shot!).t) land();
    else if (a.mode === 'absorb' && t >= ABSORB_MS) Object.assign(a, { mode: 'drop', t0: now });
    else if (a.mode === 'drop') {
      if (!a.bounced && t >= FALL_MS) { a.bounced = 1; fx('catch_land', a.bx, REST_BALL_Y + 7, 0.9, S && a.hang ? { ...S.lie(a.hang), z: S.spot.z } : undefined); sfx('select'); }
      if (t >= DROP_MS) Object.assign(a, { mode: 'shake', t0: now, shook: 0 });
    } else if (a.mode === 'shake') {
      const n = Math.min(a.res!.shakes, Math.floor(t / SHAKE_MS) + 1);
      if (n > a.shook) { a.shook = n; sfx('select'); buzz(15); }
      if (t >= a.res!.shakes * SHAKE_MS + 380) settle();
    } else if (a.mode === 'out' && t >= OUT_MS) {
      if (a.res!.kind === 'broke') { Object.assign(a, { mode: 'aim', ready: now }); setPhase('aim'); }
      else Object.assign(a, { mode: 'gone', t0: now });
    }
    if (a.mode === 'aim' && view !== 'wait' && (!a.act || now >= a.act.t0 + ACT_MS[a.act.kind])) { const o = isRaid ? RAID_ACTS : actsOf(meta, id, w, cls); a.act = nextAct(now, o.every, o.attack); }
    const m = a.mode, tt = now - a.t0;
    const pose = m === 'aim' || m === 'fly' ? poseAt(a.act, now) : poseAt(null, 0);
    if (a.wasBusy && !pose.busy && (m === 'aim' || m === 'fly')) fx('catch_land', CX, PLATE_Y + 2, 1.1, S?.spot);
    a.wasBusy = pose.busy;

    // the Pokemon
    const el = S || view === 'wait' ? null : monEl.current;
    let gone = m === 'drop' || m === 'shake' || m === 'caught' || (m === 'idle' && phase === 'end' && !!shot);
    if (el) {
      let dx = pose.side, dy = -pose.up, sx = pose.sx, sy = pose.sy, bright = 1, op = 1;
      if (m === 'absorb' || m === 'out') {
        const p = m === 'absorb' ? clamp((tt - 110) / 330, 0, 1) : 1 - clamp(tt / 300, 0, 1), q = p * p;
        const by = m === 'absorb' ? a.hy - 12 : REST_BALL_Y;
        dx = (a.bx - CX) * q; dy = (by - PLATE_Y) * q; sx = sy = Math.max(0.02, 1 - q); bright = 1 + 9 * Math.min(1, p * 3);
        if (p >= 1) gone = true;
      } else if (m === 'gone') { const p = clamp(tt / GONE_MS, 0, 1); dx = 70 * p * p; dy = -18 * Math.abs(Math.sin(p * Math.PI * 2)); op = 1 - p; if (p >= 1) gone = true; }
      el.style.visibility = gone ? 'hidden' : 'visible';
      el.style.opacity = String(op);
      el.style.transform = `translate(-50%, -100%) translate(${dx * u}px, ${dy * u}px) scale(${sx}, ${sy})`;
      el.style.filter = bright > 1 ? `brightness(${bright})` : '';
      if (!gone) { bg.fillStyle = `rgba(0,0,0,${0.28 * op * (1 - pose.up / 90)})`; bg.beginPath(); bg.ellipse(CX + dx, PLATE_Y + 3, 26 * sx * (alpha ? 1.3 : 1) * (1 - pose.up / 120), 6, 0, 0, 7); bg.fill(); }
    }

    // a ball: `size` in units, turned by `rot`, the sheet's frame (0 closed, 1 open)
    const drawBall = (g: CanvasRenderingContext2D, b: BallId, x: number, y: number, size: number, rot: number, open = 0, alphaV = 1) => {
      if (S || view === 'wait') return;
      const im = image(isRaid ? `${import.meta.env.BASE_URL}balls/${RAID_BALL}.png` : SHEET(b));
      if (!im.complete || !im.naturalWidth) return;
      g.save(); g.globalAlpha = alphaV; g.translate(x, y); g.rotate(rot); g.drawImage(im, 0, open * 16, 16, 16, -size / 2, -size / 2, size, size); g.restore();
    };
    const shadow = (g: CanvasRenderingContext2D, x: number, y: number, r: number, al: number) => { if (S || view === 'wait') return; g.fillStyle = `rgba(0,0,0,${al})`; g.beginPath(); g.ellipse(x, y, r, r * 0.3, 0, 0, 7); g.fill(); };
    const sizeAt = (kk: number) => BALL * Math.max(0.3, 0.2 + 0.8 * kk);

    // the bait, thrown over in an arc before it is eaten
    { const t = (now - a.fed) / FEED_MS, im = bite.current; if (t >= 0 && t < 1 && im?.complete && im.naturalWidth) { const x = 34 + (CX + aside() - 34) * t, y = 268 + (CY + 12 - 268) * t - Math.sin(t * Math.PI) * 58, z = 26 * (1 - t * 0.45); fg.save(); fg.imageSmoothingEnabled = false; fg.translate(x, y); fg.rotate(t * 7); fg.drawImage(im, -z / 2, -z / 2, z, z); fg.restore(); } }
    const show: BallShow[] = [], itemOf = (b: BallId) => (isRaid ? RAID_BALL : CATCH_BALLS[b].item);
    // balls that missed: bounce, roll, fade
    a.loose = a.loose.filter(L => {
      const age = now - L.at;
      if (age > 1500) return false;
      const dust = stepLoose(L.b, dt), p = project(L.b.X, L.b.Y, L.b.z), g0 = project(L.b.X, 0, L.b.z), g = L.b.z > 1.02 ? bg : fg, al = clamp((1500 - age) / 400, 0, 1), sz = sizeAt(p.k);
      L.spin += dt * (Math.abs(L.b.vz) * 14 + Math.abs(L.b.vX) * 0.03) * (L.b.vX < 0 ? -1 : 1);
      if (S) { // (the rules' own ground is a hair off the real one: it eases over)
        const at = S.world(p.x, p.y, L.b.z), low = S.world(g0.x, g0.y, L.b.z), gz = S.ground(at), q = Math.min(1, age / 160), up = Math.max(0, at.z - low.z); L.z0 ??= at.z; const z = Math.max(gz + S.r, at.z * (1 - q) + (gz + S.r + up) * q); show.push({ x: at.x, y: at.y, z, item: itemOf(L.ball), rot: [-L.spin, 0, 0], k: clamp((1500 - age) / 200, 0.01, 1) }); if (dust) fx('catch_land', g0.x, g0.y, 0.8, { x: at.x, y: at.y, z: gz }); return true; }
      if (dust) fx('catch_land', g0.x, g0.y, 0.8);
      shadow(g, g0.x, g0.y + 1, sz * 0.4, 0.3 * al);
      drawBall(g, L.ball, p.x, p.y - sz * 0.35, sz, L.spin, 0, al);
      return true;
    });

    // the rings
    const aiming = m === 'aim' && (h.on || h.key), ring = aiming ? ringAt(now - h.t0) : a.shot?.ring ?? 1;
    if (view !== 'wait' && ((m === 'aim' && phase !== 'end' && haveBall) || m === 'fly')) {
      const cx = CX + pose.side + aside(), cy = CY - pose.up;
      fg.globalAlpha = pose.striking ? 0.15 : aiming || m === 'fly' ? 1 : 0.35;
      fg.lineWidth = 2; fg.strokeStyle = '#fff'; fg.beginPath(); fg.arc(cx, cy, R, 0, 7); fg.stroke();
      if (aiming || m === 'fly') { fg.lineWidth = 3; fg.strokeStyle = RING_COLOR(chanceNow); fg.beginPath(); fg.arc(cx, cy, Math.max(1, R * ring), 0, 7); fg.stroke(); }
      fg.globalAlpha = 1;
    }

    // the ball in the hand
    if (m === 'aim' && phase === 'aim' && haveBall && now >= a.ready) {
      if (!h.on) { const e = 1 - Math.pow(0.985, dt); h.x += (REST_X - h.x) * e; h.y += (REST_Y - h.y) * e; }
      const turns = Math.abs(h.spin) / (2 * Math.PI), curl = turns >= SPIN_MIN, pop = clamp((now - a.ready) / 160, 0, 1);
      shadow(fg, h.x, Math.min(H - 4, h.y + 15), 11, 0.3);
      if (h.on && turns > 0.08) {   // how far it is wound: white until it counts, then gold, filling up to the full bend
        const full = curl ? clamp((turns - SPIN_MIN) / (SPIN_FULL - SPIN_MIN), 0.06, 1) : turns / SPIN_MIN;
        fg.lineWidth = 3; fg.strokeStyle = curl ? '#ffd23c' : 'rgba(255,255,255,.75)'; fg.beginPath(); fg.arc(h.x, h.y, 21, -Math.PI / 2, -Math.PI / 2 + Math.sign(h.spin) * full * 2 * Math.PI, h.spin < 0); fg.stroke();
        if (curl && now - a.trail > 110) { a.trail = now; fx('catch_trail', h.x + Math.cos(now / 90) * 15, h.y + Math.sin(now / 90) * 15, 1.8); }
      }
      if (S) { a.roll += (((h.on ? clamp((h.y - a.hy0) * 0.05, -0.5, 0.5) : 0) - 0.16) - a.roll) * Math.min(1, dt * 0.012); a.hy0 = h.y; show.push({ ...S.world(h.x, h.y, 0), item: itemOf(ball), rot: [a.roll, clamp((h.x - REST_X) * -0.012, -0.5, 0.5), -h.spin], k: (h.on ? 1.1 : 1) * (0.5 + 0.5 * pop) }); }
      drawBall(fg, ball, h.x, h.y, BALL * (h.on ? 1.12 : 1) * (0.5 + 0.5 * pop), h.spin);
    }
    // in flight
    if (m === 'fly' && a.shot) {
      const ft = now - a.t0, p = ballAt(a.shot, Math.min(ft, arrival(a.shot).t)), g0 = project(p.X, 0, p.z), sz = sizeAt(p.k), curl = Math.abs(a.shot.turns) >= SPIN_MIN;
      shadow(fg, g0.x, g0.y, sz * 0.38, 0.28);
      if (curl && now - a.trail > 42) { a.trail = now; fx('catch_trail', p.x, p.y, 2.2 * p.k + 0.6); }
      if (S) show.push({ ...S.world(p.x, p.y, p.z), item: itemOf(a.ball), rot: curl ? [-0.3, 0, -(a.shot.turns * 2 * Math.PI + (Math.sign(a.shot.turns) * ft) / 34)] : [-ft / 95, 0, 0] });
      drawBall(fg, a.ball, p.x, p.y, sz, curl ? a.shot.turns * 2 * Math.PI + (Math.sign(a.shot.turns) * ft) / 38 : -ft / 130);
    }
    // the ball with the Pokemon in it
    const small = sizeAt(0.62);
    if (m === 'absorb') { const p = clamp(tt / 160, 0, 1), by = a.hy - 12 * p; drawBall(fg, a.ball, a.bx, by, small, 0, tt > 70 && tt < ABSORB_MS - 60 ? 1 : 0); a.hy0 = by; }
    if (m === 'drop' || m === 'shake' || m === 'caught') {
      const up = m === 'drop' ? dropAt(tt, REST_BALL_Y - a.hy0) : 0;
      shadow(fg, a.bx, REST_BALL_Y + 8, small * 0.42 * (1 - Math.min(0.5, up / 120)), 0.32);
      let rot = 0;
      if (m === 'shake' && tt < a.res!.shakes * SHAKE_MS) { const q = (tt % SHAKE_MS) / SHAKE_MS; if (q < 0.6) rot = Math.sin((q / 0.6) * Math.PI * 2) * 0.45; }
      if (m === 'caught') fg.filter = `brightness(${1 - 0.3 * clamp(tt / 200, 0, 1)})`;
      drawBall(fg, a.ball, a.bx + rot * 7, REST_BALL_Y - up, small, m === 'drop' ? tt / 160 * (tt < FALL_MS ? 1 : 0) : rot);
      fg.filter = 'none';
    }
    if (m === 'out' && tt < 240) drawBall(fg, a.ball, a.bx, REST_BALL_Y, small, 0, 1, 1 - tt / 240);
    if (!S) return;
    // what falls there falls here too: near ones large and fast, far ones small (a function of the clock alone)
    if (S.wx === 'snow' || S.wx === 'rain' || S.wx === 'sand') {
      const n = S.wx === 'rain' ? 46 : 40; bg.fillStyle = S.wx === 'rain' ? 'rgba(190,214,240,.5)' : S.wx === 'snow' ? 'rgba(255,255,255,.85)' : 'rgba(226,190,128,.6)';
      for (let i = 0; i < n; i++) { const d = 0.45 + ((i * 37) % 60) / 60, sx = (i * 61.8) % (W + 40), sy = (i * 97.3) % (HU + 20), t = now / 1000; if (S.wx === 'rain') bg.fillRect(((sx - t * 40 * d) % (W + 40) + W + 40) % (W + 40) - 20, (sy + t * 420 * d) % (HU + 20) - oy - 10, 0.6 * d, 11 * d); else if (S.wx === 'snow') bg.fillRect(((sx + Math.sin(t * 0.8 + i) * 9) % (W + 40)) - 20, (sy + t * 26 * d) % (HU + 20) - oy - 10, 1.7 * d, 1.7 * d); else bg.fillRect((sx + t * 210 * d) % (W + 40) - 20, (sy + Math.sin(t * 2 + i) * 6) % (HU + 20) - oy - 10, 5 * d, 0.8 * d); }
    }
    // ---- in the round (움직임 줄이기: the eye keeps nearly still)
    const calm = !!getState().settings.reduceMotion;
    const lie = a.hang ? S.lie(a.hang) : null, item = itemOf(a.ball), up = a.hang ? hung(a.hang, 1) : null; let on: P3 | null = lie, look: P3 | null = null;
    if (a.hang && lie && up) {
      if (m === 'absorb') { const o = clamp((tt - 60) / 90, 0, 1) * clamp((ABSORB_MS - tt) / 90, 0, 1); on = hung(a.hang, clamp(tt / 200, 0, 1)); show.push({ ...on, item, rot: [-0.2, 0, 0], open: o }); }
      else if (m === 'drop') { const h = (up.z - lie.z) / S.r, z = dropAt(tt, h * 6) / 6 * S.r, p = clamp(tt / FALL_MS, 0, 1); on = { x: up.x, y: up.y + (lie.y - up.y) * p, z: lie.z + z }; show.push({ ...on, item, rot: [-0.2 * (1 - p) - (1 - p) * 5, 0, 0] }); }
      else if (m === 'shake' || m === 'caught') { let r = 0; if (m === 'shake' && tt < a.res!.shakes * SHAKE_MS) { const q = (tt % SHAKE_MS) / SHAKE_MS; if (q < 0.6) r = Math.sin((q / 0.6) * Math.PI * 2) * 0.55 * (1 - q * 0.5); } show.push({ x: lie.x + r * S.r, y: lie.y, z: lie.z, item, rot: [-0.12, 0, -r], light: m === 'caught' ? [0.02, 0.02, 0.05, 0.42 * clamp(tt / 220, 0, 1)] : undefined }); }
      else if (m === 'out' && tt < 260) { on = lie; show.push({ ...lie, item, rot: [-0.12, 0, 0], open: clamp(tt / 70, 0, 1), k: clamp((260 - tt) / 120, 0.01, 1) }); }
    }
    const want = m === 'shake' || m === 'caught' ? 1 : m === 'drop' ? 0.45 : 0; a.close += (want - a.close) * Math.min(1, dt * (want < a.close ? 0.009 : 0.0032)); if (m === 'aim' || m === 'fly') look = show.length ? show[show.length - 1]! : null;
    const into = m === 'absorb' ? clamp((tt - 110) / 330, 0, 1) : m === 'out' ? 1 - clamp(tt / 300, 0, 1) : 0, act = a.act && (m === 'aim' || m === 'fly') && a.act.kind === 'attack' && now >= a.act.t0 + ACT_WIND * 0.5 ? now - a.act.t0 - ACT_WIND * 0.5 : null;
    S.draw({ w: px, h: px * HU / W, dpr, dt: dt / 1000, intro: calm ? 1 : (now - a.t3) / 1100, close: calm ? a.close * 0.35 : a.close, on: a.close > 0.002 ? on ?? S.spot : null, balls: show, mon: { still: m !== 'aim', up: pose.up, side: pose.side, sx: pose.sx, sy: pose.sy, attack: act, into, to: into > 0 ? (m === 'out' ? lie : on) : null, gone: m === 'gone' ? clamp(tt / GONE_MS, 0, 1) : 0, hidden: m === 'drop' || m === 'shake' || m === 'caught' || (m === 'gone' && tt >= GONE_MS) || (m === 'idle' && phase === 'end' && !!shot), asleep: mood === 'sleepy' && !pose.busy, look, cry: now - a.cry < 2200 ? now - a.cry : null, fed: now - a.fed < FEED_MS + 900 ? now - a.fed - FEED_MS : null } });
    if (S.lost) { S.free(); st.current = null; setView('flat'); return; }
    // too slow for this machine: a step lighter, as in the town
    a.fps.push(dt); if (now - a.t3 < 2500) a.fps.length = 0; else if (a.fps.length >= 90) { const f = 1000 / (a.fps.reduce((n, x) => n + x, 0) / a.fps.length); a.fps.length = 0; if (slowFps(f, gfxLevel()) && gfxLevel() > 0) lowerGfx(); }
  };
  // the loop always calls the newest `frame` (the clock holds still while the explanation is open)
  const run = useRef(frame);
  run.current = frame;
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      const t = performance.now(), c = clock.current, dt = c.prev ? Math.min(60, t - c.prev) : 16;
      c.prev = t;
      if (!howtoOpen()) { c.now += dt; run.current(dt); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !canHold()) return;
    const r = e.currentTarget.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * HU - oy;
    // grab the ball: on it, or anywhere in the lower half of the stage
    if (Math.hypot(x - REST_X, y - REST_Y) > GRAB_R && y < H * 0.5) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    Object.assign(hold.current, { on: true, key: false, x, y, samples: [[performance.now(), x, y]], spin: 0, ang: null, t0: clock.current.now });
    setHolding(true);
  };
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const h = hold.current;
    if (!h.on) return;
    const r = e.currentTarget.getBoundingClientRect();
    // every point the pointer passed since the last frame, so fast circles and flicks are read whole
    const list = e.nativeEvent.getCoalescedEvents?.() ?? [], evs = list.length ? list : [e.nativeEvent];
    const was = Math.abs(h.spin) >= SPIN_MIN * 2 * Math.PI;
    for (const v of evs) {
      const x = ((v.clientX - r.left) / r.width) * W, y = ((v.clientY - r.top) / r.height) * HU - oy, t = v.timeStamp || performance.now();
      const last = h.samples[h.samples.length - 1];
      if (last && x === last[1] && y === last[2]) continue;
      h.samples.push([t, x, y]);
      while (h.samples.length > 2 && t - h.samples[0]![0] > 450) h.samples.shift();
      // winding: the pointer's angle round the middle of its recent path, while the ball stays in the lower part
      if (y > H * 0.42) {
        const near = h.samples.filter(q => t - q[0] <= 350);
        const cx = near.reduce((s, q) => s + q[1], 0) / near.length, cy = near.reduce((s, q) => s + q[2], 0) / near.length;
        if (Math.hypot(x - cx, y - cy) > 4) {
          const a = Math.atan2(y - cy, x - cx);
          if (h.ang !== null) { let d = a - h.ang; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; if (Math.abs(d) < 2) h.spin += d; }
          h.ang = a;
        }
      }
      h.x = x; h.y = y;
    }
    if (!was && Math.abs(h.spin) >= SPIN_MIN * 2 * Math.PI) { sfx('select'); buzz(12); }
  };
  const onUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const h = hold.current;
    if (!h.on) return;
    const f = flickOf(h.samples, e.nativeEvent.timeStamp || performance.now()), turns = h.spin / (2 * Math.PI), ring = ringAt(clock.current.now - h.t0), x = clamp(h.x, 12, W - 12), y = clamp(h.y, H * 0.6, H - 8);
    letGo();
    const v = f ? -f.vy : 0;
    if (!f || v < MIN_FLICK) { if ((f && Math.hypot(f.vx, f.vy) > 0.08) || Math.abs(turns) >= SPIN_MIN) setLine('볼을 잡은 채 위로 휙 끌어올리다가 놓아요!'); return; }
    release(launch({ x, y, v, slope: f.vx / v, turns, ring }));
  };
  // keyboard: hold Space / Enter (the ring starts), let go to throw straight at the circle (not quite dead centre)
  useEffect(() => {
    const isThrow = (e: KeyboardEvent) => e.key === ' ' || e.key === 'Enter' || e.key.toLowerCase() === 'u';
    const down = (e: KeyboardEvent) => {
      if (howtoOpen()) return;
      if (isThrow(e)) {
        if (phase === 'end') return;   // the 닫기 button's
        e.preventDefault();
        if (e.repeat || hold.current.on || hold.current.key || !canHold()) return;
        Object.assign(hold.current, { key: true, t0: clock.current.now, spin: 0 });
        setHolding(true);
        return;
      }
      if (e.repeat) return;
      if (['1', '2', '3'].includes(e.key)) { if (phase === 'end') return; e.preventDefault(); const b = own[+e.key - 1]; if (b && phase === 'aim') setBall(b); }
      else if (e.key.toLowerCase() === 'q' || e.key.toLowerCase() === 'e') {
        if (own.length && phase === 'aim') setBall(own[(own.indexOf(ball) + (e.key.toLowerCase() === 'e' ? 1 : own.length - 1)) % own.length]!);
      }
      else if (['4', '5', '6', '7'].includes(e.key) && phase === 'aim') { e.preventDefault(); feed(CATCH_BERRY_IDS[+e.key - 4]!); }
    };
    const up = (e: KeyboardEvent) => {
      if (!isThrow(e) || !hold.current.key) return;
      e.preventDefault();
      const ring = ringAt(clock.current.now - hold.current.t0), d = R * 0.42 * Math.sqrt(Math.random()), th = Math.random() * 2 * Math.PI;
      letGo();
      release(launchAt(CX + aside() + Math.cos(th) * d, CY + Math.sin(th) * d, ring));
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', letGo);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', letGo); };
  });

  const [picked, setPicked] = useState<string | null>(null);
  const busy = phase === 'fly' || phase === 'shake';
  const caught = shot?.res.kind === 'caught';
  // an unevolved shiny comes evolved: with several final forms the player picks one before closing (game/catch.ts pickCatchForm)
  const needPick = caught && !picked && (shot?.res.mon?.evoPick?.length ?? 0) > 1;
  const formNow = picked ?? shot?.res.mon?.species ?? sp;
  const pct = (v: number) => `${(v / W) * 100}%`, py = (v: number) => `${((v + oy) / HU) * 100}%`;
  const thrown = phase !== 'end', nowBall = isRaid ? null : CATCH_BALLS[ball];
  const balls = raid ? null : (
    <div className="catch-list">
      {shown.map(b => {
        const m = multOf(b), special = !!CATCH_BALLS[b].note, n = ballCount(meta, b);
        return (
          <button key={b} className={`catch-pick${b === ball ? ' on' : ''}`} disabled={busy || n <= 0} onClick={() => { setBall(b); setTray(null); }} title={CATCH_BALLS[b].note}>
            <img src={BALL_IMG(b)} alt="" width={28} height={28} />
            <span>{CATCH_BALLS[b].name}{special && <em className={m > 1 ? 'up' : m < 1 ? 'down' : ''}>x{m % 1 ? m.toFixed(2).replace(/0$/, '') : m}</em>}</span>
            <b>×{n}</b>
          </button>
        );
      })}
      {!shown.length && <p className="muted">볼이 없어요. 도구 노점에서 사거나 대장간에서 만들어요.</p>}
    </div>
  );
  const treats = raid ? null : (
    <div className="catch-list two">
      {CATCH_BERRY_IDS.map(b => (
        <button key={b} className={`catch-pick small${fed === b ? ' on' : ''}`} disabled={busy || !!fed || berryCount(meta, b) <= 0} onClick={() => { feed(b); setTray(null); }} title={CATCH_BERRIES[b].note}>
          <BerryPic id={b} size={22} />
          <span>{CATCH_BERRIES[b].name}</span>
          <b>×{berryCount(meta, b)}</b>
        </button>
      ))}
    </div>
  );
  const result = (
    <>
      {caught && shot?.res.mon && <CaughtCard sp={formNow} shiny={shiny} res={shot.res} />}
      {needPick ? (
        <>
          <p className="muted" style={{ textAlign: 'center', margin: '6px 0' }}>진화한 모습으로 데려와요. 어느 쪽으로 진화시킬까요?</p>
          <div className="col" style={{ gap: 6 }} data-numkeys>
            {shot!.res.mon!.evoPick!.map(f => (
              <button key={f} onClick={() => { let ok = false; updateSlot(s => { ok = pickCatchForm(s.meta, shot!.res.mon!.uid, f); }); if (ok) { sfx('confirm'); playCry(f); setPicked(f); } }}>
                <Sprite species={f} shiny={shiny} size={40} /> {koSpecies(f)}
              </button>
            ))}
          </div>
        </>
      ) : <div className="row" style={{ justifyContent: 'center', marginTop: 8 }}><button className="btn primary" onClick={onClose} data-numkeys>닫기</button></div>}
    </>
  );
  return (
    <Modal title={isRaid ? '레이드 포획' : '야생 포획'} help="catch" className={`catch-modal${slim ? ' slim' : ''}`} onClose={busy || needPick ? undefined : onClose}>
      <div className="catch-layout">
        <div className="catch-main">
          <div ref={over.box} className={`catch-stage v-${view}${phase === 'aim' ? (holding ? ' grabbing' : ' grab') : ''}`} style={view === 'flat' ? { backgroundImage: `url(${arena(ARENA[place]).bg})` } : undefined}
            onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={letGo} onContextMenu={e => e.preventDefault()} data-testid="catch-stage" data-view={view}>
            {view !== 'flat' && <canvas ref={cv3} className="catch-cv3" aria-hidden />}
            {view === 'flat' && <div className="catch-plate" style={{ backgroundImage: `url(${arena(ARENA[place]).enemy})`, left: pct(CX - 216 * K), top: py(PLATE_Y - 74 * K), width: pct(320 * K) }} />}
            <canvas ref={back} className="catch-cv" aria-hidden />
            {view === 'flat' && <div ref={monEl} className="catch-mon" style={{ left: pct(CX), top: py(PLATE_Y + 6) }}>
              <Sprite species={sp} shiny={shiny} size={Math.round(MON_UNITS * (alpha ? 1.35 : 1) * u)} />
            </div>}
            <canvas ref={front} className="catch-cv" aria-hidden />
            {view === 'wait' && <div className="catch-wait">다가가는 중…</div>}
            {phase === 'aim' && haveBall && !holding && view !== 'wait' && <div className="catch-hint" style={{ left: pct(REST_X), top: py(REST_Y - 36) }}>▲</div>}
            {shot && phase === 'shake' && THROW_POP[shot.t] && <div className={`catch-pop t-${shot.t}`} key={`p${throwNo}`} style={{ left: pct(clamp(shot.x, 50, W - 50)), top: py(Math.max(40, shot.y - 34)) }}>{THROW_POP[shot.t]}{shot.curve ? ' 커브볼' : ''}</div>}
            {caught && phase === 'end' && <div className="catch-stars">★ ★ ★</div>}
            {/* HUD: who it is, how long it stays */}
            <div className="catch-hud left">
              <b>{alpha ? '우두머리 ' : ''}{name}{shiny ? ' ✨' : ''}</b>
              {raid ? <span className="catch-chip c-rare">{'★'.repeat(raid.stars)}</span> : <><span className={`catch-chip c-${cls}`}>{legend ? '전설' : cls === 'elite' ? '아주 드묾' : cls === 'rare' ? '드묾' : '보통'}</span>
              <span className="catch-chip">{TEMPERS[mood].name}</span></>}
              {fed && <span className="catch-chip berry">{CATCH_BERRIES[fed].name}</span>}
              {small && thrown && !isRaid && left !== Infinity && <span className="catch-chip" title="볼을 한 번 던질 때마다 1턴이 지나요">남은 턴 {Math.max(0, left)}</span>}
              {small && thrown && !isRaid && left === Infinity && <span className="catch-chip">도망치지 않음</span>}
            </div>
            {thrown && !small && (isRaid ? <div className="catch-hud right"><span>{RAID_BALL_KO} {raidLeft}개</span></div> :
              left === Infinity ? (
                <div className="catch-hud right" title="이 포켓몬은 도망치지 않아요">
                  <span>도망치지 않음</span>
                </div>
              ) : (
                <div className="catch-hud right" title="볼을 한 번 던질 때마다 1턴이 지나요">
                  <span>남은 턴</span>
                  {Array.from({ length: Math.max(0, Math.min(8, left)) }, (_, i) => <i key={i} className="catch-pip" />)}
                </div>
              )
            )}
            {slim && <div className="catch-msg over">{line}</div>}
            {/* upright phone: everything on the picture, the bait at the left thumb and the balls at the right one */}
            {slim && thrown && <div className="catch-foot" onPointerDown={e => e.stopPropagation()}>
              {tray && !busy && <div className="catch-tray">{tray === 'ball' ? balls : treats}</div>}
              {raid ? <span className="catch-round r"><i className="pic" style={{ backgroundImage: `url(${import.meta.env.BASE_URL}balls/${RAID_BALL}.png)` }} /><b>×{raidLeft}</b></span> : <>
                <button className={`catch-round l${tray === 'berry' ? ' on' : ''}`} aria-label="열매 · 포핀" disabled={busy || !!fed} onClick={() => setTray(tray === 'berry' ? null : 'berry')}><BerryPic id={fed ?? 'razz'} size={34} /></button>
                <button className={`catch-round r${tray === 'ball' ? ' on' : ''}`} aria-label="볼 고르기" disabled={busy} onClick={() => setTray(tray === 'ball' ? null : 'ball')}>{nowBall && <img src={BALL_IMG(ball)} alt="" width={36} height={36} />}<b>×{ballCount(meta, ball)}</b></button></>}
            </div>}
            {slim && !thrown && <div className="catch-end" onPointerDown={e => e.stopPropagation()}>{result}</div>}
            {over.layer}
          </div>
          {!slim && <div className="catch-msg">{line}</div>}
        </div>
        {!slim && <aside className="catch-side">
          {thrown ? (
            <>
              {raid ? <RaidSide c={raid} left={raidLeft} /> : <><h4>볼 <span className="muted">1-3 · Q E</span></h4>
              {balls}
              <h4>열매 · 포핀 <span className="muted">4-7, 턴 안 씀</span></h4>
              {treats}
              {fed && <p className="catch-note">{eul(CATCH_BERRIES[fed].name)} 먹는 중: {CATCH_BERRIES[fed].note}</p>}</>}
              <ul className="catch-tips">
                <li><b>던지기</b>: 볼을 잡고 위로 휙 끌어올리며 놓기. 세게 튕길수록 멀리, 비스듬히 튕기면 그쪽으로.</li>
                <li><b>고리</b>: 잡고 있으면 색 고리가 줄어들어요. 놓는 순간의 크기로 판정하고, 고리 안에 맞히면 작을수록 Nice · Great · Excellent.</li>
                <li><b>움직임</b>: 가끔 뛰거나 공격해요. 공격 중에 온 볼은 쳐 내니 끝날 때를 노려요.</li>
                <li><b>커브볼</b>: 잡은 채 빙빙 돌리면 감겨요. 많이 돌릴수록 크게 휘고 1.7배 잘 잡혀요.</li>
                <li><b>Space</b>: 누르고 있으면 고리가 줄고, 떼면 곧게 던지기.</li>
              </ul>
            </>
          ) : result}
        </aside>}
      </div>
    </Modal>
  );
}

const slimQ = '(max-width: 760px) and (orientation: portrait)';
/** an upright phone (or a window as narrow): the stage takes it all */
const useSlim = () => useSyncExternalStore(f => { const m = matchMedia(slimQ); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, () => matchMedia(slimQ).matches, () => false);
function BerryPic({ id, size }: { id: (typeof CATCH_BERRY_IDS)[number]; size: number }) {
  const g = CATCH_BERRIES[id].good; return g ? <img src={`${import.meta.env.BASE_URL}home/items/${g}.png`} alt="" width={size} height={size} /> : <i className="ico" aria-hidden="true">🧁</i>;
}
/** how long a bait is in the air */
const FEED_MS = 480;
const RAID_ACTS = { every: 5200, attack: 0.3 };
/** Beside a raid's catch: the balls won, and what makes this one easier to hold. */
function RaidSide({ c, left }: { c: RaidClaim; left: number }) {
  return (
    <>
      <h4>{RAID_BALL_KO} <span className="muted">{left} / {c.balls}개</span></h4>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, margin: '4px 0 8px' }}>{Array.from({ length: c.balls }, (_, i) => <i key={i} aria-hidden style={{ width: 20, height: 20, opacity: i < left ? 1 : 0.22, imageRendering: 'pixelated', background: `url(${import.meta.env.BASE_URL}balls/${RAID_BALL}.png) 0 0 / 20px auto no-repeat` }} />)}</div>
      <p className="catch-note">{c.sure ? '처음 만난 빛나는 포켓몬이에요. 맞히기만 하면 반드시 잡혀요!' : <>준 피해 보정 <b>x{c.luck.toFixed(2).replace(/0$/, '')}</b> · 이 볼은 이번 포획에만 쓸 수 있고, 다 던질 때까지 떠나지 않아요.</>}</p>
    </>
  );
}
/** The 도감 등록 card after a catch: the Pokemon, its types, size and 증표, a 「새로 등록」 band on the first one. */
function CaughtCard({ sp, shiny, res }: { sp: string; shiny: boolean; res: ThrowResult }) {
  const m = res.mon!;
  const mark = m.wmark ? MARKS[m.wmark] : undefined;
  return (
    <div className={`catch-card ${shiny ? 'shiny' : ''}`}>
      {res.first && <div className="catch-card-new">도감 새로 등록!</div>}
      <Sprite species={sp} shiny={shiny} size={72} />
      <div className="col" style={{ gap: 3, alignItems: 'flex-start' }}>
        <b>{shiny ? '✨ ' : ''}{mark ? <span style={{ color: 'var(--gold)' }}>{mark.title} </span> : m.alpha ? <span style={{ color: '#e8574a' }}>우두머리 </span> : null}{koSpecies(sp)}</b>
        <span className="row" style={{ gap: 3 }}>{species(sp).types.map(t => <TypeIcon key={t} type={t} />)}</span>
        <span className="muted" style={{ fontSize: 12 }}>크기 {sizeKo(m.scale ?? 128)} · {(heightCm(sp, m.scale ?? 128) / 100).toFixed(2)}m · {kgText(weightTenths(sp, m.scale ?? 128, m.uid))}{mark ? ` · 🎖 ${mark.name} (${mark.note})` : ''}</span>
        {res.record && <span style={{ fontSize: 12, color: 'var(--gold)', fontWeight: 700 }}>📏 {res.record === 'big' ? '지금까지 잡은 것 중 가장 커요!' : '지금까지 잡은 것 중 가장 작아요!'}</span>}
        {res.weightRecord && <span style={{ fontSize: 12, color: 'var(--gold)', fontWeight: 700 }}>⚖ {res.weightRecord === 'heavy' ? '지금까지 잡은 것 중 가장 무거워요!' : '지금까지 잡은 것 중 가장 가벼워요!'}</span>}
        {res.card && <span style={{ fontSize: 12, color: 'var(--gold)', fontWeight: 700 }}>🎴 카드 배틀에서 쓸 수 있는 「{koSpecies(sp)}」 카드를 받았어요!</span>}
      </div>
    </div>
  );
}
