// 경기 돌아보기: how a finished match went, on its last page: everybody's place after each round as a line, when the winner took the lead for good, and who won which minigame. Read off what the match kept (`m.log`, `m.hist`).
import { ranking, type Match } from '../../../game/games/party/match';
import { miniName } from '../../../game/games/party/minis';
import { placesOf, turningPoint } from '../../../game/games/party/review';
import { monPic } from '../maze/parts';
import { SEAT } from './look';

export function Review({ m, seat }: { m: Match; seat: number }) {
  const cols = placesOf(m), n = cols.length, W = 500, H = 132, X = (i: number) => 26 + (n > 1 ? i / (n - 1) : 0) * (W - 104), /* seats that share a place lie side by side */ Y = (i: number, k: number) => { const p = cols[i]![k]!, same = [0, 1, 2, 3].filter(j => cols[i]![j] === p); return 16 + (p - 1) * 32 + (same.indexOf(k) - (same.length - 1) / 2) * 7; };
  const wins = m.p.map((_, k) => m.hist.filter(h => h.place[h.who.indexOf(k)] === 1));
  return <div className="pt-review">
    {n > 2 && <><p><b>{turningPoint(m, cols)}</b></p><svg viewBox={`0 0 ${W} ${H + 16}`} role="img" aria-label="라운드마다의 순위">{[1, 2, 3, 4].map(p => <g key={p}><line x1={22} x2={W - 72} y1={16 + (p - 1) * 32} y2={16 + (p - 1) * 32} stroke="#3a244022" /><text x={2} y={20 + (p - 1) * 32} fontSize={11} fill="#3a2440">{p}위</text></g>)}
      {cols.map((_, i) => <text key={i} x={X(i)} y={H + 10} fontSize={10} textAnchor="middle" fill="#3a2440">{i === n - 1 ? '끝' : i + 1}</text>)}
      {ranking(m).reverse().map(k => <g key={k}><polyline points={cols.map((_, i) => `${X(i)},${Y(i, k)}`).join(' ')} fill="none" stroke={SEAT[k]!.d} strokeWidth={k === seat ? 6 : 4.5} strokeLinejoin="round" /><polyline points={cols.map((_, i) => `${X(i)},${Y(i, k)}`).join(' ')} fill="none" stroke={SEAT[k]!.c} strokeWidth={k === seat ? 4 : 2.5} strokeLinejoin="round" />{cols.map((_, i) => <circle key={i} cx={X(i)} cy={Y(i, k)} r={3.4} fill={SEAT[k]!.c} stroke={SEAT[k]!.d}><title>{`${m.p[k]!.name} · ${i === n - 1 ? '마지막' : `${i + 1}라운드`} ${cols[i]![k]}위`}</title></circle>)}<text x={W - 68} y={Y(n - 1, k) + 4} fontSize={12} fontWeight={800} fill={SEAT[k]!.d}>{SEAT[k]!.mark} {k === seat ? '나' : m.p[k]!.name.slice(0, 5)}</text></g>)}</svg></>}
    <ul>{m.hist.map((h, i) => <li key={i}><small>{h.round ?? i + 1}R</small><span>{miniName(h.id)}</span><span className="who">{h.who.filter((_, j) => h.place[j] === 1).map(k => <img key={k} src={monPic(m.p[k]!.mon)} alt={m.p[k]!.name} title={m.p[k]!.name} style={{ borderColor: SEAT[k]!.c }} />)}</span></li>)}</ul>
    <p className="muted">미니게임 1등: {m.p.map((p, k) => `${k === seat ? '나' : p.name} ${wins[k]!.length}번`).join(' · ')}</p></div>;
}
