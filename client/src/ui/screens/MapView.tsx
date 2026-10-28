import { Kbd } from '../components/Kbd';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Run, NodeType, MapStroke, StageMap } from '../../game/types';
import { reachable, COLS, FLOORS, NODE_LABEL } from '../../game/map';
import { routeNodes, routeStats, reachableFrom, bossOf, type RouteKind, type RouteStats } from '../../game/route';
import { shortcutTargets } from '../../game/augments/run';
import { BIOMES, BIOME_POOLS } from '../../game/biomes';
import type { MapNode } from '../../game/types';
import { species as speciesOf, koSpecies } from '../../game/dex';
import { PR } from '../assets';
import { TrainerSprite, Sprite } from '../components/Sprite';
import { TypeBadge } from '../components/bits';
import { sfx } from '../audio';

const ICON: Record<NodeType, { img: string; bg: string }> = {
  battle: { img: `${PR}/pokeball/pb.png`, bg: '#8f2a24' },
  elite: { img: `${PR}/pokeball/ub.png`, bg: '#5a2386' },
  event: { img: `${PR}/items/mystery_egg.png`, bg: '#24599a' },
  shop: { img: `${PR}/items/amulet_coin.png`, bg: '#9a6614' },
  center: { img: `${PR}/items/max_potion.png`, bg: '#b8467a' },
  trade: { img: `${PR}/items/linking_cord.png`, bg: '#157a6b' },
  boss: { img: `${PR}/pokeball/mb.png`, bg: '#111' },
};
const ROW_H = 64;
const GUTTER = 44; // left column for floor numbers

function NodeIcon({ type, size }: { type: NodeType; size: number }) {
  return <img src={ICON[type].img} alt="" className="px" style={{ width: size, height: size, objectFit: 'contain', pointerEvents: 'none' }} />;
}

export interface BossPreview {
  name: string;
  type: string;
  team: string[]; // species shown as silhouettes
}
const PEN = ['#f0c04c', '#ff5d5d', '#5ab0ff', '#7be07b', '#ffffff'];

export function MapView({ run, onPick, disabled, bossSprite, boss, strokes, onStrokes }: {
  run: Run; onPick: (id: string) => void; disabled?: boolean; bossSprite?: string;
  boss?: BossPreview; strokes?: MapStroke[]; onStrokes?: (s: MapStroke[]) => void;
}) {
  const next = new Set([...reachable(run.map, run.pos), ...shortcutTargets(run)]);
  const starts = [...next];
  const startKey = starts.join(',');
  // Route preview (경로 미리 보기): every path from where you stand to the node under the pointer, the node held
  // down (touch), the focused node (keyboard) or the tapped one, with what lies along the way.
  const [hover, setHover] = useState<string | null>(null);
  const [pin, setPin] = useState<string | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const reach = useMemo(() => reachableFrom(run.map, starts), [run.map, startKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const [showBoss, setShowBoss] = useState(false);
  // Tap a node once to see what is there, tap again (or the button) to go.
  const [sel, setSel] = useState<string | null>(null);
  const info = sel;
  // The node preview floats over the map (it used to sit above it and push the map down, so the node under the mouse
  // changed): over the half of the visible map away from the chosen node.
  const [previewAt, setPreviewAt] = useState<'top' | 'bottom'>('bottom');
  const placePreview = (id: string | null) => {
    const el = id ? btns.current.get(id) : null, fr = scroller.current;
    if (!el || !fr) return;
    const r = el.getBoundingClientRect(), f = fr.getBoundingClientRect();
    setPreviewAt(r.top + r.height / 2 - f.top < f.height / 2 ? 'bottom' : 'top');
  };
  const target = [pin, hover, focus, sel].find(id => id && reach.has(id)) ?? null;
  const ahead = useMemo(() => {
    if (!target) return new Set<string>();
    const out = routeNodes(run.map, starts, target);
    if (out.size && run.pos) out.add(run.pos);
    return out;
  }, [target, run.map, run.pos, startKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const btns = useRef(new Map<string, HTMLButtonElement>());
  const press = useRef<{ id: string; timer: number; long: boolean } | null>(null);
  const endPress = () => { if (press.current) window.clearTimeout(press.current.timer); };
  const [pen, setPen] = useState<string | null>(null); // drawing colour, null = not drawing
  const scroller = useRef<HTMLDivElement>(null);
  const curRow = run.pos ? run.map.nodes[run.pos].row : -1;
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const y = (FLOORS - 1 - (curRow + 1)) * ROW_H - el.clientHeight / 2 + ROW_H;
    el.scrollTo({ top: Math.max(0, y) });
  }, [curRow]);

  const x = (col: number) => `calc(${GUTTER}px + (100% - ${GUTTER + 8}px) * ${(col + 0.5) / COLS})`;
  const xPct = (col: number) => (col + 0.5) / COLS;
  const y = (row: number) => (FLOORS - 1 - row) * ROW_H + ROW_H / 2;
  const visited = new Set(run.visited);
  // Keyboard: arrows walk the focus over the nodes you can reach (up = a higher floor), so the preview follows.
  const arrow = (e: React.KeyboardEvent, n: MapNode) => {
    const dirs: Record<string, 'up' | 'down' | 'left' | 'right'> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
    const dir = dirs[e.key];
    if (!dir) return;
    e.preventDefault();
    const pool = [...reach].map(id => run.map.nodes[id]);
    let cands: MapNode[];
    if (dir === 'left' || dir === 'right') cands = pool.filter(m => m.row === n.row && (dir === 'left' ? m.col < n.col : m.col > n.col));
    else {
      const rows = pool.map(m => m.row).filter(r => (dir === 'up' ? r > n.row : r < n.row));
      const row = rows.length ? (dir === 'up' ? Math.min(...rows) : Math.max(...rows)) : -1;
      cands = pool.filter(m => m.row === row);
    }
    // Nearest column; going up, a node this one leads to wins a tie.
    const best = cands.sort((a, b) => Math.abs(a.col - n.col) - Math.abs(b.col - n.col) || +n.next.includes(b.id) - +n.next.includes(a.id))[0];
    const el = best && btns.current.get(best.id);
    if (el) { el.focus(); el.scrollIntoView({ block: 'nearest' }); }
  };
  const boss1 = bossOf(run.map);
  // The route card hangs above the target (the way there is below it, so it stays in sight); near the top, below it.
  const tn = target ? run.map.nodes[target] : null;
  const cardStyle: React.CSSProperties | undefined = tn ? {
    left: `clamp(8px, calc(${x(tn.col)} - min(170px, 50% - 8px)), calc(100% - min(340px, 100% - 16px) - 8px))`,
    ...(tn.row >= FLOORS - 3 ? { top: y(tn.row) + (tn.type === 'boss' ? 30 : 20) + 8 } : { top: y(tn.row) - 20 - 8, transform: 'translateY(-100%)' }),
  } : undefined;

  return (
    <div className="col" style={{ gap: 6 }}>
    {onStrokes && (
      <div className="row map-tools" role="toolbar" aria-label="지도 그리기">
        <button className={'btn small' + (pen ? ' primary' : '')} onClick={() => setPen(p => (p ? null : PEN[0]))}>{pen ? '그리기 끝' : '✏️ 지도에 그리기'}</button>
        {pen && PEN.map(c => <button key={c} className="pen" aria-label="펜 색" style={{ background: c, outline: pen === c ? '2px solid #fff' : 'none' }} onClick={() => setPen(c)} />)}
        {pen && <button className="btn small" disabled={!strokes?.length} onClick={() => onStrokes((strokes ?? []).slice(0, -1))}>되돌리기</button>}
        {pen && <button className="btn small dark" disabled={!strokes?.length} onClick={() => onStrokes([])}>모두 지우기</button>}
      </div>
    )}
    {showBoss && boss && (
      <div className="box col" style={{ gap: 6 }}>
        <div className="spread"><b>보스: {boss.name}</b><button className="btn small" onClick={() => setShowBoss(false)}><Kbd k="Esc" />닫기</button></div>
        <div className="row"><span style={{ fontSize: 12 }}>주력 타입</span><TypeBadge type={boss.type} /></div>
        <div className="row">{boss.team.map((sp, i) => <span key={i} className="silhouette" data-tip="???"><Sprite species={sp} size={48} /></span>)}</div>
        <span className="muted" style={{ fontSize: 11 }}>{boss.team.length}마리를 데리고 나와요. 실루엣은 데리고 나올 포켓몬이에요.</span>
      </div>
    )}
    <div className="map-wrap">
    {info && run.map.nodes[info] && <NodePreview node={run.map.nodes[info]} stage={run.stage} at={previewAt} canGo={next.has(info) && !disabled} selected={sel === info} onGo={() => { sfx('confirm'); setSel(null); onPick(info); }} onClose={() => setSel(null)} />}
    <div ref={scroller} className="frame" style={{ height: 'min(68vh, 760px)', overflowY: 'auto', position: 'relative', padding: 0 }} onScroll={() => { if (sel) placePreview(sel); }} onClick={e => { if (e.target === e.currentTarget || !(e.target as HTMLElement).closest('.map-node')) { setPin(null); setSel(null); } }}>
      <div style={{ position: 'relative', height: FLOORS * ROW_H, minWidth: 300 }}>
        {Array.from({ length: FLOORS }, (_, r) => (
          <div key={r} className="num" style={{ position: 'absolute', left: 0, width: GUTTER - 6, textAlign: 'right', top: y(r) - 9, fontSize: 11, color: curRow === r ? 'var(--gold)' : 'var(--muted)' }}>{r + 1}층</div>
        ))}
        <div style={{ position: 'absolute', left: GUTTER, right: 8, top: 0, bottom: 0 }}>
          <svg width="100%" height={FLOORS * ROW_H} style={{ position: 'absolute', inset: 0 }}>
            {Object.values(run.map.nodes).flatMap(n =>
              n.next.map(t => {
                const m = run.map.nodes[t];
                const walked = visited.has(n.id) && visited.has(t);
                const lit = ahead.has(n.id) && ahead.has(t);
                return <line key={n.id + t} x1={xPct(n.col) * 100 + '%'} y1={y(n.row)} x2={xPct(m.col) * 100 + '%'} y2={y(m.row)} stroke={walked ? '#f0c04c' : lit ? '#9fd4ff' : '#3c4868'} strokeWidth={walked || lit ? 4 : 2} strokeDasharray={walked || lit ? '' : '4 5'} opacity={target && ahead.size && !lit && !walked ? 0.4 : 1} />;
              }),
            )}
          </svg>
        </div>
        {Object.values(run.map.nodes).map(n => {
          const can = next.has(n.id) && !disabled;
          const here = n.id === run.pos;
          const inReach = reach.has(n.id);
          const size = n.type === 'boss' ? 60 : 40;
          const label = n.mid ? '중간 보스' : NODE_LABEL[n.type];
          return (
            <button
              key={n.id}
              ref={el => { if (el) btns.current.set(n.id, el); else btns.current.delete(n.id); }}
              aria-label={`${n.row + 1}층 ${label}${can ? '' : inReach ? ' (경로 미리 보기)' : ''}`}
              data-tip={inReach ? undefined : `${n.row + 1}층 · ${label} · ${BIOMES[n.biome]?.name ?? ''}`}
              disabled={!can && !inReach && n.type !== 'boss'}
              aria-disabled={!can || undefined}
              tabIndex={can ? 0 : -1}
              onPointerEnter={e => { if (e.pointerType === 'mouse') setHover(n.id); }}
              onPointerLeave={e => { if (e.pointerType === 'mouse') setHover(h => (h === n.id ? null : h)); endPress(); }}
              onPointerDown={e => {
                if (e.pointerType === 'mouse' || !inReach) return;
                // Touch: hold a node to see the way there without moving.
                endPress();
                const p = { id: n.id, long: false, timer: 0 };
                p.timer = window.setTimeout(() => { p.long = true; setPin(n.id); navigator.vibrate?.(10); }, 380);
                press.current = p;
              }}
              onPointerUp={endPress}
              onPointerCancel={endPress}
              onContextMenu={e => { if (inReach && (e.nativeEvent as PointerEvent).pointerType !== 'mouse') e.preventDefault(); }} // a long press is the preview, not the menu
              onFocus={() => setFocus(n.id)}
              onBlur={() => setFocus(f => (f === n.id ? null : f))}
              onKeyDown={e => arrow(e, n)}
              onClick={() => {
                if (press.current?.id === n.id && press.current.long) { press.current = null; return; } // that was a long press
                if (pin && pin !== n.id) setPin(null);
                if (!can) { if (n.type === 'boss' && boss) { sfx('select'); setShowBoss(v => !v); } return; }
                if (sel !== n.id) { sfx('select'); setSel(n.id); placePreview(n.id); return; }
                sfx('confirm');
                setSel(null);
                setPin(null);
                onPick(n.id);
              }}
              className={'map-node' + (can ? ' can' : '') + (target && ahead.has(n.id) && !here ? ' on-route' : '') + (n.id === target ? ' route-target' : '')}
              style={{
                left: `calc(${x(n.col)} - ${size / 2}px)`, top: y(n.row) - size / 2, width: size, height: size,
                background: ICON[n.type].bg,
                border: here ? '3px solid #f0c04c' : can ? '3px solid #fff' : n.mid ? '3px solid #ff5d5d' : '2px solid #0b0f18',
                opacity: can || here || visited.has(n.id) || ahead.has(n.id) || n.type === 'boss' ? 1 : target && ahead.size ? 0.45 : 0.6,
                cursor: can || (n.type === 'boss' && boss) ? 'pointer' : inReach ? 'help' : 'default',
              }}
            >
              {n.type === 'boss' && bossSprite ? <TrainerSprite sprite={bossSprite} size={50} still /> : <NodeIcon type={n.type} size={n.type === 'boss' ? 36 : 26} />}
            </button>
          );
        })}
        {onStrokes && <DrawLayer strokes={strokes ?? []} pen={pen} onStrokes={onStrokes} />}
        {target && boss1 && <RouteCard map={run.map} starts={starts} target={target} boss={boss1} style={cardStyle} floorNow={curRow + 1} />}
      </div>
    </div>
    </div>
    </div>
  );
}

const ROUTE_LABEL: Record<RouteKind, string> = {
  battle: '전투', elite: '엘리트', mid: '중간 보스', event: '이벤트', shop: '상점', center: '센터', trade: '교환', boss: '보스',
};
const ROUTE_ORDER: RouteKind[] = ['battle', 'elite', 'mid', 'event', 'shop', 'center', 'trade'];

function RouteCounts({ r }: { r: RouteStats }) {
  const shown = ROUTE_ORDER.filter(k => r.max[k] > 0);
  if (!shown.length) return <span className="muted">없음</span>;
  return (
    <>
      {shown.map(k => (
        <span key={k} className={'route-count' + (k === 'mid' ? ' mid' : '')}>
          <span className="route-dot" style={{ background: ICON[k === 'mid' ? 'elite' : k].bg }}><NodeIcon type={k === 'mid' ? 'elite' : k} size={12} /></span>
          {ROUTE_LABEL[k]} <b className="num">{r.min[k] === r.max[k] ? r.min[k] : `${r.min[k]}~${r.max[k]}`}</b>
        </span>
      ))}
    </>
  );
}

/** What lies on the way to the previewed node, and from there to the stage boss. */
function RouteCard({ map, starts, target, boss, style, floorNow }: { map: StageMap; starts: string[]; target: string; boss: string; style?: React.CSSProperties; floorNow: number }) {
  const t = map.nodes[target];
  const there = useMemo(() => routeStats(map, starts, target), [map, starts.join(','), target]); // eslint-disable-line react-hooks/exhaustive-deps
  const after = useMemo(() => (target === boss ? null : routeStats(map, t.next, boss)), [map, target, boss]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!there) return null;
  const label = t.mid ? '중간 보스' : t.type === 'battle' ? (t.trainer ? '트레이너 전투' : '야생 포켓몬') : NODE_LABEL[t.type];
  const up = t.row + 1 - floorNow;
  return (
    <div className="route-card" style={style} role="status" aria-live="polite">
      <div className="route-head">
        <b>{t.row + 1}층 {label} · {BIOMES[t.biome]?.name ?? ''}</b>
        <span className="muted">{up > 0 ? `${up}층 위` : ''}{there.paths > 1 ? ` · 길 ${there.paths}갈래` : up > 1 ? ' · 외길' : ''}</span>
      </div>
      {up > 1 && <div className="route-line"><span className="route-tag">가는 길</span><RouteCounts r={there} /></div>}
      {after && <div className="route-line"><span className="route-tag">보스까지</span><RouteCounts r={after} /></div>}
      {target === boss && <div className="route-line muted">이 스테이지의 보스예요.</div>}
    </div>
  );
}

const NODE_DESC: Record<NodeType, string> = {
  battle: '',
  elite: '엘리트 트레이너나 악의 조직이 기다린다. 강하지만 상금과 좋은 도구를 준다.',
  event: '무슨 일이 일어날지 모르는 이벤트.',
  shop: '프렌들리숍. 도구를 사고팔 수 있다.',
  center: '포켓몬센터. 파티를 모두 회복할 수 있다.',
  trade: '미라클교환. 포켓몬 한 마리를 무작위 포켓몬과 바꾼다.',
  boss: '스테이지 보스.',
};

/** Habitat Pokemon that can show up in a biome (base forms, most common first). */
function biomeSample(biome: string): string[] {
  const pools = BIOME_POOLS[biome] ?? {};
  const out: string[] = [];
  for (const tier of ['COMMON', 'UNCOMMON', 'RARE']) {
    for (const id of pools[tier] ?? []) {
      const s = speciesOf(id);
      if (!s.exists || s.isNonstandard || s.prevo || out.includes(id)) continue;
      out.push(id);
    }
  }
  return out.slice(0, 10);
}

function NodePreview({ node, stage, at, canGo, selected, onGo, onClose }: { node: MapNode; stage: number; at: 'top' | 'bottom'; canGo: boolean; selected: boolean; onGo: () => void; onClose: () => void }) {
  const fight = (node.type === 'battle' || node.type === 'elite') && !node.mid;
  const what = node.mid ? '중간 보스' : node.type === 'battle' ? (node.trainer ? '트레이너 전투' : '야생 포켓몬') : NODE_LABEL[node.type];
  const sample = fight ? biomeSample(node.biome) : [];
  return (
    <div className={'box col map-preview at-' + at} style={{ gap: 6 }}>
      <div className="spread">
        <b>{node.row + 1}층 · {what} · {BIOMES[node.biome]?.name ?? ''}</b>
        <span className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
          {canGo && <button className="btn small primary" onClick={onGo}>{selected ? '여기로 이동' : '이동'}</button>}
          <button className="btn small dark" aria-label="닫기" onClick={onClose}>✕</button>
        </span>
      </div>
      {(node.mid || NODE_DESC[node.type]) && <span style={{ fontSize: 12 }}>{node.mid ? '이 층은 어느 길로 가도 악의 조직 간부와 싸운다. 엘리트보다 강하고 상금이 많다.' : NODE_DESC[node.type]}</span>}
      {sample.length > 0 && (
        <>
          <span className="muted" style={{ fontSize: 11 }}>{node.type === 'battle' && !node.trainer ? '이 지역에서 나올 수 있는 포켓몬' : '이 지역 트레이너가 자주 쓰는 포켓몬'} (스테이지 {stage} 기준, 진화형으로 나올 수 있어요)</span>
          <div className="row" style={{ gap: 2 }}>{sample.map(id => <span key={id} className="tip" data-tip={koSpecies(id)}><Sprite species={id} size={40} /></span>)}</div>
        </>
      )}
      {canGo && !selected && <span className="muted" style={{ fontSize: 11 }}>한 번 더 누르면 이동해요.</span>}
    </div>
  );
}

/** Free drawing over the map (Slay the Spire 2 style); points are stored as fractions of the map size. */
function DrawLayer({ strokes, pen, onStrokes }: { strokes: MapStroke[]; pen: string | null; onStrokes: (s: MapStroke[]) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const live = useRef<MapStroke | null>(null);
  const draw = () => {
    const c = ref.current;
    if (!c) return;
    c.width = c.clientWidth;
    c.height = c.clientHeight;
    const g = c.getContext('2d')!;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const s of [...strokes, ...(live.current ? [live.current] : [])]) {
      g.strokeStyle = s.c;
      g.lineWidth = 4;
      g.beginPath();
      s.p.forEach(([x, y], i) => (i ? g.lineTo(x * c.width, y * c.height) : g.moveTo(x * c.width, y * c.height)));
      g.stroke();
    }
  };
  useEffect(draw);
  const point = (e: React.PointerEvent): [number, number] => {
    const r = ref.current!.getBoundingClientRect();
    return [+((e.clientX - r.left) / r.width).toFixed(4), +((e.clientY - r.top) / r.height).toFixed(4)];
  };
  return (
    <canvas
      ref={ref}
      className="map-draw"
      style={{ pointerEvents: pen ? 'auto' : 'none', touchAction: pen ? 'none' : 'auto' }}
      onPointerDown={e => { if (!pen) return; (e.target as Element).setPointerCapture(e.pointerId); live.current = { c: pen, p: [point(e)] }; draw(); }}
      onPointerMove={e => { if (!live.current) return; live.current.p.push(point(e)); draw(); }}
      onPointerUp={() => { if (live.current && live.current.p.length > 1) onStrokes([...strokes, live.current]); live.current = null; draw(); }}
    />
  );
}

export function MapLegend() {
  return (
    <div className="row" style={{ fontSize: 11 }}>
      {(Object.keys(ICON) as NodeType[]).map(t => (
        <span key={t} className="row" style={{ gap: 4 }}>
          <span style={{ width: 20, height: 20, borderRadius: '50%', background: ICON[t].bg, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><NodeIcon type={t} size={14} /></span>
          {NODE_LABEL[t]}
        </span>
      ))}
    </div>
  );
}
