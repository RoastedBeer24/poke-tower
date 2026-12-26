import { Kbd } from '../components/Kbd';
import { iga, eul } from '../../game/battle/josa';
import { markOrigin } from '../../game/records';
import { InviteFriends } from '../components/InviteFriends';
import { useEffect, useState } from 'react';
import { useApp, go, toast, currentSlot } from '../store';
import { updateSlot } from '../save';
import { settleBoxes, storageOf } from '../../game/storage';
import { koSpecies, koAbility, koNature, koMove } from '../../game/dex';
import type { Mon } from '../../game/types';
import { Sprite } from '../components/Sprite';
import { sfx } from '../audio';
import { ballSheet } from '../../game/balls';
import { celebrateShiny } from '../shinyFx';
import { useTrade, createTrade, enterTrade, leaveTrade, tradeSend } from '../multi/trade';

function MonSummary({ m }: { m: Mon }) {
  return (
    <div className="col" style={{ alignItems: 'center', gap: 2, fontSize: 12, textAlign: 'center' }}>
      <Sprite species={m.species} size={80} shiny={m.shiny} />
      <b>{m.nickname ?? koSpecies(m.species)} Lv.{m.level}{m.shiny ? ' ✦' : ''}</b>
      <span className="muted">{koAbility(m.ability)} · {koNature(m.nature)}</span>
      <span className="muted">{m.moves.map(x => koMove(x.id)).join(', ')}</span>
    </div>
  );
}

/** Trade cut-scene: the sent Pokemon goes into its ball and flies off, the received one flies in and comes out. */
function TradeAnim({ give, get, onDone }: { give: Mon; get: Mon; onDone: () => void }) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const t = [
      setTimeout(() => setStep(1), 1400),
      setTimeout(() => { setStep(2); sfx('select'); }, 2600),
      setTimeout(() => { setStep(3); sfx('catch'); if (get.shiny) celebrateShiny(); }, 3800),
    ];
    return () => t.forEach(clearTimeout);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const msg = [`${koSpecies(give.species)}, 잘 지내!`, `${eul(koSpecies(give.species))} 보냈다...`, '무언가 날아온다!', `${iga(get.nickname ?? koSpecies(get.species))} 왔다!`][step];
  return (
    <div className="trade-anim" data-esc onClick={() => step >= 3 && onDone()}>
      <div className="trade-stars" />
      {step === 0 && <div className="trade-mon out"><Sprite species={give.species} size={140} shiny={give.shiny} /></div>}
      {(step === 1 || step === 2) && <div className={'trade-ball ' + (step === 1 ? 'up' : 'down')} style={{ backgroundImage: `url(${ballSheet((step === 1 ? give : get).ball ?? 'pokeball')})` }} />}
      {step === 3 && <div className="trade-mon in"><Sprite species={get.species} size={140} shiny={get.shiny} /></div>}
      <div className="trade-msg">{msg}{step >= 3 && <div className="muted" style={{ fontSize: 12 }}>눌러서 닫기</div>}</div>
    </div>
  );
}

/** 1:1 trade of external box Pokemon with another player. */
export function TradeScreen() {
  const account = useApp(s => s.account);
  const slot = useApp(s => (s.slot !== null ? s.slots[s.slot] : null));
  const code = useTrade(s => s.code);
  const st = useTrade(s => s.state);
  const [join, setJoin] = useState('');
  const [anim, setAnim] = useState<{ give: Mon; get: Mon } | null>(null);
  const me = account?.username ?? '';
  // Apply a finished trade once to this save.
  useEffect(() => {
    const d = st?.done;
    if (!d || !slot || (d.a !== me && d.b !== me)) return;
    if ((slot.meta.trades ?? []).includes(d.id)) return;
    const give = d.a === me ? d.ma : d.mb;
    const get = d.a === me ? d.mb : d.ma;
    updateSlot(s => {
      const box = storageOf(s.meta);
      box.mons = box.mons.filter(m => m.uid !== give.uid);
      const got: Mon = { ...structuredClone(get), uid: `${get.uid}:t${d.id}` };
      markOrigin(got, '교환');
      delete got.box;
      box.mons.push(got);
      settleBoxes(s.meta);
      s.meta.trades = [d.id, ...(s.meta.trades ?? [])].slice(0, 50);
    });
    setAnim({ give, get });
    toast(`교환 완료! ${iga(koSpecies(get.species))} 포켓몬 박스에 왔다!`);
  }, [st?.done?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const frame = (body: React.ReactNode) => (
    <div className="col" style={{ gap: 12, maxWidth: 760, width: '100%', alignSelf: 'center' }}>
      {anim && <TradeAnim give={anim.give} get={anim.get} onDone={() => setAnim(null)} />}
      <div className="spread">
        <h1>포켓몬 교환</h1>
        <div className="row">{code && <span className="chip">방 코드 {code}</span>}{code && <InviteFriends code={code} kind="trade" />}<button className="btn" onClick={() => { if (code) leaveTrade(); go('lobby'); }}><Kbd k="Esc" />{code ? '나가기' : '돌아가기'}</button></div>
      </div>
      {body}
    </div>
  );
  if (!account || account.offline) return frame(<div className="box"><p>교환은 로그인해야 이용할 수 있어요.</p></div>);
  const name = currentSlot().character.name;
  if (!code) {
    return frame(
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
        <div className="box col" style={{ gap: 8 }}><h2>방 만들기</h2><button className="btn primary" onClick={() => createTrade(me, name).catch(() => toast('방을 만들 수 없어요.'))}>교환 방 만들기</button><span className="muted" style={{ fontSize: 12 }}>친구 화면에서 초대할 수도 있어요.</span></div>
        <div className="box col" style={{ gap: 8 }}><h2>방 참가</h2><input id="trade-code" type="text" maxLength={5} placeholder="방 코드" value={join} onChange={e => setJoin(e.target.value.toUpperCase())} /><button className="btn primary" disabled={join.length !== 5} onClick={() => enterTrade(join, me, name)}>참가</button></div>
      </div>,
    );
  }
  if (!st) return frame(<div className="box"><p>연결하는 중...</p></div>);
  const opp = st.players.find(p => p !== me);
  const mine = st.offers[me];
  const theirs = opp ? st.offers[opp] : null;
  const stored = slot ? storageOf(slot.meta).mons.filter(m => !m.trialDay) : []; // scout trials can't be traded
  return frame(
    <>
      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <div className="box col" style={{ alignItems: 'center', gap: 6 }}>
          <b>내가 보낼 포켓몬</b>
          {mine ? <MonSummary m={mine} /> : <span className="muted">아래에서 고르세요</span>}
          {st.confirmed[me] && <span style={{ color: 'var(--good)' }}>확정함</span>}
        </div>
        <div className="box col" style={{ alignItems: 'center', gap: 6 }}>
          <b>{opp ? `${iga(st.names[opp] ?? opp)} 보낼 포켓몬` : '상대를 기다리는 중...'}</b>
          {theirs ? <MonSummary m={theirs} /> : <span className="muted">아직 고르지 않았어요</span>}
          {opp && st.confirmed[opp] && <span style={{ color: 'var(--good)' }}>확정함</span>}
        </div>
      </div>
      <div className="row" style={{ justifyContent: 'center' }}>
        <button className="btn primary" disabled={!mine || !theirs} onClick={() => tradeSend({ t: 'trade-confirm', on: !st.confirmed[me], theirs: theirs?.uid })}>{st.confirmed[me] ? '확정 취소' : '이대로 교환'}</button>
      </div>
      <div className="box col" style={{ gap: 6 }}>
        <b>포켓몬 박스</b>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))' }}>
          {stored.map(m => (
            <button key={m.uid} className={'card' + (mine?.uid === m.uid ? ' sel' : '')} style={{ alignItems: 'center', color: 'var(--ink)' }} onClick={() => { sfx('select'); tradeSend({ t: 'trade-offer', mon: mine?.uid === m.uid ? null : m }); }}>
              <Sprite species={m.species} size={52} shiny={m.shiny} />
              <span style={{ fontSize: 11 }}>{m.nickname ?? koSpecies(m.species)} Lv.{m.level}</span>
            </button>
          ))}
        </div>
        <span className="muted" style={{ fontSize: 11 }}>고른 포켓몬을 바꾸면 양쪽 확정이 풀려요. 둘 다 확정하면 바로 교환돼요.</span>
      </div>
    </>,
  );
}
