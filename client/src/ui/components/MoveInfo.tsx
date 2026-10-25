// One move at a glance: type, category, power, accuracy and PP. Used wherever moves are compared
// (learning a new move, the move list, remembering moves).
import { Dex, koMove, moveTip } from '../../game/dex';
import { maxPP } from '../../game/mon';
import { TypeBadge } from './bits';

const CAT: Record<string, string> = { Physical: '물리', Special: '특수', Status: '변화' };

export function MoveInfo({ id, pp, highlight }: { id: string; pp?: number; highlight?: boolean }) {
  const mv = Dex.moves.get(id);
  return (
    <span className="move-info tip" data-tip={moveTip(id)} style={highlight ? { fontWeight: 700 } : undefined}>
      <TypeBadge type={mv.category === 'Status' ? 'Status' : mv.type} />
      <span className="mi-name">{koMove(id)}</span>
      <span className="mi-stats muted num">
        {CAT[mv.category]} · 위력 {mv.basePower || '-'} · 명중 {mv.accuracy === true ? '-' : mv.accuracy} · PP {pp ?? maxPP(id)}{pp !== undefined ? `/${maxPP(id)}` : ''}
      </span>
    </span>
  );
}
