import { useApp, go } from '../store';
import { AvatarImage } from '../components/Sprite';
import { TITLES } from '../../game/meta';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { useState } from 'react';
import { TownLobby } from './TownLobby';
import { Modal } from '../components/bits';
import { heroAvatar } from '../avatars';
import { AvatarPicker } from '../components/AvatarPicker';

export function Lobby() {
  const [avatarOpen, setAvatarOpen] = useState(false);
  const slot = useApp(s => (s.slot !== null ? s.slots[s.slot] : null));
  const notices = useApp(s => s.notices);
  const admin = useApp(s => !!s.account?.admin);
  if (!slot) return null;
  const run = slot.run?.status === 'active' ? slot.run : undefined;
  const meta = slot.meta;

  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="topbar">
        <AvatarImage avatar={slot.character.avatar} size={64} />
        <div className="col grow" style={{ gap: 0, minWidth: 110 }}>
          <h2>{slot.character.name}</h2>
          <span className="muted" style={{ fontSize: 12 }}>{meta.title ? `「${TITLES[meta.title]}」` : '칭호 없음'}</span>
        </div>
        <span className="chip">{(meta.tp ?? 0).toLocaleString()} TP</span>
        <span className="chip">도감 {meta.caught.length}</span>
        <span className="chip">정복 {meta.clears}</span>
        <button className="btn small" onClick={() => setAvatarOpen(true)}>아바타 변경</button>
        <button className="btn small dark" onClick={() => go('slots')}>기록 관리</button>
      </div>
      {run && <div className="row"><button className="btn small primary" style={{ marginLeft: 'auto' }} onClick={() => { sfx('confirm'); go('map'); }}>이어서 오르기 (스테이지 {run.stage})</button></div>}
      <TownLobby slot={slot} admin={admin} notices={notices ?? []} onAvatar={() => setAvatarOpen(true)} />
      {avatarOpen && (
        <Modal title="아바타 변경" onClose={() => setAvatarOpen(false)}>
          <AvatarPicker meta={meta} current={slot.character.avatar} onPick={a => { updateSlot(s => { s.character.avatar = a; s.meta.townLook = heroAvatar(a) ?? s.meta.townLook; }); setAvatarOpen(false); }} />
        </Modal>
      )}
    </div>
  );
}
