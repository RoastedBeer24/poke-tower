// 레이드 (owner's plan of 2026-12-29): the window before a raid (three box Pokemon, who comes along), the fight (components/raid/Play.tsx) and what came of it.
// Opened at a raid den (handoff.ts openRaid with a job) or as practice from the tower lobby's 전설 연구가 (any boss, no catch, no TP).
import { useCallback, useEffect, useState } from 'react';
import { go, toast, useApp } from '../store';
import { music, sfx } from '../audio';
import { raid } from '../handoff';
import { heroOf } from '../avatars';
import { loadFollowers } from '../follow';
import { holdInput } from '../inputGuard';
import { useWhole } from '../components/games/Landscape';
import { HowTo, markHowTo, seenHowTo } from '../components/bits';
import { BgmButton } from '../components/BgmPicker';
import { Kbd } from '../components/Kbd';
import { Sprite } from '../components/Sprite';
import { TeamPresets } from '../components/TeamPresets';
import { BossPicker, type Choice } from '../components/legend/BossPicker';
import { RaidPlay } from '../components/raid/Play';
import { ScoreTable } from '../components/raid/Score';
import { MonCard } from './Facility';
import { TYPE_COLOR } from '../battleAnim';
import { raidBoss, RAID_KINDS } from '../../game/raid/bosses';
import { baseOf, modeOf, raidName, SECOND_KINDS, isPrimal, stoneOf } from '../../game/raid/second';
import { alwaysHard, starsOf } from '../../game/raid/stars';
import { openRaidRoom } from '../multi/raid';
import { clockText, denById, denGround } from '../../game/raid/dens';
import { isOpen } from '../../game/raid/room';
import { isCleared } from '../../game/raid/cleared';
import { syncRaids } from '../raidSync';
import { claimOf } from '../../game/raid/reward';
import { RaidCatch, RaidEnd } from '../components/raid/End';
import { Raid, SEATS } from '../../game/raid/fight';
import { fillSeats } from '../../game/raid/bots';
import { Solo } from '../../game/raid/link';
import { BOSS_LEVEL } from '../../game/legend/engine';
import { wildMon } from '../../game/catch';
import { atLevel } from '../../game/facility/rules';
import { Dex, koSpecies, koType, species } from '../../game/dex';
import { iga } from '../../game/battle/josa';
import { useTab } from '../remember';
import type { Mon } from '../../game/types';

const COARSE = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
const ALL: readonly string[] = [...RAID_KINDS, ...SECOND_KINDS];
export const RAID_CHOICE: Choice = { key: 'raid:stars', list: ALL, groups: ['3성', '4성', '5성', '6성', '7성', '메가진화', '거다이맥스'], of: sp => ({ mega: '메가진화', gmax: '거다이맥스' } as const)[modeOf(sp)!] ?? `${starsOf(sp)}성`, name: raidName };
export const weakOf = (sp: string) => { const t = species(sp).types; return Dex.types.names().filter(a => Dex.getImmunity(a, t) && Dex.getEffectiveness(a, t) > 0); };
export function Weak({ sp }: { sp: string }) { return <>{weakOf(sp).map(t => <span key={t} className="lg-type" style={{ background: TYPE_COLOR[t] }}>{koType(t)}</span>)}</>; }

/** What works well against it: a Mega's changes in the middle of the raid. */
export function Weaks({ sp }: { sp: string }) {
  const m = modeOf(sp);
  return <><span style={{ fontSize: 13 }}>약점: <Weak sp={m === 'mega' ? baseOf(sp) : sp} />{m === 'mega' && <> → {isPrimal(sp) ? '원시회귀한' : '메가진화한'} 뒤: <Weak sp={sp} /></>}</span>
    {m && <span className="muted" style={{ fontSize: 12.5 }}>{m === 'mega' ? `첫 방벽을 두를 때 ${isPrimal(sp) ? '원시회귀를 해요' : '메가진화해요'}. ${stoneOf(sp) ? `이기면 15% 확률로 ${isPrimal(sp) ? '구슬' : '메가스톤'}을 얻고, ` : ''}잡히는 포켓몬은 평소 모습이에요.` : '전투장 저편에 버티고 서서 넓은 다이맥스 기술을 써요. 이번 레이드에서는 우리 포켓몬도 한 번씩 다이맥스할 수 있어요.'}</span>}</>;
}

export function RaidScreen() {
  const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null))!, [job] = useState(() => raid.job), den = job ? denById(job.den) : null, [open, setOpen] = useState(true);
  const [sp, setSp] = useTab<string>('raid:sp', job?.sp ?? 'groudon', k => ALL.includes(k)), [picked, setPicked] = useState<string[]>([]), [run, setRun] = useState<{ link: Solo; n: number } | null>(null), [end, setEnd] = useState<Raid | null>(null), [how, setHow] = useState(() => !seenHowTo('raid'));
  const boss = job?.sp ?? sp, box = meta.storage?.mons ?? [], team = picked.map(u => box.find(m => m.uid === u)!).filter(Boolean), stars = starsOf(boss), hard = job?.hard ?? alwaysHard(boss), def = raidBoss(boss);
  const account = useApp(s => s.account), slotName = useApp(s => (s.slot !== null ? s.slots[s.slot]!.character.name : '')), online = !!account && !account.offline, [making, setMaking] = useState(false);
  useWhole(!!run && COARSE);
  useEffect(() => { void loadFollowers(); }, []);
  useEffect(() => { if (!den) return; const f = () => setOpen(isOpen(den.id, Date.now())), t = setInterval(f, 1000), u = setInterval(() => void syncRaids().then(f), 10_000); f(); void syncRaids().then(f); return () => { clearInterval(t); clearInterval(u); }; }, [den?.to]);   // eslint-disable-line react-hooks/exhaustive-deps
  const claim = den ? claimOf(meta) : null, [taking, setTaking] = useState(false);
  const back = useCallback(() => { music('town'); go('lobby'); }, []);
  const start = () => {
    const seed = Math.floor(Math.random() * 1e9), me = { name: '나', look: heroOf(meta), bot: false, team: team.map(m => atLevel(m, 50)) };
    const g = new Raid(def, fillSeats([me], boss, seed, SEATS), wildMon(`raid${seed}`, baseOf(boss), !!job?.shiny), seed, hard, job?.ground ?? denGround(boss)); g.w = 0; setEnd(null); setRun({ link: new Solo(g, 0), n: seed });
  };
  const leave = () => { setRun(null); setEnd(null); music('town'); };
  if (run) return (
    <RaidPlay key={run.n} link={run.link} title={raidName(boss)} hard={hard} stars={stars} note={den ? '지금 그만두면 이 레이드의 보상과 포획 찬스를 받을 수 없어요.' : '지금 그만두면 이 레이드의 결과는 남지 않아요. 연습은 언제든 다시 할 수 있어요.'} onEnd={g => { holdInput(700); setEnd(g); }} onQuit={leave}>
      {end && den && <RaidEnd key={run.n} g={end} me={0} den={den} shiny={!!job?.shiny} runKey={String(run.n)} friends={0}>{open && end.over !== 'win' && <button className="btn primary" onClick={() => { sfx('confirm'); start(); }}>한 번 더 도전</button>}{open && end.over !== 'win' && <button className="btn" onClick={leave}>포켓몬 바꾸기</button>}<button className="btn" onClick={back}>돌아가기</button></RaidEnd>}
      {end && !den && <div className="rd-end box col"><h2>{end.over === 'win' ? `${iga(raidName(boss))} 힘을 다했다!` : '레이드 실패'}</h2>
        <p>{end.over === 'win' ? '넷이 힘을 모아 이겼다! 연습이라 포획은 할 수 없다.' : end.t > 479 ? '제한 시간 안에 쓰러뜨리지 못했다.' : '모두의 포켓몬이 쓰러졌다.'}</p>
        <ScoreTable g={end} me={0} catching={end.over === 'win'} practice={!job} />
        <div className="row" data-numkeys><button className="btn primary" onClick={() => { sfx('confirm'); start(); }}>다시 도전</button><button className="btn" onClick={leave}>포켓몬 바꾸기</button><button className="btn" onClick={back}>돌아가기</button></div></div>}
    </RaidPlay>);
  return (
    <div className="col" style={{ gap: 12, maxWidth: 1000, width: '100%', alignSelf: 'center' }}>
      <div className="spread"><h1>{den ? '레이드' : '레이드 · 연습'}</h1><div className="row"><BgmButton /><button className="btn" onClick={() => setHow(true)}>❓ 설명</button><button className="btn" onClick={back}><Kbd k="Esc" />돌아가기</button></div></div>
      {!job && <BossPicker sp={boss} rec={{}} onPick={setSp} from={RAID_CHOICE} />}
      <div className="box row" style={{ gap: 14 }}>
        <div style={{ flex: '0 0 112px' }}><Sprite species={modeOf(boss) === 'mega' ? baseOf(boss) : boss} shiny={job?.shiny} size={112} /></div>
        <div className="col" style={{ gap: 4, flex: 1 }}>
          <b style={{ fontSize: 17 }}>{raidName(boss)} <span style={{ color: '#c89010' }}>{'★'.repeat(stars)}</span>{hard && <span className="lg-type" style={{ background: '#b3261e', marginLeft: 6 }}>강적</span>} <span className="muted">{def.title} · Lv.{BOSS_LEVEL}</span></b>
          <span style={{ fontSize: 13 }}>{def.intro}</span><Weaks sp={boss} />
          <span className="muted" style={{ fontSize: 12.5 }}>{den ? `${online ? '다른 트레이너를 모으거나, 봇 셋과 바로 시작할 수 있어요.' : '봇 셋이 상성에 맞는 포켓몬을 데리고 함께 싸워요.'} ${open ? `${clockText(den.to)}까지 열려 있고, 누군가 클리어하면 사라져요.` : isCleared(den.id) ? '다른 트레이너가 먼저 클리어했어요. 다음에 열릴 때를 기다려요.' : '레이드 존이 닫혔어요. 다음에 열릴 때를 기다려요.'}` : '봇 셋이 상성에 맞는 포켓몬을 데리고 함께 싸워요. 연습에서는 포획도 TP도 없어요.'}</span>
        </div>
      </div>
      {claim && <div className="box row" style={{ gap: 10 }}><span style={{ flex: 1 }}>지난 레이드에서 이긴 {koSpecies(claim.sp)}의 포획 찬스가 남아 있어요. 먼저 포획을 마쳐야 다시 도전할 수 있어요.</span><button className="btn primary" onClick={() => setTaking(true)}>포획하러 가기</button></div>}
      {taking && <RaidCatch onClose={() => setTaking(false)} />}
      <TeamPick box={box} picked={picked} setPicked={setPicked}>{den && online && <button className="btn" disabled={!open || making} onClick={() => { sfx('confirm'); setMaking(true); openRaidRoom(den, account!.username, slotName).then(() => go('raidroom'), () => { setMaking(false); toast('서버에 연결하지 못했어요.'); }); }}>함께할 트레이너 모집</button>}<button className="btn primary" disabled={!team.length || !open || !!claim} onClick={() => { sfx('confirm'); start(); }}>레이드 시작</button></TeamPick>
      {how && <HowTo id="raid" onClose={() => { setHow(false); markHowTo('raid'); }} />}
    </div>
  );
}
/** Up to three of the box. */
export function TeamPick({ box, picked, setPicked, children }: { box: Mon[]; picked: string[]; setPicked: (l: string[]) => void; children?: React.ReactNode }) {
  return (
    <div className="box col" style={{ gap: 8 }}>
      <div className="spread"><h3>함께 갈 포켓몬 {picked.length}/3 <span className="muted" style={{ fontWeight: 400, fontSize: 12.5 }}>Lv.50으로 맞춰진다</span></h3>{children}</div>
      {!box.length && <p>포켓몬 박스에 포켓몬이 없어요.</p>}
      <TeamPresets picked={picked} size={3} onLoad={setPicked} />
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(104px, 1fr))' }}>
        {box.map(m => { const on = picked.includes(m.uid); return <MonCard key={m.uid} m={m} on={on} onClick={() => { sfx('select'); setPicked(on ? picked.filter(u => u !== m.uid) : picked.length < 3 ? [...picked, m.uid] : picked); }} />; })}
      </div>
    </div>
  );
}
