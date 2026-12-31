import { Kbd } from '../components/Kbd';
import { PARTY_OPEN, TCG_OPEN } from '../../game/games/common';
import { InviteFriends } from '../components/InviteFriends';
import { useState } from 'react';
import { useApp, go, toast, currentSlot } from '../store';
import { useMulti } from '../multi/store';
import { createRoom, enterRoom, hostUpdate, hostStart, submitStarter, leave, lastRoom } from '../multi/lobby';
import { getRoom } from '../../net/room';
import { REGIONS, REGION_IDS } from '../../game/regions';
import type { Gimmick, RunOptions, Mon } from '../../game/types';
import { TrainerSprite } from '../components/Sprite';
import { StarterPicker } from './Starter';
import { updateSlot } from '../save';
import { newRun } from '../../game/run';
import { wireVersus } from '../multi/versusClient';
import { createVolleyRoom } from '../multi/volley';
import { createLeagueRoom } from '../multi/pleague';
import { partnerOf } from '../../game/games/pleague';
import { createCardRoom } from '../multi/cards';
import { golfRoom } from '../multi/golf';
import { hideRoom } from '../multi/hide';
import { createMaze } from '../components/maze/open';
import { createAuto } from '../components/auto/open';
import { createRaceRoom } from '../multi/raceRoom';

const GIMMICK_KO: Record<Gimmick, string> = { mega: '메가진화', z: 'Z기술', dmax: '다이맥스', tera: '테라스탈' };

export function Multi() {
  const account = useApp(s => s.account);
  const m = useMulti(s => s);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState(false);

  if (account?.offline) {
    return (
      <div className="col" style={{ gap: 12, maxWidth: 640, width: '100%', alignSelf: 'center' }}>
        <div className="spread"><h1>멀티플레이</h1><button className="btn" onClick={() => go('lobby')}><Kbd k="Esc" />돌아가기</button></div>
        <div className="box"><p>멀티플레이는 로그인해야 이용할 수 있어요. 타이틀에서 회원가입하거나 로그인하세요.</p></div>
      </div>
    );
  }
  const slot = currentSlot();
  const profile = { name: slot.character.name, avatar: slot.character.avatar };
  const me = account!.username;
  const room = m.room;
  const isHost = m.host === me;

  async function make(mode: 'coop' | 'versus') {
    setBusy(true);
    try {
      await createRoom(mode, me, profile);
    } catch {
      toast('방을 만들 수 없어요. 서버 연결을 확인하세요.');
    } finally {
      setBusy(false);
    }
  }

  async function makeCorner(kind: 'volley' | 'pleague' | 'race' | 'golf' | 'rhythm' | 'tcg' | 'shaft' | 'hide' | 'maze' | 'maze2' | 'auto' | 'party' | 'blackjack' | 'holdem') {
    setBusy(true);
    try {
      if (kind === 'volley') { await createVolleyRoom(me, profile.name); go('volleyroom'); }
      else if (kind === 'pleague') { await createLeagueRoom(me, profile.name, partnerOf(currentSlot().meta)); go('leagueroom'); }
      else if (kind === 'hide') { await hideRoom.create(me, profile.name); go('hideroom'); }
      else if (kind === 'maze') await createMaze(); else if (kind === 'maze2') await createMaze(2); else if (kind === 'auto') await createAuto(); else if (kind === 'party') await (await import('../components/party/open')).createParty();
      else if (kind === 'shaft') { const { shaftRoom } = await import('../multi/shaft'); await shaftRoom.create(me, profile.name); go('shaftroom'); }
      else if (kind === 'tcg') { const { tcgRoom } = await import('../multi/tcg'); await tcgRoom.create(me, profile.name); go('tcgroom'); }
      else if (kind === 'rhythm') { const { rhythmRoom } = await import('../multi/rhythm'); await rhythmRoom.create(me, profile.name); go('rhythmroom'); }
      else if (kind === 'golf') { await golfRoom.create(me, profile.name); go('golfroom'); }
      else if (kind === 'race') { await createRaceRoom(me, profile.name); go('raceroom'); }
      else { await createCardRoom(me, profile.name, kind); go('cardroom'); }
    } catch {
      toast('방을 만들 수 없어요. 서버 연결을 확인하세요.');
    } finally {
      setBusy(false);
    }
  }

  if (!m.code) {
    return (
      <div className="col" style={{ gap: 12, maxWidth: 640, width: '100%', alignSelf: 'center' }}>
        <div className="spread"><h1>멀티플레이</h1><button className="btn" onClick={() => go('lobby')}><Kbd k="Esc" />돌아가기</button></div>
        <div className="box col" style={{ gap: 10 }}>
          <h2>방 만들기</h2>
          <div className="row">
            <button className="btn primary" disabled={busy} onClick={() => make('coop')}>협동 방 (2인)</button>
            <button className="btn primary" disabled={busy} onClick={() => make('versus')}>대전 방 (2~8인)</button>
          </div>
          <p className="muted" style={{ fontSize: 12 }}>협동: 둘이 같은 탑을 더블배틀로 함께 오른다. 대전: 각자 오르며 스테이지마다 라이벌전, 마지막엔 챔피언 결정전.</p>
        </div>
        <div className="box col" style={{ gap: 10 }}>
          <h2>게임 코너 · 친구와 함께</h2>
          <div className="row">
            <button className="btn primary" disabled={busy} onClick={() => makeCorner('volley')}>🏐 피카츄 배구 대전 (2인)</button>
            <button className="btn primary" disabled={busy} onClick={() => makeCorner('pleague')}>🧩 퍼즐리그 대전 (2인)</button>
            {PARTY_OPEN && <button className="btn primary" disabled={busy} onClick={() => makeCorner('party')}>🎉 포켓몬 파티 (2~4인)</button>}
            <button className="btn primary" disabled={busy} onClick={() => makeCorner('maze2')}>🌌 시공의 미궁 2.0 (2인 협동)</button>
            <button className="btn primary" disabled={busy} onClick={() => makeCorner('maze')}>🌀 시공의 미궁 (2인 협동)</button>
            <button className="btn primary" disabled={busy} onClick={() => makeCorner('auto')}>♟️ 오토배틀 (2인 협동)</button>
            <button className="btn primary" disabled={busy} onClick={() => makeCorner('hide')}>🫠 메타몽 숨바꼭질 (2~8인)</button>
            <button className="btn primary" disabled={busy} onClick={() => makeCorner('shaft')}>⛏️ 깊은 갱도 (2~4인)</button>
            {TCG_OPEN && <button className="btn primary" disabled={busy} onClick={() => makeCorner('tcg')}>🎴 포켓몬 카드 배틀 (2인)</button>}
            <button className="btn primary" disabled={busy} onClick={() => makeCorner('rhythm')}>🎵 포켓몬 리듬 스테이지 (2~4인)</button>
            <button className="btn primary" disabled={busy} onClick={() => makeCorner('golf')}>⛳ 찌리리공 골프 (2~6인)</button>
            <button className="btn primary" disabled={busy} onClick={() => makeCorner('race')}>🏇 함께 보는 레이스 (2~8인)</button>
            <button className="btn primary" disabled={busy} onClick={() => makeCorner('blackjack')}>🂡 블랙잭 테이블 (~4인)</button>
            <button className="btn primary" disabled={busy} onClick={() => makeCorner('holdem')}>♠ 홀덤 테이블 (2~4인)</button>
          </div>
          <p className="muted" style={{ fontSize: 12 }}>방을 연 뒤 「친구 초대」로 온라인 친구를 불러요. 카드 테이블의 판돈과 레이스의 마권은 각자 자기 TP로 오가고, 피카츄 배구와 퍼즐리그, 골프는 TP 없이 겨뤄요.</p>
        </div>
        <div className="box col" style={{ gap: 10 }}>
          <h2>방 참가</h2>
          <div className="row">
            <input id="room-code" type="text" maxLength={5} placeholder="방 코드 5자리" value={code} onChange={e => setCode(e.target.value.toUpperCase())} style={{ maxWidth: 180, letterSpacing: 4 }} />
            <button className="btn primary" disabled={code.length !== 5} onClick={() => enterRoom(code, me, profile)}>참가</button>
          </div>
          {lastRoom() && (
            <div className="row">
              <span className="muted" style={{ fontSize: 12 }}>이전에 있던 방: {lastRoom()!.code}</span>
              <button className="btn small" onClick={() => enterRoom(lastRoom()!.code, me, profile, lastRoom()!.mode)}>다시 들어가기</button>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (room?.phase === 'starter' && !picked) {
    return (
      <StarterPicker
        options={room.options}
        onBack={() => undefined}
        onPick={(mons: Mon[]) => {
          setPicked(true);
          if (room.mode === 'coop') submitStarter(mons);
          else {
            const run = newRun(room.options, mons, 'versus', room.seed);
            updateSlot(s => { s.run = run; });
            wireVersus();
            go('map');
          }
        }}
      />
    );
  }

  const o = room?.options;
  const set = (p: Partial<RunOptions>) => isHost && room && hostUpdate({ options: { ...room.options, ...p } });
  const players = m.members.filter(u => room?.roster[u]);
  const canStart = isHost && room && room.phase === 'lobby' && (room.mode === 'coop' ? players.length === 2 : players.length >= 2);
  const hasRun = slot.run?.status === 'active' && slot.run.mode === 'solo';

  return (
    <div className="col" style={{ gap: 12, maxWidth: 760, width: '100%', alignSelf: 'center' }}>
      <div className="spread">
        <h1>{room?.mode === 'versus' ? '대전 방' : '협동 방'}</h1>
        <div className="row">
          <span className="chip" style={{ fontSize: 16, letterSpacing: 4 }}>{m.code}</span>
          <button className="btn small" onClick={() => navigator.clipboard?.writeText(m.code!).then(() => toast('방 코드를 복사했어요.'), () => undefined)}>복사</button>
          {room?.phase === 'lobby' && <InviteFriends code={m.code} kind={room.mode} />}
          <button className="btn small dark" onClick={() => { leave(); setPicked(false); }}>나가기</button>
        </div>
      </div>
      {!m.connected && <div className="box"><p>서버에 연결하는 중...</p></div>}
      <div className="box col" style={{ gap: 8 }}>
        <h2>참가자 ({players.length}{room?.mode === 'coop' ? '/2' : '/8'})</h2>
        <div className="row">
          {players.map(u => (
            <div key={u} className="card" style={{ cursor: 'default', alignItems: 'center', width: 120 }}>
              <TrainerSprite sprite={room!.roster[u].avatar} size={56} />
              <b style={{ fontSize: 12 }}>{room!.roster[u].name}</b>
              <span className="muted" style={{ fontSize: 11 }}>{u}{u === m.host ? ' · 방장' : ''}</span>
              {room?.phase === 'starter' && <span style={{ fontSize: 11 }}>{room.starters[u] ? '준비 완료' : '스타팅 고르는 중'}</span>}
            </div>
          ))}
        </div>
      </div>
      {room && o && (
        <div className="box col" style={{ gap: 10 }}>
          <h2>규칙 {isHost ? '' : '(방장이 정해요)'}</h2>
          <label className="field">지방
            <select id="mp-region" disabled={!isHost} value={o.region} onChange={e => set({ region: e.target.value as RunOptions['region'] })}>
              <option value="random">무작위</option>
              {REGION_IDS.map(r => <option key={r} value={r}>{REGIONS[r].name}</option>)}
            </select>
          </label>
          <div className="row">
            {(Object.keys(GIMMICK_KO) as Gimmick[]).map(g => (
              <label key={g} className="chip"><input id={`mp-g-${g}`} type="checkbox" disabled={!isHost} checked={o.gimmicks[g]} onChange={e => set({ gimmicks: { ...o.gimmicks, [g]: e.target.checked } })} />{GIMMICK_KO[g]}</label>
            ))}
          </div>
          {room.mode === 'coop' && <label className="chip" style={{ alignSelf: 'flex-start' }}><input id="mp-aug" type="checkbox" disabled={!isHost} checked={!!o.augments} onChange={e => set({ augments: e.target.checked || undefined })} />증강 등반 (각자 개인 증강을 고른다)</label>}
          <label className="field">기절 규칙
            <select id="mp-faint" disabled={!isHost} value={o.faint} onChange={e => set({ faint: e.target.value as RunOptions['faint'] })}>
              <option value="revive">회복 가능</option>
              <option value="permadeath">영구 사망</option>
            </select>
          </label>
          <label className="field">경험치
            <select id="mp-exp" disabled={!isHost} value={o.exp} onChange={e => set({ exp: e.target.value as RunOptions['exp'] })}>
              <option value="all">파티 전체 분배</option>
              <option value="participants">참여한 포켓몬만</option>
            </select>
          </label>
          {room.mode === 'versus' && hasRun && <p style={{ color: 'var(--bad)', fontSize: 12 }}>대전을 시작하면 이 기록에서 진행 중인 혼자 등반이 사라져요.</p>}
          {room.phase === 'starter' && picked && <p>다른 참가자를 기다리는 중...</p>}
          {room.phase === 'playing' && room.mode === 'coop' && <button className="btn primary" onClick={() => go('coop')}>게임으로 돌아가기</button>}
          {room.mode === 'versus' && room.phase !== 'lobby' && slot.run?.mode === 'versus' && slot.run.status === 'active' && <button className="btn primary" onClick={() => go('map')}>내 등반으로 돌아가기</button>}
          {isHost && room.phase === 'lobby' && <button className="btn primary" disabled={!canStart} onClick={hostStart}>{canStart ? '시작하기' : room.mode === 'coop' ? '2명이 모여야 시작할 수 있어요' : '2명 이상 모여야 시작할 수 있어요'}</button>}
        </div>
      )}
      <p className="muted" style={{ fontSize: 11 }}>내 아이디: {getRoom()?.me}</p>
    </div>
  );
}
