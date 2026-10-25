import { useEffect, useRef } from 'react';
import type { Run, NodeType } from '../../game/types';
import { reachable, COLS, FLOORS, NODE_LABEL } from '../../game/map';
import { BIOMES } from '../../game/biomes';
import { PR } from '../assets';
import { TrainerSprite } from '../components/Sprite';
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

export function MapView({ run, onPick, disabled, bossSprite }: { run: Run; onPick: (id: string) => void; disabled?: boolean; bossSprite?: string }) {
  const next = new Set(reachable(run.map, run.pos));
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
                return <line key={n.id + t} x1={xPct(n.col) * 100 + '%'} y1={y(n.row)} x2={xPct(m.col) * 100 + '%'} y2={y(m.row)} stroke={walked ? '#f0c04c' : '#3c4868'} strokeWidth={walked ? 4 : 2} strokeDasharray={walked ? '' : '4 5'} />;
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
              data-tip={`${n.row + 1}층 · ${NODE_LABEL[n.type]} · ${BIOMES[n.biome]?.name ?? ''}`}
              disabled={!can}
              onClick={() => { sfx('confirm'); onPick(n.id); }}
              className={can ? 'map-node can' : 'map-node'}
              style={{
                left: `calc(${x(n.col)} - ${size / 2}px)`, top: y(n.row) - size / 2, width: size, height: size,
                background: ICON[n.type].bg,
                border: here ? '3px solid #f0c04c' : can ? '3px solid #fff' : '2px solid #0b0f18',
                opacity: can || here || visited.has(n.id) ? 1 : 0.6,
              }}
            >
              {n.type === 'boss' && bossSprite ? <TrainerSprite sprite={bossSprite} size={50} still /> : <NodeIcon type={n.type} size={n.type === 'boss' ? 36 : 26} />}
            </button>
          );
        })}
      </div>
    </div>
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
