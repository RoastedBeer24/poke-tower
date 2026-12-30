// 관리 모드 「창고 · 출하」: what lies in the two stores (grade, freshness, today's price), what goes with Pelipper and when, and the shipping rules.
import { useState } from 'react';
import { GOOD_NAME, PET_GOODS, dayOf, isBerry, type GoodId } from '../../game/home';
import { capOf } from '../../game/farm/build';
import { callPelipper, farmRanks, feed, moveGoods } from '../../game/farm/farm';
import { FRESH_WORD, allKeys, countAll, countGood, countKey, lifeOf, lotGood, lotGrade } from '../../game/farm/goods';
import { nextTrip } from '../../game/farm/notes';
import { factorOf, ruleOf, surplusOf, worthOf } from '../../game/farm/ship';
import { shipText } from '../../game/farm/orders';
import type { LotKey, ShipRule } from '../../game/farm/types';
import { tpText } from '../../game/tp';
import { eul } from '../../game/battle/josa';
import { QtyGo, QtyInput } from '../components/QtyInput';
import { askYes } from '../ask';
import { toast } from '../store';
import { Bar, GoodPic, Head, Pick, Row, Star, act, clockText, durText, freshOfLot, isCrop, setCfg, useFarmNow } from './kit';

type Kind = 'all' | 'crop' | 'made' | 'animal' | 'else';
const kindOf = (g: GoodId): Kind => (isCrop(g) || isBerry(g) ? 'crop' : PET_GOODS.some(p => p.good === g) ? 'animal' : ['pickle', 'jam', 'juice', 'tea', 'driedmush', 'farmcheese', 'mayo', 'butter', 'flour', 'bread', 'pumpkinoil'].includes(g) ? 'made' : 'else');
const pct = (n: number) => `${Math.round(n * 100)}%`;

export function StorePage() {
  const { meta, f } = useFarmNow(), sk = farmRanks(meta), day = dayOf(f.t), now = Date.now(), nx = nextTrip(now);
  const [kind, setKind] = useState<Kind>('all'), [at, setAt] = useState<LotKey | null>(null), [q, setQ] = useState('');
  const keys = allKeys(f).filter(k => (kind === 'all' || kindOf(lotGood(k)) === kind) && (!q || GOOD_NAME[lotGood(k)].includes(q))).sort((a, b) => GOOD_NAME[lotGood(a)].localeCompare(GOOD_NAME[lotGood(b)]) || lotGrade(a) - lotGrade(b));
  const inBox = Object.keys(f.ship.lots), worth = inBox.reduce((a, k) => a + worthOf(f, k, day, sk), 0), pick = at && keys.includes(at) ? at : keys[0] ?? null;
  const more = [...new Set(allKeys(f).map(lotGood))].flatMap(g => surplusOf(f, g, day).map(([s, n]) => ({ k: s ? `${g}+${s}` : g, n }))).filter(x => x.n > 0);
  return (
    <div className="fm-two">
      <div className="col" style={{ gap: 12 }}>
        <div className="fm-card fm-trip">
          <Head t="펠리퍼 출하" sub={<>아침 7시, 점심 12시, 저녁 6시에 들러요. 다음은 <b>{nx.name} {clockText(nx.at)}</b> ({durText(nx.at - now)} 뒤)</>}>
            <button className="btn small primary" disabled={!inBox.length} onClick={async () => { if (await askYes(`출하 창고의 물건을 지금 보낼까요? ${tpText(worth)}쯤 받아요.`)) act(callPelipper, '펠리퍼가 물건을 싣고 날아갔어요!', 'buy'); }}>지금 보내기</button>
          </Head>
          <div className="fm-boxes">{(['farm', 'ship'] as const).map(s => <div key={s}><b>{s === 'farm' ? '농사 창고' : '출하 창고'}</b><Bar v={countAll(f[s]) / capOf(f, s)} tone={countAll(f[s]) >= capOf(f, s) * 0.95 ? 'bad' : ''} /><small className="num">{countAll(f[s]).toLocaleString()} / {capOf(f, s).toLocaleString()}{f[s].cool > now ? ' · ❄️ 식히는 중' : ''}</small></div>)}<div><b>실린 물건 값</b><strong className="num">{tpText(worth)}</strong><small>{more.length ? `규칙대로면 ${more.reduce((a, x) => a + x.n, 0)}개가 더 실려요` : ''}</small></div></div>
        </div>
        <div className="fm-card">
          <div className="fm-tools"><Pick small v={kind} set={setKind} list={[['all', '전체'], ['crop', '작물'], ['made', '가공품'], ['animal', '축산물'], ['else', '기타']]} /><input className="fm-find" value={q} onChange={e => setQ(e.target.value)} placeholder="물건 찾기" /></div>
          {!keys.length && <p className="muted">창고가 비어 있어요. 일꾼이 작물을 거두면 여기에 쌓여요.</p>}
          <div className="fm-goods">
            {keys.map(k => { const g = lotGood(k), s = lotGrade(k), fr = freshOfLot(f.farm, k) ?? freshOfLot(f.ship, k), fac = factorOf(f, g, day); return (
              <button key={k} type="button" className={k === pick ? 'on' : ''} aria-pressed={k === pick} onClick={() => setAt(k)}>
                <GoodPic g={g} /><span className="grow"><b>{GOOD_NAME[g]} <Star s={s} /></b>{fr && lifeOf(g) !== Infinity ? <span className="fm-fresh"><Bar v={fr[0]} tone={fr[0] < 0.2 ? 'bad' : fr[0] < 0.5 ? 'warn' : 'good'} />{FRESH_WORD(fr[0])}</span> : <small className="muted">시들지 않아요</small>}</span>
                <span className="fm-n num"><b>{countKey(f.farm, k)}</b><small>{countKey(f.ship, k) ? `출하 ${countKey(f.ship, k)}` : ''}</small></span>
                <span className={'fm-mk num ' + (fac >= 1.08 ? 'up' : fac <= 0.92 ? 'down' : '')}>{fac >= 1.08 ? '▲' : fac <= 0.92 ? '▼' : ''}{pct(fac)}</span>
              </button>); })}
          </div>
        </div>
      </div>
      <div className="col" style={{ gap: 12 }}>
        {pick && <OneGood k={pick} />}
        <div className="fm-card">
          <Head t="모든 물건의 출하 규칙" sub="따로 정하지 않은 물건은 이 규칙을 따라요." />
          <RuleEdit r={f.cfg.shipAll} set={r => setCfg(c => { c.shipAll = r; })} />
        </div>
        <Trips />
      </div>
    </div>
  );
}
function OneGood({ k }: { k: LotKey }) {
  const { meta, f } = useFarmNow(), g = lotGood(k), day = dayOf(f.t), own = f.cfg.ship[g], sk = farmRanks(meta), a = countKey(f.farm, k), b = countKey(f.ship, k), eat = f.cfg.food.includes(g);
  const cap = f.cfg.cap[g] ?? 0;
  return (
    <div className="fm-card">
      <Head t={<><GoodPic g={g} size={30} /> {GOOD_NAME[g]} <Star s={lotGrade(k)} /></>} sub={<>한 개 {tpText(worthOf(f, k, day, sk, a ? 'farm' : 'ship', 1))} · 오늘 시세 {pct(factorOf(f, g, day))}{(f.press[g] ?? 0) > 0.03 ? ` · 많이 팔아서 ${pct(f.press[g]!)} 내렸어요` : ''}</>} />
      <div className="fm-foot">
        {a > 0 && <QtyGo max={a} label={n => `${n}개 출하 창고로`} onGo={n => act(m => { if (!moveGoods(m.farm!, k, n, 'ship')) return '출하 창고에 자리가 없어요.'; })} />}
        {b > 0 && <QtyGo max={b} label={n => `${n}개 되돌리기`} onGo={n => act(m => { if (!moveGoods(m.farm!, k, n, 'farm')) return '농사 창고에 자리가 없어요.'; })} />}
      </div>
      <Row l="출하 규칙"><Pick v={own ? 'own' : 'all'} set={v => setCfg(c => { if (v === 'own') c.ship[g] = structuredClone(ruleOf(f, g)); else delete c.ship[g]; })} list={[['all', '공통 규칙'], ['own', '따로 정하기']]} /></Row>
      {own ? <RuleEdit r={own} set={r => setCfg(c => { c.ship[g] = r; })} /> : <p className="muted">{shipText(f.cfg.shipAll)}</p>}
      <Row l="창고 한도" tip="이 물건을 농사 창고에 이만큼까지만 둬요. 넘치면 출하 창고로 가요."><Pick v={cap ? 1 : 0} set={v => setCfg(c => { if (v) c.cap[g] = Math.max(50, countGood(f.farm, g)); else delete c.cap[g]; })} list={[[0, '없음'], [1, '정하기']]} />{cap > 0 && <QtyInput value={cap} max={2600} step={10} unit="개" maxButton={false} set={n => setCfg(c => { c.cap[g] = n; })} />}</Row>
      {isCrop(g) && <Row l="먹이통"><label className="fm-check"><input type="checkbox" checked={eat} onChange={() => setCfg(c => { c.food = eat ? c.food.filter(x => x !== g) : [...c.food, g]; })} />일꾼의 먹이로 쓰기</label>{countKey(f.farm, g) > 0 && <QtyGo max={countKey(f.farm, g)} label={n => `${n}개 채우기`} onGo={n => { let got = 0; if (act(m => { got = feed(m.farm!, g, n); })) toast(`${eul(GOOD_NAME[g])} ${got}개 채웠어요.`); }} />}</Row>}
    </div>
  );
}
/** 출하 규칙 하나: which grades, how many stay, at what price. */
export function RuleEdit({ r, set }: { r: ShipRule; set: (r: ShipRule) => void }) {
  return <>
    <Row l="파는 때"><Pick v={r.m} set={m => set({ ...r, m })} list={[['over', '남으면 팔기'], ['price', '값이 좋을 때만'], ['never', '팔지 않기']]} />{r.m === 'price' && <QtyInput value={Math.round(r.min * 100)} min={50} max={150} step={5} width={52} unit="% 이상" maxButton={false} set={n => set({ ...r, min: n / 100 })} />}</Row>
    {r.m !== 'never' && <>
      <Row l="남길 수량"><QtyInput value={r.keep} min={0} max={9999} step={5} unit="개" maxButton={false} set={keep => set({ ...r, keep })} /></Row>
      <Row l="파는 등급" tip="원하는 등급만 골라요. 보통은 두고 별만 파는 것도 돼요."><span className="fm-grades">{['보통', '은별', '금별', '프리즘별'].map((l, i) => <button key={l} type="button" className={`g${i}` + (r.s[i] ? ' on' : '')} aria-pressed={r.s[i]} onClick={() => { const s = [...r.s] as ShipRule['s']; s[i] = !s[i]; set({ ...r, s }); }}>{i ? '★' : ''}{l}</button>)}</span></Row>
    </>}
  </>;
}
function Trips() {
  const { f } = useFarmNow(), [open, setOpen] = useState<string | null>(null), list = [...f.trips].reverse().slice(0, 9);
  if (!list.length) return null;
  return <div className="fm-card"><Head t="지난 출하" />{list.map(t => { const d = new Date(t.t); return <div key={t.id} className="fm-past"><button type="button" onClick={() => setOpen(open === t.id ? null : t.id)} aria-expanded={open === t.id}><span>{d.getMonth() + 1}/{d.getDate()} {clockText(t.t)}</span><span className="muted">{t.rows.length}종 {t.rows.reduce((a, r) => a + r[1], 0)}개</span><b className="num">+{tpText(t.tp)}</b></button>{open === t.id && <div className="fm-past-in">{t.rows.map(([k, n, tp]) => <span key={k}><GoodPic g={lotGood(k)} size={18} /> {GOOD_NAME[lotGood(k)]}<Star s={lotGrade(k)} /> {n}개 <i className="num">{tpText(tp)}</i></span>)}</div>}</div>; })}</div>;
}
