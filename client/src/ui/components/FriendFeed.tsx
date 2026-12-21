// 친구 소식 (Y menu, game/feed.ts): what mutual friends did lately (server /feed, the last 50 of 14 days). Online only.
import { useEffect, useState } from 'react';
import { useApp } from '../store';
import { api } from '../../net/api';
import { readableFeed, agoText, type FeedEvent } from '../../game/feed';
import { Modal } from './bits';

const ICON: Record<string, string> = { streak: '🔥', ach: '🏆', scout: '✨', house: '🏡' };

export function FriendFeed({ onClose }: { onClose: () => void }) {
  const offline = useApp(s => !s.account || s.account.offline);
  const [events, setEvents] = useState<FeedEvent[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (offline) return;
    let live = true;
    api.feed().then(r => { if (live) setEvents(r.events); }, e => { if (live) setErr((e as Error).message || '소식을 불러오지 못했어요.'); });
    return () => { live = false; };
  }, [offline]);
  const rows = events ? readableFeed(events) : [];
  return (
    <Modal title="친구 소식" onClose={onClose}>
      <div className="col" style={{ gap: 6, maxWidth: 760, minWidth: 'min(560px, 86vw)' }}>
        {offline ? <span className="muted">친구 소식은 온라인에서만 볼 수 있어요. 로그인해서 플레이하면 서로 친구인 사람들의 소식이 여기에 모여요.</span>
          : err ? <span className="muted">{err}</span>
          : !events ? <span className="muted">불러오는 중...</span>
          : !rows.length ? <span className="muted">최근 2주 동안 친구들의 소식이 없어요. 서로 친구가 되면 연승 기록, 업적, 희귀한 영입, 집 늘리기 소식이 여기에 올라와요.</span>
          : rows.map(({ e, text }, i) => (
            <div key={`${e.user}:${e.at}:${i}`} className="box" style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '8px 10px' }}>
              <span aria-hidden style={{ fontSize: 20 }}>{ICON[e.kind] ?? '•'}</span>
              <div className="col grow" style={{ gap: 2, minWidth: 0 }}>
                <span>{text}</span>
                <span className="muted" style={{ fontSize: 11 }}>{agoText(e.at)}</span>
              </div>
            </div>
          ))}
      </div>
    </Modal>
  );
}
