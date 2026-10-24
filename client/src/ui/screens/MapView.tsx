import { useEffect, useRef } from 'react';
import type { Run, NodeType } from '../../game/types';
import { reachable, COLS, FLOORS, NODE_LABEL } from '../../game/map';
import { BIOMES } from '../../game/biomes';
import { sfx } from '../audio';

const ICON: Record<NodeType, { ch: string; bg: string }> = {
  battle: { ch: '전', bg: '#c8352b' },
  elite: { ch: '엘', bg: '#7a2fb0' },
  event: { ch: '?', bg: '#2f7ad1' },
  shop: { ch: '상', bg: '#d18c1d' },
  center: { ch: '센', bg: '#e85d9a' },
  trade: { ch: '교', bg: '#1f9f8c' },
  boss: { ch: '보', bg: '#111' },
};
const ROW_H = 64;

export function MapView({ run, onPick, disabled }: { run: Run; onPick: (id: string) => void; disabled?: boolean }) {
  const next = new Set(reachable(run.map, run.pos));
  const scroller = useRef<HTMLDivElement>(null);
  const curRow = run.pos ? run.map.nodes[run.pos].row : -1;
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const y = (FLOORS - 1 - (curRow + 1)) * ROW_H - el.clientHeight / 2 + ROW_H;
    el.scrollTo({ top: Math.max(0, y) });
  }, [curRow]);

  const width = 100 / COLS;
  const pos = (row: number, col: number) => ({ x: (col + 0.5) * width, y: (FLOORS - 1 - row) * ROW_H + ROW_H / 2 });
  const visited = new Set(run.visited);

  return (
    <div ref={scroller} className="frame" style={{ height: 'min(68vh, 760px)', overflowY: 'auto', position: 'relative', padding: 0 }}>
      <div style={{ position: 'relative', height: FLOORS * ROW_H, minWidth: 320 }}>
        {Array.from({ length: FLOORS }, (_, r) => (
          <div key={r} className="muted num" style={{ position: 'absolute', left: 6, top: (FLOORS - 1 - r) * ROW_H + ROW_H / 2 - 8, fontSize: 10 }}>{r + 1}층</div>
        ))}
        <svg width="100%" height={FLOORS * ROW_H} style={{ position: 'absolute', inset: 0 }} preserveAspectRatio="none">
          {Object.values(run.map.nodes).flatMap(n =>
            n.next.map(t => {
              const a = pos(n.row, n.col);
              const b = pos(run.map.nodes[t].row, run.map.nodes[t].col);
              const walked = visited.has(n.id) && visited.has(t);
              return <line key={n.id + t} x1={a.x + '%'} y1={a.y} x2={b.x + '%'} y2={b.y} stroke={walked ? '#f0c04c' : '#3c4868'} strokeWidth={walked ? 4 : 2} strokeDasharray={walked ? '' : '4 5'} />;
            }),
          )}
        </svg>
        {Object.values(run.map.nodes).map(n => {
          const p = pos(n.row, n.col);
          const can = next.has(n.id) && !disabled;
          const here = n.id === run.pos;
          const ic = ICON[n.type];
          const size = n.type === 'boss' ? 56 : 38;
          return (
            <button
              key={n.id}
              title={`${n.row + 1}층 · ${NODE_LABEL[n.type]} · ${BIOMES[n.biome]?.name ?? ''}`}
              aria-label={`${n.row + 1}층 ${NODE_LABEL[n.type]}`}
              disabled={!can}
              onClick={() => { sfx('confirm'); onPick(n.id); }}
              style={{
                position: 'absolute', left: `calc(${p.x}% - ${size / 2}px)`, top: p.y - size / 2, width: size, height: size, borderRadius: '50%',
                background: ic.bg, color: '#fff', border: here ? '3px solid #f0c04c' : can ? '3px solid #fff' : '2px solid #0b0f18',
                opacity: can || here || visited.has(n.id) ? 1 : 0.55, cursor: can ? 'pointer' : 'default', fontWeight: 700, fontSize: n.type === 'boss' ? 18 : 14,
                boxShadow: can ? '0 0 0 4px rgba(255,255,255,.18)' : 'none', animation: can ? 'pulse 1.2s ease-in-out infinite' : undefined,
              }}
            >
              {ic.ch}
            </button>
          );
        })}
      </div>
      <style>{'@keyframes pulse { 50% { transform: scale(1.12); } }'}</style>
    </div>
  );
}

export function MapLegend() {
  return (
    <div className="row" style={{ fontSize: 11 }}>
      {(Object.keys(ICON) as NodeType[]).map(t => (
        <span key={t} className="row" style={{ gap: 4 }}>
          <span style={{ width: 16, height: 16, borderRadius: '50%', background: ICON[t].bg, color: '#fff', fontSize: 9, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>{ICON[t].ch}</span>
          {NODE_LABEL[t]}
        </span>
      ))}
    </div>
  );
}
