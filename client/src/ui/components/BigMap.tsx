// 전체 지도 (owner's pick 13, 2026-12): the M key (keymap 'map') or a tap on the minimap opens the whole outdoor map, drawn
// from its own rendered layers, with the doors, the wild Pokemon out now (우두머리 red, shiny gold), other players, today's
// dowsing spots already dug up, and you. Town.tsx passes `draw`, which knows the map and the actors.
import { useEffect, useRef } from 'react';
import { Modal } from './bits';

export const BIGMAP_W = 860, BIGMAP_H = 600;
export function BigMap({ title, draw, onClose }: { title: string; draw: (cv: HTMLCanvasElement) => void; onClose: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let raf = 0, last = 0;
    const loop = (t: number) => {
      if (cv.current && t - last > 120) { last = t; draw(cv.current); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [draw]);
  return (
    <Modal title={title} className="wide" onClose={onClose}>
      <div className="col" style={{ gap: 6, alignItems: 'center' }}>
        <canvas ref={cv} className="bigmap" style={{ maxWidth: '100%', imageRendering: 'pixelated', borderRadius: 6 }} />
        <div className="row muted" style={{ gap: 12, fontSize: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
          <span><b style={{ color: '#fff' }}>■</b> 나</span>
          <span><b style={{ color: '#ffd34d' }}>■</b> 출입구</span>
          <span><b style={{ color: '#f07ad0' }}>●</b> 야생 포켓몬</span>
          <span><b style={{ color: '#ff4040' }}>●</b> 우두머리</span>
          <span><b style={{ color: '#ffe066' }}>★</b> 빛나는 포켓몬</span>
          <span><b style={{ color: '#9fffb0' }}>■</b> 다른 플레이어</span>
          <span><b style={{ color: '#c58b4a' }}>✕</b> 오늘 판 자리</span>
        </div>
      </div>
    </Modal>
  );
}
