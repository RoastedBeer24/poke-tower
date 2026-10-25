// The lobby as a small town (Mauville City from Emerald): walk around, enter buildings and talk to
// people to reach every lobby feature. Rendered on one canvas: ground, characters, then roofs.
import { useEffect, useMemo, useRef, useState } from 'react';
import { sfx } from '../audio';

export interface TalkChoice {
  label: string;
  run: () => void;
  disabled?: boolean;
}
export interface Talk {
  name: string;
  text: string;
  choices: TalkChoice[];
}

/** Something you can talk to: a person standing on a tile, a door, or a sign. */
export interface Spot {
  id: string;
  kind: 'npc' | 'door' | 'sign' | 'mon';
  x: number;
  y: number;
  gfx?: string; // overworld sprite id (npc) or species icon url (mon)
  face?: Dir;
  wander?: number; // npc / mon: steps away from home it may wander
  label?: string; // small name tag over the head
  talk: () => Talk;
}

type Dir = 'down' | 'up' | 'left' | 'right';
interface MapData { w: number; h: number; walk: string[]; warps: { x: number; y: number; to: string }[]; signs: { x: number; y: number }[] }
interface Actor { x: number; y: number; fx: number; fy: number; dir: Dir; step: number; t: number; moving: boolean; home: { x: number; y: number }; spot?: Spot; nextWander: number }

const TILE = 16;
const STEP_MS = 190; // one tile of walking
const BASE = import.meta.env.BASE_URL + 'town/';
const DIRS: Record<Dir, [number, number]> = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] };
const FRAME: Record<Dir, number> = { down: 0, up: 1, left: 2, right: 2 };
const WALK: Record<Dir, [number, number]> = { down: [3, 4], up: [5, 6], left: [7, 8], right: [7, 8] };

const imgCache = new Map<string, HTMLImageElement>();
function img(src: string): HTMLImageElement {
  let i = imgCache.get(src);
  if (!i) {
    i = new Image();
    i.crossOrigin = 'anonymous';
    i.src = src;
    imgCache.set(src, i);
  }
  return i;
}

export function Town({ spots, player, follower, start }: { spots: Spot[]; player: string; follower?: string; start?: { x: number; y: number } }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [map, setMap] = useState<MapData | null>(null);
  const [talk, setTalk] = useState<Talk | null>(null);
  const talkRef = useRef<Talk | null>(null);
  talkRef.current = talk;
  useEffect(() => {
    fetch(BASE + 'mauville.json').then(r => r.json()).then(setMap, () => undefined);
  }, []);

  // Actors live in refs: they change every frame and must not re-render React.
  const state = useMemo(() => ({
    me: null as Actor | null,
    pet: null as Actor | null,
    npcs: [] as Actor[],
    path: [] as { x: number; y: number }[],
    afterPath: null as null | (() => void),
    held: null as Dir | null,
    cam: { x: 0, y: 0 },
    zoom: 3,
  }), []);

  // (Re)build actors when the map or the spot list arrives.
  useEffect(() => {
    if (!map) return;
    const s0 = start ?? { x: 22, y: 9 };
    const mk = (x: number, y: number, dir: Dir = 'down', spot?: Spot): Actor => ({ x, y, fx: x, fy: y, dir, step: 0, t: 0, moving: false, home: { x, y }, spot, nextWander: performance.now() + 1500 + Math.random() * 3000 });
    if (!state.me) state.me = mk(s0.x, s0.y);
    state.pet = follower ? mk(state.me.x, state.me.y - 1) : null;
    state.npcs = spots.filter(s => s.kind === 'npc' || s.kind === 'mon').map(s => mk(s.x, s.y, s.face ?? 'down', s));
  }, [map, spots, follower, start, state]);

  const blocked = (x: number, y: number, self?: Actor) => {
    if (!map) return true;
    if (y < 0 || x < 0 || y >= map.h || x >= map.w) return true;
    if (map.walk[y][x] !== '1' && !map.warps.some(w => w.x === x && w.y === y)) return true;
    if (map.signs.some(g => g.x === x && g.y === y)) return true;
    if (state.npcs.some(a => a !== self && a.x === x && a.y === y)) return true;
    if (self && state.me && self !== state.me && state.me.x === x && state.me.y === y) return true;
    return false;
  };

  /** Shortest walk to (tx, ty) (or next to it when the target itself is blocked). */
  const route = (tx: number, ty: number, adjacent: boolean) => {
    const me = state.me!;
    const goal = (x: number, y: number) => (adjacent ? Math.abs(x - tx) + Math.abs(y - ty) === 1 : x === tx && y === ty);
    const prev = new Map<string, string | null>([[`${me.x},${me.y}`, null]]);
    const q = [[me.x, me.y]];
    while (q.length) {
      const [x, y] = q.shift()!;
      if (goal(x, y)) {
        const out: { x: number; y: number }[] = [];
        let k: string | null = `${x},${y}`;
        while (k && k !== `${me.x},${me.y}`) {
          const [a, b] = k.split(',').map(Number);
          out.unshift({ x: a, y: b });
          k = prev.get(k) ?? null;
        }
        return out;
      }
      for (const [dx, dy] of Object.values(DIRS)) {
        const nx = x + dx, ny = y + dy;
        const key = `${nx},${ny}`;
        if (prev.has(key) || blocked(nx, ny, me)) continue;
        prev.set(key, `${x},${y}`);
        q.push([nx, ny]);
      }
    }
    return null;
  };

  const spotAt = (x: number, y: number): Spot | undefined => {
    const a = state.npcs.find(n => n.x === x && n.y === y);
    if (a?.spot) return a.spot;
    return spots.find(s => (s.kind === 'door' || s.kind === 'sign') && s.x === x && s.y === y);
  };

  const open = (spot: Spot, faceTo?: Actor) => {
    const me = state.me!;
    if (faceTo) {
      const dx = faceTo.x - me.x, dy = faceTo.y - me.y;
      me.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
      faceTo.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'left' : 'right') : dy > 0 ? 'up' : 'down';
    }
    sfx('select');
    state.path = [];
    setTalk(spot.talk());
  };

  /** Interact with whatever is in front of the player. */
  const interact = () => {
    const me = state.me;
    if (!me || me.moving) return;
    const [dx, dy] = DIRS[me.dir];
    const s = spotAt(me.x + dx, me.y + dy) ?? spots.find(x => x.kind === 'door' && x.x === me.x && x.y === me.y);
    if (s) open(s, state.npcs.find(n => n.spot === s));
  };

  // Keyboard: arrows / WASD to walk, Space / Enter / Z to talk.
  useEffect(() => {
    const keys: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' };
    const down = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t?.tagName === 'INPUT' || t?.tagName === 'TEXTAREA' || t?.tagName === 'SELECT') return;
      if (talkRef.current) {
        if (e.key === 'Escape') setTalk(null);
        return;
      }
      const d = keys[e.key];
      if (d) { e.preventDefault(); state.held = d; state.path = []; }
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'z') { e.preventDefault(); interact(); }
    };
    const up = (e: KeyboardEvent) => { if (keys[e.key] === state.held) state.held = null; };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  });

  // Tap / click: walk there; tapping a person, a door or a sign walks up to it and talks.
  const onTap = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!map || !state.me || talk) return;
    const r = e.currentTarget.getBoundingClientRect();
    const z = state.zoom;
    const tx = Math.floor((e.clientX - r.left) / z / TILE + state.cam.x / TILE);
    const ty = Math.floor((e.clientY - r.top) / z / TILE + state.cam.y / TILE);
    const npc = state.npcs.find(n => n.x === tx && (n.y === ty || n.y === ty + 1));
    const spot = npc?.spot ?? spots.find(s => s.x === tx && s.y === ty && s.kind !== 'npc' && s.kind !== 'mon');
    const me = state.me;
    if (spot) {
      const target = npc ?? { x: spot.x, y: spot.y };
      const onDoor = spot.kind === 'door';
      const already = onDoor ? me.x === target.x && me.y === target.y + 1 : Math.abs(me.x - target.x) + Math.abs(me.y - target.y) === 1;
      if (already) return open(spot, npc);
      // Doors: walk to the tile in front; others: any tile next to them.
      const path = onDoor ? route(spot.x, spot.y + 1, false) : route(target.x, target.y, true);
      if (path) {
        state.path = path;
        state.afterPath = () => { if (onDoor) me.dir = 'up'; open(spot, npc); };
      }
      return;
    }
    const path = route(tx, ty, false);
    if (path) { state.path = path; state.afterPath = null; sfx('select'); }
  };

  // Game loop.
  useEffect(() => {
    if (!map) return;
    const below = img(BASE + 'mauville_below.png');
    const above = img(BASE + 'mauville_above.png');
    let raf = 0;
    let last = performance.now();
    const tryStep = (a: Actor, d: Dir) => {
      a.dir = d;
      const [dx, dy] = DIRS[d];
      if (blocked(a.x + dx, a.y + dy, a)) return false;
      // Pokemon follow one tile behind.
      if (a === state.me && state.pet) {
        const pet = state.pet;
        if (Math.abs(pet.x - a.x) + Math.abs(pet.y - a.y) <= 1 && !(pet.x === a.x + dx && pet.y === a.y + dy)) {
          pet.dir = pet.x < a.x ? 'right' : pet.x > a.x ? 'left' : pet.y < a.y ? 'down' : 'up';
          pet.x = a.x; pet.y = a.y; pet.moving = true; pet.t = 0;
        } else if (pet.x === a.x + dx && pet.y === a.y + dy) {
          pet.x = a.x; pet.y = a.y; pet.fx = a.x; pet.fy = a.y;
        }
      }
      a.x += dx; a.y += dy; a.moving = true; a.t = 0; a.step++;
      return true;
    };
    const advance = (a: Actor, dt: number) => {
      if (!a.moving) return;
      a.t += dt;
      const k = Math.min(1, a.t / STEP_MS);
      const [dx, dy] = DIRS[a.dir];
      a.fx = a.x - dx * (1 - k);
      a.fy = a.y - dy * (1 - k);
      if (k >= 1) { a.moving = false; a.fx = a.x; a.fy = a.y; }
    };
    const frame = (now: number) => {
      const dt = Math.min(64, now - last);
      last = now;
      const me = state.me!;
      if (!me.moving && !talkRef.current) {
        if (state.held) tryStep(me, state.held);
        else if (state.path.length) {
          const nxt = state.path[0];
          const d: Dir = nxt.x > me.x ? 'right' : nxt.x < me.x ? 'left' : nxt.y > me.y ? 'down' : 'up';
          if (tryStep(me, d)) state.path.shift();
          else state.path = [];
          if (!state.path.length && state.afterPath) {
            const f = state.afterPath;
            state.afterPath = null;
            setTimeout(f, STEP_MS);
          }
        }
      }
      advance(me, dt);
      if (state.pet) advance(state.pet, dt);
      for (const n of state.npcs) {
        advance(n, dt);
        if (n.spot?.wander && !n.moving && now > n.nextWander && !talkRef.current) {
          n.nextWander = now + 1800 + Math.random() * 3500;
          const ds = (Object.keys(DIRS) as Dir[]).filter(d => {
            const [dx, dy] = DIRS[d];
            return Math.abs(n.x + dx - n.home.x) + Math.abs(n.y + dy - n.home.y) <= n.spot!.wander!;
          });
          const d = ds[Math.floor(Math.random() * ds.length)];
          if (d && Math.random() < 0.7) tryStep(n, d);
          else if (d) n.dir = d;
        }
      }
      draw(below, above);
      raf = requestAnimationFrame(frame);
    };
    const draw = (below: HTMLImageElement, above: HTMLImageElement) => {
      const c = canvas.current;
      if (!c) return;
      const dpr = window.devicePixelRatio || 1;
      const cw = c.clientWidth, ch = c.clientHeight;
      if (c.width !== Math.round(cw * dpr) || c.height !== Math.round(ch * dpr)) { c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr); }
      const g = c.getContext('2d')!;
      g.imageSmoothingEnabled = false;
      // About 14 tiles across on phones, more on wide screens.
      const z = Math.max(2, Math.min(4, Math.floor(cw / (TILE * 14)) || 2));
      state.zoom = z;
      const me = state.me!;
      const viewW = cw / z, viewH = ch / z;
      state.cam.x = Math.max(0, Math.min(map.w * TILE - viewW, me.fx * TILE + 8 - viewW / 2));
      state.cam.y = Math.max(0, Math.min(map.h * TILE - viewH, me.fy * TILE + 8 - viewH / 2));
      g.setTransform(dpr * z, 0, 0, dpr * z, Math.round(-state.cam.x * z * dpr), Math.round(-state.cam.y * z * dpr));
      g.clearRect(state.cam.x, state.cam.y, viewW, viewH);
      if (below.complete) g.drawImage(below, 0, 0);
      // Characters, back to front.
      const all = [...state.npcs.map(a => ({ a, sprite: a.spot!.kind === 'mon' ? null : a.spot!.gfx!, icon: a.spot!.kind === 'mon' ? a.spot!.gfx! : null })),
        { a: me, sprite: player, icon: null as string | null },
        ...(state.pet && follower ? [{ a: state.pet, sprite: null as string | null, icon: follower }] : [])];
      all.sort((p, q) => p.a.fy - q.a.fy);
      for (const { a, sprite, icon } of all) {
        const x = Math.round(a.fx * TILE), y = Math.round(a.fy * TILE);
        // shadow
        g.fillStyle = 'rgba(0,0,0,.25)';
        g.beginPath();
        g.ellipse(x + 8, y + 14, 6, 2.5, 0, 0, Math.PI * 2);
        g.fill();
        if (sprite) {
          const im = img(BASE + 'chars/' + sprite + '.png');
          if (!im.complete || !im.naturalWidth) continue;
          const fh = im.naturalHeight;
          const f = a.moving ? WALK[a.dir][a.step % 2] : FRAME[a.dir];
          g.save();
          if (a.dir === 'right') { g.translate(x + 16, 0); g.scale(-1, 1); g.drawImage(im, f * 16, 0, 16, fh, 0, y + 16 - fh, 16, fh); }
          else g.drawImage(im, f * 16, 0, 16, fh, x, y + 16 - fh, 16, fh);
          g.restore();
        } else if (icon) {
          const im = img(icon);
          if (!im.complete || !im.naturalWidth) continue;
          const bob = a.moving ? (a.step % 2) : Math.floor(performance.now() / 400) % 2;
          // Party icons are 68x56 with empty space around; half size reads well next to people.
          const k = im.naturalWidth > 80 ? 0.36 : 0.5;
          const w = im.naturalWidth * k, h = im.naturalHeight * k;
          g.save();
          if (a.dir === 'right') { g.translate(x * 2 + 16, 0); g.scale(-1, 1); }
          g.drawImage(im, x + 8 - w / 2, y + 18 - h - bob, w, h);
          g.restore();
        }
      }
      if (above.complete) g.drawImage(above, 0, 0);
      // Name tags over people you can talk to.
      g.font = '6px Galmuri11, sans-serif';
      g.textAlign = 'center';
      for (const a of state.npcs) {
        const lab = a.spot?.label;
        if (!lab) continue;
        const x = Math.round(a.fx * TILE) + 8, y = Math.round(a.fy * TILE) - 18;
        const w = g.measureText(lab).width + 6;
        g.fillStyle = 'rgba(16,20,31,.8)';
        g.fillRect(x - w / 2, y - 6, w, 9);
        g.fillStyle = '#ffe08a';
        g.fillText(lab, x, y + 1);
      }
      for (const s of spots) {
        if (s.kind !== 'door' || !s.label) continue;
        const x = s.x * TILE + 8, y = s.y * TILE - 2;
        const w = g.measureText(s.label).width + 6;
        g.fillStyle = 'rgba(16,20,31,.8)';
        g.fillRect(x - w / 2, y - 6, w, 9);
        g.fillStyle = '#9fd4ff';
        g.fillText(s.label, x, y + 1);
      }
      // Evening and night tint.
      const h = new Date().getHours();
      const tint = h >= 20 || h < 5 ? 'rgba(20,30,90,.32)' : h >= 18 ? 'rgba(255,120,40,.12)' : h < 7 ? 'rgba(120,120,200,.15)' : '';
      if (tint) { g.fillStyle = tint; g.fillRect(state.cam.x, state.cam.y, viewW, viewH); }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  });

  // On-screen pad for phones (tap-to-walk works too).
  const press = (d: Dir | null) => () => { state.held = d; if (d) state.path = []; };
  return (
    <div className="town">
      <canvas ref={canvas} className="town-canvas" onPointerDown={onTap} />
      {!map && <div className="town-loading">마을을 불러오는 중...</div>}
      <div className="town-pad" aria-label="이동">
        {(['up', 'left', 'right', 'down'] as Dir[]).map(d => (
          <button key={d} className={'pad-' + d} onPointerDown={press(d)} onPointerUp={press(null)} onPointerLeave={press(null)} aria-label={d}>{{ up: '▲', down: '▼', left: '◀', right: '▶' }[d]}</button>
        ))}
      </div>
      <button className="town-a" onClick={interact} aria-label="말 걸기">A</button>
      {talk && (
        <div className="town-talk" role="dialog">
          <div className="town-talk-box">
            <b className="town-talk-name">{talk.name}</b>
            <p>{talk.text}</p>
            <div className="town-talk-choices">
              {talk.choices.map(c => <button key={c.label} className="btn small" disabled={c.disabled} onClick={() => { setTalk(null); c.run(); }}>{c.label}</button>)}
              <button className="btn small dark" onClick={() => setTalk(null)}>닫기</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
