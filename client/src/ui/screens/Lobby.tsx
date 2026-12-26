import { useApp, go, getState, setState } from '../store';
import { AvatarImage } from '../components/Sprite';
import { TITLES } from '../../game/meta';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { useEffect, useState } from 'react';
import { TownLobby } from './TownLobby';
import { Modal } from '../components/bits';
import { heroAvatar } from '../avatars';
import { AvatarPicker } from '../components/AvatarPicker';

/** A PC window with room for the big town (the same line as styles.css `.lobby-big`). */
const WIDE = '(pointer: fine) and (min-width: 900px) and (min-height: 600px)';
function useWide(): boolean {
  const [on, setOn] = useState(() => matchMedia(WIDE).matches);
  useEffect(() => { const m = matchMedia(WIDE), f = () => setOn(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return on;
}

export function Lobby() {
  const [avatarOpen, setAvatarOpen] = useState(false);
  const slot = useApp(s => (s.slot !== null ? s.slots[s.slot] : null));
  const notices = useApp(s => s.notices);
  const admin = useApp(s => !!s.account?.admin);
  const zoom = useApp(s => s.settings.townZoom ?? 0);
  const wide = useWide(), big = useApp(s => s.settings.townBig !== false) && wide;
  if (!slot) return null;
  const run = slot.run?.status === 'active' ? slot.run : undefined;
  const meta = slot.meta;

  // 광장 큰 화면 (owner's pick 24): on a PC the town fills the window and this bar floats over it as a slim strip.
  const zoomTo = () => { const z = getState().settings.townZoom ?? 0; setState({ settings: { ...getState().settings, townZoom: z === 0 ? 2 : z === 4 ? 0 : ((z + 1) as 3 | 4) } }); };
  const strip = (
    <div className="topbar over">
      <AvatarImage avatar={slot.character.avatar} size={34} />
      <b className="over-name">{slot.character.name}</b>
      <span className="chip">{(meta.tp ?? 0).toLocaleString()} TP</span>
      <span className="chip">도감 {meta.caught.length}</span>
      {run && <button className="btn small primary" onClick={() => { sfx('confirm'); go('map'); }}>이어서 오르기 ({run.stage})</button>}
      <button className="btn small dark" title="마을 확대 배율 바꾸기" onClick={zoomTo}>🔍 {zoom ? `${zoom}배` : '자동'}</button>
      <button className="btn small dark" title="마을을 예전 크기로 보기" onClick={() => setState({ settings: { ...getState().settings, townBig: false } })}>작은 화면</button>
      <button className="btn small dark" onClick={() => setAvatarOpen(true)}>아바타</button>
      <button className="btn small dark" onClick={() => go('slots')}>기록</button>
    </div>
  );
  return (
    <div className={'col' + (big ? ' lobby-big' : '')} style={{ gap: 14 }}>
      {big ? strip : <div className="topbar">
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
        {wide && <button className="btn small dark" onClick={() => setState({ settings: { ...getState().settings, townBig: true } })}>큰 화면</button>}
      </div>}
      {!big && run && <div className="row"><button className="btn small primary" style={{ marginLeft: 'auto' }} onClick={() => { sfx('confirm'); go('map'); }}>이어서 오르기 (스테이지 {run.stage})</button></div>}
      <TownLobby slot={slot} admin={admin} notices={notices ?? []} onAvatar={() => setAvatarOpen(true)} />
      {avatarOpen && (
        <Modal title="아바타 변경" onClose={() => setAvatarOpen(false)}>
          <AvatarPicker meta={meta} current={slot.character.avatar} onPick={a => { updateSlot(s => { s.character.avatar = a; s.meta.townLook = heroAvatar(a) ?? s.meta.townLook; }); setAvatarOpen(false); }} />
        </Modal>
      )}
    </div>
  );
}
