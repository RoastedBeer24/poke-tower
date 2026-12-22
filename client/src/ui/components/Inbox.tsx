// 알림함 (X menu, game/inbox.ts): carried-over TP paid, achievements earned and gifts to claim (받기), newest first. Opening it reads them all;
// the ones new since the last look are marked.
import { useEffect, useState } from 'react';
import { useApp, toast } from '../store';
import { sfx } from '../audio';
import { addTp, tpText } from '../../game/tp';
import { updateSlot } from '../save';
import { markInboxRead, isUnread, isGiftWaiting, claimGift } from '../../game/inbox';
import { Modal } from './bits';

const when = (at: number) => {
  const d = new Date(at);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getMonth() + 1}/${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}`;
};

export function Inbox({ onClose }: { onClose: () => void }) {
  const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]?.meta : undefined));
  // What was read before this opening (marked as new in the list).
  const [fresh] = useState(() => new Set((meta?.inbox ?? []).filter(i => meta && isUnread(meta, i)).map(i => i.id)));
  useEffect(() => { updateSlot(s => markInboxRead(s.meta)); }, []);
  const list = [...(meta?.inbox ?? [])].reverse();
  return (
    <Modal title="알림함" onClose={onClose}>
      <div className="col" style={{ gap: 6, maxWidth: 760, minWidth: 'min(560px, 86vw)' }}>
        {!list.length && <span className="muted">아직 알림이 없어요. 업적을 달성하거나 선물이 오면 여기에 남아요.</span>}
        {list.map(i => (
          <div key={i.id} className="box inbox-row" style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '8px 10px' }}>
            <span aria-hidden style={{ fontSize: 20 }}>{i.kind === 'ach' ? '🏆' : i.kind === 'gift' ? '🎁' : i.kind === 'note' ? '🏡' : '💰'}</span>
            <div className="col grow" style={{ gap: 2, minWidth: 0 }}>
              <span>{fresh.has(i.id) && <b className="inbox-new">새 알림 </b>}{i.text}</span>
              <span className="muted num" style={{ fontSize: 11 }}>{when(i.at)}{i.tp ? ` · +${i.tp.toLocaleString()} TP` : ''}{i.gift ? ` · 선물 ${tpText(i.gift)}${i.got ? ' (받음)' : ''}` : ''}</span>
            </div>
            {isGiftWaiting(i) && <button className="btn small primary" onClick={() => {
              let got = 0;
              updateSlot(s => { got = claimGift(s.meta, i.id); if (got) addTp(s.meta, got, 'gift'); });
              if (got) { sfx('buy'); toast(`선물 ${tpText(got)}를 받았다!`); }
            }}>받기</button>}
          </div>
        ))}
        {list.length > 0 && <span className="muted" style={{ fontSize: 11 }}>최근 {list.length}개까지 보관돼요 (최대 100개).</span>}
      </div>
    </Modal>
  );
}
