// The lobby as a small town (Mauville City from Emerald) with its buildings: walk around, go
// through doors and talk to people to reach every lobby feature. One canvas draws the ground,
// the characters (sorted by depth), then roofs and tree tops.
import { useEffect, useMemo, useRef, useState } from 'react';
import { sfx } from '../audio';
import { TrainerSprite } from '../components/Sprite';

export interface TalkChoice {
  label: string;
  run: () => void;
  disabled?: boolean;
}
export interface Talk {
  name: string;
  text: string;
  choices: TalkChoice[];
  portrait?: string; // trainer sprite shown next to the text box
  gfx?: string; // overworld sprite, used as the portrait when there is no trainer sprite
}

export type Dir = 'down' | 'up' | 'left' | 'right';
/** Something you can talk to, in map coordinates (without the map's padding). */
export interface Spot {
  id: string;
  kind: 'npc' | 'sign' | 'mon';
  x: number;
  y: number;
  gfx?: string; // overworld sprite id (npc) or icon url (mon)
  face?: Dir;
  wander?: number; // steps away from home it may wander
  label?: string; // name tag over the head
  talk: () => Talk;
}
/** Another player in the same room, seen walking around. */
export interface Visitor {
  id: string;
  name: string;
  map: string;
  x: number;
  y: number;
  dir: Dir;
  look: string;
}
export interface TownPos { map: string; x: number; y: number; dir: Dir }

interface MapData { w: number; h: number; pad: number; walk: string[]; warps: { x: number; y: number; to: string; id: number }[]; signs: { x: number; y: number }[] }
interface Actor { x: number; y: number; fx: number; fy: number; dir: Dir; step: number; t: number; moving: boolean; home: { x: number; y: number }; spot?: Spot; visitor?: Visitor; nextWander: number }

const TILE = 16;
const STEP_MS = 190;
const BASE = import.meta.env.BASE_URL + 'town/';
const DIRS: Record<Dir, [number, number]> = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] };
const FRAME: Record<Dir, number> = { down: 0, up: 1, left: 2, right: 2 };
const WALK: Record<Dir, [number, number]> = { down: [3, 4], up: [5, 6], left: [7, 8], right: [7, 8] };
/** pokeemerald map ids -> our map keys. */
const MAP_KEY: Record<string, string> = {
  MAP_MAUVILLE_CITY: 'mauville', MAP_MAUVILLE_CITY_POKEMON_CENTER_1F: 'center', MAP_MAUVILLE_CITY_MART: 'mart', MAP_MAUVILLE_CITY_GYM: 'gym',
  MAP_MAUVILLE_CITY_GAME_CORNER: 'corner', MAP_MAUVILLE_CITY_HOUSE1: 'house1', MAP_MAUVILLE_CITY_HOUSE2: 'house2', MAP_MAUVILLE_CITY_BIKE_SHOP: 'bikeshop',
};
const OUTSIDE = 'mauville';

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
const mapCache = new Map<string, Promise<MapData>>();
const loadMap = (key: string) => {
  let p = mapCache.get(key);
  if (!p) {
    p = fetch(BASE + key + '.json').then(r => r.json());
    mapCache.set(key, p);
    img(BASE + key + '_below.png');
    img(BASE + key + '_above.png');
  }
  return p;
};

/** Overworld sprite, enlarged, for people without a trainer portrait. */
function GfxPortrait({ gfx }: { gfx: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const im = img(BASE + 'chars/' + gfx + '.png');
    const draw = () => {
      const c = ref.current;
      if (!c || !im.naturalWidth) return;
      const g = c.getContext('2d')!;
      g.imageSmoothingEnabled = false;
      g.clearRect(0, 0, c.width, c.height);
      g.drawImage(im, 0, 0, 16, im.naturalHeight, 8, 0, 80, im.naturalHeight * 5);
    };
    if (im.complete) draw();
    else im.onload = draw;
  }, [gfx]);
  return <canvas ref={ref} width={96} height={160} style={{ width: 72, height: 120, imageRendering: 'pixelated' }} />;
}

export function Town({ world, player, follower, visitors = [], onMove, start }: {
  world: Record<string, Spot[]>;
  player: string;
  follower?: string;
  visitors?: Visitor[];
  onMove?: (p: TownPos) => void;
  start?: TownPos;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [mapKey, setMapKey] = useState(start?.map ?? OUTSIDE);
  const [map, setMap] = useState<MapData | null>(null);
  const [talk, setTalk] = useState<Talk | null>(null);
  const [fade, setFade] = useState(false);
  const talkRef = useRef<Talk | null>(null);
  talkRef.current = talk;
  const spots = world[mapKey] ?? [];

  const state = useMemo(() => ({
    me: null as Actor | null,
    pet: null as Actor | null,
    npcs: [] as Actor[],
    others: new Map<string, Actor>(),
    path: [] as { x: number; y: number }[],
    afterPath: null as null | (() => void),
    held: null as Dir | null,
    cam: { x: 0, y: 0 },
    zoom: 3,
    arrive: start ? { x: start.x, y: start.y, dir: start.dir } : null as null | { x: number; y: number; dir: Dir },
    busy: false,
  }), [start]);

  useEffect(() => {
    let live = true;
    setMap(null);
    loadMap(mapKey).then(m => { if (live) setMap(m); }, () => undefined);
    return () => { live = false; };
  }, [mapKey]);

  const mk = (x: number, y: number, dir: Dir = 'down', spot?: Spot): Actor => ({ x, y, fx: x, fy: y, dir, step: 0, t: 0, moving: false, home: { x, y }, spot, nextWander: performance.now() + 1500 + Math.random() * 3000 });

  const signAt = (x: number, y: number) => (map ? spots.find(s => s.kind === 'sign' && s.x + map.pad === x && s.y + map.pad === y) : undefined);
  const blocked = (x: number, y: number, self?: Actor): boolean => {
    if (!map) return true;
    if (y < 0 || x < 0 || y >= map.h || x >= map.w) return true;
    if (map.walk[y][x] !== '1' && !map.warps.some(w => w.x === x && w.y === y)) return true;
    if (map.signs.some(g => g.x === x && g.y === y) || signAt(x, y)) return true;
    if (state.npcs.some(a => a !== self && a.x === x && a.y === y)) return true;
    if (self && state.me && self !== state.me && self !== state.pet && state.me.x === x && state.me.y === y) return true;
    return false;
  };

  // Place everyone when a map is entered.
  useEffect(() => {
    if (!map) return;
    state.npcs = spots.filter(s => s.kind !== 'sign').map(s => mk(s.x + map.pad, s.y + map.pad, s.face ?? 'down', s));
    const a = state.arrive ?? { x: 16 + map.pad, y: 3 + map.pad, dir: 'down' as Dir };
    state.arrive = null;
    state.me = mk(a.x, a.y, a.dir);
    const back = DIRS[a.dir];
    state.pet = follower ? mk(a.x - back[0], a.y - back[1]) : null;
    if (state.pet && blocked(state.pet.x, state.pet.y, state.pet)) { state.pet.x = a.x; state.pet.y = a.y; state.pet.fx = a.x; state.pet.fy = a.y; }
    state.path = [];
    state.others.clear();
    onMove?.({ map: mapKey, x: a.x, y: a.y, dir: a.dir });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map]);
  // The spot list can change (new BP, run started...) without moving anyone.
  useEffect(() => {
    if (!map) return;
    for (const a of state.npcs) a.spot = spots.find(s => s.id === a.spot?.id) ?? a.spot;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [world]);
  // Other players glide toward their last reported tile.
  useEffect(() => {
    const seen = new Set<string>();
    for (const v of visitors) {
      if (v.map !== mapKey) continue;
      seen.add(v.id);
      const o = state.others.get(v.id);
      if (!o) state.others.set(v.id, { ...mk(v.x, v.y, v.dir), visitor: v });
      else {
        o.visitor = v;
        if (o.x !== v.x || o.y !== v.y) { o.x = v.x; o.y = v.y; o.moving = true; o.t = 0; o.step++; }
        o.dir = v.dir;
      }
    }
    for (const id of [...state.others.keys()]) if (!seen.has(id)) state.others.delete(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visitors, mapKey]);

  const route = (tx: number, ty: number, adjacent: boolean) => {
    const me = state.me!;
    const goal = (x: number, y: number) => (adjacent ? Math.abs(x - tx) + Math.abs(y - ty) === 1 : x === tx && y === ty);
    const start0 = `${me.x},${me.y}`;
    const prev = new Map<string, string | null>([[start0, null]]);
    const q = [[me.x, me.y]];
    while (q.length) {
      const [x, y] = q.shift()!;
      if (goal(x, y)) {
        const out: { x: number; y: number }[] = [];
        let k: string | null = `${x},${y}`;
        while (k && k !== start0) {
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

  const open = (spot: Spot, faceTo?: Actor) => {
    const me = state.me!;
    if (faceTo) {
      const dx = faceTo.x - me.x, dy = faceTo.y - me.y;
      me.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
      if (!faceTo.spot?.face || faceTo.spot.wander) faceTo.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'left' : 'right') : dy > 0 ? 'up' : 'down';
    }
    sfx('select');
    state.path = [];
    setTalk(spot.talk());
  };

  /** What is in front of the player (also across a shop counter, like the games). */
  const ahead = (): { spot: Spot; actor?: Actor } | null => {
    const me = state.me!;
    const [dx, dy] = DIRS[me.dir];
    for (const k of [1, 2]) {
      const x = me.x + dx * k, y = me.y + dy * k;
      const a = state.npcs.find(n => n.x === x && n.y === y);
      if (a?.spot) return { spot: a.spot, actor: a };
      const s = signAt(x, y);
      if (s) return { spot: s };
      if (k === 1 && map && map.walk[y]?.[x] === '1') break; // open floor: no reaching over it
    }
    return null;
  };
  const interact = () => {
    if (!state.me || state.me.moving || talkRef.current || state.busy) return;
    const a = ahead();
    if (a) open(a.spot, a.actor);
  };

  /** Doors: fade out, load the other map, come out at the matching warp. */
  const takeWarp = (w: MapData['warps'][number]) => {
    const dest = MAP_KEY[w.to];
    if (!dest) { setTalk({ name: '', text: '위층은 아직 공사 중이다.', choices: [] }); return; }
    state.busy = true;
    state.path = [];
    state.held = null;
    sfx('confirm');
    setFade(true);
    loadMap(dest).then(m => {
      const t = m.warps[w.id] ?? m.warps[0];
      // Outside: step out below the door. Inside: one step in from the mat.
      state.arrive = dest === OUTSIDE ? { x: t.x, y: t.y + 1, dir: 'down' } : { x: t.x, y: t.y - 1, dir: 'up' };
      setTimeout(() => {
        setMapKey(dest);
        setTimeout(() => { setFade(false); state.busy = false; }, 160);
      }, 260);
    });
  };

  useEffect(() => {
    const keys: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' };
    const down = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t?.tagName === 'INPUT' || t?.tagName === 'TEXTAREA' || t?.tagName === 'SELECT') return;
      if (talkRef.current) { if (e.key === 'Escape') setTalk(null); return; }
      const d = keys[e.key];
      if (d) { e.preventDefault(); state.held = d; state.path = []; }
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'z') { e.preventDefault(); interact(); }
    };
    const up = (e: KeyboardEvent) => { if (keys[e.key] === state.held) state.held = null; };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  });

  const onTap = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!map || !state.me || talk || state.busy) return;
    const r = e.currentTarget.getBoundingClientRect();
    const z = state.zoom;
    const tx = Math.floor(((e.clientX - r.left) / z + state.cam.x) / TILE);
    const ty = Math.floor(((e.clientY - r.top) / z + state.cam.y) / TILE);
    const me = state.me;
    const npc = state.npcs.find(n => n.x === tx && (n.y === ty || n.y === ty + 1));
    const sign = signAt(tx, ty);
    const spot = npc?.spot ?? sign;
    if (spot) {
      const tgt = npc ?? { x: tx, y: ty };
      if (Math.abs(me.x - tgt.x) + Math.abs(me.y - tgt.y) === 1) return open(spot, npc);
      // Across a counter: stand two tiles below in a straight line.
      const path = route(tgt.x, tgt.y, true) ?? route(tgt.x, tgt.y + 2, false);
      if (path) {
        state.path = path;
        state.afterPath = () => {
          const a = state.me!;
          a.dir = tgt.x > a.x ? 'right' : tgt.x < a.x ? 'left' : tgt.y > a.y ? 'down' : 'up';
          open(spot, npc);
        };
      }
      return;
    }
    const path = route(tx, ty, false);
    if (path) { state.path = path; state.afterPath = null; }
  };

  useEffect(() => {
    if (!map) return;
    const below = img(BASE + mapKey + '_below.png');
    const above = img(BASE + mapKey + '_above.png');
    const tower = img(BASE + 'tower.png');
    let raf = 0;
    let last = performance.now();
    const tryStep = (a: Actor, d: Dir) => {
      a.dir = d;
      const [dx, dy] = DIRS[d];
      if (blocked(a.x + dx, a.y + dy, a)) return false;
      if (a === state.me && state.pet) {
        const pet = state.pet;
        pet.dir = pet.x < a.x ? 'right' : pet.x > a.x ? 'left' : pet.y < a.y ? 'down' : 'up';
        pet.x = a.x; pet.y = a.y; pet.moving = true; pet.t = 0; pet.step++;
      }
      a.x += dx; a.y += dy; a.moving = true; a.t = 0; a.step++;
      if (a === state.me) onMove?.({ map: mapKey, x: a.x, y: a.y, dir: d });
      return true;
    };
    // Glide from wherever the actor is drawn now toward its tile (works for followers and remote players).
    const advance = (a: Actor, dt: number) => {
      if (!a.moving) return;
      const left = Math.max(1, STEP_MS - a.t);
      a.t += dt;
      const k = Math.min(1, dt / left);
      a.fx += (a.x - a.fx) * k;
      a.fy += (a.y - a.fy) * k;
      if (a.t >= STEP_MS) { a.moving = false; a.fx = a.x; a.fy = a.y; }
    };
    const frame = (now: number) => {
      const dt = Math.min(64, now - last);
      last = now;
      const me = state.me;
      if (!me) { raf = requestAnimationFrame(frame); return; }
      if (!me.moving && !talkRef.current && !state.busy) {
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
      const wasMoving = me.moving;
      advance(me, dt);
      if (wasMoving && !me.moving && !state.busy) {
        const w = map.warps.find(x => x.x === me.x && x.y === me.y);
        if (w) takeWarp(w);
      }
      if (state.pet) advance(state.pet, dt);
      for (const o of state.others.values()) advance(o, dt);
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
      draw(below, above, tower);
      raf = requestAnimationFrame(frame);
    };
    const tag = (g: CanvasRenderingContext2D, text: string, x: number, y: number, color: string) => {
      const w = g.measureText(text).width + 6;
      g.fillStyle = 'rgba(16,20,31,.8)';
      g.fillRect(x - w / 2, y - 6, w, 9);
      g.fillStyle = color;
      g.fillText(text, x, y + 1);
    };
    const draw = (below: HTMLImageElement, above: HTMLImageElement, tower: HTMLImageElement) => {
      const c = canvas.current;
      const me = state.me;
      if (!c || !me) return;
      const dpr = window.devicePixelRatio || 1;
      const cw = c.clientWidth, ch = c.clientHeight;
      if (c.width !== Math.round(cw * dpr) || c.height !== Math.round(ch * dpr)) { c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr); }
      const g = c.getContext('2d')!;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = '#000';
      g.fillRect(0, 0, c.width, c.height);
      g.imageSmoothingEnabled = false;
      const z = Math.max(2, Math.min(4, Math.floor(cw / (TILE * 14)) || 2));
      state.zoom = z;
      const viewW = cw / z, viewH = ch / z;
      const mw = map.w * TILE, mh = map.h * TILE;
      // Small rooms sit in the middle of the screen; big maps follow the player.
      state.cam.x = mw <= viewW ? (mw - viewW) / 2 : Math.max(0, Math.min(mw - viewW, me.fx * TILE + 8 - viewW / 2));
      state.cam.y = mh <= viewH ? (mh - viewH) / 2 : Math.max(0, Math.min(mh - viewH, me.fy * TILE + 8 - viewH / 2));
      g.setTransform(dpr * z, 0, 0, dpr * z, Math.round(-state.cam.x * z * dpr), Math.round(-state.cam.y * z * dpr));
      if (below.complete) g.drawImage(below, 0, 0);
      type D = { a: Actor; sprite?: string; icon?: string };
      const all: D[] = [
        ...state.npcs.map(a => (a.spot!.kind === 'mon' ? { a, icon: a.spot!.gfx } : { a, sprite: a.spot!.gfx })),
        ...[...state.others.values()].map(a => ({ a, sprite: a.visitor!.look })),
        { a: me, sprite: player },
        ...(state.pet && follower ? [{ a: state.pet, icon: follower }] : []),
      ];
      all.sort((p, q) => p.a.fy - q.a.fy);
      for (const { a, sprite, icon } of all) {
        const x = Math.round(a.fx * TILE), y = Math.round(a.fy * TILE);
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
          const bob = a.moving ? a.step % 2 : Math.floor(performance.now() / 400) % 2;
          const k = im.naturalWidth > 80 ? 0.36 : 0.5;
          const w = im.naturalWidth * k, h = im.naturalHeight * k;
          g.save();
          if (a.dir === 'right') { g.translate(x * 2 + 16, 0); g.scale(-1, 1); }
          g.drawImage(im, x + 8 - w / 2, y + 18 - h - bob, w, h);
          g.restore();
        }
      }
      if (above.complete) g.drawImage(above, 0, 0);
      // Over the tree tops: nobody walks up there.
      if (mapKey === OUTSIDE && tower.complete && tower.naturalWidth) {
        // The tower stands where the north road ends.
        const h = map.pad * TILE, w = tower.naturalWidth * (h / tower.naturalHeight);
        g.drawImage(tower, (16 + map.pad) * TILE + 8 - w / 2, 0, w, h);
      }
      g.font = '6px Galmuri11, sans-serif';
      g.textAlign = 'center';
      for (const a of state.npcs) if (a.spot?.label) tag(g, a.spot.label, Math.round(a.fx * TILE) + 8, Math.round(a.fy * TILE) - 18, '#ffe08a');
      for (const a of state.others.values()) tag(g, a.visitor!.name, Math.round(a.fx * TILE) + 8, Math.round(a.fy * TILE) - 18, '#9fffb0');
      for (const s of spots) if (s.kind === 'sign' && s.label) tag(g, s.label, (s.x + map.pad) * TILE + 8, (s.y + map.pad) * TILE - 2, '#9fd4ff');
      if (mapKey === OUTSIDE) {
        const h = new Date().getHours();
        const tint = h >= 20 || h < 5 ? 'rgba(20,30,90,.32)' : h >= 18 ? 'rgba(255,120,40,.12)' : h < 7 ? 'rgba(120,120,200,.15)' : '';
        if (tint) { g.fillStyle = tint; g.fillRect(state.cam.x, state.cam.y, viewW, viewH); }
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  });

  const press = (d: Dir | null) => () => { state.held = d; if (d) state.path = []; };
  return (
    <div className="town">
      <canvas ref={canvas} className="town-canvas" onPointerDown={onTap} />
      <div className={'town-fade' + (fade ? ' on' : '')} />
      {!map && <div className="town-loading">불러오는 중...</div>}
      <div className="town-pad" aria-label="이동">
        {(['up', 'left', 'right', 'down'] as Dir[]).map(d => (
          <button key={d} className={'pad-' + d} onPointerDown={press(d)} onPointerUp={press(null)} onPointerLeave={press(null)} aria-label={d}>{{ up: '▲', down: '▼', left: '◀', right: '▶' }[d]}</button>
        ))}
      </div>
      <button className="town-a" onClick={interact} aria-label="말 걸기">A</button>
      {talk && (
        <div className="town-talk" role="dialog">
          <div className="town-talk-box">
            <div className="town-talk-body">
              <b className="town-talk-name">{talk.name}</b>
              <p>{talk.text}</p>
              <div className="town-talk-choices">
                {talk.choices.map(c => <button key={c.label} className="btn small" disabled={c.disabled} onClick={() => { setTalk(null); c.run(); }}>{c.label}</button>)}
                <button className="btn small dark" onClick={() => setTalk(null)}>닫기</button>
              </div>
            </div>
            {(talk.portrait || talk.gfx) && (
              <div className="town-portrait">
                <div className="town-portrait-frame">{talk.portrait ? <TrainerSprite sprite={talk.portrait} size={124} still /> : <GfxPortrait gfx={talk.gfx!} />}</div>
                <span>{talk.name}</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
