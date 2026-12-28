// 배틀팩토리's two rental screens: pick 3 of 6 and the swap after a win. Each rental shows its grade and what it is built to
// do (game/facility/factoryView.ts), the pick names a trio that goes well together (one line why, never chosen by itself),
// and the swap says what it does to the team's weaknesses.
import { useMemo, useState } from 'react';
import type { Mon } from '../../game/types';
import { koSpecies, species } from '../../game/dex';
import { eul, iga } from '../../game/battle/josa';
import { FACILITIES, type FacilityState } from '../../game/facility/facility';
import { recommendTrio, rentalInfo, sharedWeak, swapChange, RANKS, RANK_DESC, RANK_KO, ROLES, ROLE_DESC, ROLE_KO } from '../../game/facility/factoryView';
import { sfx } from '../audio';
import { MonCard, MoveList } from '../screens/Facility';
import { TypeBadge } from './bits';
import { GIcon } from './RichText';
import { Kbd } from './Kbd';
import { Sprite } from './Sprite';
import { TeamTypeChart } from './TeamTypeChart';
import './factory.css';

/** Grade, build and which attacks it uses (nothing for a rental kept from an older streak). */
export function RentalTags({ m }: { m: Mon }) {
  const i = rentalInfo(m);
  if (!i) return null;
  return (
    <div className="fac-tags">
      <span className={'fac-rank r' + i.rank} title={RANK_DESC}>{RANK_KO[i.rank]}</span>
      <span className="fac-role" title={ROLE_DESC[i.role]}><GIcon id={'role_' + i.role} />{ROLE_KO[i.role]}</span>
      <span className={'fac-cat ' + i.cat}>{i.cat === 'Physical' ? '물리' : '특수'}</span>
    </div>
  );
}
/** What the grades and builds mean. */
export function RentalLegend({ open }: { open?: boolean }) {
  return (
    <details className="fac-legend" open={open}>
      <summary>등급과 유형 설명</summary>
      <p className="row" style={{ gap: 4 }}>{RANKS.map(r => <span key={r} className={'fac-rank r' + r}>{RANK_KO[r]}</span>)}</p>
      <p>{RANK_DESC}</p>
      <ul>{ROLES.map(r => <li key={r}><GIcon id={'role_' + r} /> <b>{ROLE_KO[r]}</b> {ROLE_DESC[r]}</li>)}</ul>
    </details>
  );
}
function Rental({ m, i, on, note, onClick, children }: { m: Mon; i: number; on?: boolean; note?: string; onClick?: () => void; children?: React.ReactNode }) {
  return (
    <div className="fac-rental">
      <MonCard m={m} on={on} off={!!note && !onClick} note={note} noTera num={onClick ? i + 1 : undefined} onClick={onClick} />
      <RentalTags m={m} />
      <MoveList m={m} />
      {children}
    </div>
  );
}

export function FactoryPick({ st, onPick }: { st: FacilityState; onPick: (idx: number[]) => void }) {
  const [sel, setSel] = useState<number[]>([]);
  const offer = st.rentalOffer!, n = FACILITIES.factory.size;
  const trio = useMemo(() => recommendTrio(offer, n), [offer, n]);
  const same = !!trio && trio.idx.every(i => sel.includes(i));
  return (
    <div className="col fac" style={{ gap: 10 }}>
      <h1>배틀팩토리 · 대여 포켓몬</h1>
      <p className="muted" style={{ margin: 0 }}>6마리 중 {n}마리를 골라 주세요. 기술과 도구는 정해져 있어요. '정보'를 누르면 특성과 능력치를 자세히 볼 수 있어요.</p>
      {trio && (
        <div className="box fac-trio">
          <span className="fac-trio-mons">{trio.idx.map(i => <Sprite key={offer[i].uid} species={offer[i].species} size={40} />)}</span>
          <span className="grow"><b>추천 조합: {trio.idx.map(i => koSpecies(offer[i].species)).join(' · ')}</b><br /><span className="muted">{trio.why}</span></span>
          <button className="btn small" disabled={same} onClick={() => { sfx('select'); setSel(trio.idx); }}>{same ? '골랐어요' : '이 조합으로 고르기'}</button>
        </div>
      )}
      <div className="fac-grid six" data-numkeys>
        {offer.map((m, i) => <Rental key={m.uid} m={m} i={i} on={sel.includes(i)} onClick={() => { sfx('select'); setSel(sel.includes(i) ? sel.filter(x => x !== i) : sel.length < n ? [...sel, i] : sel); }} />)}
      </div>
      <button className="btn primary" disabled={sel.length !== n} onClick={() => onPick(sel)}>이 {n}마리로 시작{sel.length < n ? ` (${sel.length}/${n})` : ''}</button>
      <div className="box col" style={{ gap: 8 }}>
        {sel.length > 0 && <TeamTypeChart mons={sel.map(i => offer[i])} />}
        <RentalLegend />
      </div>
    </div>
  );
}

const Types = ({ list }: { list: string[] }) => <>{list.map(t => <TypeBadge key={t} type={t} />)}</>;
/** What a swap does to the team's weaknesses, for the member it would replace. */
function Change({ team, out, inn }: { team: Mon[]; out: number; inn: Mon }) {
  const c = swapChange(team, out, inn);
  return (
    <div className="fac-change">
      {c.better.length > 0 && <span className="good"><b>▼ 약점 줄어듦</b> <Types list={c.better} /></span>}
      {c.worse.length > 0 && <span className="bad"><b>▲ 약점 늘어남</b> <Types list={c.worse} /></span>}
      {!c.better.length && !c.worse.length && <span>약점은 그대로예요.</span>}
      <span>둘 이상이 약한 타입 <b>{c.before.length} → {c.after.length}</b></span>
    </div>
  );
}

export function FactorySwap({ st, onDone }: { st: FacilityState; onDone: (mine: number, theirs: number) => void }) {
  const [theirs, setTheirs] = useState<number | null>(null);
  const [mine, setMine] = useState<number | null>(null);
  const foe = st.swapOffer!, team = st.team, base = (m: Mon) => species(m.species).baseSpecies;
  const inn = theirs === null ? null : foe[theirs];
  const why = (i: number) => (inn && team.some((m, j) => j !== i && base(m) === base(inn)) ? '같은 포켓몬이 이미 있다' : undefined);
  const ready = inn && mine !== null && !why(mine);
  const shared = sharedWeak(team);
  return (
    <div className="col fac" style={{ gap: 10 }}>
      <h1>포켓몬 교환</h1>
      <p className="muted" style={{ margin: 0 }}>방금 이긴 상대의 포켓몬 1마리와 교환할 수 있어요. 데려올 포켓몬을 고르면 팀의 약점이 어떻게 바뀌는지 특성까지 따져서 보여 줘요.</p>
      <div className="fac-sides">
        <section>
          <h3>상대의 포켓몬</h3>
          <div className="fac-grid" {...(theirs === null ? { 'data-numkeys': true } : {})}>
            {foe.map((m, i) => <Rental key={m.uid} m={m} i={i} on={theirs === i} onClick={() => { sfx('select'); setTheirs(theirs === i ? null : i); setMine(null); }} />)}
          </div>
        </section>
        <section>
          <h3>나의 포켓몬 <small className="muted">{inn ? '내보낼 포켓몬을 고르세요' : shared.length ? <>둘 이상이 약한 타입 <Types list={shared} /></> : '둘 이상이 약한 타입 없음'}</small></h3>
          <div className="fac-grid" {...(inn && mine === null ? { 'data-numkeys': true } : {})}>
            {team.map((m, i) => (
              <Rental key={m.uid} m={m} i={i} on={mine === i} note={why(i)} onClick={inn && !why(i) ? () => { sfx('select'); setMine(mine === i ? null : i); } : undefined}>
                {inn && !why(i) && <Change team={team} out={i} inn={inn} />}
              </Rental>
            ))}
          </div>
        </section>
      </div>
      <div className="box fac-go" {...(ready ? { 'data-numkeys': true } : {})}>
        <span className="grow">{ready ? <><b>{eul(koSpecies(team[mine!].species))}</b> 보내고 <b>{eul(koSpecies(inn!.species))}</b> 데려와요.</> : inn ? <><b>{iga(koSpecies(inn.species))}</b> 들어올 자리를 골라 주세요.</> : '교환하지 않아도 괜찮아요.'}</span>
        <button className="btn primary" disabled={!ready} onClick={() => { sfx('confirm'); onDone(mine!, theirs!); }}>교환한다</button>
        {inn && <button className="btn" data-esc onClick={() => { setTheirs(null); setMine(null); }}><Kbd k="Esc" />다시 고르기</button>}
        <button className="btn dark" onClick={() => onDone(-1, 0)}>교환하지 않는다</button>
      </div>
      <div className="box"><RentalLegend /></div>
    </div>
  );
}
