// 레이드: what each of the four did, shown when it is over, and what it is worth (game/raid/score.ts).
import { deedOf } from '../../../game/raid/score';
import type { Raid } from '../../../game/raid/fight';
import { SEAT_C } from './scene';
export function ScoreTable({ g, me, catching, practice }: { g: Raid; me: number; catching: boolean; /** nothing is thrown: only what it would have been worth */ practice?: boolean }) {
  const l = g.crew.map((c, k) => ({ c, k, d: deedOf(g, c) })), mine = l[me]!.d;
  return (
    <div className="col rd-score" style={{ gap: 8 }}>
      <table><thead><tr><th>트레이너</th><th>준 피해</th><th>방벽</th><th>응원</th><th>회피</th><th>쓰러짐</th><th>점수</th></tr></thead>
        <tbody>{l.map(({ c, k, d }) => <tr key={k} className={k === me ? 'me' : ''}><td><i style={{ background: SEAT_C[k] }} />{k === me ? '나' : c.name}{c.bot ? ' (봇)' : ''}</td><td>{Math.round(d.dmg * 100)}%</td><td>{Math.round(d.shell * 100)}%</td><td>{3 - c.cheers}번</td><td>{d.dodges}번</td><td>{d.downs}번</td><td><b>{d.score}</b></td></tr>)}</tbody></table>
      <div className="rd-parts">{mine.parts.map(([n, v, max]) => <div key={n}><span>{n}</span><div><i style={{ width: `${(v / max) * 100}%` }} /></div><b>{v}/{max}</b></div>)}</div>
      {catching && <p className="rd-worth">{practice ? '실전이었다면 ' : ''}프레미어볼 <b>{mine.balls}개</b> · 포획 확률 <b>×{mine.luck.toFixed(2)}</b> <span className="muted">점수로 볼 개수가, 준 피해의 비율로 포획 확률이 정해져요.</span></p>}
    </div>
  );
}
