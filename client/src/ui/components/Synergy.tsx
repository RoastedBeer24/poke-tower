import type { Mon } from '../../game/types';
import { Dex, species, TYPES, koType, moveType } from '../../game/dex';
import { useApp } from '../store';

/** How hard each attacking type hits a Pokemon (ability immunities like Levitate included). */
function takes(m: Mon, type: string): number {
  const types = species(m.species).types;
  if (!Dex.getImmunity(type, types)) return 0;
  const imm: Record<string, string> = { levitate: 'Ground', flashfire: 'Fire', waterabsorb: 'Water', voltabsorb: 'Electric', sapsipper: 'Grass', lightningrod: 'Electric', stormdrain: 'Water', motordrive: 'Electric', eartheater: 'Ground', wellbakedbody: 'Fire', dryskin: 'Water' };
  if (imm[m.ability] === type) return 0;
  return Math.pow(2, Dex.getEffectiveness(type, types));
}

/** Party weaknesses and move coverage at a glance (can be turned off in settings). */
export function Synergy({ mons }: { mons: Mon[] }) {
  const on = useApp(s => s.settings.showSynergy !== false);
  if (!on || !mons.length) return null;
  const rows = TYPES.map(t => {
    const ms = mons.map(m => takes(m, t));
    return { t, weak: ms.filter(x => x > 1).length, resist: ms.filter(x => x < 1).length };
  });
  const moveTypes = new Set(mons.flatMap(m => m.moves.map(x => Dex.moves.get(x.id)).filter(mv => mv.category !== 'Status').map(mv => moveType(mv.id))));
  const covered = TYPES.filter(def => [...moveTypes].some(atk => Dex.getImmunity(atk, [def]) && Dex.getEffectiveness(atk, [def]) > 0));
  const danger = rows.filter(r => r.weak >= 2 && r.weak > r.resist);
  return (
    <details className="synergy">
      <summary>
        파티 상성 {danger.length ? <span style={{ color: 'var(--bad)' }}>· 주의: {danger.map(r => koType(r.t)).join(', ')}</span> : <span style={{ color: 'var(--good)' }}>· 큰 약점 없음</span>}
        <span className="muted"> · 효과 굉장 {covered.length}/{TYPES.length}타입</span>
      </summary>
      <div className="syn-grid">
        {rows.map(r => (
          <div key={r.t} className={'syn-cell' + (r.weak >= 2 && r.weak > r.resist ? ' bad' : r.resist > r.weak ? ' good' : '')} title={`${koType(r.t)}: 약점 ${r.weak} · 반감/무효 ${r.resist}`}>
            <span className={`type t-${r.t}`}>{koType(r.t)}</span>
            <span className="num">약 {r.weak} · 내 {r.resist}</span>
            <span className={covered.includes(r.t) ? 'cov' : 'cov off'}>{covered.includes(r.t) ? '공격 ◎' : '공격 -'}</span>
          </div>
        ))}
      </div>
    </details>
  );
}
