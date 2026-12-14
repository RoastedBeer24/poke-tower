// An achievement's badge: its icon in a round medal, ringed in its tier's colour (동/은/금/백금; plain for single ones).
import { TIER_COLOR } from '../../game/achievements';

export function AchBadge({ icon, tier, size = 40, dim, title }: { icon: string; tier?: number; size?: number; dim?: boolean; title?: string }) {
  const ring = TIER_COLOR[tier ?? 0] ?? TIER_COLOR[0];
  return (
    <span className="ach-badge" data-tip={title} style={{
      width: size, height: size, fontSize: Math.round(size * 0.5), borderColor: ring,
      boxShadow: tier ? `0 0 0 2px rgba(0,0,0,.35), 0 0 ${tier >= 3 ? 10 : 4}px ${ring}` : '0 0 0 2px rgba(0,0,0,.35)',
      filter: dim ? 'grayscale(1) brightness(.6)' : undefined,
    }}>{icon}</span>
  );
}
