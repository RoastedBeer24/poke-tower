// 포켓리프레 (game/refresh.ts): pet a box Pokemon (drag over it), feed it a treat from the farm, play ball. Friendship
// only: hearts, its reactions, the diary and two ribbons. Opened from the X menu (pick any box Pokemon) or the box.
import { poffinsOf } from '../../game/poffin';
import { useEffect, useRef, useState } from 'react';
import { Modal } from './bits';
import { Kbd } from './Kbd';
import { Sprite } from './Sprite';
import { useMeta } from './games/frame';
import { updateSlot } from '../save';
import { sfx, playCry } from '../audio';
import { arena } from '../assets';
import { skyTint } from '../../game/daylight';
import { mini } from '../miniFx';
import { koSpecies, species } from '../../game/dex';
import { iga, eul } from '../../game/battle/josa';
import { storageOf } from '../../game/storage';
import { homeOf, haveGood, goodIcon, GOOD_NAME } from '../../game/home';
import { FLAVOR_KO } from '../../game/games/cafe';
import { TREATS, REFRESH_DAY, HEARTS, heartsOf, leftToday, canGain, refresh, refreshLine, tasteOf, type RefreshAct, type RefreshResult } from '../../game/refresh';
import type { GoodId } from '../../game/home';

interface Pop { id: number; x: number; y: number; t: string; burst?: number }
// 연출 (owner's call, 2026-12): the Pokemon leans into the hand while petted and has a favourite spot (seeded by its uid:
// head / cheek / back) where strokes sparkle; treats fly up to its mouth and it munches (or pulls a face); in ball play the
// ball arcs over and it jumps for it; a new heart bursts hearts round it with its cry; a meter shows the way to the next heart.
type React = 'pet' | 'love' | 'munch' | 'yuck' | 'jump' | null;
const SPOTS = [{ id: 'head', ko: '머리', y: [0, 0.38] }, { id: 'cheek', ko: '볼', y: [0.3, 0.62] }, { id: 'back', ko: '등', y: [0.55, 1] }] as const;
const spotOf = (uid: string) => { let x = 7; for (const c of uid) x = (x * 31 + c.charCodeAt(0)) >>> 0; return SPOTS[x % SPOTS.length]!; };
const MON = 150, FOOT_PCT = 31;   // the sprite's box and how far above the stage bottom it stands (% of the stage height)

export function RefreshWindow({ uid: start, onClose }: { uid?: string; onClose: () => void }) {
  const meta = useMeta();
  const mons = storageOf(structuredClone(meta)).mons.filter(m => !m.trialDay);
  const [uid, setUid] = useState(start ?? mons[0]?.uid);
  const mon = mons.find(m => m.uid === uid);
  const [line, setLine] = useState('');
  const [, setHop] = useState(0);
  const [pops, setPops] = useState<Pop[]>([]);
  const [react, setReact] = useState<{ k: React; n: number; tilt: number }>({ k: null, n: 0, tilt: 0 });
  const [fly, setFly] = useState<{ n: number; src: string; ball: boolean } | null>(null);
  const [hand, setHand] = useState<{ x: number; y: number; down: boolean } | null>(null);
  const [glow, setGlow] = useState(0);
  const sweet = useRef({ n: 0, told: false, pets: 0 });
  const stage = useRef<HTMLDivElement>(null);
  const stroke = useRef({ down: false, dist: 0, last: 0, x: 0, y: 0 });
  const popId = useRef(0);
  const h = homeOf(structuredClone(meta));
  useEffect(() => { setLine(''); sweet.current = { n: 0, told: false, pets: 0 }; setReact({ k: null, n: 0, tilt: 0 }); setFly(null); }, [uid]);
  useEffect(() => { if (mon) playCry(mon.species); }, [uid]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!mon) return <Modal title="💗 포켓리프레" onClose={onClose}><p className="muted">박스에 포켓몬이 없어요. 스카우트에서 포켓몬을 데려와 보세요.</p></Modal>;
  const name = mon.nickname ?? koSpecies(mon.species);
  const hearts = heartsOf(mon.friendship), left = leftToday(mon), full = !canGain(mon);
  const fav = spotOf(mon.uid);
  const pop = (t: string, x?: number, y?: number, burst?: number) => {
    const b = stage.current, id = ++popId.current;
    const px = x ?? (b ? b.clientWidth / 2 : 120), py = y ?? (b ? b.clientHeight * (1 - FOOT_PCT / 100) - MON * 0.6 : 80);
    setPops(p => [...p.slice(-20), { id, x: px + (burst === undefined ? (Math.random() - 0.5) * 30 : 0), y: py, t, burst }]);
    setTimeout(() => setPops(p => p.filter(q => q.id !== id)), burst === undefined ? 1100 : 1300);
  };
  const doReact = (k: React, tilt = 0) => setReact(r => ({ k, n: r.n + 1, tilt }));
  const heartBurst = () => { for (let i = 0; i < 10; i++) pop(i % 3 ? '💗' : '💖', undefined, undefined, i); };
  const act = (a: RefreshAct, good?: GoodId | `poffin:${string}`, at?: [number, number]) => {
    let r: RefreshResult | null = null;
    updateSlot(s => { const m = storageOf(s.meta).mons.find(x => x.uid === uid); if (m) r = refresh(s.meta, m, a, good); });
    const res = r as RefreshResult | null;
    if (!res) { sfx('error'); return; }
    setHop(n => n + 1);
    if (a === 'pet') pop(res.capped ? '·' : '💗', at?.[0], at?.[1]);
    else if (a === 'ball') { pop('♪'); pop('💗'); }
    else pop(res.taste === 'disliked' ? '💧' : res.taste === 'liked' ? '😋' : '💗');
    if (a !== 'pet' || res.newHeart) setLine(refreshLine(name, a, res, iga) + (res.capped ? ' (오늘은 더 친해지기 어려울 것 같다.)' : ''));
    if (res.newHeart) { mini.sound('achieve'); heartBurst(); playCry(mon.species); setGlow(g => g + 1); doReact('love'); setLine(`${iga(name)} 마음을 더 열어 주었다! ♥${res.hearts}`); }
    else if (a !== 'pet') { sfx('confirm'); if (res.taste === 'liked' || a === 'ball') window.setTimeout(() => playCry(mon.species), 200); }
    if (res.ribbon) setTimeout(() => { setLine(`${iga(name)} ${eul(res.ribbon!)} 받았다!`); mini.sound('jackpot', 0.6); heartBurst(); }, 900);
  };
  // a treat flies up to its mouth, then it munches (a disliked flavour = a face); the ball arcs over and it jumps for it
  const busy = useRef(false);
  const give = (good: GoodId | `poffin:${string}`, src: string, disliked: boolean) => {
    if (busy.current) return;
    busy.current = true;
    setFly(f => ({ n: (f?.n ?? 0) + 1, src, ball: false }));
    sfx('select');
    window.setTimeout(() => { setFly(null); doReact(disliked ? 'yuck' : 'munch'); sfx(disliked ? 'error' : 'select'); }, 520);
    window.setTimeout(() => { busy.current = false; act('treat', good); }, 980);
  };
  const playBall = () => {
    if (busy.current) return;
    busy.current = true;
    setFly(f => ({ n: (f?.n ?? 0) + 1, src: `${import.meta.env.BASE_URL}catch/pokeball.png`, ball: true }));
    sfx('ball');
    window.setTimeout(() => doReact('jump'), 380);
    window.setTimeout(() => { setFly(null); busy.current = false; act('ball'); }, 900);
  };
  // petting: drag over it; every ~60 px stroked (at most every 0.35 s) counts once
  const move = (e: React.PointerEvent) => {
    const s = stroke.current;
    if (!s.down) return;
    s.dist += Math.hypot(e.clientX - s.x, e.clientY - s.y); s.x = e.clientX; s.y = e.clientY;
    const now = performance.now();
    if (s.dist > 60 && now - s.last > 350) {
      s.dist = 0; s.last = now;
      const b = stage.current!.getBoundingClientRect();
      const x = e.clientX - b.left, y = e.clientY - b.top;
      // where on the Pokemon the hand is (0 = top of the sprite, 1 = its feet); off the sprite = no stroke
      const top = b.height * (1 - FOOT_PCT / 100) - MON, rel = (y - top) / MON, cx = b.width / 2;
      if (rel < -0.1 || rel > 1.05 || Math.abs(x - cx) > MON * 0.55) return;
      const tilt = Math.max(-1, Math.min(1, (x - cx) / (MON * 0.5)));
      const hit = rel >= fav.y[0] && rel <= fav.y[1];
      sweet.current.pets++;
      doReact(hit ? 'love' : 'pet', tilt);
      if (hit) mini.sound('shine', 0.25);
      if (hit) {
        pop('✨', x, y - 24);
        if (++sweet.current.n === 3 && !sweet.current.told) { sweet.current.told = true; setLine(`${iga(name)} ${eul(fav.ko)} 쓰다듬어 주는 걸 제일 좋아하는 것 같다!`); playCry(mon.species); }
      }
      act('pet', undefined, [x, y - 20]);
    }
  };
  const treats = TREATS.filter(t => haveGood(h, t.good) > 0);
  const poffins = [...poffinsOf(meta)].sort((a, b) => b.lv - a.lv);
  const f = mon.friendship ?? 70, lo = HEARTS[hearts] ?? 255, hi = HEARTS[hearts + 1];
  const toNext = hi === undefined ? 1 : (f - lo) / (hi - lo);
  const night = skyTint().phase === 'night', ar = arena('plains');
  return (
    <Modal title="💗 포켓리프레" className="wide" help="refresh" onClose={onClose}>
      <div className="row" style={{ gap: 12, alignItems: 'stretch', flexWrap: 'wrap' }}>
        <div className="col" style={{ gap: 4, maxHeight: 420, overflowY: 'auto', minWidth: 150 }}>
          {mons.map(m => (
            <button key={m.uid} className={`btn small${m.uid === uid ? ' primary' : ''}`} style={{ justifyContent: 'flex-start', gap: 6 }} onClick={() => { if (!busy.current) setUid(m.uid); }}>
              <img src={iconOf(m.species)} alt="" width={32} height={24} style={{ imageRendering: 'pixelated', objectFit: 'contain' }} />
              <span style={{ flex: 1, textAlign: 'left' }}>{m.nickname ?? koSpecies(m.species)}</span>
              <span style={{ color: '#ff6f9a', fontSize: 11 }}>{'♥'.repeat(heartsOf(m.friendship))}</span>
            </button>
          ))}
        </div>
        <div className="col" style={{ gap: 8, flex: 1, minWidth: 280 }}>
          <div className="spread">
            <b>{name}</b>
            <span key={glow} className={glow ? 'rf-hearts-glow' : ''} style={{ color: '#ff6f9a', letterSpacing: 2 }}>{'♥'.repeat(hearts)}<span style={{ opacity: 0.3 }}>{'♥'.repeat(5 - hearts)}</span></span>
          </div>
          <div className="rf-meter" title={hi === undefined ? '마음이 가득 찼다' : `다음 하트까지 ${hi - f}`}><div style={{ width: `${Math.round(toNext * 100)}%` }} /></div>
          <div ref={stage} className={`refresh-stage${night ? ' night' : ''}`} style={{ position: 'relative', width: '100%', maxWidth: 560, aspectRatio: '16 / 9', margin: '0 auto', borderRadius: 10, backgroundImage: `url(${ar.bg})`, backgroundSize: '100% 100%', imageRendering: 'pixelated', overflow: 'hidden', cursor: 'none', touchAction: 'none', userSelect: 'none' }}
            onPointerDown={e => { stroke.current = { ...stroke.current, down: true, dist: 0, x: e.clientX, y: e.clientY }; (e.target as HTMLElement).setPointerCapture?.(e.pointerId); const b = stage.current!.getBoundingClientRect(); setHand({ x: e.clientX - b.left, y: e.clientY - b.top, down: true }); }}
            onPointerUp={() => { stroke.current.down = false; setHand(h => (h ? { ...h, down: false } : h)); }}
            onPointerLeave={() => { stroke.current.down = false; setHand(null); }}
            onPointerMove={e => { const b = stage.current!.getBoundingClientRect(); setHand({ x: e.clientX - b.left, y: e.clientY - b.top, down: stroke.current.down }); move(e); }}>
            <div className="rf-plate" style={{ backgroundImage: `url(${ar.enemy})` }} />
            <div className="rf-mon" style={{ bottom: `${FOOT_PCT}%` }}>
              <div key={`${react.k}${react.n}`} className={react.k ? `rf-${react.k}` : 'rf-idle'} style={{ ['--tilt' as string]: `${react.tilt * 9}deg` } as React.CSSProperties}>
                <div>
                  <Sprite species={mon.species} shiny={mon.shiny} size={MON} fit />
                </div>
              </div>
            </div>
            {fly && <img key={fly.n} src={fly.src} alt="" className={fly.ball ? 'rf-fly-ball' : 'rf-fly-treat'} style={{ ['--mouth' as string]: `calc(${FOOT_PCT}% + ${MON * 0.45}px)` } as React.CSSProperties} />}
            {pops.map(p => <span key={p.id} className={p.burst === undefined ? 'refresh-pop' : 'rf-burst'} style={{ position: 'absolute', left: p.x, top: p.y, fontSize: p.burst === undefined ? 22 : 20, pointerEvents: 'none', ['--a' as string]: `${(p.burst ?? 0) * 36}deg` } as React.CSSProperties}>{p.t}</span>)}
            {hand && <span className={`rf-hand${hand.down ? ' down' : ''}`} style={{ left: hand.x, top: hand.y }}>{hand.down ? '🖐️' : '✋'}</span>}
            <span className="rf-hint">💡 좋아하는 곳: {sweet.current.told ? fav.ko : '???'}</span>
          </div>
          <div className="box" style={{ fontSize: 13, minHeight: 38 }}>{line || `${eul(name)} 쓰다듬어 보세요. (포켓몬 위를 마우스로 문지르기)`}</div>
          <div className="spread" style={{ fontSize: 12 }}>
            <span className="muted">오늘 더 친해질 수 있는 만큼: {left} / {REFRESH_DAY}</span>
            <button className="btn small" data-numkeys onClick={playBall}><Kbd k="1" />⚾ 공 놀이</button>
          </div>
          <div className="col" style={{ gap: 4 }}>
            <b style={{ fontSize: 13 }}>간식 주기{!full ? '' : <span className="muted" style={{ fontWeight: 400 }}> · {(mon.friendship ?? 70) >= 255 ? '이미 더없이 친해서 간식은 아껴 두세요.' : '오늘은 더 친해질 수 없어서 간식은 아껴 두세요.'}</span>}</b>
            {poffins.length > 0 && <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              {poffins.slice(0, 8).map(p => {
                const taste = p.f[0] ? tasteOf(mon, p.f[0]) : 'disliked';
                return <button key={p.id} className="btn small" disabled={full} title={p.f.map(f => FLAVOR_KO[f]).join(' · ') || '맛이 없다'} onClick={() => give(`poffin:${p.id}`, `${import.meta.env.BASE_URL}home/items/honey.png`, taste === 'disliked')}>🧁 {p.name} Lv.{p.lv}{taste === 'liked' ? ' 😋' : taste === 'disliked' ? ' 😖' : ''}</button>;
              })}
              {poffins.length > 8 && <span className="muted" style={{ fontSize: 12 }}>외 {poffins.length - 8}개</span>}
            </div>}
            {!treats.length && <span className="muted" style={{ fontSize: 12 }}>간식이 없어요. 농장에서 열매 · 꿀 · 딸기 · 잼 · 허브차 같은 것을 거둬 오세요.</span>}
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              {treats.map(t => {
                const taste = tasteOf(mon, t.flavor);
                return (
                  <button key={t.good} className="btn small" disabled={full} title={`${FLAVOR_KO[t.flavor]}${taste === 'liked' ? ' · 좋아하는 맛' : taste === 'disliked' ? ' · 싫어하는 맛' : ''}`} onClick={() => give(t.good, goodIcon(t.good), taste === 'disliked')}>
                    <img src={goodIcon(t.good)} alt="" width={22} height={22} style={{ imageRendering: 'pixelated' }} />
                    {GOOD_NAME[t.good]} ×{haveGood(h, t.good)}{taste === 'liked' ? ' 😋' : taste === 'disliked' ? ' 😖' : ''}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
const iconOf = (sp: string) => { const n = species(sp).num, PK = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/'; return n <= 809 ? `${PK}versions/generation-vii/icons/${n}.png` : `${PK}${n}.png`; };
