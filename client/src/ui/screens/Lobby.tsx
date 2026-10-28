import { useApp, go, setState } from '../store';
import { Sprite, AvatarImage } from '../components/Sprite';
import { TITLES } from '../../game/meta';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { setSetupAug } from './Setup';
import { AugBar } from '../components/Augments';
import { SOLO } from '../../game/augments/run';
import { useEffect, useState } from 'react';
import { TownLobby } from './TownLobby';
import { Modal } from '../components/bits';
import { AvatarPicker } from '../components/AvatarPicker';
import { boxCount } from '../../game/storage';

export function Lobby() {
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [mode, setMode] = useState<'town' | 'menu'>(() => { try { return localStorage.getItem('pt:lobby') === 'menu' ? 'menu' : 'town'; } catch { return 'town'; } });
  useEffect(() => { try { localStorage.setItem('pt:lobby', mode); } catch { /* storage off */ } }, [mode]);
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
        <span className="chip">BP {meta.bp}</span>
        {meta.asdal?.starter && <span className="chip" title="아스달 모험에서 쓰는 돈">{(meta.asdal.money ?? 0).toLocaleString()}원</span>}
        <span className="chip">도감 {meta.caught.length}</span>
        <span className="chip">정복 {meta.clears}</span>
        <button className="btn small" onClick={() => setAvatarOpen(true)}>아바타 변경</button>
        <button className="btn small dark" onClick={() => { setState({ slot: null }); go('slots'); }}>기록 변경</button>
      </div>
      <div className="tabs">
        <button className={'tab' + (mode === 'town' ? ' on' : '')} onClick={() => setMode('town')}>마을</button>
        <button className={'tab' + (mode === 'menu' ? ' on' : '')} onClick={() => setMode('menu')}>전체 메뉴</button>
        {run && <button className="btn small primary" style={{ marginLeft: 'auto' }} onClick={() => { sfx('confirm'); go('map'); }}>이어서 오르기 (스테이지 {run.stage})</button>}
      </div>
      {mode === 'town' ? <TownLobby slot={slot} admin={admin} notices={notices ?? []} onAvatar={() => setAvatarOpen(true)} /> : (<>

      <div className="box col" style={{ gap: 12 }}>
        <div className="spread">
          <div className="col" style={{ gap: 2 }}>
            <h2>{run?.options.augments ? '증강 등반 (진행 중)' : '기본 등반'}</h2>
            <p className="muted">10스테이지, 200층의 탑을 혼자 오른다.</p>
            {run?.aug && <AugBar keys={run.aug.owned[SOLO] ?? []} />}
          </div>
          {run && (
            <div className="row">
              {run.party.slice(0, 6).map(m => <Sprite key={m.uid} species={m.species} size={40} shiny={m.shiny} />)}
            </div>
          )}
        </div>
        <div className="row">
          {run ? (
            <>
              <button className="btn primary" onClick={() => { sfx('confirm'); go('map'); }}>이어서 오르기 (스테이지 {run.stage})</button>
              <button className="btn small dark" onClick={() => { updateSlot(s => { if (s.run) s.run.status = 'lost'; }); go('end'); }}>이번 등반 포기</button>
            </>
          ) : (
            <button className="btn primary" onClick={() => { sfx('confirm'); setSetupAug(false); go('setup'); }}>등반 시작</button>
          )}
        </div>
      </div>

      <div className="box col" style={{ gap: 8 }}>
        <div className="col" style={{ gap: 2 }}>
          <h2>증강 등반</h2>
          <p className="muted">시작할 때와 스테이지를 오를 때마다 실버·골드·프리즘 증강을 하나씩 고른다. 적 트레이너도 증강을 가지고 나온다. 끝나면 증강은 사라진다.</p>
        </div>
        <div className="row">
          <button className="btn primary" disabled={!!run} onClick={() => { sfx('confirm'); setSetupAug(true); go('setup'); }}>증강 등반 시작</button>
          <button className="btn" onClick={() => go('augdex')}>증강 도감</button>
          {run && <span className="muted" style={{ fontSize: 12 }}>진행 중인 등반을 끝내야 시작할 수 있어요.</span>}
        </div>
      </div>

      {notices?.map(n => (
        <div key={n.id} className="box col notice" style={{ gap: 2 }}>
          <b>📢 {n.title}</b>
          <span style={{ fontSize: 13, whiteSpace: 'pre-line' }}>{n.body}</span>
        </div>
      ))}
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))' }}>
        {admin && <LobbyCard title="관리자" desc="오류 신고, 이벤트 레이드, 공지 관리" onClick={() => go('admin')} />}
        <LobbyCard title="멀티플레이" desc="친구와 협동하거나 대전한다." onClick={() => go('multi')} />
        <LobbyCard title="도감" desc={`${meta.caught.length}종 포획 · ${meta.seen.length}종 발견`} onClick={() => go('dex')} />
        <LobbyCard title="패시브 해금" desc={`${meta.passives?.length ?? 0}종 해금 · 원래 특성과 함께 발동`} onClick={() => go('passives')} />
        <LobbyCard title="알기술 해금" desc="BP로 알기술을 영구 해금한다." onClick={() => go('eggshop')} />
        <LobbyCard title="외부 박스" desc={`${meta.storage ? boxCount(meta.storage) : 0} / ${meta.storage?.capacity ?? 2}마리 · 육성한 포켓몬 관리`} onClick={() => go('storage')} />
        <LobbyCard title="PvP 배틀" desc={`외부 박스 포켓몬으로 싱글·더블 · ${meta.pvp?.wins ?? 0}승 ${meta.pvp?.losses ?? 0}패`} onClick={() => go('pvp')} />
        <LobbyCard title="테라 레이드" desc="몇 시간마다 바뀌는 강한 포켓몬에 도전하고 잡는다." onClick={() => go('raid')} />
        <LobbyCard title="피라미드 탐사" desc="대여 포켓몬으로 무덤방을 내려가며 다이맥스 포켓몬과 싸운다. 맨 끝에는 전설이." onClick={() => go('pyramid')} />
        <LobbyCard title="포켓몬 교환" desc="외부 박스의 포켓몬을 1:1로 교환한다." onClick={() => go('trade')} />
        <LobbyCard title="친구" desc="친구 추가, 접속 확인, 방 초대" onClick={() => go('friends')} />
        <LobbyCard title="BP 상점" desc={`BP ${meta.bp} · 도구 구매, 박스 확장`} onClick={() => go('bpshop')} />
        <LobbyCard title="트레이너 카드" desc="대표 포켓몬 6마리와 기록을 친구에게 보여 준다." onClick={() => go('card')} />
        <LobbyCard title="컬렉션" desc={`이로치 ${meta.shinyDex?.length ?? 0}종 · 증표와 리본`} onClick={() => go('collection')} />
        <LobbyCard title="등반 기록" desc={`${meta.history?.length ?? 0}회 기록 · 최고 스테이지 ${meta.bestStage}`} onClick={() => go('history')} />
        <LobbyCard title="업적 · 칭호" desc={`${meta.achievements.length}개 달성`} onClick={() => go('achievements')} />
        <LobbyCard title="설정" desc="소리, 화면, 텍스트 속도" onClick={() => go('settings')} />
      </div>
      </>)}
      {avatarOpen && (
        <Modal title="아바타 변경" onClose={() => setAvatarOpen(false)}>
          <AvatarPicker meta={meta} current={slot.character.avatar} onPick={a => { updateSlot(s => { s.character.avatar = a; }); setAvatarOpen(false); }} />
        </Modal>
      )}
    </div>
  );
}

function LobbyCard({ title, desc, onClick }: { title: string; desc: string; onClick: () => void }) {
  return (
    <button className="card" onClick={() => { sfx('select'); onClick(); }} style={{ padding: 14 }}>
      <h3>{title}</h3>
      <span className="muted" style={{ fontSize: 12 }}>{desc}</span>
    </button>
  );
}
