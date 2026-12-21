// 대장간 의뢰 게시판 (game/forgeBoard.ts): the shared board, first come first served. Online, the server says which orders
// someone already took (or is repairing right now); taking one asks the server first. Offline it is this save's own board.
import { useEffect, useState } from 'react';
import { useApp, toast } from '../store';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { eul } from '../../game/battle/josa';
import { tpText } from '../../game/tp';
import { api, ApiError } from '../../net/api';
import type { Meta } from '../../game/types';
import { findRecipe, type ForgeState } from '../../game/forge';
import { BOARD, boardPerDay, BOARD_TP_CAP, paidToday, KINDS, boardAt, deliverBlock, deliverOrder, doneToday, lineText, payOf, type BoardOrder, type Kind } from '../../game/forgeBoard';
import { productSrc } from './ForgeGame';
import { Pic, ORE_PIC } from './orePic';

const clock = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const KIND_COLOR: Record<Kind, string> = { repair: '#6b8bb8', rush: '#d8453b', order: '#4a8a5c', ore: '#8a6a3c', held: '#7a5cb0', bulk: '#c07a2c', decor: '#3c8a8a', fine: '#c8901c', big: '#b03c7a' };

export function ForgeBoard({ meta, onRepair }: { meta: Meta; onRepair: (o: BoardOrder) => void }) {
  const online = useApp(s => !!(s.account && !s.account.offline));
  const [now, setNow] = useState(Date.now());
  const [skew, setSkew] = useState(0);                                  // server clock - ours
  const [shared, setShared] = useState<{ done: Set<string>; busy: Set<string> }>({ done: new Set(), busy: new Set() });
  const [filter, setFilter] = useState<Kind | 'all'>('all');
  const [asking, setAsking] = useState<string | null>(null);
  const refresh = () => {
    if (!online) return;
    void api.forgeBoard().then(r => { setSkew(r.now - Date.now()); setShared({ done: new Set(r.done), busy: new Set(r.busy) }); }, () => undefined);
  };
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  useEffect(() => { refresh(); const t = setInterval(refresh, 15_000); return () => clearInterval(t); }, [online]);  // eslint-disable-line react-hooks/exhaustive-deps
  const t = now + skew;
  const f: ForgeState = meta.works?.forge ?? { ore: {}, xp: 0, goods: [] };
  const list = boardAt(t).filter(o => filter === 'all' || o.kind === filter);
  // Ask the server first (online): someone else may have been quicker. A network failure goes on locally.
  const ask = async (o: BoardOrder, how: 'claim' | 'take'): Promise<boolean> => {
    if (!online) return true;
    setAsking(o.id);
    try { await (how === 'claim' ? api.forgeClaim(o.id) : api.forgeTake(o.id)); return true; }
    catch (e) {
      if (e instanceof ApiError && e.status === 409) { sfx('weak'); toast(e.message || '다른 사람이 먼저 맡았어요.'); refresh(); return false; }
      return true;
    } finally { setAsking(null); }
  };
  const deliver = async (o: BoardOrder) => {
    if (!(await ask(o, 'take'))) return;
    let pay = 0;
    updateSlot(s => { pay = deliverOrder(s.meta, o, Date.now() + skew); });
    if (pay) { sfx(o.kind === 'big' || o.kind === 'fine' ? 'level' : 'buy'); toast(`${o.client}의 ${eul(BOARD[o.kind].name)} 마쳤다! 사례로 ${tpText(pay)}를 받았다.`); }
    refresh();
  };
  const repair = async (o: BoardOrder) => {
    if (!(await ask(o, 'claim'))) return;
    sfx('confirm');
    onRepair(o);
  };
  const done = doneToday(f);
  return (
    <div className="col" style={{ gap: 8 }}>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        <span className="muted grow" style={{ fontSize: 12 }}>
          {online ? '광장 모두가 함께 보는 게시판이에요. 먼저 맡는 사람이 임자!' : '오프라인: 혼자 보는 게시판이에요.'} 오늘 <b>{done}</b> / {boardPerDay(meta)}건 · 사례 {tpText(paidToday(f))} / {tpText(BOARD_TP_CAP)}
        </span>
      </div>
      <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
        {(['all', ...KINDS] as const).map(k => (
          <button key={k} className={'chip' + (filter === k ? ' on' : '')} style={{ cursor: 'pointer', fontWeight: filter === k ? 700 : 400 }} onClick={() => setFilter(k)}>
            {k === 'all' ? '전체' : BOARD[k].name}
          </button>
        ))}
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 6 }}>
        {list.map(o => {
          const left = o.ends - t, takenHere = shared.done.has(o.id), busy = shared.busy.has(o.id);
          const block = (f.taken ?? []).includes(o.id) ? '완료' : takenHere ? '맡겨짐' : busy ? '수리 중' : deliverBlock(meta, o, t);
          return (
            <div key={o.id} className="card col" style={{ gap: 4, padding: 8, opacity: block && block !== '물건 없음' && !block.startsWith('Lv') ? 0.55 : 1, cursor: 'default' }}>
              <div className="row" style={{ gap: 6, alignItems: 'center' }}>
                <span className="chip" style={{ background: KIND_COLOR[o.kind], color: '#fff', borderColor: 'transparent' }}>{BOARD[o.kind].name}</span>
                <b className="grow" style={{ fontSize: 13 }}>{o.client}</b>
                <span className="num muted" style={{ fontSize: 12 }} title="게시판에서 내려가기까지">⏱ {clock(left)}</span>
              </div>
              {o.lines.map((l, i) => {
                const r = l.recipe ? findRecipe(l.recipe) : undefined;
                return (
                  <div key={i} className="row" style={{ gap: 6, alignItems: 'center', fontSize: 12 }}>
                    {r ? <img src={productSrc(r)} alt="" width={24} height={24} style={{ imageRendering: 'pixelated', objectFit: 'contain' }} /> : <Pic k={ORE_PIC[l.ore!]} scale={1} />}
                    <span>{o.kind === 'repair' ? `무뎌진 ${r!.name} 수리 (${['보통', '좋음', '훌륭함', '명품'][l.min]} 이상)` : lineText(l)}</span>
                  </div>
                );
              })}
              <div className="row" style={{ gap: 6, alignItems: 'center' }}>
                <span className="grow" style={{ fontSize: 12 }}>사례 <b>{tpText(payOf(meta, o))}</b>{o.kind === 'repair' || o.lines.some(l => l.recipe && !findRecipe(l.recipe)!.held && !findRecipe(l.recipe)!.decor) ? '~' : ''}</span>
                <button className="btn small primary" disabled={!!block || asking === o.id} onClick={() => void (o.kind === 'repair' ? repair(o) : deliver(o))}>
                  {block ?? (o.kind === 'repair' ? '수리하기' : '건네기')}
                </button>
              </div>
            </div>
          );
        })}
      </div>
      <span className="muted" style={{ fontSize: 11 }}>의뢰는 종류마다 1~30분마다 바뀌어요(수리는 1분). 더 좋은 품질로 건네면 사례가 늘고, 수리는 솜씨만큼 받아요. 하루에 {boardPerDay(meta)}건, 사례 {tpText(BOARD_TP_CAP)}까지 맡을 수 있어요(넘기는 의뢰는 다 받아요).</span>
    </div>
  );
}
