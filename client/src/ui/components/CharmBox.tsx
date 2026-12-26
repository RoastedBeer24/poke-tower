import type { Meta } from '../../game/types';
import { CHARM_FULL, charmText, dexCount, dexTotal } from '../../game/charm';

/** 도감 비례 이로치 확률 (game/charm.ts), on the dex screen and in the 통합 도감. */
export function CharmBox({ meta }: { meta: Meta }) {
  const n = dexCount(meta), total = dexTotal(), full = n >= total;
  return (
    <div className="box col" style={{ gap: 6 }}>
      <div className="spread"><b>✨ 이로치 확률 {charmText(meta)}{full ? ' · 빛나는부적과 같은 효과' : ''}</b><span className="num" style={{ fontSize: 13 }}>{n.toLocaleString()} / {total.toLocaleString()}종 ({((n / total) * 100).toFixed(1)}%)</span></div>
      <div style={{ height: 8, background: '#0d1220', borderRadius: 4, overflow: 'hidden', border: '1px solid #2b3550' }}><div style={{ width: `${Math.min(100, (n / total) * 100)}%`, height: '100%', background: full ? 'var(--gold)' : '#ffd84a' }} /></div>
      <span className="muted" style={{ fontSize: 12 }}>도감을 채운 만큼 이로치가 잘 나와요. 다 채우면 x{CHARM_FULL}로, 빛나는부적과 같아요. 야외 · 배회 전설 · 정원 손님 · 스카우트 · 낚시 · 등반에 모두 적용돼요. 포모나의 모습은 세지 않아요.</span>
    </div>
  );
}
