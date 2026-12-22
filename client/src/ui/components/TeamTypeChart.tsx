// 팀 상성 점검표: for each attacking type, how many of the team take double (or more) damage, resist it or are immune,
// by their types alone (abilities like Levitate are not counted). A type that hits half the team or more with nobody
// resisting it is marked as a hole.
import { Dex, TYPES, koType, species } from '../../game/dex';
import type { Mon } from '../../game/types';
import { TypeBadge } from './bits';

export function typeMatchups(mons: Pick<Mon, 'species'>[]) {
  return TYPES.map(t => {
    let weak = 0, resist = 0, immune = 0;
    for (const m of mons) {
      const types = species(m.species).types;
      if (!Dex.getImmunity(t, types)) { immune++; continue; }
      const e = Dex.getEffectiveness(t, types);
      if (e > 0) weak++; else if (e < 0) resist++;
    }
    return { type: t, weak, resist, immune, hole: mons.length > 1 && weak * 2 >= mons.length && resist + immune === 0 };
  });
}

export function TeamTypeChart({ mons }: { mons: Pick<Mon, 'species'>[] }) {
  if (!mons.length) return null;
  const rows = typeMatchups(mons);
  const holes = rows.filter(r => r.hole);
  return (
    <details className="type-chart">
      <summary>팀 상성 점검 {holes.length ? <span className="tc-warn">· 약점 {holes.map(h => koType(h.type)).join(', ')}</span> : <span className="muted">· 뚜렷한 구멍 없음</span>}</summary>
      <div className="tc-grid">
        {rows.map(r => (
          <div key={r.type} className={'tc-cell' + (r.hole ? ' hole' : '')} title={`${koType(r.type)} 공격: 약점 ${r.weak} · 반감 ${r.resist} · 무효 ${r.immune}`}>
            <TypeBadge type={r.type} />
            <span className="tc-n"><b className="w">{r.weak || '·'}</b><b className="r">{r.resist || '·'}</b><b className="i">{r.immune || '·'}</b></span>
          </div>
        ))}
      </div>
      <p className="muted" style={{ fontSize: 11, margin: '4px 0 0' }}>각 타입의 공격을 받을 때 <b className="tc-w">약점</b> · <b className="tc-r">반감</b> · <b className="tc-i">무효</b>인 포켓몬 수예요. 타입만 따져요(특성은 빼고).</p>
    </details>
  );
}
