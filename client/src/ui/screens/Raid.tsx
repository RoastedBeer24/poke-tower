import { useEffect, useState } from 'react';
import { useApp, go } from '../store';
import { updateSlot } from '../save';
import { storageOf, deposit } from '../../game/storage';
import { currentRaid, raidMon, raidCleared, clearRaid, STAR_BP, RAID_HOURS, type RaidBoss } from '../../game/raid';
import { koSpecies, koType, species } from '../../game/dex';
import { healMon } from '../../game/mon';
import { BattleController } from '../../game/battle/controller';
import { BattleView, localFeed, type Feed } from './BattleView';
import { Sprite } from '../components/Sprite';
import { TypeBadge } from '../components/bits';
import { sfx, music } from '../audio';
import type { Mon } from '../../game/types';

const left = (ms: number) => {
  const m = Math.max(0, Math.floor(ms / 60000));
  return m >= 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분` : `${m}분`;
};

/** Tera Raid (groundwork): one boss per time window, fought with a Pokemon from the external box. */
export function RaidScreen() {
  const slot = useApp(s => (s.slot !== null ? s.slots[s.slot] : null));
  const [now, setNow] = useState(Date.now());
  const [boss, setBoss] = useState<RaidBoss>(() => currentRaid());
  const [pick, setPick] = useState<string | null>(null);
  const [feed, setFeed] = useState<Feed | null>(null);
  const [result, setResult] = useState<string | null>(null);
  useEffect(() => {
    const t = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= boss.endsAt) setBoss(currentRaid());
    }, 30_000);
    return () => clearInterval(t);
  }, [boss]);
  useEffect(() => music(feed ? 'battle_legendary_kanto' : 'menu'), [feed]);
  if (!slot) return null;
  const meta = slot.meta;
  const stored = storageOf(meta).mons;
  const done = raidCleared(meta, boss);

  if (feed) {
    return <BattleView feed={feed} onEnd={o => {
      setFeed(null);
      if (o.winner !== 'p1') { setResult('레이드에 실패했다... 시간 안에 다시 도전할 수 있어요.'); return; }
      let text = '';
      updateSlot(s => {
        const bp = clearRaid(s.meta, boss);
        const caught = { ...raidMon(boss), uid: `${boss.id}:${Date.now()}` } as Mon;
        healMon(caught);
        const kept = deposit(s.meta, [caught]);
        text = `레이드 성공! BP ${bp}를 받았다. ${kept ? `${koSpecies(boss.species)}을(를) 잡아 외부 박스에 보냈다!` : '외부 박스가 가득 차서 포켓몬은 데려가지 못했다.'}`;
      });
      sfx('catch');
      setResult(text);
    }} />;
  }

  const start = () => {
    const mine = stored.find(m => m.uid === pick);
    if (!mine) return;
    const copy = structuredClone(mine);
    healMon(copy);
    const ctl = new BattleController({ p1: [copy], p2: [raidMon(boss)], kind: 'wild', gimmicks: { mega: true, z: true, dmax: false, tera: true }, enemyGimmicks: true, ai: { p2: 3 } });
    setResult(null);
    setFeed(localFeed(ctl, 'p1', 'cave'));
  };

  return (
    <div className="col" style={{ gap: 12, maxWidth: 760, width: '100%', alignSelf: 'center' }}>
      <div className="spread"><h1>테라 레이드</h1><button className="btn" onClick={() => go('lobby')}>돌아가기</button></div>
      <div className="box col" style={{ alignItems: 'center', gap: 6, textAlign: 'center' }}>
        {boss.title && <span className="chip">{boss.title}</span>}
        <span style={{ color: 'var(--gold)', fontSize: 18 }}>{'★'.repeat(boss.stars)}</span>
        <Sprite species={boss.species} size={120} />
        <b>{koSpecies(boss.species)} Lv.{boss.level}</b>
        <div className="row" style={{ justifyContent: 'center' }}>{species(boss.species).types.map(t => <TypeBadge key={t} type={t} />)}<span className="chip">테라스탈 {koType(boss.teraType)}</span></div>
        <span className="muted" style={{ fontSize: 12 }}>남은 시간 {left(boss.endsAt - now)} · 보스는 {RAID_HOURS}시간마다 바뀌어요 · 보상 BP {STAR_BP[boss.stars]} + 포획</span>
        {done && <span style={{ color: 'var(--good)' }}>이번 레이드는 이미 클리어했어요. 다음 보스를 기다려 주세요.</span>}
      </div>
      {result && <div className="box"><p>{result}</p></div>}
      {!done && (
        <div className="box col" style={{ gap: 8 }}>
          <b>도전할 포켓몬 (외부 박스, 지금 레벨 그대로)</b>
          {!stored.length && <p className="muted">외부 박스가 비어 있어요.</p>}
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))' }}>
            {stored.map(m => (
              <button key={m.uid} className={'card' + (pick === m.uid ? ' sel' : '')} style={{ alignItems: 'center', color: 'var(--ink)' }} onClick={() => { sfx('select'); setPick(m.uid); }}>
                <Sprite species={m.species} size={52} shiny={m.shiny} />
                <span style={{ fontSize: 12 }}>{m.nickname ?? koSpecies(m.species)}</span>
                <span className="num" style={{ fontSize: 10 }}>Lv.{m.level}</span>
              </button>
            ))}
          </div>
          <button className="btn primary" disabled={!pick} onClick={start}>도전</button>
          <span className="muted" style={{ fontSize: 11 }}>지금은 혼자 도전하는 기본 형태예요. 여럿이 함께하는 레이드, 실드, 이벤트 보스는 이 틀 위에 추가될 예정이에요.</span>
        </div>
      )}
    </div>
  );
}
