// 낚시 도감 (its own window: from the fishing window and the X menu). The skill tree is ui/components/SkillWindow.tsx.
// Rules / data: game/games/fishing.ts (FISH, meta.fishDex, meta.angler).
import { useState } from 'react';
import { Modal } from '../bits';
import { Sprite } from '../Sprite';
import { koSpecies, species } from '../../../game/dex';
import { FISH, MOTION_KO, TREASURES, POOL_KO, RODS, spOf, fishTitle, type Fish, type Pool } from '../../../game/games/fishing';
import { ProfBar } from '../SkillWindow';
import { fishIcon, monIcon7 } from '../../assets';
import { useMeta } from './frame';

const MOTION_DESC: Record<Fish['motion'], string> = {
  smooth: '느긋하게 미끄러지듯 움직인다. 막대로 따라가기 쉽다.',
  mixed: '평소엔 얌전하다가 가끔 엉뚱한 곳으로 휙 움직인다.',
  dart: '갑자기 멀리 뛰어오른다. 막대를 넉넉히 미리 움직이자.',
  sinker: '자꾸 바닥으로 가라앉으려 한다. 막대를 아래에 두자.',
  floater: '자꾸 수면 쪽으로 떠오르려 한다. 막대를 위에 두자.',
};
const WHEN = (f: Fish) => (f.night === 'only' ? '🌙 밤에만' : f.night === 'more' ? '☀🌙 밤에 더 자주' : f.day ? '☀ 낮에만' : '☀🌙 언제나');
const stars = (n: number) => '★'.repeat(Math.min(n, 5)) + '☆'.repeat(Math.max(0, 5 - n)) + (n > 5 ? '★' : '');
const TABS: (Pool | 'boss')[] = ['lake', 'river', 'sea', 'pond', 'boss'];
const TAB_KO = { ...POOL_KO, boss: '주인' } as Record<Pool | 'boss', string>;
const where = (x: Fish) => x.pools.map(p => POOL_KO[p]).join(' · ');

/** The angler's level line (game/skills.ts). */
export const AnglerBar = () => <ProfBar prof="angler" />;

export function FishDexWindow({ onClose }: { onClose: () => void }) {
  const meta = useMeta();
  const dex = meta.fishDex ?? {};
  const [pick, setPick] = useState<string | null>(null);
  const [tab, setTab] = useState<Pool | 'boss'>('lake');
  const list = FISH.filter(x => (tab === 'boss' ? !!x.boss : !x.boss && x.pools.includes(tab)));
  const seen = FISH.filter(f => dex[f.id]?.n).length;
  const total = Object.values(dex).reduce((a, e) => a + e.n, 0);
  const shinies = FISH.filter(f => dex[f.id]?.shiny).length;
  const f = pick ? FISH.find(x => x.id === pick)! : null, e = f ? dex[f.id] : undefined;
  const avg = (x: Fish) => Math.round(species(spOf(x)).heightm * 100);
  const name = (x: Fish) => fishTitle(x, koSpecies);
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
            <div className="fdex-pic">{e?.n ? <Sprite species={spOf(f)} shiny={!!e.shiny} size={96} /> : <img className="unseen" src={monIcon7(species(spOf(f)).num)} alt="" />}</div>
            <div className="col" style={{ gap: 3, minWidth: 0 }}>
              <b>No.{FISH.indexOf(f) + 1} {e?.n || f.boss ? name(f) : '???'}{e?.shiny && !f.boss?.shiny ? ' ✨' : ''}</b>
              <span className="muted" style={{ fontSize: 12 }}>{where(f)} · {RODS[f.rod]!.name} · {MOTION_KO[f.motion]}형 · 난이도 {stars(f.diff)} · {WHEN(f)}</span>
              <span style={{ fontSize: 12 }}>{f.boss ? `${f.boss.what} (낚시 레벨 ${f.boss.lv}부터, 하루에 한 번)` : MOTION_DESC[f.motion]}</span>
              {e?.n
                ? <span style={{ fontSize: 12 }}>{e.n.toLocaleString()}마리 낚음 · 최고 {e.best}cm (평균 {avg(f)}cm) · 기본 {f.tp} TP</span>
                : <span className="muted" style={{ fontSize: 12 }}>아직 낚아 본 적이 없다.</span>}
            </div>
          </div>
        )}
        <div className="row" style={{ gap: 4 }}>
          {TABS.map(t => <button key={t} className={'btn small' + (tab === t ? ' primary' : '')} onClick={() => { setTab(t); setPick(null); }}>{TAB_KO[t]}</button>)}
        </div>
        <div className="fdex-grid">
          {list.map(x => {
            const i = FISH.indexOf(x);
            const d = dex[x.id];
            return (
              <button key={x.id} className={'fdex-card' + (d?.n ? '' : ' unseen') + (pick === x.id ? ' on' : '')} onClick={() => setPick(pick === x.id ? null : x.id)}>
                <span className="fdex-no">{String(i + 1).padStart(2, '0')}</span>
                <img src={monIcon7(species(spOf(x)).num)} alt="" />
                <span className="fdex-name">{d?.n || x.boss ? name(x) : '???'}{d?.shiny && !x.boss?.shiny ? '✨' : ''}{x.night === 'only' ? '🌙' : ''}</span>
                <span className="muted fdex-sub">{d?.n ? `${d.n}마리 · ${d.best}cm` : MOTION_KO[x.motion] + '형'}</span>
              </button>
            );
          })}
        </div>
        <b style={{ fontSize: 13 }}>걸리는 보물</b>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          {TREASURES.map(t => <span key={t.id} className="chip"><img src={fishIcon(t.id)} alt="" style={{ width: 20, height: 20, imageRendering: 'pixelated', verticalAlign: 'middle' }} /> {t.name} {t.tp} TP</span>)}
        </div>
      </div>
    </Modal>
  );
}
