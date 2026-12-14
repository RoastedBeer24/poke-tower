// 업적 · 칭호: every achievement by category with its progress, the next tier's goal, and the title picker.
import { useEffect, useMemo, useState } from 'react';
import { Kbd } from '../components/Kbd';
import { useApp, go, toast, getState } from '../store';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { ACH_CATS, ACHIEVEMENTS, TIER_KO, tierTp, achIcon, type AchCat, type AchievementDef } from '../../game/achievements';
import { TITLES, checkAchievements, pendingAchievements, achievementText } from '../../game/meta';
import type { Meta } from '../../game/types';
import { AchBadge } from '../components/AchBadge';

/** Check every achievement now and toast the new ones (cheap: writes only when something is newly earned). */
export function checkAchievementsNow(delay = 0) {
  const st = getState();
  const slot = st.slot !== null ? st.slots[st.slot] : null;
  if (!slot || !pendingAchievements(slot.meta).length) return;
  let got: string[] = [];
  updateSlot(s => { got = checkAchievements(s.meta); });
  if (got.length) setTimeout(() => toast(achievementText(got)), delay);
}

/** One row: a single achievement, or a tier group (all its tiers). */
type Row = { key: string; defs: AchievementDef[] };
function rowsOf(meta: Meta, cat: AchCat | 'all'): Row[] {
  const seen = new Set<string>();
  const rows: Row[] = [];
  for (const a of ACHIEVEMENTS) {
    if (cat !== 'all' && (a.cat ?? 'climb') !== cat) continue;
    if (a.legacy && !meta.achievements.includes(a.id)) continue;
    if (a.group) {
      if (seen.has(a.group)) continue;
      seen.add(a.group);
      rows.push({ key: a.group, defs: ACHIEVEMENTS.filter(x => x.group === a.group) });
    } else rows.push({ key: a.id, defs: [a] });
  }
  return rows;
}

function Bar({ cur, goal }: { cur: number; goal: number }) {
  const done = cur >= goal;
  return (
    <div className="row" style={{ gap: 6, flexWrap: 'nowrap', alignItems: 'center' }}>
      <div className={'ach-bar' + (done ? ' done' : '')} style={{ flex: 1 }}><i style={{ width: `${Math.round((Math.min(cur, goal) / Math.max(1, goal)) * 100)}%` }} /></div>
      <span className="num muted" style={{ fontSize: 11, whiteSpace: 'nowrap' }}>{cur.toLocaleString()} / {goal.toLocaleString()}</span>
    </div>
  );
}

function AchRow({ row, meta, onTitle }: { row: Row; meta: Meta; onTitle: (id: string) => void }) {
  const got = row.defs.filter(d => meta.achievements.includes(d.id));
  const next = row.defs.find(d => !meta.achievements.includes(d.id));
  const top = got[got.length - 1];
  const shown = next ?? top ?? row.defs[0]!;
  const p = shown.progress?.(meta);
  const tiered = row.defs.length > 1;
  return (
    <div className="box ach-row" style={{ opacity: got.length || p ? 1 : 0.75 }}>
      <AchBadge icon={achIcon(shown)} tier={top?.tier} size={44} dim={!got.length} />
      <div className="ach-body">
        <div className="spread" style={{ gap: 6, flexWrap: 'nowrap' }}>
          <b style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{(top ?? shown).name}{tiered && top?.tier ? <span className="muted" style={{ fontSize: 11 }}> · {TIER_KO[top.tier]}</span> : null}</b>
          {!tiered && (got.length
            ? <button className={'btn small' + (meta.title === shown.id ? ' primary' : '')} onClick={() => onTitle(shown.id)}>{meta.title === shown.id ? '칭호 사용 중' : '칭호로 달기'}</button>
            : <span className="muted" style={{ fontSize: 11, whiteSpace: 'nowrap' }}>미달성</span>)}
        </div>
        <span className="muted" style={{ fontSize: 12 }}>{next ? `${tiered && got.length ? '다음: ' : ''}${next.desc}` : shown.desc}{next && tierTp(next) ? ` (+${tierTp(next).toLocaleString()} TP)` : ''}</span>
        {p && (next || !tiered) && <Bar cur={p[0]} goal={p[1]} />}
        {tiered && (
          <div className="ach-tiers">
            {row.defs.map(d => {
              const have = meta.achievements.includes(d.id);
              return (
                <button key={d.id} className={'ach-tier' + (have ? '' : ' off') + (meta.title === d.id ? ' on' : '')} disabled={!have} aria-pressed={meta.title === d.id}
                  data-tip={have ? (meta.title === d.id ? '칭호 사용 중 (누르면 떼기)' : '칭호로 달기') : d.desc} onClick={() => onTitle(d.id)}>
                  {TIER_KO[d.tier ?? 0]} {have ? `「${d.name}」` : '???'}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export function Achievements() {
  const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]?.meta : null));
  const [cat, setCat] = useState<AchCat | 'all'>('all');
  useEffect(() => { checkAchievementsNow(); }, []);
  const rows = useMemo(() => (meta ? rowsOf(meta, cat) : []), [meta, cat]);
  if (!meta) return null;
  const visible = ACHIEVEMENTS.filter(a => !a.legacy || meta.achievements.includes(a.id));
  const have = visible.filter(a => meta.achievements.includes(a.id)).length;
  const setTitle = (id: string) => { sfx('select'); updateSlot(s => { s.meta.title = s.meta.title === id ? undefined : id; }); };
  const count = (c: AchCat) => { const l = visible.filter(a => (a.cat ?? 'climb') === c); return `${l.filter(a => meta.achievements.includes(a.id)).length}/${l.length}`; };
  return (
    <div className="col" style={{ gap: 10, maxWidth: 760, width: '100%', alignSelf: 'center' }}>
      <div className="spread"><h1>업적 · 칭호</h1><button className="btn" onClick={() => go('lobby')}><Kbd k="Esc" />돌아가기</button></div>
      <div className="box spread" style={{ gap: 8 }}>
        <div className="col" style={{ gap: 2 }}>
          <span style={{ fontSize: 12 }}>달성 <b className="num">{have}</b> / {visible.length}</span>
          <span>칭호: <b>{meta.title && TITLES[meta.title] ? `「${TITLES[meta.title]}」` : '없음'}</b></span>
        </div>
        <div className="row" style={{ gap: 6 }}>
          {meta.title && <button className="btn small" onClick={() => { sfx('select'); updateSlot(s => { s.meta.title = undefined; }); }}>칭호 떼기</button>}
          <button className="btn small" onClick={() => go('card')}>트레이너 카드</button>
        </div>
      </div>
      <p className="muted" style={{ fontSize: 12, margin: 0 }}>달성한 업적은 칭호로 달 수 있고, 트레이너 카드의 배지와 배경으로도 쓸 수 있어요. 단계가 있는 업적은 동·은·금마다 TP를 받아요.</p>
      <div className="ach-cats tabs" role="tablist">
        <button className={'tab' + (cat === 'all' ? ' on' : '')} onClick={() => setCat('all')}>전체 {have}/{visible.length}</button>
        {ACH_CATS.map(([c, name, icon]) => <button key={c} className={'tab' + (cat === c ? ' on' : '')} onClick={() => setCat(c)}>{icon} {name} {count(c)}</button>)}
      </div>
      <div className="col" style={{ gap: 6 }}>
        {rows.map(r => <AchRow key={r.key} row={r} meta={meta} onTitle={setTitle} />)}
      </div>
    </div>
  );
}
