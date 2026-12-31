// 지하대동굴 발굴: Pokémon Platinum's Underground mining screen (graphics from pret/pokeplatinum via tools/dig.py,
// rules in game/dig.ts). Tap a cell to strike it; the hammer (red) clears more but cracks the wall faster than the
// pickaxe (blue). Keys: arrows / WASD move the cursor, Space / Enter / U strike, Q / E or 1 / 2 pick the tool.
import { useEffect, useRef, useState } from 'react';
import { updateSlot } from '../save';
import { toast, currentSlot } from '../store';
import { levelUpText } from '../../game/skills';
import { sfx } from '../audio';
import { Modal } from './bits';
import { Kbd } from './Kbd';
import { wallGeodes, addGeodes } from '../../game/appraise';
import { DIG_W, DIG_H, newWall, strike, done, treasures, finished, crackCols, collect, countDig, digSkills, digXp, type DigWall, type ObjMeta, type Tool } from '../../game/dig';
import { keyFor } from '../keymap';
import { gwa } from '../../game/battle/josa';
import { mini, buzz, useFxOverlay } from '../miniFx';
import { holdInput } from '../inputGuard';
import { BEAT } from '../beat';

const BASE = import.meta.env.BASE_URL + 'dig/';
interface Sheet { fx: Record<string, [number, number, number, number]>; objects: Record<string, ObjMeta> }
let sheet: Promise<Sheet> | null = null;
const loadSheet = () => (sheet ??= fetch(BASE + 'dig.json').then(r => r.json()));
const imgs: Record<string, HTMLImageElement> = {};
const img = (src: string) => {
  if (!imgs[src]) { imgs[src] = new Image(); imgs[src].src = BASE + src; }
  return imgs[src];
};
const TOP = 32;   // the wall starts below the crack meter strip

interface Fx { x: number; y: number; tool: Tool; rock: boolean; t: number }

/** spot: the sparkling wall (game/mine.ts); rare: one deep in the mine (richer); onEnd: the wall is done (dug out or caved in). */
export function Dig({ spot, first, rare, helpers = [], onEnd, onClose }: { spot: string; first?: boolean; rare?: boolean; helpers?: string[]; onEnd?: () => void; onClose: () => void }) {
  const [wall, setWall] = useState<DigWall | null>(null);
  const [meta, setMeta] = useState<Sheet | null>(null);
  const [tool, setTool] = useState<Tool>('pick');
  const [cursor, setCursor] = useState({ x: 6, y: 5 });
  const [result, setResult] = useState<string[] | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const fx = useRef<Fx[]>([]);
  const shine = useRef<Record<number, number>>({});
  const shake = useRef(0);
  const [, force] = useState(0);
  // pixelfx dust / sparks over the wall and ElevenLabs sounds (ui/miniFx.ts); positions in the wall's 256x192 pixels
  const over = useFxOverlay(mini);
  const fxAt = (name: string, px: number, py: number, k = 1) => {
    const w = canvas.current?.clientWidth ?? 256, f = w / 256;
    over.play(name, px * f, py * f, k * f * 0.6);
  };

  useEffect(() => {
    loadSheet().then(s => {
      setMeta(s);
      setWall(newWall(s.objects, Math.random, first, rare, digSkills(currentSlot().meta)));
      // The wall is used up the moment you start digging (the town marks it taken before opening this).
      updateSlot(sv => countDig(sv.meta));
    });
    for (const k of ['bg.png', 'crack.png', 'dirt.png', 'fx.png', 'hammer_0.png', 'hammer_1.png', 'pick_0.png', 'pick_1.png']) img(k);
  }, [spot, first, rare]);

  // Each treasure is banked the moment it is dug out (a reload or crash mid-dig keeps it).
  const banked = useRef<string[]>([]);
  const end = (w: DigWall) => {
    const got = done(w).map(o => o.id);
    const lines = banked.current;
    const caved = w.wall === 0 && got.length < treasures(w).length;
    let lv = 0;
    const geo = wallGeodes(got.length, !!rare, caved);   // 원석 (game/appraise.ts) now and then
    updateSlot(sv => { lv = digXp(sv.meta, got.length); addGeodes(sv.meta, geo); });
    if (geo) lines.push('벽 속에서 원석이 하나 나왔다! (대장간의 「원석 감정」에서 깨 볼 수 있다)');
    if (lv) setTimeout(() => toast(levelUpText('miner', lv)), 700 + BEAT.result);
    onEnd?.();
    holdInput(700 + BEAT.result); // the wall's end shows before anything else can be pressed
    if (caved) { fxAt('dig_collapse', 104, 112, 1.6); mini.sound('collapse'); buzz([40, 30, 80]); }
    setTimeout(() => {
      sfx(got.length ? 'level' : 'weak');
      if (got.length && !caved) fxAt('win', 104, 112, 1.4);
      setResult([w.wall === 0 && got.length < treasures(w).length ? '벽이 무너졌다!' : '모든 보물을 캐냈다!', ...(lines.length ? lines : ['아무것도 캐내지 못했다…'])]);
    }, 700);
  };

  /** 「그만두기」: what is out is kept, the wall is done with. */
  const quit = () => {
    if (!wall || result || finished(wall)) return;
    const n = done(wall).length; let lv = 0;
    updateSlot(sv => { lv = digXp(sv.meta, n); });
    if (lv) setTimeout(() => toast(levelUpText('miner', lv)), 300);
    onEnd?.(); holdInput(400);
    setResult(['발굴을 그만뒀다.', ...(banked.current.length ? banked.current : ['캐낸 것은 없다.'])]);
  };
  const hit = (x: number, y: number) => {
    if (!wall || result || finished(wall)) return;
    const before = new Set(done(wall)); // which ones were already out (done() lists them in wall order, not in the order dug)
    const r = strike(wall, x, y, tool, helpers.length, Math.random, digSkills(currentSlot().meta).care);
    fx.current.push({ x, y, tool, rock: r.rock, t: performance.now() });
    shake.current = performance.now();
    const cx = x * 16 + 8, cy = TOP + y * 16 + 8;
    if (r.rock) { fxAt('dig_rock', cx, cy); mini.sound('rock'); }
    else if (tool === 'hammer') { fxAt('dig_hammer', cx, cy); mini.sound('hammer'); buzz(20); }
    else { fxAt('dig_pick', cx, cy); mini.sound('pick'); }
    if (r.found) {
      const fresh = done(wall).filter(o => !before.has(o));
      updateSlot(sv => { banked.current.push(...collect(sv.meta, fresh.map(o => o.id))); });
      fresh.forEach(o => { shine.current[wall.objs.indexOf(o)] = performance.now(); fxAt('dig_find', (o.x + o.w / 2) * 16, TOP + (o.y + o.h / 2) * 16); });
      setTimeout(() => mini.sound('find'), 120);
      buzz([15, 40, 15]);
    }
    setWall({ ...wall });
    if (finished(wall)) end(wall);
  };

  // Drawing: the Platinum bottom screen at 256x192, scaled by CSS.
  useEffect(() => {
    let raf = 0;
    const draw = () => {
      const c = canvas.current?.getContext('2d');
      if (c && wall && meta) {
        const now = performance.now();
        const since = now - shake.current;
        const amp = since < 160 ? Math.ceil((196 - wall.wall) / 50) + 1 : 0;
        c.save();
        c.clearRect(0, 0, 256, 192);
        c.translate(amp ? Math.round((Math.random() - 0.5) * amp * 2) : 0, amp ? Math.round((Math.random() - 0.5) * amp) : 0);
        c.drawImage(img('bg.png'), 0, 0);
        const n = crackCols(wall.wall);
        if (n) c.drawImage(img('crack.png'), (26 - n) * 8, 0, n * 8, 32, (26 - n) * 8, 0, n * 8, 32);
        for (const o of wall.objs) c.drawImage(img(`objects/${o.img}.png`), o.x * 16, TOP + o.y * 16);
        const dirt = img('dirt.png');
        for (let y = 0; y < DIG_H; y++) for (let x = 0; x < DIG_W; x++) {
          const l = wall.dirt[y][x];
          if (l > 0) c.drawImage(dirt, (6 - l) * 16, 0, 16, 16, x * 16, TOP + y * 16, 16, 16);
        }
        c.drawImage(img(tool === 'hammer' ? 'hammer_1.png' : 'hammer_0.png'), 208, 48);
        c.drawImage(img(tool === 'pick' ? 'pick_1.png' : 'pick_0.png'), 208, 120);
        const fxi = img('fx.png');
        const frame = (k: string, cx: number, cy: number) => { const [sx, sy, w, h] = meta.fx[k]; c.drawImage(fxi, sx, sy, w, h, Math.round(cx - w / 2), Math.round(cy - h / 2), w, h); };
        // Uncovered treasures twinkle for a while (the game's item shine).
        for (const [i, t0] of Object.entries(shine.current)) {
          const t = now - t0;
          if (t > 1400) continue;
          const o = wall.objs[+i];
          frame(`shine_${Math.floor(t / 90) % 3}`, (o.x + o.w / 2) * 16, TOP + (o.y + o.h / 2) * 16);
        }
        fx.current = fx.current.filter(f => now - f.t < 380);
        for (const f of fx.current) {
          const t = now - f.t, cx = f.x * 16 + 8, cy = TOP + f.y * 16 + 8;
          if (t > 90 && !f.rock) frame(f.tool === 'hammer' ? 'hit_hammer' : 'hit_pick', cx, cy);
          frame(`${f.tool === 'hammer' ? 'hammer' : 'pick'}_${t < 90 ? 'a' : 'b'}`, cx + 10, cy - 14);
        }
        if (!result) { c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 1; c.strokeRect(cursor.x * 16 + 0.5, TOP + cursor.y * 16 + 0.5, 15, 15); }
        c.restore();
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [wall, meta, tool, cursor, result]);

  const hitRef = useRef(hit);
  hitRef.current = hit;
  const curRef = useRef(cursor);
  curRef.current = cursor;
  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      const mv: Record<string, [number, number]> = { arrowleft: [-1, 0], [keyFor('left').toLowerCase()]: [-1, 0], arrowright: [1, 0], [keyFor('right').toLowerCase()]: [1, 0], arrowup: [0, -1], [keyFor('up').toLowerCase()]: [0, -1], arrowdown: [0, 1], [keyFor('down').toLowerCase()]: [0, 1] };
      if (mv[k]) {
        e.preventDefault();
        setCursor(c => ({ x: Math.max(0, Math.min(DIG_W - 1, c.x + mv[k][0])), y: Math.max(0, Math.min(DIG_H - 1, c.y + mv[k][1])) }));
      } else if ((k === ' ' || k === 'enter' || k === keyFor('A').toLowerCase()) && !e.repeat) { e.preventDefault(); hitRef.current(curRef.current.x, curRef.current.y); }
      else if (k === 'q' || k === '1') setTool('hammer');
      else if (k === 'e' || k === '2') setTool('pick');
      else return;
      force(n => n + 1);
    };
    window.addEventListener('keydown', kd);
    return () => window.removeEventListener('keydown', kd);
  }, []);

  const onPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * 256, py = ((e.clientY - r.top) / r.height) * 192;
    if (px >= 208) {   // the tool buttons on the right
      if (py >= 48 && py < 112) setTool('hammer');
      else if (py >= 120 && py < 184) setTool('pick');
      return;
    }
    const x = Math.floor(px / 16), y = Math.floor((py - TOP) / 16);
    if (x < 0 || x >= DIG_W || y < 0 || y >= DIG_H) return;
    setCursor({ x, y });
    hit(x, y);
  };

  const left = wall ? treasures(wall).length - done(wall).length : 0;
  return (
    // The wall is used up once digging starts, so there is no way out until it ends (owner's call); only while the wall
    // is still loading (or failed to) can the window be closed.
    <Modal title="지하대동굴 — 발굴" onClose={result || !wall ? onClose : undefined} help="dig"
      quit={wall && !result && !finished(wall) ? { text: `발굴을 그만둘까요?\n${done(wall).length ? `지금까지 캐낸 ${done(wall).length}개는 가져가고, ` : '아직 캐낸 것이 없고, '}이 벽은 다시 솟을 때까지 팔 수 없어요.`, on: quit } : undefined}>
      <div className="col" style={{ gap: 8, alignItems: 'center' }}>
        <div ref={over.box} style={{ position: 'relative', width: 'min(100%, 512px)', lineHeight: 0 }}>
          <canvas ref={canvas} width={256} height={192} onPointerDown={onPointer} data-testid="dig-canvas"
            style={{ width: '100%', aspectRatio: '4 / 3', imageRendering: 'pixelated', touchAction: 'none', cursor: 'pointer', borderRadius: 6 }} />
          {over.layer}
        </div>
        {result ? (
          <div className="col" style={{ gap: 4, width: '100%' }}>
            {result.map((l, i) => <div key={i} style={i === 0 ? { fontWeight: 700 } : undefined}>{l}</div>)}
            <button className="btn" onClick={onClose}><Kbd k="Esc" />돌아가기</button>
          </div>
        ) : (
          <>
            <div className="row" style={{ gap: 8, width: '100%', flexWrap: 'wrap' }}>
              <button className={`btn small${tool === 'hammer' ? ' primary' : ''}`} onClick={() => setTool('hammer')}><Kbd k="Q" />망치</button>
              <button className={`btn small${tool === 'pick' ? ' primary' : ''}`} onClick={() => setTool('pick')}><Kbd k="E" />곡괭이</button>
              <span className="muted grow" style={{ fontSize: 13, alignSelf: 'center' }}>
                {wall ? `${left > 0 ? `무언가가 ${left}개 묻혀 있다` : ''}` : '벽을 살피는 중…'}{helpers.length ? ` · ${gwa(helpers.join(', '))} 함께 파는 중!` : ''}
              </span>
            </div>
            <div className="muted" style={{ fontSize: 12, width: '100%' }}>
              망치는 넓게 파내지만 벽이 빨리 무너진다. 곡괭이는 한 칸씩 정확하게. 위의 금이 끝까지 가면 벽이 무너진다.
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
