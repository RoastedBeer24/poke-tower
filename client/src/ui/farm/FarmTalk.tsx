// AI 상담: talk about the farm with Claude (the player's own API key, ui/ai.ts) and have it set things: 조언만 / 확인 후 실행 (the default, owner's call) / 바로 실행 within a TP limit. Buildings and zones are always confirmed by hand.
import { useEffect, useRef, useState } from 'react';
import { AiAborted, aiKey, askFarm, type AiTurn } from '../ai';
import { AiKeyBox } from '../components/Coach';
import { farmBrief, toOrder } from '../../game/farm/talk';
import { applyCfg, cleanOrder, doOrder, orderCost, orderText, remember, weightOf, type Order } from '../../game/farm/orders';
import { envOf, farmOf } from '../../game/farm/farm';
import { TRY_DAYS, outcome, type Outcome } from '../../game/farm/advise';
import { log } from '../../game/farm/engine';
import { dayOf } from '../../game/home';
import { tpText } from '../../game/tp';
import { QtyInput } from '../components/QtyInput';
import { currentSlot } from '../store';
import { sfx } from '../audio';
import { askYes } from '../ask';
import { Numbers } from './AdvicePage';
import { Head, Pick, act, useFarmNow } from './kit';

type Power = 'say' | 'ask' | 'auto';
interface Set2 { power: Power; tp: number; daily: boolean; last: number }
const KEY = 'pt:farmai';
const load = (): Set2 => { try { return { power: 'ask', tp: 3000, daily: false, last: 0, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Set2>) }; } catch { return { power: 'ask', tp: 3000, daily: false, last: 0 }; } };
const keep = (s: Set2) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* no storage */ } };
interface Msg { who: 'me' | 'ai'; text: string; orders?: Order[]; bad?: string[]; num?: { now: Outcome; then: Outcome }; done?: string }
const talk: { msgs: Msg[]; turns: AiTurn[] } = { msgs: [], turns: [] };   // kept while the page is open, never saved
const TRY = ['지금 농장에서 가장 먼저 고칠 것은?', '이번 주 수입을 늘리고 싶어', '요리 재료를 골고루 모아 줘', '일꾼 배치를 다시 짜 줘', '비 오는 날에는 물 주기 대신 다른 일을 시켜 줘'];
/** Carry them out as one step; what could not be done is told. */
function carryOut(list: Order[]): string {
  let done = 0; const no: string[] = [];
  act(m => { remember(farmOf(m)); for (const o of list) { const r = doOrder(m, o); if (r.ok) done++; else no.push(`${orderText(m, o)}: ${r.why}`); } if (done) { const f = farmOf(m); log(f, f.t, 'order', 'AI 상담', undefined, done); } }, undefined, 'confirm');
  return `지시 ${done}개를 실행했어요.${no.length ? `\n못 한 일:\n${no.join('\n')}` : ''}`;
}
export function FarmTalk() {
  const { meta } = useFarmNow(), [, again] = useState(0), [text, setText] = useState(''), [busy, setBusy] = useState(false), [n, setN] = useState(0), [set, setSet0] = useState(load), ctl = useRef<AbortController | null>(null), end = useRef<HTMLDivElement>(null), [key, setKey] = useState(!!aiKey());
  const setSet = (p: Partial<Set2>) => setSet0(s => { const x = { ...s, ...p }; keep(x); return x; }), draw = () => again(x => x + 1);
  useEffect(() => () => ctl.current?.abort(), []);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [talk.msgs.length, busy]);
  const say = async (q: string) => {
    if (!q.trim() || busy) return; sfx('select'); setText(''); setBusy(true); setN(0); talk.msgs.push({ who: 'me', text: q.trim() }); draw(); ctl.current = new AbortController();
    try {
      const m = currentSlot().meta, { text: brief, ids } = farmBrief(m), turns: AiTurn[] = [...talk.turns.slice(-6), { role: 'user', content: `[농장의 지금 상태]\n${brief}\n\n[플레이어의 말]\n${q.trim()}` }], a = await askFarm(turns, setN, ctl.current.signal);
      talk.turns.push({ role: 'user', content: q.trim() }, { role: 'assistant', content: JSON.stringify({ answer: a.answer, orders: a.orders }) });
      const ok: Order[] = [], bad: string[] = []; for (const w of a.orders) { const o = toOrder(m, w, ids), r = o ? cleanOrder(m, o) : null; if (r && 'ok' in r) ok.push(r.ok); else bad.push(r && 'why' in r ? r.why : '알 수 없는 지시예요.'); }
      const msg: Msg = { who: 'ai', text: a.answer, ...(ok.length ? { orders: ok } : {}), ...(bad.length ? { bad } : {}) };
      if (ok.some(o => weightOf(o) === 0)) { const f = farmOf(m), env = envOf(m, f); msg.num = { now: outcome(f, env, undefined, TRY_DAYS), then: outcome(f, env, ok.filter(o => weightOf(o) === 0).reduce(applyCfg, f.cfg), TRY_DAYS) }; }
      if (set.power === 'auto' && ok.length) { const small = ok.filter(o => weightOf(o) < 2), cost = small.reduce((s, o) => s + orderCost(m, o), 0); if (small.length && cost <= set.tp) { msg.done = carryOut(small); msg.orders = ok.filter(o => weightOf(o) === 2); if (!msg.orders.length) delete msg.orders; } }
      talk.msgs.push(msg); sfx('confirm');
    } catch (e) { if (!(e instanceof AiAborted)) { talk.msgs.push({ who: 'ai', text: (e as Error).message }); sfx('error'); } }
    setBusy(false); draw();
  };
  // once a day by itself, only if switched on (it uses the player's own API credit)
  useEffect(() => { const d = dayOf(Date.now()); if (key && set.daily && set.last !== d) { setSet({ last: d }); void say('오늘의 농장을 점검하고, 고칠 것이 있으면 지시까지 정리해 줘.'); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="fm-two fm-talk">
      <div className="fm-card">
        <Head t="AI 상담" sub="농장 상태를 함께 보내서, 계획을 세우고 지시까지 받아요."><button className="btn small" disabled={busy || !talk.msgs.length} onClick={() => { talk.msgs = []; talk.turns = []; draw(); }}>새로 시작</button></Head>
        <div className="fm-msgs" aria-live="polite">
          {!talk.msgs.length && <div className="col" style={{ gap: 6 }}><p className="muted">이렇게 물어볼 수 있어요.</p>{TRY.map(t => <button key={t} className="btn small" style={{ alignSelf: 'flex-start' }} disabled={!key || busy} onClick={() => void say(t)}>{t}</button>)}</div>}
          {talk.msgs.map((m, i) => <div key={i} className={`fm-msg ${m.who}`}><p>{m.text}</p>{m.num && <Numbers now={m.num.now} then={m.num.then} />}{m.done && <p className="fm-did">✓ {m.done}</p>}{m.orders && <Orders list={m.orders} only={set.power === 'say'} onDone={t => { m.done = `${m.done ? `${m.done}\n` : ''}${t}`; delete m.orders; draw(); }} />}{m.bad && <small className="muted">할 수 없어서 뺀 지시 {m.bad.length}개: {[...new Set(m.bad)].join(' ')}</small>}</div>)}
          {busy && <div className="fm-msg ai"><p className="muted">농장을 살펴보는 중...{n ? ` (${n}자)` : ''}</p></div>}<div ref={end} />
        </div>
        <form className="fm-ask" onSubmit={e => { e.preventDefault(); void say(text); }}><input className="input" value={text} maxLength={500} placeholder={key ? '무엇을 도와줄까요?' : '오른쪽에서 API 키를 넣으면 쓸 수 있어요'} disabled={!key || busy} onChange={e => setText(e.target.value)} />{busy ? <button type="button" className="btn" onClick={() => ctl.current?.abort()}>멈추기</button> : <button className="btn primary" disabled={!key || !text.trim()}>보내기</button>}</form>
      </div>
      <div className="col" style={{ gap: 12 }}>
        <div className="fm-card">
          <Head t="어디까지 맡길까요?" />
          <Pick v={set.power} set={power => setSet({ power })} list={[['say', '조언만'], ['ask', '확인 후 실행'], ['auto', '바로 실행']]} />
          <p className="muted">{{ say: '설명만 하고 농장은 바꾸지 않아요.', ask: '지시 목록을 보여 주고, 고른 것만 실행해요.', auto: '설정은 바로 바꾸고, TP는 한도까지만 써요. 되돌리기로 돌아올 수 있어요.' }[set.power]} 건물과 구역은 언제나 직접 확인해요.</p>
          {set.power === 'auto' && <div className="fm-row"><span className="fm-l">한 번에 쓸 한도</span><QtyInput value={set.tp} max={200_000} step={500} width={84} unit="TP" maxButton={false} set={tp => setSet({ tp })} /></div>}
          <label className="fm-check"><input type="checkbox" checked={set.daily} onChange={() => setSet({ daily: !set.daily })} />하루에 한 번, 이 화면을 처음 열 때 자동으로 점검받기</label>
        </div>
        <AiKeyBox onChange={() => setKey(!!aiKey())} />
        <p className="muted" style={{ fontSize: 12 }}>질문과 농장 상태(작물, 창고, 일꾼의 종류와 적성)가 Claude API로 보내져요. 닉네임과 계정 정보는 보내지 않아요. 요금은 넣은 키의 계정에서 나가요. {tpText(meta.tp ?? 0)} 보유 중</p>
      </div>
    </div>
  );
}
function Orders({ list, only, onDone }: { list: Order[]; only: boolean; onDone: (t: string) => void }) {
  const { meta } = useFarmNow(), [off, setOff] = useState<ReadonlySet<number>>(new Set()), on = list.filter((_, i) => !off.has(i)), cost = on.reduce((a, o) => a + orderCost(meta, o), 0), big = on.filter(o => weightOf(o) === 2);
  return <div className="fm-orders">{list.map((o, i) => <label key={i} className={`fm-check w${weightOf(o)}`}>{!only && <input type="checkbox" checked={!off.has(i)} onChange={() => { const s = new Set(off); if (s.has(i)) s.delete(i); else s.add(i); setOff(s); }} />}{orderText(meta, o)}{orderCost(meta, o) ? <b className="num"> {tpText(orderCost(meta, o))}</b> : null}</label>)}
    {!only && <div className="fm-foot"><button className="btn small primary" disabled={!on.length} onClick={async () => { if ((cost || big.length) && !(await askYes(`${big.length ? `${big.map(o => orderText(meta, o)).join(', ')}${on.length > big.length ? ' 등' : ''} ` : ''}지시 ${on.length}개를 실행할까요?${cost ? ` ${tpText(cost)}를 써요.` : ''}`))) return; onDone(carryOut(on)); }}>{on.length === list.length ? '모두 실행' : `고른 ${on.length}개 실행`}</button><button className="btn small" onClick={() => onDone('실행하지 않았어요.')}>하지 않기</button></div>}</div>;
}
