import { useEffect, useState } from 'react';
import { api, type Friend } from '../../net/api';
import { useApp, toast } from '../store';
import type { RoomKind } from '../social';

/** Inside a room: invite friends without leaving it. */
export function InviteFriends({ code, kind }: { code: string; kind: RoomKind }) {
  const account = useApp(s => s.account);
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<Friend[]>([]);
  const [sent, setSent] = useState<string[]>([]);
  useEffect(() => {
    if (open) void api.friends().then(r => setList(r.friends.filter(f => f.status === 'friend')), () => setList([]));
  }, [open]);
  if (!account || account.offline) return null;
  return (
    <div className="col" style={{ gap: 4 }}>
      <button className="btn small" onClick={() => setOpen(!open)}>{open ? '닫기' : '친구 초대'}</button>
      {open && (
        <div className="box col" style={{ gap: 4 }}>
          {!list.length && <span className="muted" style={{ fontSize: 12 }}>서로 친구인 사람이 없어요. 로비의 친구 화면에서 추가하세요.</span>}
          {[...list].sort((a, b) => Number(b.online) - Number(a.online)).map(f => (
            <div key={f.username} className="row" style={{ flexWrap: 'nowrap', fontSize: 13 }}>
              <span className={'dot' + (f.online ? ' on' : '')} />
              <span className="grow">{f.username}</span>
              <button className="btn small primary" disabled={sent.includes(f.username)} onClick={() => api.invite(f.username, code, kind).then(() => { setSent(s => [...s, f.username]); toast(`${f.username}에게 초대를 보냈어요.`); }, e => toast((e as Error).message))}>{sent.includes(f.username) ? '보냄' : '초대'}</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
