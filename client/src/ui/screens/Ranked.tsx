// 랭크 배틀: the ladder and its rules (`game/rank.ts`). Matching is locked until a later update (RANKED_OPEN).
import { useApp, go } from '../store';
import { RANKED_OPEN, RANK_TIERS, RANK_POINTS, WIN_POINTS, LOSS_POINTS, STREAK_BONUS, STREAK_MAX, MASTER_START, rankOf, newRank, seasonReset, seasonOf } from '../../game/rank';
import { ballIcon } from '../../game/balls';
import { Kbd } from '../components/Kbd';

export function RankedScreen() {
  const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null));
  const r = seasonReset(meta?.ranked ?? newRank(), seasonOf());
  const now = rankOf(r.points);
  return (
    <div className="col" style={{ gap: 12, maxWidth: 720, width: '100%', alignSelf: 'center' }}>
      <div className="spread">
        <h1>랭크 배틀</h1>
        <button className="btn" data-esc onClick={() => go('lobby')}><Kbd k="Esc" />돌아가기</button>
      </div>
      <div className="box col" style={{ gap: 6, alignItems: 'center' }}>
        <img src={ballIcon(now.tier.ball)} width={48} height={48} alt="" style={{ imageRendering: 'pixelated' }} />
        <b>{now.label}{now.tier.id === 'master' ? ` · 레이팅 ${r.rating}` : ` · ${now.inRank}/${RANK_POINTS}`}</b>
        <span className="muted" style={{ fontSize: 12 }}>시즌 {r.season} · {r.wins}승 {r.losses}패</span>
        <button className="btn primary" disabled={!RANKED_OPEN}>{RANKED_OPEN ? '매칭 시작' : '🔒 추후 업데이트 예정'}</button>
      </div>
      <div className="box col" style={{ gap: 4, fontSize: 13 }}>
        <b>랭크 구성</b>
        {RANK_TIERS.map(t => (
          <span key={t.id} className="row" style={{ gap: 6 }}>
            <img src={ballIcon(t.ball)} width={24} height={24} alt="" style={{ imageRendering: 'pixelated' }} />
            {t.name} {t.ranks ? `(${t.ranks}랭크 → 1랭크, 랭크마다 ${RANK_POINTS}포인트)` : `(레이팅 ${MASTER_START}에서 시작)`}
          </span>
        ))}
      </div>
      <div className="box col" style={{ gap: 4, fontSize: 12 }}>
        <b>규칙</b>
        <span>· 포켓몬 박스의 포켓몬으로 싸워요. 레벨 50, 싱글배틀 (6마리 중 3마리). 초전설·환상은 팀에 한 마리까지예요.</span>
        <span>· 이기면 +{WIN_POINTS}포인트, 연승하면 한 판에 {STREAK_BONUS}포인트씩 더 받아요 (최대 +{STREAK_BONUS * STREAK_MAX}).</span>
        <span>· 지면 -{LOSS_POINTS}포인트. 몬스터볼급에서는 잃지 않고, 한 번 오른 등급 아래로는 떨어지지 않아요.</span>
        <span>· 마스터볼급은 상대와의 레이팅 차이로 점수가 바뀌어요.</span>
        <span>· 시즌은 한 달마다 바뀌고, 새 시즌은 한 등급 아래에서 시작해요.</span>
      </div>
    </div>
  );
}
