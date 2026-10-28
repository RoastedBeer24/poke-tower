// 별의 신전 (N3): join tonight's constellation as the clay tablet draws it (rules in game/stars.ts).
import { useMemo, useState } from 'react';
import { Modal } from './bits';
import { sfx } from '../audio';
import { nightKey, sky, solved, tonight } from '../../game/stars';

export function Stars({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const c = tonight();
  const { stars, filler } = useMemo(() => sky(c, nightKey()), [c]);
  const all = [...stars, ...filler];
  const [lines, setLines] = useState<[number, number][]>([]);
  const [pick, setPick] = useState<number | null>(null);
  const [done, setDone] = useState(false);
  const tap = (i: number) => {
    if (done) return;
    if (pick === null) { setPick(i); sfx('select'); return; }
    if (pick === i) { setPick(null); return; }
    const same = (l: [number, number]) => (l[0] === pick && l[1] === i) || (l[0] === i && l[1] === pick);
    const next: [number, number][] = lines.some(same) ? lines.filter(l => !same(l)) : [...lines, [pick, i]];
    setLines(next);
    setPick(i);
    sfx('select');
    if (solved(c, next)) {
      setDone(true);
      setPick(null);
      sfx('level');
      setTimeout(onDone, 1400);
    }
  };
  return (
    <Modal title="별의 제단" onClose={onClose}>
      <div className="col" style={{ gap: 8 }}>
        <div className="row" style={{ gap: 10, alignItems: 'center' }}>
          <svg viewBox="0 0 100 100" className="stars-tablet" aria-label="점토판">
            {c.edges.map(([a, b], k) => <line key={k} x1={c.stars[a]![0]} y1={c.stars[a]![1]} x2={c.stars[b]![0]} y2={c.stars[b]![1]} />)}
            {c.stars.map(([x, y], k) => <circle key={k} cx={x} cy={y} r={3} />)}
          </svg>
          <div className="col" style={{ gap: 4 }}>
            <b>오늘 밤의 별자리: {c.name}</b>
            <span className="muted" style={{ fontSize: 11 }}>{c.old}</span>
            <span className="muted" style={{ fontSize: 12 }}>{c.note}</span>
          </div>
        </div>
        <span className="muted" style={{ fontSize: 12 }}>점토판의 그림대로 밤하늘의 별을 이어라. 별 하나를 누른 뒤 다른 별을 누르면 선이 그어지고, 같은 두 별을 다시 이으면 지워진다.</span>
        <svg viewBox="0 0 100 70" className={`stars-sky${done ? ' done' : ''}`}>
          {lines.map(([a, b], k) => <line key={k} x1={all[a]![0]} y1={all[a]![1]} x2={all[b]![0]} y2={all[b]![1]} />)}
          {all.map(([x, y], i) => (
            <g key={i} onClick={() => tap(i)} style={{ cursor: 'pointer' }}>
              <circle cx={x} cy={y} r={3.2} fill="transparent" />
              <circle cx={x} cy={y} r={i < stars.length ? 0.75 : 0.35 + ((i * 7) % 9) / 20} className={pick === i ? 'st on' : 'st'} />
            </g>
          ))}
        </svg>
        {done ? <b style={{ textAlign: 'center' }}>별자리가 빛난다… 무언가 내려온다!</b> : (
          <div className="row" style={{ gap: 6 }}>
            <button className="btn" onClick={() => { setLines([]); setPick(null); }}>모두 지우기</button>
            <button className="btn" onClick={onClose}>그만두기</button>
          </div>
        )}
      </div>
    </Modal>
  );
}
