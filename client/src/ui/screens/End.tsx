import { useEffect, useRef, useState } from 'react';
import { useApp, go } from '../store';
import { updateSlot } from '../save';
import { runEndRewards, recordRun } from '../../game/run';
import { checkAchievements, TITLES } from '../../game/meta';
import { REGIONS } from '../../game/regions';
import { Sprite } from '../components/Sprite';
import { DepositPanel } from '../components/Deposit';
import { koSpecies } from '../../game/dex';
import { recordAugments } from '../../game/augments/defs';
import { SOLO } from '../../game/augments/run';
import { syncHistory } from '../social';

export function End() {
  const slot = useApp(s => (s.slot !== null ? s.slots[s.slot] : null));
  const [bp, setBp] = useState(0);
  const [ach, setAch] = useState<string[]>([]);
  const once = useRef(false);
  const run = slot?.run;
  useEffect(() => {
    if (once.current || !run || run.rewarded) return;
    once.current = true;
    updateSlot(s => {
      if (!s.run || s.run.rewarded) return;
      if (s.run.status === 'active') s.run.status = 'lost';
      const got = runEndRewards(s.run, s.meta);
      setBp(got);
      recordRun(s.run, s.meta, got);
      setAch(checkAchievements(s.meta, s.run));
      if (s.run.status === 'won' && s.run.aug) recordAugments(s.meta, s.run.aug.owned[SOLO] ?? [], 'cleared');
      s.run.rewarded = true;
      syncHistory(s.meta.history);
    });
  }, [run]);
  if (!slot || !run) return null;
  const wonRun = run.status === 'won';
  const mvp = Object.entries(run.stats.kos ?? {}).sort((a, b) => b[1] - a[1])[0]?.[0];
  const minutes = Math.round((Date.now() - run.stats.startedAt) / 60000);
  return (
    <div className="col" style={{ alignItems: 'center', paddingBlock: 30, gap: 16 }}>
      <div className="box col" style={{ maxWidth: 560, width: '100%', gap: 12, textAlign: 'center', alignItems: 'center' }}>
        <h1 style={{ color: wonRun ? '#b0501c' : '#555' }}>{wonRun ? '탑 정복!' : '등반 종료'}</h1>
        <p>{wonRun ? `${REGIONS[run.region].name} 지방의 챔피언을 쓰러뜨렸다! 새로운 챔피언의 탄생이다!` : `스테이지 ${run.stage}에서 여정이 끝났다.`}</p>
        <div className="row" style={{ justifyContent: 'center' }}>
          {run.party.map(m => (
            <div key={m.uid} className="col" style={{ alignItems: 'center', gap: 0 }}>
              <Sprite species={m.species} size={64} shiny={m.shiny} />
              <span style={{ fontSize: 11 }}>{m.uid === mvp ? '👑 ' : ''}{koSpecies(m.species)} Lv.{m.level}</span>
              <span className="muted" style={{ fontSize: 10 }}>쓰러뜨림 {run.stats.kos?.[m.uid] ?? 0}</span>
            </div>
          ))}
        </div>
        {!wonRun && run.stats.lostTo && <p className="muted" style={{ fontSize: 12 }}>패배: {run.stats.lostTo}</p>}
        <div className="col" style={{ gap: 2, fontSize: 13 }}>
          <span>배틀 {run.stats.battles}회 · 트레이너 {run.stats.trainers}명 · 포획 {run.stats.caught}마리 · 약 {minutes}분</span>
          {bp > 0 && <b>BP {bp} 획득!</b>}
          {ach.map(a => <span key={a}>업적 달성: {TITLES[a]}</span>)}
        </div>
        <DepositPanel mons={[...run.party, ...run.box]} />
        <button className="btn" onClick={() => { updateSlot(s => { s.run = undefined; }); go('lobby'); }}>로비로</button>
      </div>
    </div>
  );
}
