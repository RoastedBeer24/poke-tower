import { eul } from '../../game/battle/josa';
import { Kbd } from '../components/Kbd';
import { useEffect, useState } from 'react';
import { useApp, go, toast } from '../store';
import { api, type Friend } from '../../net/api';
import { currentRoom, syncHistory } from '../social';
import { currentSlot } from '../store';
import { sfx } from '../audio';
import { FriendProfile } from './Card';
import { askYes } from '../ask';

const KIND_KO: Record<string, string> = { coop: '협동', versus: '대전', pvp: 'PvP', trade: '교환', luck: '운빨 대전', house: '배틀하우스', pwt: '월드 토너먼트' };
const ago = (t: number) => {
  if (!t) return '접속 기록 없음';
  const m = Math.floor((Date.now() - t) / 60000);
  return m < 60 ? `${m}분 전` : m < 1440 ? `${Math.floor(m / 60)}시간 전` : `${Math.floor(m / 1440)}일 전`;
};

/** Friends list (account-wide, so it is the same in every save slot). */
export function FriendsScreen() {
  const account = useApp(s => s.account);
  const [list, setList] = useState<Friend[] | null>(null);
  const [name, setName] = useState('');
  const [view, setView] = useState<string | null>(null);
  const room = currentRoom();
  const load = () => api.friends().then(r => setList(r.friends)).catch(() => setList([]));
  useEffect(() => {
    if (account && !account.offline) {
      void load();
      syncHistory(currentSlot()?.meta.history, currentSlot()?.meta);
    }
    const t = setInterval(() => void load(), 30_000);
    return () => clearInterval(t);
  }, [account]);
  const frame = (body: React.ReactNode) => (
    <div className="col" style={{ gap: 12, maxWidth: 640, width: '100%', alignSelf: 'center' }}>
      <div className="spread"><h1>친구</h1><button className="btn" onClick={() => go('lobby')}><Kbd k="Esc" />돌아가기</button></div>
      {body}
    </div>
  );
  if (!account || account.offline) return frame(<div className="box"><p>친구 기능은 로그인해야 쓸 수 있어요.</p></div>);
  const add = async (u: string) => {
    try {
      await api.addFriend(u);
      sfx('confirm');
      toast(`${u}에게 친구 요청을 보냈어요.`);
      setName('');
      void load();
    } catch (e) {
      toast((e as Error).message);
    }
  };
  const sorted = [...(list ?? [])].sort((a, b) => Number(b.online) - Number(a.online) || a.username.localeCompare(b.username));
  return frame(
    <>
      <div className="box col" style={{ gap: 8 }}>
        <b>친구 추가</b>
        <div className="row">
          <input id="friend-name" type="text" placeholder="상대 아이디" value={name} onChange={e => setName(e.target.value)} style={{ maxWidth: 220 }} />
          <button className="btn primary" disabled={name.trim().length < 3} onClick={() => add(name.trim())}>요청 보내기</button>
        </div>
        <span className="muted" style={{ fontSize: 12 }}>내 아이디: <b>{account.username}</b> · 서로 요청하면 친구가 돼요. 친구 목록은 계정에 저장돼서 어느 세이브에서든 같아요.</span>
        {room && <span style={{ fontSize: 12 }}>지금 {KIND_KO[room.kind]} 방({room.code})에 있어요. 친구에게 초대를 보낼 수 있어요.</span>}
      </div>
      {view && <FriendProfile username={view} onClose={() => setView(null)} />}
      <div className="box col" style={{ gap: 6 }}>
        <b>목록</b>
        {list === null && <span className="muted">불러오는 중...</span>}
        {list?.length === 0 && <span className="muted">아직 친구가 없어요.</span>}
        {sorted.map(f => (
          <div key={f.username} className="row" style={{ flexWrap: 'nowrap', fontSize: 13 }}>
            <span className={'dot' + (f.online ? ' on' : '')} aria-label={f.online ? '접속 중' : '접속 안 함'} />
            <b className="grow">{f.username}</b>
            <span className="muted" style={{ fontSize: 11 }}>{f.status === 'friend' ? (f.online ? '접속 중' : ago(f.lastSeen)) : f.status === 'sent' ? '요청 보냄' : '요청 받음'}</span>
            {f.status === 'received' && <button className="btn small primary" onClick={() => add(f.username)}>수락</button>}
            {f.status === 'friend' && room && <button className="btn small primary" onClick={() => api.invite(f.username, room.code, room.kind).then(() => toast(`${f.username}에게 초대를 보냈어요.`), e => toast((e as Error).message))}>초대</button>}
            {f.status === 'friend' && <button className="btn small" onClick={() => setView(f.username)}>프로필</button>}
            <button className="btn small dark" onClick={async () => { if ((await askYes(`${eul(f.username)} 목록에서 지울까요?`))) void api.removeFriend(f.username).then(load); }}>삭제</button>
          </div>
        ))}
      </div>
    </>,
  );
}
