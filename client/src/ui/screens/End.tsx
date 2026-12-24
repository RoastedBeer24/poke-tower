import { useEffect, useRef, useState } from 'react';
import { useApp, go } from '../store';
import { Kbd } from '../components/Kbd';
import { updateSlot } from '../save';
import { runEndRewards, recordRun } from '../../game/run';
import { checkAchievements, TITLES } from '../../game/meta';
import { REGIONS } from '../../game/regions';
import { Sprite } from '../components/Sprite';
import { koSpecies } from '../../game/dex';
import { recordAugments } from '../../game/augments/defs';
import { SOLO } from '../../game/augments/run';
import { syncHistory } from '../social';
import { runSummary, saveSummaryImage } from '../runSummary';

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
      syncHistory(s.meta.history, s.meta);
    });
  }, [run]);
  useEffect(() => { if (slot && !run) go('lobby'); }, [slot, run]);   // nothing to show: never a blank screen
  if (!slot || !run) return null;
  const wonRun = run.status === 'won';
  const minutes = Math.round((Date.now() - run.stats.startedAt) / 60000);
  const sum = runSummary(run);
  const mvp = sum.mvp?.uid;
  return (
    <div className="col" style={{ alignItems: 'center', paddingBlock: 30, gap: 16 }}>
      <div className="box col" style={{ maxWidth: 560, width: '100%', gap: 12, textAlign: 'center', alignItems: 'center' }}>
        <h1 style={{ color: wonRun ? '#b0501c' : '#555' }}>{wonRun ? '탑 정복!' : '등반 종료'}</h1>
        <p>{wonRun ? `${REGIONS[run.region].name} 지방의 챔피언을 쓰러뜨렸다! 새로운 챔피언의 탄생이다!` : `스테이지 ${run.stage}에서 여정이 끝났다.`}</p>
        {sum.mvp && (
          <div className="box row" style={{ gap: 12, alignItems: 'center', background: 'var(--panel-2, rgba(255,215,120,.15))' }}>
            <Sprite species={sum.mvp.mon.species} size={80} shiny={sum.mvp.mon.shiny} />
            <div className="col" style={{ gap: 2, textAlign: 'left' }}>
              <b>👑 MVP {sum.mvp.mon.nickname ?? koSpecies(sum.mvp.mon.species)}</b>
              <span style={{ fontSize: 12 }}>쓰러뜨림 {sum.mvp.kos} · 준 피해 {sum.mvp.dmg.toLocaleString()}</span>
            </div>
          </div>
        )}
        <table className="run-table">
          <thead><tr><th /><th>포켓몬</th><th>쓰러뜨림</th><th>준 피해</th></tr></thead>
          <tbody>
            {sum.rows.map(r => (
              <tr key={r.mon.uid}>
                <td><Sprite species={r.mon.species} size={36} shiny={r.mon.shiny} /></td>
                <td>{r.mon.uid === mvp ? '👑 ' : ''}{r.mon.nickname ?? koSpecies(r.mon.species)} Lv.{r.mon.level}</td>
                <td>{r.kos}</td>
                <td>{r.dmg.toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {sum.bigHit && <p style={{ fontSize: 13 }}>💥 최고의 한 방: {sum.bigHit}</p>}
        {sum.augments.length > 0 && <p className="muted" style={{ fontSize: 12 }}>증강: {sum.augments.join(', ')}</p>}
        {!wonRun && run.stats.lostTo && <p className="muted" style={{ fontSize: 12 }}>패배: {run.stats.lostTo}</p>}
        <div className="col" style={{ gap: 2, fontSize: 13 }}>
          <span>배틀 {run.stats.battles}회 · 트레이너 {run.stats.trainers}명 · 포획 {run.stats.caught}마리 · 약 {minutes}분</span>
          {bp > 0 && <b>{(bp).toLocaleString()} TP 획득!</b>}
          {ach.map(a => <span key={a}>업적 달성: {TITLES[a]}</span>)}
        </div>
        <div className="row" style={{ justifyContent: 'center' }}>
          <button className="btn" onClick={() => void saveSummaryImage(run, sum, slot.character.name, wonRun, minutes)}>요약 이미지 저장</button>
          <button className="btn" data-esc onClick={() => { updateSlot(s => { s.run = undefined; }); go('lobby'); }}><Kbd k="Esc" />로비로</button>
        </div>
      </div>
    </div>
  );
}
