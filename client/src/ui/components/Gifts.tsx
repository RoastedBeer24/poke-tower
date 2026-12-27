// 친구 선물 (Y menu; game/gifts.ts + ui/gifts.ts): gifts waiting for me (받기), sending one to a mutual friend (TP, farm
// goods, catch balls, furniture not placed), and the ones I sent (거둬들이기 before the friend takes it). Online only.
import { useEffect, useState } from 'react';
import { Modal } from './bits';
import { useTab } from '../remember';
import { eul } from '../../game/battle/josa';
import { QtyInput } from './QtyInput';
import { useMeta } from './games/frame';
import { useApp } from '../store';
import { sfx } from '../audio';
import { api, type Friend } from '../../net/api';
import { homeOf, allGoods, decorFree, goodIcon, goodId, heldItem, itemKind, itemName, STARS, DECOR, ART_PENDING, type GoodId } from '../../game/home';
import { CATCH_BALLS, type BallId } from '../../game/catch';
import { goodGiftKey, giftName, giftable, giftProblem, GIFT_MIN_TP, GIFT_MAX, stateText, type GiftIn, type GiftKind, type GiftOut } from '../../game/gifts';
import { syncGifts, sendGift, cancelGift, takeGift } from '../gifts';
import { tpText } from '../../game/tp';
import { askYes } from '../ask';

const when = (at: number) => { const d = new Date(at); return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
const KINDS: [GiftKind, string][] = [['good', '🧺 농장 생산물'], ['ball', '◓ 볼'], ['decor', '🪑 가구'], ['tp', '💰 TP']];

export function GiftsWindow({ onClose }: { onClose: () => void }) {
  const offline = useApp(s => !s.account || s.account.offline);
  const meta = useMeta();
  const [tab, setTab] = useTab<'in' | 'send' | 'out'>('gifts', 'in', v => v === 'in' || v === 'send' || v === 'out');
  const [incoming, setIncoming] = useState<GiftIn[] | null>(null);
  const [friends, setFriends] = useState<Friend[] | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const reload = () => { syncGifts().then(setIncoming, e => setErr((e as Error).message)); };
  useEffect(() => {
    if (offline) return;
    reload();
    api.friends().then(r => setFriends(r.friends.filter(f => f.status === 'friend')), () => { setFriends([]); setErr('친구 목록을 불러오지 못했어요. 연결을 확인하고 다시 열어 주세요.'); });
  }, [offline]);
  const run = async (f: () => Promise<void>) => {
    if (busy) return;
    setBusy(true); setErr('');
    try { await f(); sfx('confirm'); } catch (e) { setErr((e as Error).message); sfx('error'); }
    setBusy(false); reload();
  };
  const sent = Object.values(meta.giftOut ?? {}).sort((a, b) => b.at - a.at);
  return (
    <Modal title="🎁 친구 선물" className="wide" onClose={onClose}>
      {offline ? <p className="muted">친구 선물은 온라인에서만 주고받을 수 있어요.</p> : (
        <div className="col" style={{ gap: 10 }}>
          <div className="tabs">
            <button className={'tab' + (tab === 'in' ? ' on' : '')} onClick={() => setTab('in')}>받은 선물{incoming?.length ? ` ${incoming.length}` : ''}</button>
            <button className={'tab' + (tab === 'send' ? ' on' : '')} onClick={() => setTab('send')}>보내기</button>
            <button className={'tab' + (tab === 'out' ? ' on' : '')} onClick={() => setTab('out')}>보낸 선물</button>
          </div>
          {err && <div className="box" style={{ color: '#e66' }}>{err}</div>}
          {tab === 'in' && (
            <div className="col" style={{ gap: 6 }}>
              {!incoming ? <span className="muted">불러오는 중...</span> : !incoming.length ? <span className="muted">받을 선물이 없어요.</span> : incoming.map(g => (
                <div key={g.id} className="box" style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <span aria-hidden style={{ fontSize: 20 }}>🎁</span>
                  <div className="col grow" style={{ gap: 2 }}>
                    <span><b>{g.from}</b> · {giftName(g)}</span>
                    {g.note && <span style={{ fontSize: 12 }}>「{g.note}」</span>}
                    <span className="muted" style={{ fontSize: 11 }}>{when(g.at)}</span>
                  </div>
                  <button className="btn small primary" disabled={busy} onClick={() => run(() => takeGift(g))}>받기</button>
                </div>
              ))}
            </div>
          )}
          {tab === 'send' && <SendGift friends={friends} busy={busy} onSend={(to, kind, item, n, note) => run(() => sendGift(to, { kind, item, n }, note).then(() => setTab('out')))} />}
          {tab === 'out' && (
            <div className="col" style={{ gap: 6 }}>
              {!sent.length && <span className="muted">보낸 선물이 없어요.</span>}
              {sent.map((g: GiftOut) => (
                <div key={g.id} className="box" style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <div className="col grow" style={{ gap: 2 }}>
                    <span>→ <b>{g.to}</b> · {giftName(g)}</span>
                    <span className="muted" style={{ fontSize: 11 }}>{when(g.at)} · {stateText[g.st]}</span>
                  </div>
                  {g.st === 'sent' && <button className="btn small" disabled={busy} onClick={async () => { if ((await askYes(`${g.to}에게 보낸 ${eul(giftName(g))} 거둬들일까요?`))) void run(() => cancelGift(g.id)); }}>거둬들이기</button>}
                </div>
              ))}
              <span className="muted" style={{ fontSize: 11 }}>친구가 받기 전이라면 거둬들일 수 있어요. 거둬들인 선물은 그대로 돌아와요.</span>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

function SendGift({ friends, busy, onSend }: { friends: Friend[] | null; busy: boolean; onSend: (to: string, kind: GiftKind, item: string, n: number, note: string) => void }) {
  const meta = useMeta();
  const [to, setTo] = useState('');
  const [kind, setKind] = useState<GiftKind>('good');
  const [item, setItem] = useState('');
  const [n, setN] = useState(1);
  const [note, setNote] = useState('');
  const h = homeOf(structuredClone(meta));
  const items: { id: string; name: string; have: number; icon?: string }[] =
    kind === 'good' ? (Object.keys(allGoods(h)) as GoodId[]).flatMap(g => STARS.map(st => goodId(g, st))).filter(id => heldItem(h, id) > 0).map(id => ({ id: goodGiftKey(id), name: itemName(id), have: heldItem(h, id), icon: goodIcon(itemKind(id)!.key as GoodId) }))
    : kind === 'ball' ? (Object.keys(CATCH_BALLS) as BallId[]).filter(b => (meta.catchBalls?.[b] ?? 0) > 0).map(b => ({ id: b, name: CATCH_BALLS[b].name, have: meta.catchBalls![b]!, icon: `${import.meta.env.BASE_URL}catch/${CATCH_BALLS[b].item}.png` }))
    : kind === 'decor' ? Object.keys(h.decor).filter(d => decorFree(h, d) > 0 && DECOR[d] && !ART_PENDING.has(d)).map(d => ({ id: d, name: DECOR[d].name, have: decorFree(h, d) }))
    : [];
  const it = kind === 'tp' ? 'tp' : item;
  const have = it ? giftable(meta, kind, it) : 0;
  const max = Math.min(have, GIFT_MAX[kind]);
  const why = !to ? '받을 친구를 골라 주세요.' : !it ? '보낼 것을 골라 주세요.' : giftProblem(meta, { kind, item: it, n });
  return (
    <div className="col" style={{ gap: 10 }}>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        <b style={{ fontSize: 13 }}>받는 친구</b>
        {friends === null ? <span className="muted">불러오는 중...</span> : !friends.length ? <span className="muted">서로 친구인 사람이 없어요. Y 메뉴 「친구」에서 친구를 맺어 보세요.</span>
          : friends.map(f => <button key={f.username} className={`btn small${to === f.username ? ' primary' : ''}`} onClick={() => setTo(f.username)}>{f.online ? '🟢 ' : ''}{f.username}</button>)}
      </div>
      <div className="row" style={{ gap: 6 }}>
        {KINDS.map(([k, l]) => <button key={k} className={`btn small${kind === k ? ' primary' : ''}`} onClick={() => { setKind(k); setItem(''); setN(k === 'tp' ? GIFT_MIN_TP : 1); }}>{l}</button>)}
      </div>
      {kind !== 'tp' && (
        <div className="row" style={{ gap: 6, flexWrap: 'wrap', maxHeight: 220, overflowY: 'auto' }}>
          {!items.length && <span className="muted" style={{ fontSize: 12 }}>{kind === 'good' ? '창고나 가방에 농장 생산물이 없어요.' : kind === 'ball' ? '가진 볼이 없어요.' : '놓지 않은 가구가 없어요. 놓은 가구는 치운 뒤에 보낼 수 있어요.'}</span>}
          {items.map(x => (
            <button key={x.id} className={`btn small${item === x.id ? ' primary' : ''}`} onClick={() => { setItem(x.id); setN(1); }}>
              {x.icon && <img src={x.icon} alt="" width={22} height={22} style={{ imageRendering: 'pixelated' }} />}{x.name} ×{x.have}
            </button>
          ))}
        </div>
      )}
      {it && (
        <div className="row" style={{ gap: 8, alignItems: 'center' }}>
          <span style={{ fontSize: 13 }}>수량</span>
          <QtyInput value={n} set={setN} min={kind === 'tp' ? GIFT_MIN_TP : 1} max={Math.max(kind === 'tp' ? GIFT_MIN_TP : 1, max)} step={kind === 'tp' ? 100 : 1} unit={kind === 'tp' ? 'TP' : '개'} width={kind === 'tp' ? 100 : 72} />
          <span className="muted" style={{ fontSize: 12 }}>가진 것 {kind === 'tp' ? tpText(have) : `${have}개`}</span>
        </div>
      )}
      <input className="input" placeholder="한마디 (선택, 60자까지)" maxLength={60} value={note} onChange={e => setNote(e.target.value)} />
      <div className="spread">
        <span className="muted" style={{ fontSize: 12 }}>{why ?? `${to}에게 ${eul(giftName({ kind, item: it, n }))} 보내요.`}</span>
        <button className="btn primary" disabled={!!why || busy} onClick={async () => { if ((await askYes(`${to}에게 ${eul(giftName({ kind, item: it, n }))} 보낼까요? 친구가 받기 전에는 거둬들일 수 있어요.`))) onSend(to, kind, it, n, note); }}>보내기</button>
      </div>
    </div>
  );
}
