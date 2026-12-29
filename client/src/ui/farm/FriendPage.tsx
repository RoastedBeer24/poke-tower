// 관리 모드's page of friends: whose farm to look at, whose plan to copy, whom to send a hand, what they wrote.
import { useEffect, useMemo, useState } from 'react';
import { api } from '../../net/api';
import { useApp, toast } from '../store';
import { cleanFarmView, copyPlan, cropsOfView, handOf, lend, type FarmView } from '../../game/farm/friend';
import { levelOfXp } from '../../game/farm/build';
import { skillsOf, bestJobs } from '../../game/farm/work';
import { boxSearchMatch } from '../../game/storage';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import type { Mon } from '../../game/types';
import { BookWrite } from '../components/HomeParts';
import { bookNow, onBook, pullHands } from './farmNet';
import { Head, JOB_ICON, MonPic, act, durText, monName, useFarmNow } from './kit';

export function FriendPage({ onVisit }: { onVisit?: (owner: string, v: FarmView) => void }) {
  const { meta, f } = useFarmNow(), online = useApp(s => !!s.account && !s.account.offline), [names, setNames] = useState<string[] | null>(null), [views, setViews] = useState<Record<string, FarmView | null>>({}), [send, setSend] = useState<string | null>(null), [write, setWrite] = useState<string | null>(null), [q, setQ] = useState(''), [book, setBook] = useState(bookNow());
  useEffect(() => { if (!online) return; let on = true; void api.friends().then(r => { if (on) setNames(r.friends.filter(x => x.status === 'friend').map(x => x.username)); }).catch(() => { if (on) setNames([]); }); void pullHands(); const off = onBook(() => setBook(bookNow())); return () => { on = false; off(); }; }, [online]);
  const get = async (n: string): Promise<FarmView | null> => { if (n in views) return views[n]!; try { const v = cleanFarmView((await api.homeGet(n)).view); setViews(x => ({ ...x, [n]: v })); if (!v) toast(`${n}님의 농장은 아직 볼 수 없어요.`); return v; } catch (e) { toast((e as Error).message); return null; } };
  const all = useMemo(() => (meta.storage?.mons ?? []).filter(m => !m.trialDay), [meta.storage?.mons.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const hand = async (m: Mon) => { const to = send!; const v = await get(to); if (!v) return; setSend(null); try { await api.homeHand(to, handOf(m)); updateSlot(s => lend(s.meta, m, to, cropsOfView(v))); sfx('confirm'); toast(`${monName(m)}을(를) ${to}님의 농장으로 보냈어요.`); } catch (e) { toast((e as Error).message); } };
  const away = f.lent && all.find(m => m.uid === f.lent!.u), now = Date.now();
  if (!online) return <div className="fm-card"><Head t="친구 농장" sub="온라인으로 접속하면 친구의 농장을 구경하고 일손을 보낼 수 있어요." /></div>;
  return (
    <div className="fm-two">
      <div className="col" style={{ gap: 12 }}>
        <div className="fm-card"><Head t="친구 농장" sub="서로 친구인 사람의 농장을 울타리 밖에서 구경해요." />
          {names === null ? <p className="muted">불러오는 중이에요.</p> : !names.length ? <p className="muted">아직 친구가 없어요. Y 메뉴의 「친구」에서 맺어 보세요.</p> : names.map(n => { const v = views[n]; return (
            <div key={n} className="fm-rule"><span className="grow"><b>{n}</b>{v && <span>농사 레벨 {levelOfXp(v.xp)} · {v.zones}구역 · 일꾼 {v.crew.length}마리</span>}</span>
              {onVisit && <button className="btn small primary" onClick={() => void get(n).then(x => { if (x) onVisit(n, x); })}>구경</button>}
              <button className="btn small" disabled={!!f.lent} onClick={() => setSend(send === n ? null : n)}>일손 보내기</button>
              <button className="btn small" onClick={() => void get(n).then(x => { if (x) act(m => copyPlan(m, n, x) || undefined, `「${n}의 밭」을 프리셋에 담았어요. 규칙 · 일정에서 쓸 수 있어요.`); })}>계획 복사</button>
              <button className="btn small" onClick={() => setWrite(n)}>방명록</button></div>); })}
        </div>
        <div className="fm-card"><Head t="일손" sub="하루 동안 친구 농장에서 일하고, 그 농장의 작물을 받아 와요. 한 번에 한 마리만 보낼 수 있어요." />
          {f.lent ? <p>{away && <MonPic sp={away.species} />} <b>{away ? monName(away) : '포켓몬'}</b> → {f.lent.to}님의 농장 <span className="muted">{durText(f.lent.end - now)} 뒤 돌아와요</span></p> : <p className="muted">보낸 일손이 없어요.</p>}
          {(f.guests ?? []).map(g => <p key={g.u}><MonPic sp={g.sp} /> <b>{monName({ nickname: g.name || undefined, species: g.sp })}</b> {g.from}님이 보낸 일손 <span className="muted">{durText(g.end - now)} 남음</span></p>)}
        </div>
      </div>
      <div className="col" style={{ gap: 12 }}>
        {send && <div className="fm-card"><Head t={`${send}님에게 보낼 포켓몬`}><input className="fm-find" value={q} onChange={e => setQ(e.target.value)} placeholder="이름, 타입, 특성" /></Head>
          <div className="fm-box">{all.filter(m => !q || boxSearchMatch(m, q.trim().split(/\s+/))).slice(0, 60).map(m => <button key={m.uid} type="button" onClick={() => void hand(m)}><MonPic sp={m.species} size={38} /><b>{monName(m)}</b><span>{bestJobs(skillsOf(m), 4).map(j => <i key={j}>{JOB_ICON[j]}{skillsOf(m)[j]}</i>)}</span></button>)}</div></div>}
        <div className="fm-card"><Head t="내 방명록" />{!book.length ? <p className="muted">아직 비어 있어요.</p> : book.map((b, i) => <p key={i}><b>{b.from}</b> {b.text} <span className="muted">{new Date(b.at).toLocaleDateString('ko-KR')}</span></p>)}</div>
      </div>
      {write && <BookWrite owner={write} onClose={() => setWrite(null)} onSend={text => { const n = write; setWrite(null); void api.homeBook(n, text).then(() => toast('방명록을 남겼어요.')).catch((e: Error) => toast(e.message)); }} />}
    </div>
  );
}
