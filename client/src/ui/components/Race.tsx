// 전차 경주 (N7): the race screen. Rules in game/race.ts; ground and obstacles cut from Emerald maps (tools/race.py),
// the mounts drawn with their follower sprites. Hold A (or 박차) to spur, up/down change lanes, right jumps.
import { useEffect, useRef, useState } from 'react';
import { Modal } from './bits';
import { Kbd } from './Kbd';
import { sfx } from '../audio';
import { keyFor, keyOf } from '../keymap';
import { followerSprite, loadFollowers } from '../follow';
import { LANES, LENGTH, aiInput, newRace, places, step, type CourseId, type Input, type RaceState } from '../../game/race';

const ART = import.meta.env.BASE_URL + 'race/';
const W = 320, TOP = 12, LANE = 28, H = TOP * 2 + LANE * LANES;
const imgs: Record<string, HTMLImageElement> = {};
const img = (src: string) => (imgs[src] ??= Object.assign(new Image(), { src }));

export function Race({ id, onDone, onClose }: { id: CourseId; onDone: (place: number, time: number) => void; onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const st = useRef<RaceState>(newRace(id, (Math.random() * 2 ** 31) | 0));
  const held = useRef({ spur: false, jump: false, lane: 0 as -1 | 0 | 1 });
  const [hud, setHud] = useState({ stamina: 1, tired: false, place: 0, t: 0, count: 3 });
  const [result, setResult] = useState<{ place: number; time: number } | null>(null);

  useEffect(() => {
    void loadFollowers();
    let raf = 0, last = performance.now(), start = last + 3000, seed = 7;
    const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return seed / 0x100000000; };
    let done = false;
    const frame = (now: number) => {
      const s = st.current, dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const count = Math.ceil((start - now) / 1000);
      if (now >= start) {
        for (let k = 0; k < 3; k++) {
          const me: Input = { spur: held.current.spur, jump: held.current.jump, lane: held.current.lane };
          held.current.lane = 0;
          held.current.jump = false;
          step(s, dt / 3, s.racers.map((r, i) => (i === 0 ? me : aiInput(s, r, rnd))));
        }
      }
      draw(s);
      const me = s.racers[0]!;
      setHud({ stamina: me.stamina, tired: me.tired > 0, place: places(s)[0]! + 1, t: s.t, count: now < start ? count : 0 });
      if (s.over && !done) {
        done = true;
        const place = places(s)[0]!;
        sfx(place === 0 ? 'level' : 'confirm');
        setResult({ place, time: me.time ?? s.t });
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = keyOf(e);
      if (k === ' ' || k === keyFor('A')) { held.current.spur = true; e.preventDefault(); }
      else if (k === 'ArrowUp' || k === keyFor('up')) { held.current.lane = -1; e.preventDefault(); }
      else if (k === 'ArrowDown' || k === keyFor('down')) { held.current.lane = 1; e.preventDefault(); }
      else if (k === 'ArrowRight' || k === keyFor('right')) { held.current.jump = true; e.preventDefault(); }
    };
    const up = (e: KeyboardEvent) => { const k = keyOf(e); if (k === ' ' || k === keyFor('A')) held.current.spur = false; };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, []);

  const draw = (s: RaceState) => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    const me = s.racers[0]!, cam = me.x - 90;
    const ground = img(ART + s.course.ground + '.png');
    if (ground.complete && ground.naturalWidth) for (let x = -((cam % 32) + 32) % 32 - 32; x < W; x += 32) for (let y = 0; y < H; y += 32) ctx.drawImage(ground, x, y);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    for (let l = 1; l < LANES; l++) ctx.fillRect(0, TOP + l * LANE - 0.5, W, 1);
    const fx = LENGTH - cam;
    if (fx < W + 4) { ctx.fillStyle = '#fff'; for (let y = TOP; y < H - TOP; y += 4) ctx.fillRect(fx + ((y / 4) % 2 ? 2 : 0), y, 2, 2); }
    s.blocks.forEach((b, i) => {
      if (me.broke.has(i) && b.kind !== 'tallgrass') return;
      const x = b.x - cam;
      if (x < -20 || x > W + 20) return;
      const im = img(ART + b.kind + '.png'), cy = TOP + b.lane * LANE + LANE / 2;
      if (!im.complete) return;
      if (b.kind === 'fence') ctx.drawImage(im, x - 8, cy - 18, 16, 32);
      else ctx.drawImage(im, x - 8, cy - 8);
    });
    const sheet = followerSprite(s.course.mount);
    const order = s.racers.map((r, i) => ({ r, i })).sort((a, b) => a.r.y - b.r.y);
    for (const { r, i } of order) {
      const x = r.x - cam, cy = TOP + r.y * LANE + LANE / 2;
      if (x < -40 || x > W + 40) continue;
      const lift = r.jump > 0 ? Math.sin((r.jump / 0.5) * Math.PI) * 12 : 0;
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.ellipse(x, cy + 8, 9, 3, 0, 0, Math.PI * 2); ctx.fill();
      if (sheet) {
        const im = img(sheet.url), f = sheet.frame('right', Math.floor(s.t * (4 + r.v / 25)) + i, false);
        if (im.complete) {
          ctx.save();
          ctx.translate(x, cy - lift + 8 - sheet.h);
          if (f.flip) { ctx.scale(-1, 1); ctx.drawImage(im, f.sx, f.sy, sheet.w, sheet.h, -sheet.w / 2, 0, sheet.w, sheet.h); }
          else ctx.drawImage(im, f.sx, f.sy, sheet.w, sheet.h, -sheet.w / 2, 0, sheet.w, sheet.h);
          ctx.restore();
        }
      }
      if (i === 0) { ctx.fillStyle = '#ffd76a'; ctx.beginPath(); ctx.moveTo(x - 4, cy - lift - 26); ctx.lineTo(x + 4, cy - lift - 26); ctx.lineTo(x, cy - lift - 21); ctx.fill(); }
      if (r.stun > 0) { ctx.fillStyle = '#fff'; ctx.font = '8px sans-serif'; ctx.fillText('!', x + 6, cy - 20); }
    }
  };

  const pad = (f: () => void) => ({ onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); f(); } });
  return (
    <Modal title="전차 경주" onClose={onClose}>
      <div className="col" style={{ gap: 8 }}>
        <canvas ref={canvas} width={W} height={H} className="race-canvas" />
        <div className="spread">
          <span>{hud.count > 0 ? <b>{hud.count}…</b> : <b>{hud.place}위</b>} <span className="muted">{hud.t.toFixed(1)}초</span></span>
          <div className="race-stamina" title="체력"><div style={{ width: `${hud.stamina * 100}%` }} className={hud.tired ? 'tired' : ''} /></div>
        </div>
        {result ? (
          <div className="col" style={{ gap: 6, alignItems: 'center' }}>
            <b>{result.place + 1}위로 들어왔다! ({result.time.toFixed(2)}초)</b>
            <button className="btn primary" onClick={() => onDone(result.place, result.time)}>확인</button>
          </div>
        ) : (
          <>
            <div className="row race-pad" style={{ gap: 6 }}>
              <button className="btn" {...pad(() => { held.current.lane = -1; })}>▲</button>
              <button className="btn" {...pad(() => { held.current.lane = 1; })}>▼</button>
              <button className="btn" {...pad(() => { held.current.jump = true; })}>점프</button>
              <button className="btn primary" onPointerDown={e => { e.preventDefault(); held.current.spur = true; }} onPointerUp={() => { held.current.spur = false; }} onPointerLeave={() => { held.current.spur = false; }}>박차</button>
            </div>
            <span className="muted" style={{ fontSize: 12 }}><Kbd k={keyFor('A')} /> 박차(누르고 있기) · <Kbd k="↑↓" /> 줄 바꾸기 · <Kbd k="→" /> 점프. 박차를 너무 오래 가하면 지쳐서 한동안 느려진다.</span>
          </>
        )}
      </div>
    </Modal>
  );
}
