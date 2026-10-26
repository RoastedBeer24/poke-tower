// Battle facility records: best streaks per facility and level, the Frontier symbols, tournament titles.
import { useApp, go } from '../store';
import { Kbd } from '../components/Kbd';
import { FACILITIES, recordKey, type FacilityId } from '../../game/facility/facility';

const ORDER: FacilityId[] = ['tower', 'house', 'factory', 'roulette', 'adversity', 'pwt', 'luck'];
const HAS_SYMBOL = new Set<FacilityId>(['tower', 'house', 'factory', 'roulette']);

function Symbol({ on, kind, name }: { on?: boolean; kind: 'silver' | 'gold'; name: string }) {
  return (
    <span className="chip" title={`${name} ${kind === 'gold' ? '금' : '은'} 상징`} style={{ opacity: on ? 1 : 0.3, color: kind === 'gold' ? '#ffd24a' : '#d8dde8', fontWeight: 700 }}>
      {kind === 'gold' ? '◆ 금' : '◇ 은'}
    </span>
  );
}

export function RecordsScreen() {
  const slot = useApp(s => (s.slot !== null ? s.slots[s.slot] : null));
  if (!slot) return null;
  const rec = slot.meta.facilities ?? {};
  const symbols = ORDER.filter(id => HAS_SYMBOL.has(id)).reduce((n, id) => n + [50, 100].reduce((k, l) => k + (rec[recordKey(id, l as 50 | 100)]?.silver ? 1 : 0) + (rec[recordKey(id, l as 50 | 100)]?.gold ? 1 : 0), 0), 0);
  return (
    <div className="col" style={{ gap: 12, maxWidth: 820, width: '100%', alignSelf: 'center' }}>
      <div className="spread">
        <h1>배틀 시설 기록</h1>
        <div className="row"><span className="chip">상징 {symbols}/16</span><span className="chip">BP {slot.meta.bp}</span><button className="btn" onClick={() => go('lobby')}><Kbd k="Esc" />돌아가기</button></div>
      </div>
      <p className="muted" style={{ fontSize: 12 }}>배틀타워·하우스·팩토리·룰렛은 보스를 이기면 은·금 상징을 받아요 (레벨마다 따로). 토너먼트는 우승 횟수가, 하나의 난관은 도달한 층이 남아요.</p>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
        {ORDER.map(id => {
          const def = FACILITIES[id];
          return (
            <div key={id} className="box col" style={{ gap: 6 }}>
              <b style={{ fontSize: 16 }}>{def.name}</b>
              {([50, 100] as const).map(l => {
                const r = rec[recordKey(id, l)];
                return (
                  <div key={l} className="row" style={{ justifyContent: 'space-between', fontSize: 13 }}>
                    <span className="muted" style={{ width: 52 }}>Lv.{l}</span>
                    <span className="grow">
                      {id === 'adversity' ? `최고 ${r?.floor ?? 0}층 · ${r?.total ?? 0}승`
                        : id === 'pwt' || id === 'luck' ? `우승 ${r?.titles ?? 0}회 · 최고 ${r?.best ?? 0}연승`
                        : `최고 ${r?.best ?? 0}연승 · 통산 ${r?.total ?? 0}승`}
                    </span>
                    {HAS_SYMBOL.has(id) && <span className="row" style={{ gap: 3 }}><Symbol on={r?.silver} kind="silver" name={def.name} /><Symbol on={r?.gold} kind="gold" name={def.name} /></span>}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
