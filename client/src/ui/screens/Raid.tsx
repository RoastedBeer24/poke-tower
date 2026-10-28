import { markOrigin } from '../../game/records';
import { BgmButton } from '../components/BgmPicker';
import { applyPassives } from '../../game/passives';
import { InviteFriends } from '../components/InviteFriends';
import { useEffect, useRef, useState } from 'react';
import { useApp, go, toast, currentSlot } from '../store';
import { updateSlot } from '../save';
import { storageOf, deposit } from '../../game/storage';
import { activeRaids, raidById, raidMon, raidCleared, sevenStarCaught, clearRaid, STAR_BP, RAID_HOURS, EVENT_HOURS, type RaidBoss } from '../../game/raid';
import { eul } from '../../game/battle/josa';
import { celebrateShiny } from '../shinyFx';
import { koSpecies, koType, koMove, species, Dex, moveTip } from '../../game/dex';
import { healMon, addRibbon } from '../../game/mon';
import { HELD, MEGA_STONES, itemName } from '../../game/items';
import { Rng } from '../../game/rng';
import type { Mon } from '../../game/types';
import type { Cheer, RaidView } from '../../game/raidEngine';
import { Sprite } from '../components/Sprite';
import { TypeBadge, HpBar } from '../components/bits';
import { sfx, music, chosenBattleTrack, legendaryTrack } from '../audio';
import { useRaidRoom, type RaidRoomState, startSoloRaid, createRaidRoom, enterRaidRoom, leaveRaid, raidSend, isRaidHost } from '../multi/raidRoom';

const left = (ms: number) => {
  const m = Math.max(0, Math.floor(ms / 60000));
  if (m < 1) return `${Math.max(0, Math.ceil(ms / 1000))}초`;
  return m >= 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분` : `${m}분`;
};
const CHEER_KO: Record<Cheer, string> = { atk: '공격 응원', def: '방어 응원', heal: '회복 응원' };

/** Item rewards by star rating (go to the external item bag). */
function raidItems(boss: RaidBoss): string[] {
  const rng = new Rng(boss.startsAt % 99991);
  const n = boss.stars >= 4 ? 2 : boss.stars === 3 ? 1 : 0;
  const out = Array.from({ length: n }, () => rng.pick(HELD));
  if (boss.stars >= 5) out.push(rng.pick(MEGA_STONES));
  if (boss.stars >= 6) out.push(rng.pick(HELD));
  if (boss.stars >= 7) out.push(rng.pick(MEGA_STONES), rng.pick(HELD));
  // Experience candies, the way to level up Pokemon in the external box besides BP Rare Candies.
  const candies: Record<number, [string, number][]> = {
    1: [['expcandyxs', 3], ['expcandys', 1]], 2: [['expcandys', 3]], 3: [['expcandym', 3]], 4: [['expcandym', 5], ['expcandyl', 1]],
    5: [['expcandyl', 5]], 6: [['expcandyl', 5], ['expcandyxl', 2]], 7: [['expcandyxl', 5]],
  };
  for (const [k, n] of candies[boss.stars]) for (let i = 0; i < n; i++) out.push(k);
  return out;
}

function BossCard({ boss, now }: { boss: RaidBoss; now: number }) {
  return (
    <div className="box col raid-boss" style={{ alignItems: 'center', gap: 6, textAlign: 'center' }}>
      {boss.title && <span className="chip">{boss.title}</span>}
      <span style={{ color: boss.stars >= 7 ? '#ff6a5a' : boss.stars >= 6 ? '#c58bff' : 'var(--gold)', fontSize: 18 }}>{'★'.repeat(boss.stars)}</span>
      <div className={`tera-glow t-${boss.teraType}`}><Sprite species={boss.species} size={120} /></div>
      <b>{koSpecies(boss.species)} Lv.{boss.level}</b>
      <div className="row" style={{ justifyContent: 'center' }}>{species(boss.species).types.map(t => <TypeBadge key={t} type={t} />)}<span className="chip">테라스탈 {koType(boss.teraType)}</span></div>
      <span className="muted" style={{ fontSize: 12 }}>남은 시간 {left(boss.endsAt - now)} · {boss.source === 'random' ? `${RAID_HOURS}시간마다 새 판 · 쓰러뜨리면 1분 안에 새 레이드` : `${EVENT_HOURS}시간마다 새 판 · 쓰러뜨리면 10분 뒤 다시 등장`}{boss.stars === 7 ? ' · 종마다 한 번만 잡을 수 있어요' : ''} · 보상 BP {STAR_BP[boss.stars]}{raidItems(boss).length ? ` + 도구 ${raidItems(boss).length}개` : ''} + 포획</span>
    </div>
  );
}

/** Tera Raid: up to four trainers (empty seats are bots), shared boss HP, shields, cheers and the Tera Orb. */
export function RaidScreen() {
  const account = useApp(s => s.account);
  const slot = useApp(s => (s.slot !== null ? s.slots[s.slot] : null));
  const code = useRaidRoom(s => s.code);
  const solo = useRaidRoom(s => s.solo);
  const st = useRaidRoom(s => s.state);
  const [now, setNow] = useState(Date.now());
  const [join, setJoin] = useState('');
  const raids = activeRaids(now, slot?.meta);
  const open = raids.filter(r => !r.respawnAt);
  const [pickId, setPickId] = useState<string>(open[0]?.id ?? raids[0].id);
  // A beaten slot shows its next raid once it appears; keep the selection on the same slot.
  const pickSlot = pickId.split(':').slice(0, 3).join(':');
  const boss = raids.find(r => r.id === pickId) ?? raids.find(r => r.id.startsWith(pickSlot + ':') && !r.respawnAt) ?? open[0] ?? raids[0];
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  // The raid boss's own legendary theme when it has one.
  const raidSpecies = (st?.bossId && raidById(st.bossId)?.species) || boss?.species || '';
  useEffect(() => music(st?.phase === 'battle' ? chosenBattleTrack('raid') ?? legendaryTrack(raidSpecies) ?? 'battle_legendary_kanto' : 'menu'), [st?.phase]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!slot) return null;
  const me = account?.username ?? 'me';
  const name = currentSlot().character.name;
  const inRoom = solo || !!code;
  const online = !!account && !account.offline;

  const frame = (body: React.ReactNode) => (
    <div className="col" style={{ gap: 12, maxWidth: 820, width: '100%', alignSelf: 'center' }}>
      <div className="spread">
        <h1>테라 레이드</h1>
        <div className="row"><BgmButton />{code && <span className="chip">방 코드 {code}</span>}{code && st?.phase === 'lobby' && <InviteFriends code={code} kind="raid" />}<button className="btn" onClick={() => { if (inRoom) leaveRaid(); go('lobby'); }}>{inRoom ? '나가기' : '돌아가기'}</button></div>
      </div>
      {body}
    </div>
  );

  if (!inRoom) {
    return frame(
      <>
        {([['random', '일반 레이드'], ['hard', '고난이도 레이드'], ['event', '이벤트 레이드']] as const).map(([src, head]) => (
          <div key={src} className="col" style={{ gap: 6 }}>
            <h3 style={{ margin: 0 }}>{head}</h3>
            <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(104px, 1fr))', gap: 6 }}>
              {raids.filter(r => r.source === src).map(r => (
                <button key={r.id} disabled={!!r.respawnAt} className={'card' + (r.id === boss.id ? ' sel' : '')} style={{ alignItems: 'center', color: 'var(--ink)', padding: 6 }} onClick={() => { sfx('select'); setPickId(r.id); setTimeout(() => document.getElementById('raid-boss')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50); }}>
                  {r.title && <span style={{ fontSize: 10 }} className="muted">{r.title}</span>}
                  <span style={{ fontSize: 11, color: r.stars >= 7 ? '#ff6a5a' : r.stars >= 6 ? '#c58bff' : 'var(--gold)' }}>{'★'.repeat(r.stars)}</span>
                  {r.respawnAt ? (
                    <span className="muted" style={{ fontSize: 11, padding: '14px 0' }}>{src === 'random' ? '새 레이드' : '다시 등장'}<br />{left(r.respawnAt - now)}</span>
                  ) : (
                    <>
                      <Sprite species={r.species} size={48} fit />
                      <span style={{ fontSize: 11 }}>{koSpecies(r.species)}</span>
                    </>
                  )}
                </button>
              ))}
            </div>
          </div>
        ))}
        <div id="raid-boss"><BossCard boss={boss} now={now} /></div>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
          <div className="box col" style={{ gap: 8 }}>
            <h2>혼자 도전</h2>
            <span className="muted" style={{ fontSize: 12 }}>빈자리 3개는 봇이 채워요.</span>
            <button className="btn primary" onClick={() => startSoloRaid(me, name, boss.id)}>도전 준비</button>
          </div>
          <div className="box col" style={{ gap: 8 }}>
            <h2>함께 도전</h2>
            {online ? (
              <>
                <button className="btn primary" onClick={() => createRaidRoom(me, name, boss.id).catch(() => toast('방을 만들 수 없어요.'))}>방 만들기</button>
                <div className="row"><input id="raid-code" type="text" maxLength={5} placeholder="방 코드" value={join} onChange={e => setJoin(e.target.value.toUpperCase())} style={{ maxWidth: 120 }} /><button className="btn" disabled={join.length !== 5} onClick={() => enterRaidRoom(join, me, name)}>참가</button></div>
                <span className="muted" style={{ fontSize: 12 }}>친구 화면에서 초대할 수도 있어요. 남는 자리는 봇이 채워요.</span>
              </>
            ) : <span className="muted">로그인하면 친구와 함께할 수 있어요.</span>}
          </div>
        </div>
      </>,
    );
  }
  if (!st) return frame(<div className="box"><p>연결하는 중...</p></div>);
  const roomBoss = raidById(st.bossId, now) ?? raids[0];
  if (st.phase === 'lobby') return frame(<Lobby st={st} me={me} boss={roomBoss} now={now} stored={storageOf(slot.meta).mons} raids={open} />);
  if (st.phase === 'battle' && st.view) return frame(<RaidBattle v={st.view} me={me} />);
  return frame(<RaidResult st={st} me={me} />);
}

function Lobby({ st, me, boss, now, stored, raids }: { st: RaidRoomState; me: string; boss: RaidBoss; now: number; stored: Mon[]; raids: RaidBoss[] }) {
  const mine = st.mons[me];
  const host = isRaidHost();
  return (
    <>
      {host && (
        <div className="row">
          {raids.map(r => <button key={r.id} className={'btn small' + (r.id === boss.id ? ' primary' : '')} onClick={() => raidSend({ t: 'raid-select', id: r.id })}>{'★'.repeat(r.stars)} {koSpecies(r.species)}</button>)}
        </div>
      )}
      <BossCard boss={boss} now={now} />
      <div className="box col" style={{ gap: 6 }}>
        <b>참가자</b>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
          {[0, 1, 2, 3].map(i => {
            const p = st.players[i];
            const m = p ? st.mons[p] : null;
            return (
              <div key={i} className="card" style={{ alignItems: 'center', cursor: 'default', minHeight: 110 }}>
                {p ? <>{m ? <Sprite species={m.species} size={52} shiny={m.shiny} fit /> : <span className="muted" style={{ fontSize: 11 }}>고르는 중</span>}<span style={{ fontSize: 11 }}>{st.names[p] ?? p}</span></> : <span className="muted" style={{ fontSize: 11 }}>봇이 참가</span>}
              </div>
            );
          })}
        </div>
      </div>
      <div className="box col" style={{ gap: 6 }}>
        <b>데려갈 포켓몬 (외부 박스, 지금 레벨 그대로)</b>
        {!stored.length && <p className="muted">외부 박스가 비어 있어요. 아스달 모험, 레이드, 피라미드, 사파리존에서 잡은 포켓몬이 박스에 들어와요.</p>}
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))' }}>
          {stored.map(m => (
            <button key={m.uid} className={'card' + (mine?.uid === m.uid ? ' sel' : '')} style={{ alignItems: 'center', color: 'var(--ink)' }} onClick={() => { sfx('select'); const c = structuredClone(m); healMon(c); applyPassives(currentSlot()?.meta, [c]); raidSend({ t: 'raid-mon', mon: c }); }}>
              <Sprite species={m.species} size={52} shiny={m.shiny} fit />
              <span style={{ fontSize: 11 }}>{m.nickname ?? koSpecies(m.species)} Lv.{m.level}</span>
              <span className="muted" style={{ fontSize: 10 }}>테라 {koType(m.teraType)}</span>
            </button>
          ))}
        </div>
        {host ? (
          <button className="btn primary" disabled={!st.players.every(p => st.mons[p])} onClick={() => raidSend({ t: 'raid-start' })}>레이드 시작 ({st.players.length}명 + 봇 {4 - st.players.length})</button>
        ) : <span className="muted">방장이 시작하기를 기다리는 중...</span>}
      </div>
    </>
  );
}

export function RaidBattle({ v, me, send = a => raidSend({ t: 'raid-act', action: a }) }: { v: RaidView; me: string; send?: (a: Record<string, unknown>) => void }) {
  const mine = v.members.find(m => m.id === me);
  const [tera, setTera] = useState(false);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(t);
  }, []);
  // Sound when the boss gets hit.
  const lastHp = useRef(v.boss.hp);
  useEffect(() => {
    if (v.boss.hp < lastHp.current) sfx('hit');
    lastHp.current = v.boss.hp;
  }, [v.boss.hp]);
  const total = v.endsAt - v.startedAt;
  const left = Math.max(0, v.endsAt - now);
  const ready = !!mine && !mine.down && now >= mine.busyUntil;
  const act = (a: Record<string, unknown>) => { sfx('confirm'); setTera(false); send(a); };
  const eff = (moveId: string) => {
    const mv = Dex.moves.get(moveId);
    if (mv.category === 'Status') return '';
    if (!Dex.getImmunity(mv.type, [v.boss.teraType])) return '×0';
    const e = Dex.getEffectiveness(mv.type, [v.boss.teraType]);
    return e > 0 ? '×2' : e < 0 ? '×½' : '';
  };
  const mm = Math.floor(left / 60000), ss = Math.floor((left % 60000) / 1000);
  return (
    <>
      <div className="box col raid-arena" style={{ gap: 6 }}>
        <div className="raid-timer" aria-label={`남은 시간 ${mm}분 ${ss}초`}>
          <i style={{ width: `${(left / total) * 100}%`, background: left < total * 0.2 ? '#e05050' : left < total * 0.5 ? '#e0b43c' : '#4ac9ff' }} />
          <span className="num">{mm}:{String(ss).padStart(2, '0')}</span>
        </div>
        <div className="col" style={{ alignItems: 'center', gap: 4 }}>
          <div className={v.max ? 'dmax-glow' : `tera-glow t-${v.boss.teraType}`}><Sprite species={v.boss.species} size={v.max ? 170 : 140} /></div>
          <b>{koSpecies(v.boss.species)} Lv.{v.boss.level} <span style={{ color: v.boss.stars >= 7 ? '#ff6a5a' : v.boss.stars >= 6 ? '#c58bff' : 'var(--gold)' }}>{'★'.repeat(v.boss.stars)}</span></b>
          <div style={{ width: '100%', maxWidth: 420 }}><HpBar hp={v.boss.hp} max={v.boss.maxhp} /></div>
          {v.boss.shield > 0 && <div className="shield-bar" aria-label="실드"><i style={{ width: `${(v.boss.shield / v.boss.shieldMax) * 100}%` }} /><span>실드 {v.boss.shield}</span></div>}
        </div>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
          {v.members.map(m => (
            <div key={m.id} className={'card raid-mem' + (m.id === me ? ' sel' : '')} style={{ alignItems: 'center', cursor: 'default', opacity: m.down ? 0.45 : 1 }}>
              <Sprite species={m.species} size={44} shiny={m.shiny} back />
              <span style={{ fontSize: 10 }}>{m.name}</span>
              <div style={{ width: '100%' }}><HpBar hp={m.hp} max={m.maxhp} /></div>
              <span className="orb" aria-label={`${v.max ? '다이맥스 게이지' : '테라 오브'} ${m.orb}/3`}>{m.tera ? (v.max ? '✦ 다이맥스' : '✦ 테라') : '◆'.repeat(m.orb) + '◇'.repeat(3 - m.orb)}</span>
              {m.down ? <span style={{ fontSize: 9, color: 'var(--bad)' }}>기절</span> : now < m.busyUntil ? <span style={{ fontSize: 9 }} className="muted">행동 중</span> : null}
            </div>
          ))}
        </div>
      </div>
      <div className="box col raid-log" style={{ gap: 2, fontSize: 13, maxHeight: 160, overflowY: 'auto' }}>
        {[...v.log].reverse().slice(0, 12).map(l => {
          // Lines from another trainer's battle say whose they are.
          const who = l.seat && l.seat !== me ? v.members.find(m => m.id === l.seat)?.name : undefined;
          return <span key={l.id} style={{ fontWeight: l.seat === me ? 700 : 400, opacity: who ? 0.75 : 1 }}>{who && !l.text.includes(who) ? `〔${who}〕 ` : ''}{l.text}</span>;
        })}
      </div>
      {mine && (
        <div className="box col" style={{ gap: 8 }}>
          {mine.down ? <span>쓰러졌다... 곧 다시 싸움에 나서요.</span> : (
            <>
              <div className="cmds">
                {mine.moves.map((m, i) => (
                  <button key={m.id + i} className="btn movebtn" data-tip={moveTip(m.id)} disabled={!ready || m.disabled || m.pp <= 0} onClick={() => act({ kind: 'move', slot: i, tera })}>
                    <span>{koMove(m.id)}</span>
                    <span className="meta"><TypeBadge type={Dex.moves.get(m.id).category === 'Status' ? 'Status' : Dex.moves.get(m.id).type} />{eff(m.id) && <span className="eff">{eff(m.id)}</span>}<span className="num">PP {m.pp}</span></span>
                  </button>
                ))}
              </div>
              <div className="row">
                {mine.orb >= 3 && !mine.tera && <button className={'gimmick' + (tera ? ' on' : '')} onClick={() => setTera(!tera)}>{v.max ? '다이맥스' : `테라스탈 (${koType(mine.teraType)})`}</button>}
                {(['atk', 'def', 'heal'] as Cheer[]).map(c => <button key={c} className="btn small" disabled={!ready || mine.cheers <= 0} onClick={() => act({ kind: 'cheer', cheer: c })}>{CHEER_KO[c]}</button>)}
                <span className="muted" style={{ fontSize: 11 }}>응원 {mine.cheers}회 남음{!ready ? ' · 행동하는 중...' : ''}</span>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}

function RaidResult({ st, me }: { st: RaidRoomState; me: string }) {
  const v = st.view!;
  const won = v.phase === 'won';
  const [text, setText] = useState('');
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    if (!won) { setText('시간 안에 쓰러뜨리지 못했다...'); return; }
    const boss = raidById(st.bossId);
    if (!boss) { setText('레이드 성공! (레이드 시간이 끝나 보상은 받을 수 없어요)'); return; }
    let msg = '';
    updateSlot(s => {
      if (raidCleared(s.meta, boss)) { msg = '레이드 성공! 이 보스의 보상은 이미 받았어요.'; return; }
      const already7 = sevenStarCaught(s.meta, boss);
      const bp = clearRaid(s.meta, boss);
      const items = raidItems(boss);
      for (const k of items) { const bag = (s.meta.itemBag ??= {}); bag[k] = (bag[k] ?? 0) + 1; }
      const caught = { ...raidMon(boss), uid: `${boss.id}:${Date.now()}` } as Mon;
      healMon(caught);
      markOrigin(caught, `테라 레이드 ★${boss.stars}`);
      if (boss.stars === 7) addRibbon(caught, '최강의 증표');
      const kept = already7 ? false : deposit(s.meta, [caught]);
      if (kept && caught.shiny) setTimeout(() => celebrateShiny(), 300);
      // The Pokemon that fought gets a raid ribbon in the external box.
      const mine = st.mons[me];
      const stored = mine ? storageOf(s.meta).mons.find(m => m.uid === mine.uid) : undefined;
      if (stored) addRibbon(stored, `테라 레이드 ★${boss.stars} 승리`);
      const got = items.length ? eul(`BP ${bp}, ${items.map(itemName).join(', ')}`) : eul(`BP ${bp}`);
      msg = `레이드 성공! ${got} 받았다. ${already7 ? `${koSpecies(boss.species)}의 최강의 증표는 이미 가지고 있어서 잡지 않았다.` : kept ? `${eul(koSpecies(boss.species))} 잡아 외부 박스에 보냈다!` : '외부 박스가 가득 차서 포켓몬은 데려가지 못했다.'}`;
    });
    sfx('catch');
    setText(msg);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="box col" style={{ alignItems: 'center', textAlign: 'center', gap: 10 }}>
      <h2>{won ? '레이드 성공!' : '레이드 실패'}</h2>
      <Sprite species={v.boss.species} size={110} />
      <p>{text}</p>
      {isRaidHost() ? <button className="btn primary" onClick={() => raidSend({ t: 'raid-again' })}>다시 준비하기</button> : <span className="muted">방장이 다시 준비하기를 누르면 이어서 할 수 있어요.</span>}
    </div>
  );
}
