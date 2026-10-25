import { Kbd } from '../components/Kbd';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Run, NodeType, MapStroke } from '../../game/types';
import { reachable, COLS, FLOORS, NODE_LABEL } from '../../game/map';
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
  // Path preview: every route from where you stand to the node under the pointer.
  const [hover, setHover] = useState<string | null>(null);
  const ahead = useMemo(() => {
    const out = new Set<string>();
    if (!hover) return out;
    const nodes = run.map.nodes;
    // Nodes reachable from the current position (or any first-floor node before the climb starts).
    const from = run.pos ? [run.pos] : Object.values(nodes).filter(n => n.row === 0).map(n => n.id);
    const reach = new Set<string>();
    const stack = [...from];
    while (stack.length) {
      const id = stack.pop()!;
      if (reach.has(id)) continue;
      reach.add(id);
      stack.push(...nodes[id].next);
    }
    if (!reach.has(hover)) return out;
    // Walk back from the target through parents that are reachable.
    const parents: Record<string, string[]> = {};
    for (const n of Object.values(nodes)) for (const t of n.next) (parents[t] ??= []).push(n.id);
    const back = [hover];
    while (back.length) {
      const id = back.pop()!;
      if (out.has(id)) continue;
      out.add(id);
      for (const p of parents[id] ?? []) if (reach.has(p)) back.push(p);
    }
    return out;
  }, [hover, run.map, run.pos]);
  const [showBoss, setShowBoss] = useState(false);
  // Tap a node once to see what is there, tap again (or the button) to go.
  const [sel, setSel] = useState<string | null>(null);
  const info = sel;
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
    {info && run.map.nodes[info] && <NodePreview node={run.map.nodes[info]} stage={run.stage} canGo={next.has(info) && !disabled} selected={sel === info} onGo={() => { sfx('confirm'); setSel(null); onPick(info); }} />}
    <div ref={scroller} className="frame" style={{ height: 'min(68vh, 760px)', overflowY: 'auto', position: 'relative', padding: 0 }}>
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
                return <line key={n.id + t} x1={xPct(n.col) * 100 + '%'} y1={y(n.row)} x2={xPct(m.col) * 100 + '%'} y2={y(m.row)} stroke={walked ? '#f0c04c' : lit ? '#9fd4ff' : '#3c4868'} strokeWidth={walked || lit ? 4 : 2} strokeDasharray={walked || lit ? '' : '4 5'} opacity={hover && !lit && !walked ? 0.4 : 1} />;
              }),
            )}
          </svg>
        </div>
        {Object.values(run.map.nodes).map(n => {
          const can = next.has(n.id) && !disabled;
          const here = n.id === run.pos;
          const size = n.type === 'boss' ? 60 : 40;
          return (
            <button
              key={n.id}
              aria-label={`${n.row + 1}층 ${NODE_LABEL[n.type]}`}
              data-tip={`${n.row + 1}층 · ${n.mid ? '중간 보스' : NODE_LABEL[n.type]} · ${BIOMES[n.biome]?.name ?? ''}`}
              disabled={!can && n.type !== 'boss'}
              onPointerEnter={() => setHover(n.id)}
              onPointerLeave={() => setHover(h => (h === n.id ? null : h))}
              onPointerDown={() => setHover(n.id)}
              onClick={() => {
                if (!can) { if (n.type === 'boss' && boss) { sfx('select'); setShowBoss(v => !v); } return; }
                if (sel !== n.id) { sfx('select'); setSel(n.id); return; }
                sfx('confirm');
                setSel(null);
                onPick(n.id);
              }}
              className={can ? 'map-node can' : 'map-node'}
              style={{
                left: `calc(${x(n.col)} - ${size / 2}px)`, top: y(n.row) - size / 2, width: size, height: size,
                background: ICON[n.type].bg,
                border: here ? '3px solid #f0c04c' : can ? '3px solid #fff' : n.mid ? '3px solid #ff5d5d' : '2px solid #0b0f18',
                opacity: can || here || visited.has(n.id) || ahead.has(n.id) || n.type === 'boss' ? 1 : 0.6,
                cursor: can || (n.type === 'boss' && boss) ? 'pointer' : 'default',
              }}
            >
              {n.type === 'boss' && bossSprite ? <TrainerSprite sprite={bossSprite} size={50} still /> : <NodeIcon type={n.type} size={n.type === 'boss' ? 36 : 26} />}
            </button>
          );
        })}
        {onStrokes && <DrawLayer strokes={strokes ?? []} pen={pen} onStrokes={onStrokes} />}
      </div>
    </div>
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

function NodePreview({ node, stage, canGo, selected, onGo }: { node: MapNode; stage: number; canGo: boolean; selected: boolean; onGo: () => void }) {
  const fight = (node.type === 'battle' || node.type === 'elite') && !node.mid;
  const what = node.mid ? '중간 보스' : node.type === 'battle' ? (node.trainer ? '트레이너 전투' : '야생 포켓몬') : NODE_LABEL[node.type];
  const sample = fight ? biomeSample(node.biome) : [];
  return (
    <div className="box col map-preview" style={{ gap: 6 }}>
      <div className="spread">
        <b>{node.row + 1}층 · {what} · {BIOMES[node.biome]?.name ?? ''}</b>
        {canGo && <button className="btn small primary" onClick={onGo}>{selected ? '여기로 이동' : '이동'}</button>}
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
