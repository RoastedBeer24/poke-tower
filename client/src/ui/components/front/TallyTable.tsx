// 전선: who did how much in a battle (or in many added up): a row a Pokemon, a column a number with a bar of its share of the column's best, the best one marked. Sorted by whichever column is pressed.
import { koSpecies } from '../../../game/dex';
import { TALLY_COLS, TALLY_KO, topOf, type Tally, type TallyCol } from '../../../game/games/front';
import { useTab } from '../../remember';
import { Bubble } from '../Bubble';
import { MonPic } from './parts';
import './front.css';

const TIP: Record<TallyCol, string> = { kills: '마지막 일격을 넣은 적의 수. 구덩이로 밀어 떨어뜨린 적도 세요.', dealt: '적에게 준 피해를 모두 더한 값이에요.', healed: '자신과 아군의 HP를 되찾아 준 양이에요. 시간이 지나며 저절로 차는 HP는 세지 않아요.', taken: '적에게 받은 피해를 모두 더한 값이에요.', blocked: '길을 막아 멈춰 세운 적의 수예요.' };
export const tallyNum = (n: number) => (n >= 1e5 ? `${(n / 1e4).toFixed(n >= 1e6 ? 0 : 1)}만` : Math.round(n).toLocaleString());
/** `remember` = the key under which the chosen column is kept on this device. */
export function TallyTable({ rows, remember = 'front:tally' }: { rows: Tally[]; remember?: string }) {
  const [col, setCol] = useTab<TallyCol>(remember, 'dealt', v => (TALLY_COLS as string[]).includes(v)), did = rows.filter(r => TALLY_COLS.some(c => r[c] > 0)), idle = rows.length - did.length, list = [...did].sort((a, b) => b[col] - a[col] || b.dealt - a.dealt || b.healed - a.healed), top = Object.fromEntries(TALLY_COLS.map(c => [c, topOf(list, c)])) as Record<TallyCol, number>;
  if (!did.length) return <span className="muted">싸움에 나선 포켓몬이 없어요.</span>;
  return <div className="fr-tally" role="table">
    <div className="fr-tr head" role="row"><span role="columnheader">포켓몬</span>{TALLY_COLS.map(c => <Bubble key={c} tip={TIP[c]} width={240}><button type="button" role="columnheader" aria-sort={c === col ? 'descending' : 'none'} className={c === col ? 'on' : ''} onClick={() => setCol(c)}>{TALLY_KO[c]}{c === col ? ' ▼' : ''}</button></Bubble>)}</div>
    {list.map((r, i) => <div key={r.mon} className="fr-tr" role="row"><span className="fr-tmon" role="cell"><MonPic sp={r.form} size={30} /><span>{koSpecies(r.form)}</span></span>
      {TALLY_COLS.map(c => { const best = top[c] === i, max = top[c] >= 0 ? list[top[c]]![c] : 0; return <span key={c} role="cell" className={'fr-tcell' + (c === col ? ' on' : '') + (best ? ' best' : '') + (r[c] > 0 ? '' : ' zero')}><i style={{ width: `${max ? Math.max(r[c] > 0 ? 3 : 0, (r[c] / max) * 100) : 0}%` }} /><b>{best && <em aria-label="가장 많음">★</em>}{r[c] > 0 ? tallyNum(r[c]) : '-'}</b></span>; })}</div>)}
    {idle > 0 && <span className="muted fr-tidle">나서지 않은 포켓몬 {idle}마리</span>}
  </div>;
}
