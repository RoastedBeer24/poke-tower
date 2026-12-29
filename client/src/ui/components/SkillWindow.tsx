// 직업 기술 (플레이어 창, X menu; also from the smithy, the fishing pond and the farm): the four professions' levels and
// skill trees (game/skills.ts), now six. Each tab: the level line, points left, four branches (a gold edge = one of two exclusive skills), and a paid reset.
import { useState } from 'react';
import { useApp, toast } from '../store';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { Modal } from './bits';
import { eul } from '../../game/battle/josa';
import { addTp, tpText, type TpSource } from '../../game/tp';
import { tick } from '../../game/home';
import type { Meta } from '../../game/types';
import {
  PROFS, PROF_NAME, PROF_ICON, TREES, maxLevel, RESET_TP, cantLearn, clearTree, learnSkill, levelIn, pointsIn, profNextAt,
  profLevelStart, profTitle, profXp, rankIn, spentIn, type Prof,
} from '../../game/skills';
import { askYes } from '../ask';

const useMetaOrNull = (): Meta | null => useApp(s => (s.slot !== null ? s.slots[s.slot]?.meta ?? null : null));
const RESET_SRC: Record<Prof, TpSource> = { smith: 'forge', miner: 'dig', angler: 'fishing', farmer: 'home', farm: 'home', explorer: 'catch', chef: 'cafe' };
const XP_HOW: Record<Prof, string> = {
  smith: '경험치: 물건을 만들 때 1 + 품질 단계만큼, 주문 수리를 해낼 때 1.',
  miner: '경험치: 광맥 하나에 2(끝까지 캐내면 +2, 깊은 방 +1, 5연타 +1), 발굴 벽 하나에 2 + 캐낸 보물 수.',
  angler: '경험치: 낚을 때마다 난이도만큼(퍼펙트·보물 +1씩), 놓쳐도 1.',
  farmer: '경험치: 작물을 거둘 때마다 작물마다 정해진 만큼.',
  farm: '경험치: 작물을 거둘 때(하루에 많이 거둘수록 조금씩 줄어든다), 가공품을 만들 때, 펠리퍼에게 판 TP에 따라, 새 작물 · 새 가공품 · 새 건물을 처음 만들 때.',
  explorer: '경험치: 야생 포켓몬 사진 2(처음 보는 포켓몬 6), 포획 8(귀한 포켓몬 16, 전설 40, 우두머리 +30), 다우징 4.',
  chef: '경험치: 요리 6 + 재료 하나에 2, 포핀 4 + 레벨에 따라, 카페 영업은 손님 수와 취향 · 연속 서빙에 따라. 처음 만든 요리는 +10.',
};

/** A profession's level line: Lv, title, experience bar. */
export function ProfBar({ prof }: { prof: Prof }) {
  const meta = useMetaOrNull();
  if (!meta) return null;
  const xp = profXp(meta, prof), lv = levelIn(meta, prof), next = profNextAt(prof, xp), start = profLevelStart(prof, xp);
  const pct = next ? ((xp - start) / (next - start)) * 100 : 100;
  return (
    <div className="fish-lv" title={next ? `다음 레벨까지 ${next - xp} 경험치` : '최고 레벨'}>
      <b>{PROF_ICON[prof]} Lv.{lv} {profTitle(prof, xp)}</b>
      <span className="fish-lv-bar"><i style={{ width: `${pct}%` }} /></span>
      <span className="muted num">{next ? `${xp - start}/${next - start}` : 'MAX'}</span>
    </div>
  );
}

/** One profession's tree. */
export function SkillTree({ prof }: { prof: Prof }) {
  const meta = useMetaOrNull();
  if (!meta) return null;
  const pts = pointsIn(meta, prof), lv = levelIn(meta, prof);
  const total = TREES[prof].reduce((a, b) => a + b.skills.reduce((c, x) => c + x.max, 0), 0);
  // Farming skills change growth: plots are settled up to now first (game/home.ts tick), like a pet joining.
  const settleFarm = (m: Meta) => { if (prof === 'farm' || (prof === 'farmer' && m.home)) tick(m); };
  return (
    <div className="col" style={{ gap: 10 }}>
      <ProfBar prof={prof} />
      <span style={{ fontSize: 13 }}>남은 기술 포인트 <b>{pts}</b> <span className="muted" style={{ fontSize: 12 }}>· 레벨이 오를 때마다 1포인트 (최대 Lv.{maxLevel(prof)}, 지금까지 {lv - 1}포인트 · 기술은 모두 {total}단계라 다 배울 수 없어요. 금색 줄은 둘 중 하나만)</span></span>
      <span className="muted" style={{ fontSize: 11 }}>{XP_HOW[prof]}</span>
      <div className="skill-branches">
      {TREES[prof].map(b => (
        <div key={b.name} className="col" style={{ gap: 6 }}>
          <b style={{ fontSize: 13 }}>{b.name}</b>
          {b.skills.map(s => {
            const r = rankIn(meta, prof, s.id), why = cantLearn(meta, prof, s);
            const locked = !!why && why !== '포인트가 없어요.' && why !== '다 익혔어요.';
            return (
              <div key={s.id} className="row" style={{ gap: 8, opacity: locked && !r ? 0.55 : 1, paddingLeft: s.req ? 14 : 0, ...(s.excl ? { borderLeft: '3px solid var(--gold, #c8901c)', paddingLeft: 8 } : {}) }}>
                <div className="col grow" style={{ gap: 0, minWidth: 0 }}>
                  <span><b>{s.name}</b> <span style={{ color: 'var(--gold, #c8901c)' }}>{'●'.repeat(r)}{'○'.repeat(s.max - r)}</span>{s.lv ? <span className="muted" style={{ fontSize: 11 }}> · Lv.{s.lv}</span> : null}</span>
                  <span className="muted" style={{ fontSize: 11 }}>{s.desc}{locked && !r ? ` (${why})` : ''}</span>
                </div>
                <button className="btn small primary" disabled={!!why} title={why || undefined} onClick={() => {
                  let done = false;
                  updateSlot(sl => { settleFarm(sl.meta); done = learnSkill(sl.meta, prof, s.id); });
                  if (done) { sfx('level'); toast(`${eul(s.name)} 익혔다!`); }
                }}>{r >= s.max ? '완료' : '배우기'}</button>
              </div>
            );
          })}
        </div>
      ))}
      </div>
      <button className="btn small" style={{ alignSelf: 'flex-start' }} disabled={!spentIn(meta, prof) || (meta.tp ?? 0) < RESET_TP} onClick={async () => {
        if (!(await askYes(`${tpText(RESET_TP)}를 내고 배운 ${PROF_NAME[prof]} 기술을 모두 되돌릴까요? 포인트는 그대로 돌려받아요.`))) return;
        let done = false;
        updateSlot(sl => {
          if ((sl.meta.tp ?? 0) < RESET_TP) return;
          settleFarm(sl.meta);
          done = clearTree(sl.meta, prof);
          if (done) addTp(sl.meta, -RESET_TP, RESET_SRC[prof]);
        });
        if (done) { sfx('confirm'); toast(`${PROF_NAME[prof]} 기술을 모두 되돌렸다.`); }
      }}>기술 초기화 ({tpText(RESET_TP)})</button>
    </div>
  );
}

/** The window: a tab per profession (`prof` = the one it opens on). */
export function SkillWindow({ prof = 'smith', onClose }: { prof?: Prof; onClose: () => void }) {
  const meta = useMetaOrNull();
  const [tab, setTab] = useState<Prof>(prof);
  return (
    <Modal title="직업 기술" onClose={onClose} className="wide">
      <div className="col" style={{ gap: 10 }}>
        <div className="tabs" role="tablist" data-numkeys>
          {PROFS.map(p => {
            const n = meta ? pointsIn(meta, p) : 0;
            return <button key={p} type="button" role="tab" aria-selected={tab === p} className={'tab' + (tab === p ? ' on' : '')} onClick={() => setTab(p)}>
              {PROF_ICON[p]} {PROF_NAME[p]}{meta ? ` ${levelIn(meta, p)}` : ''}{n > 0 ? ` (+${n})` : ''}
            </button>;
          })}
        </div>
        <SkillTree prof={tab} />
      </div>
    </Modal>
  );
}
