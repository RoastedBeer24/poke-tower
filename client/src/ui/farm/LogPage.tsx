// 관리 모드 「일지」: what happened, the last days in numbers, who worked how long, and the 출하 도감.
import { useState } from 'react';
import { GOOD_IDS, GOOD_NAME, SHIPDEX_GIFTS, dayOf, type GoodId } from '../../game/home';
import { logText } from '../../game/farm/notes';
import type { LogKind } from '../../game/farm/types';
import { tpText } from '../../game/tp';
import { Bar, GoodPic, Head, MonPic, Pick, clockText, dayText, durText, monName, useFarmNow } from './kit';

const GROUP: Record<string, LogKind[] | null> = { all: null, sell: ['ship'], crop: ['prism', 'breed', 'pick', 'made'], warn: ['full', 'seed', 'wilt', 'thief'], set: ['rule', 'plan', 'buy', 'order'], big: ['level', 'event', 'gift'] };
export function LogPage() {
  const { meta, f } = useFarmNow(), [g, setG] = useState('all'), [many, setMany] = useState(40), box = new Map((meta.storage?.mons ?? []).map(m => [m.uid, m]));
  const list = [...f.log].reverse().filter(l => !GROUP[g] || GROUP[g]!.includes(l.k)), days = f.days.slice(-14), top = Math.max(1, ...days.map(d => d.tp)), week = f.days.filter(d => d.d > dayOf(f.t) - 7), got: Partial<Record<GoodId, number>> = {}, min: Record<string, number> = {};
  for (const d of week) { for (const k in d.got) got[k as GoodId] = (got[k as GoodId] ?? 0) + d.got[k as GoodId]!; for (const u in d.min) min[u] = (min[u] ?? 0) + d.min[u]!; }
  const best = Object.entries(got).sort((a, b) => b[1]! - a[1]!).slice(0, 8), hands = Object.entries(min).filter(([u]) => box.has(u)).sort((a, b) => b[1] - a[1]), most = Math.max(1, ...hands.map(h => h[1])), sum = (k: 'tp' | 'spent' | 'wilt') => week.reduce((a, d) => a + d[k], 0);
  const seen = GOOD_IDS.filter(x => f.shipped[x]).length;
  let day = '';
  return (
    <div className="fm-two">
      <div className="fm-card">
        <Head t="농장 일지"><Pick small v={g} set={v => { setG(v); setMany(40); }} list={[['all', '전체'], ['big', '큰일'], ['crop', '작물'], ['sell', '출하'], ['set', '설정'], ['warn', '문제']]} /></Head>
        <div className="fm-log">{list.slice(0, many).map((l, i) => { const d = new Date(l.t), k = `${d.getMonth() + 1}월 ${d.getDate()}일`, head = k !== day; day = k; return <div key={i}>{head && <h4>{k}</h4>}<p className={`k-${l.k}`}><time className="num">{clockText(l.t)}</time>{logText(f, l)}</p></div>; })}{!list.length && <p className="muted">아직 적힌 일이 없어요.</p>}</div>
        {list.length > many && <button className="btn small" onClick={() => setMany(many + 60)}>더 보기</button>}
      </div>
      <div className="col" style={{ gap: 12 }}>
        <div className="fm-card"><Head t="최근 14일 수입" sub={`이번 주 ${tpText(sum('tp'))} 벌고 ${tpText(sum('spent'))} 썼어요. 시든 물건 ${sum('wilt')}개`} /><div className="fm-days">{days.map(d => <span key={d.d} title={`${dayText(d.d)}: ${tpText(d.tp)}`}><i style={{ height: `${Math.max(2, d.tp / top * 100)}%` }} /><small>{dayText(d.d).replace(/^\d+월 /, '').replace('일', '')}</small></span>)}</div></div>
        <div className="fm-card"><Head t="이번 주에 거둔 것" /><div className="fm-best-goods">{best.map(([k, n]) => <span key={k}><GoodPic g={k as GoodId} /> {GOOD_NAME[k as GoodId]} <b className="num">{n}</b></span>)}{!best.length && <p className="muted">아직 없어요.</p>}</div></div>
        <div className="fm-card"><Head t="이번 주에 일한 시간" />{hands.map(([u, n]) => <div key={u} className="fm-hand"><MonPic sp={box.get(u)!.species} size={28} /><span>{monName(box.get(u)!)}</span><Bar v={n / most} tone="good" /><small className="num">{durText(n * 60_000)}</small></div>)}{!hands.length && <p className="muted">아직 없어요.</p>}</div>
        <div className="fm-card"><Head t={`출하 도감 ${seen} / ${GOOD_IDS.length}`} sub={`종류를 채우면 우편함으로 선물이 와요: ${SHIPDEX_GIFTS.map(([n]) => `${n}종${seen >= n ? ' ✓' : ''}`).join(', ')}`} /><div className="fm-dex">{GOOD_IDS.map(x => <span key={x} className={f.shipped[x] ? '' : 'no'} title={f.shipped[x] ? `${GOOD_NAME[x]}: ${f.shipped[x]}개 출하` : '아직 출하하지 않았어요'}><GoodPic g={x} size={28} /></span>)}</div></div>
      </div>
    </div>
  );
}
