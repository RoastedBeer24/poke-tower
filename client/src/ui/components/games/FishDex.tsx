// 낚시 도감 (its own window: from the fishing window and the X menu) and the 낚시꾼 skill tree window.
// Rules / data: game/games/fishing.ts (FISH, meta.fishDex, meta.angler).
import { useState } from 'react';
import { Modal } from '../bits';
import { Sprite } from '../Sprite';
import { updateSlot } from '../../save';
import { sfx } from '../../audio';
import { toast } from '../../store';
import { koSpecies, species } from '../../../game/dex';
import { eul } from '../../../game/battle/josa';
import { tpText } from '../../../game/tp';
import {
  FISH, MOTION_KO, TREASURES, FISH_SKILL_BRANCHES, FISH_SKILL_RESET_TP, FISH_LEVEL_NAME, fishLevelOf, fishNextAt, fishLevelStart,
  fishPoints, fishSpent, fishRank, canLearnFish, learnFish, resetFishSkills, type Fish,
} from '../../../game/games/fishing';
import { itemSrcs, monIcon7 } from '../../assets';
import { useMeta } from './frame';

const MOTION_DESC: Record<Fish['motion'], string> = {
  smooth: '느긋하게 미끄러지듯 움직인다. 막대로 따라가기 쉽다.',
  mixed: '평소엔 얌전하다가 가끔 엉뚱한 곳으로 휙 움직인다.',
  dart: '갑자기 멀리 뛰어오른다. 막대를 넉넉히 미리 움직이자.',
  sinker: '자꾸 바닥으로 가라앉으려 한다. 막대를 아래에 두자.',
  floater: '자꾸 수면 쪽으로 떠오르려 한다. 막대를 위에 두자.',
};
const WHEN = (f: Fish) => (f.night === 'only' ? '🌙 밤에만' : f.night === 'more' ? '☀🌙 밤에 더 자주' : '☀🌙 언제나');
const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(5 - n);

/** A level line: 등급 name, Lv, experience bar. */
export function AnglerBar() {
  const meta = useMeta();
  const a = meta.angler ?? { xp: 0 };
  const lv = fishLevelOf(a.xp), next = fishNextAt(a.xp), start = fishLevelStart(a.xp);
  const pct = next ? ((a.xp - start) / (next - start)) * 100 : 100;
  return (
    <div className="fish-lv" title={next ? `다음 등급까지 ${next - a.xp} 경험치` : '최고 등급'}>
      <b>Lv.{lv + 1} {FISH_LEVEL_NAME[lv]}</b>
      <span className="fish-lv-bar"><i style={{ width: `${pct}%` }} /></span>
      <span className="muted">{next ? `${a.xp - start}/${next - start}` : 'MAX'}</span>
    </div>
  );
}

export function FishDexWindow({ onClose }: { onClose: () => void }) {
  const meta = useMeta();
  const dex = meta.fishDex ?? {};
  const [pick, setPick] = useState<string | null>(null);
  const seen = FISH.filter(f => dex[f.id]?.n).length;
  const total = Object.values(dex).reduce((a, e) => a + e.n, 0);
  const shinies = FISH.filter(f => dex[f.id]?.shiny).length;
  const f = pick ? FISH.find(x => x.id === pick)! : null, e = f ? dex[f.id] : undefined;
  const avg = (x: Fish) => Math.round(species(x.id).heightm * 100);
  return (
    <Modal title="🐟 낚시 도감" onClose={onClose}>
      <div className="col" style={{ gap: 10, width: 'min(560px, 92vw)' }}>
        <AnglerBar />
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <span className="chip">도감 {seen}/{FISH.length}</span>
          <span className="chip">낚은 포켓몬 {total.toLocaleString()}마리</span>
          <span className="chip">이로치 {shinies}종</span>
        </div>
        {f && (
          <div className="fdex-detail">
            <div className="fdex-pic">{e?.n ? <Sprite species={f.id} shiny={!!e.shiny} size={96} /> : <img className="unseen" src={monIcon7(species(f.id).num)} alt="" />}</div>
            <div className="col" style={{ gap: 3, minWidth: 0 }}>
              <b>No.{FISH.indexOf(f) + 1} {e?.n ? koSpecies(f.id) : '???'}{e?.shiny ? ' ✨' : ''}</b>
              <span className="muted" style={{ fontSize: 12 }}>{MOTION_KO[f.motion]}형 · 난이도 {stars(f.diff)} · {WHEN(f)}</span>
              <span style={{ fontSize: 12 }}>{MOTION_DESC[f.motion]}</span>
              {e?.n
                ? <span style={{ fontSize: 12 }}>{e.n.toLocaleString()}마리 낚음 · 최고 {e.best}cm (평균 {avg(f)}cm) · 기본 {f.tp} TP</span>
                : <span className="muted" style={{ fontSize: 12 }}>아직 낚아 본 적이 없다.</span>}
            </div>
          </div>
        )}
        <div className="fdex-grid">
          {FISH.map((x, i) => {
            const d = dex[x.id];
            return (
              <button key={x.id} className={'fdex-card' + (d?.n ? '' : ' unseen') + (pick === x.id ? ' on' : '')} onClick={() => setPick(pick === x.id ? null : x.id)}>
                <span className="fdex-no">{String(i + 1).padStart(2, '0')}</span>
                <img src={monIcon7(species(x.id).num)} alt="" />
                <span className="fdex-name">{d?.n ? koSpecies(x.id) : '???'}{d?.shiny ? '✨' : ''}{x.night === 'only' ? '🌙' : ''}</span>
                <span className="muted fdex-sub">{d?.n ? `${d.n}마리 · ${d.best}cm` : MOTION_KO[x.motion] + '형'}</span>
              </button>
            );
          })}
        </div>
        <b style={{ fontSize: 13 }}>걸리는 보물</b>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          {TREASURES.map(t => <span key={t.id} className="chip"><img src={itemSrcs(t.id)[0]} alt="" style={{ width: 20, height: 20, imageRendering: 'pixelated', verticalAlign: 'middle' }} /> {t.name} {t.tp} TP</span>)}
        </div>
      </div>
    </Modal>
  );
}

export function FishSkillWindow({ onClose }: { onClose: () => void }) {
  const meta = useMeta();
  const a = meta.angler ?? { xp: 0 };
  const pts = fishPoints(a);
  return (
    <Modal title="🎣 낚시 기술" onClose={onClose}>
      <div className="col" style={{ gap: 10, width: 'min(520px, 92vw)' }}>
        <AnglerBar />
        <span style={{ fontSize: 13 }}>남은 기술 포인트 <b>{pts}</b> <span className="muted" style={{ fontSize: 12 }}>· 낚시꾼 등급이 오를 때마다 1포인트 (지금까지 {fishSpent(a) + pts}포인트)</span></span>
        <span className="muted" style={{ fontSize: 11 }}>경험치: 낚을 때마다 난이도만큼(퍼펙트·보물 +1씩), 놓쳐도 1.</span>
        {FISH_SKILL_BRANCHES.map(b => (
          <div key={b.name} className="col" style={{ gap: 6 }}>
            <b style={{ fontSize: 13 }}>{b.name}</b>
            {b.skills.map(s => {
              const r = fishRank(a, s.id), ok = canLearnFish(a, s), locked = (s.req ?? []).some(q => fishRank(a, q) === 0);
              return (
                <div key={s.id} className="row" style={{ gap: 8, opacity: locked ? 0.55 : 1, paddingLeft: s.req ? 14 : 0 }}>
                  <div className="col grow" style={{ gap: 0, minWidth: 0 }}>
                    <span><b>{s.name}</b> <span style={{ color: 'var(--gold, #c8901c)' }}>{'●'.repeat(r)}{'○'.repeat(s.max - r)}</span></span>
                    <span className="muted" style={{ fontSize: 11 }}>{s.desc}{locked ? ` (먼저: ${s.req!.map(q => b.skills.find(k => k.id === q)!.name).join(', ')})` : ''}</span>
                  </div>
                  <button className="btn small primary" disabled={!ok} onClick={() => {
                    let done = false;
                    updateSlot(sl => { done = learnFish(sl.meta, s.id); });
                    if (done) { sfx('level'); toast(`${eul(s.name)} 익혔다!`); }
                  }}>{r >= s.max ? '완료' : '배우기'}</button>
                </div>
              );
            })}
          </div>
        ))}
        <button className="btn small" style={{ alignSelf: 'flex-start' }} disabled={!fishSpent(a) || (meta.tp ?? 0) < FISH_SKILL_RESET_TP} onClick={() => {
          if (!confirm(`${tpText(FISH_SKILL_RESET_TP)}를 내고 배운 낚시 기술을 모두 되돌릴까요? 포인트는 그대로 돌려받아요.`)) return;
          let done = false;
          updateSlot(sl => { done = resetFishSkills(sl.meta); });
          if (done) { sfx('confirm'); toast('낚시 기술을 모두 되돌렸다.'); }
        }}>기술 초기화 ({tpText(FISH_SKILL_RESET_TP)})</button>
      </div>
    </Modal>
  );
}
