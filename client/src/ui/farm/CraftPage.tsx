// 관리 모드 「가공 · 숙성」: the 가공소's lines (what, from what, how many) and the 숙성고's shelves.
import { AGEABLE, GOOD_NAME, PRICE, PRODUCT_IDS, RECIPES, type GoodId, type ProductId } from '../../game/home';
import { cellarMax, lvOf } from '../../game/farm/build';
import { agedGrade, craftMs } from '../../game/farm/engine';
import { craftMax, fromCellar, newCraft, toCellar } from '../../game/farm/farm';
import { GRADES, countGood, countKey, lotKey } from '../../game/farm/goods';
import type { CraftLine } from '../../game/farm/types';
import { tpText } from '../../game/tp';
import { eul } from '../../game/battle/josa';
import { QtyGo, QtyInput } from '../components/QtyInput';
import { Bar, GoodPic, Head, Pick, Row, Star, act, durText, setCfg, useFarmNow } from './kit';
import { toast } from '../store';

export function CraftPage() {
  const { meta, f } = useFarmNow(), n = craftMax(meta), mill = lvOf(f, 'mill') > 0;
  const set = (i: number, p: Partial<CraftLine>) => setCfg(c => { c.craft[i] = { ...c.craft[i]!, ...p }; });
  return (
    <div className="fm-two">
      <div className="col" style={{ gap: 12 }}>
        {!n && <div className="fm-card"><Head t="가공소" sub="아직 가공소가 없어요. 「건물」에서 지으면 작물로 절임, 잼, 차, 빵을 만들어 더 비싸게 팔 수 있어요." /></div>}
        {Array.from({ length: n }, (_, i) => { const L = f.cfg.craft[i], b = f.craft[i]; return (
          <div key={i} className={'fm-card' + (L && !L.on ? ' off' : '')}>
            <Head t={`${i + 1}번 라인${L ? ` · ${RECIPES[L.p].name}` : ''}`} sub={L ? (b ? '만드는 중' : L.on ? '재료나 일꾼을 기다리는 중' : '꺼 두었어요') : '무엇을 만들지 고르세요.'}>{L && <Pick small v={L.on ? 1 : 0} set={v => set(i, { on: !!v })} list={[[1, '켜기'], [0, '끄기']]} />}</Head>
            {b && <Bar v={1 - b.left / craftMs(b.p)} tone="good" />}
            <div className="fm-seeds">{PRODUCT_IDS.map(p => { const R = RECIPES[p], no = !!R.mill && !mill; return <button key={p} type="button" disabled={no} className={L?.p === p ? 'on' : ''} aria-pressed={L?.p === p} title={no ? '풍차가 있어야 만들 수 있어요' : `${R.from.map(g => GOOD_NAME[g]).join(' / ')} ${R.n}개로 하나`} onClick={() => setCfg(c => { while (c.craft.length < i) c.craft.push({ ...newCraft('pickle'), on: false }); c.craft[i] = { ...(L ?? newCraft(p)), p, from: R.from[0], on: true }; })}><GoodPic g={p} /><span>{R.name}</span><small>{tpText(PRICE[p])}</small></button>; })}</div>
            {L && <>
              <Row l="재료"><Pick v={L.from ?? RECIPES[L.p].from[0]!} set={from => set(i, { from })} list={RECIPES[L.p].from.map(g => [g, `${GOOD_NAME[g]} ${RECIPES[L.p].n}개 (${countGood(f.farm, g)})`] as const)} /></Row>
              <Row l="목표 수량"><Pick v={L.goal.k} set={k => set(i, { goal: k === 'none' ? { k } : { k, n: L.goal.k === 'none' ? 20 : L.goal.n } })} list={[['none', '계속'], ['stock', '재고 유지'], ['total', '모두 만들면']]} />{L.goal.k !== 'none' && <QtyInput value={L.goal.n} max={9999} step={5} unit="개" maxButton={false} set={q => set(i, { goal: { ...(L.goal as { k: 'stock' }), n: q } })} />}</Row>
              <Row l="다 되면"><Pick v={L.to} set={to => set(i, { to })} list={[['farm', '농사 창고로'], ['ship', '출하 창고로']]} /></Row>
            </>}
          </div>); })}
      </div>
      <Cellar />
    </div>
  );
}
function Cellar() {
  const { f } = useFarmNow(), max = cellarMax(f), now = f.t;
  if (!max) return <div className="fm-card"><Head t="숙성고" sub="숙성고를 지으면 치즈, 잼, 주스 같은 가공품이 날이 갈수록 별이 붙고, 넣어 둔 동안 시들지 않아요." /></div>;
  const can = (Object.keys(AGEABLE) as GoodId[]).flatMap(g => GRADES.slice(0, 3).map(s => ({ g, s, n: countKey(f.farm, lotKey(g, s)) }))).filter(x => x.n > 0);
  return (
    <div className="fm-card">
      <Head t={`숙성고 ${f.cellar.length} / ${max}칸`} sub="한 칸에 12개까지 넣어요. 오래 둘수록 별 등급이 올라요." />
      {f.cellar.map((a, i) => { const s = agedGrade(a.g, a.s, a.t, now), A = AGEABLE[a.g]!, steps = [A[0], A[1], A[1] * 2], d = (now - a.t) / 86_400_000, next = steps[s]; return (
        <div key={i} className="fm-cask"><GoodPic g={a.g} /><span className="grow"><b>{GOOD_NAME[a.g]} {a.n}개 <Star s={s} /></b>{next ? <><Bar v={d / next} tone="good" /><small>{durText((next - d) * 86_400_000)} 뒤 다음 등급</small></> : <small>더 익지 않아요. 꺼낼 때예요!</small>}</span><button className="btn small" onClick={() => { let got: ReturnType<typeof fromCellar> = null; if (act(m => { got = fromCellar(m.farm!, i); }, undefined, 'confirm') && got) toast(`${eul(GOOD_NAME[a.g])} 꺼내 창고에 넣었어요.`); }}>꺼내기</button></div>); })}
      {f.cellar.length < max && <><h4>넣을 수 있는 것</h4>{can.map(x => <div key={x.g + x.s} className="fm-cask"><GoodPic g={x.g} /><span className="grow"><b>{GOOD_NAME[x.g]} <Star s={x.s} /></b><small>{x.n}개 있어요</small></span><QtyGo max={Math.min(12, x.n)} label={n => `${n}개 넣기`} onGo={n => act(m => toCellar(m.farm!, x.g, x.s, n), undefined, 'confirm')} /></div>)}{!can.length && <p className="muted">창고에 숙성할 가공품이 없어요.</p>}</>}
    </div>
  );
}
export type { ProductId };
