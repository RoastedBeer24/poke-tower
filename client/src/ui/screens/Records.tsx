// Battle facility records: best streaks per facility and level, the Frontier symbols, tournament titles.
import { useApp, go } from '../store';
import { Kbd } from '../components/Kbd';
import { FACILITIES, recordKey, type FacilityId } from '../../game/facility/facility';
import { ODD_BP } from '../../game/facility/oddities';
import { LUCK_ACH } from '../../game/facility/luckAch';
import { Sprite } from '../components/Sprite';
import type { Meta } from '../../game/types';
import { useState } from 'react';
import { MODE_KO, topUsage, type StatMode } from '../../game/growth';
import { storageOf } from '../../game/storage';
import { koSpecies } from '../../game/dex';

const ORDER: FacilityId[] = ['tower', 'house', 'factory', 'roulette', 'adversity', 'pwt', 'luck'];
const HAS_SYMBOL = new Set<FacilityId>(['tower', 'house', 'factory', 'roulette']);

function Symbol({ on, kind, name }: { on?: boolean; kind: 'silver' | 'gold'; name: string }) {
  return (
    <span className="chip" title={`${name} ${kind === 'gold' ? '금' : '은'} 상징`} style={{ opacity: on ? 1 : 0.45, color: kind === 'gold' ? '#a86f00' : '#5d6878', fontWeight: 700 }}>
      {kind === 'gold' ? '◆ 금' : '◇ 은'}{on ? '' : ' (미획득)'}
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
        <h1>기록 · 통계</h1>
        <div className="row"><span className="chip">상징 {symbols}/16</span><span className="chip">{(slot.meta.tp).toLocaleString()} TP</span><button className="btn" onClick={() => go('lobby')}><Kbd k="Esc" />돌아가기</button></div>
      </div>
      <p className="muted" style={{ fontSize: 12 }}>배틀타워·하우스·팩토리·룰렛은 보스를 이기면 은·금 상징을 받아요 (레벨마다 따로). 토너먼트는 우승 횟수가, 하나의 난관은 도달한 층이 남아요.</p>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
        {ORDER.map(id => {
          const def = FACILITIES[id];
          return (
            <div key={id} className="box col" style={{ gap: 6 }}>
              <b style={{ fontSize: 16 }}>{def.name}</b>
              {([50, 100] as const).flatMap(l => (id === 'luck' ? [false, true] : [false]).map(d => [l, d] as const)).map(([l, d]) => {
                const r = rec[recordKey(id, l, d)];
                return (
                  <div key={l + String(d)} className="row" style={{ justifyContent: 'space-between', fontSize: 13 }}>
                    <span className="muted" style={{ width: id === 'luck' ? 84 : 52 }}>Lv.{l}{id === 'luck' ? (d ? ' 더블' : ' 싱글') : ''}</span>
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
      <UsageStats meta={slot.meta} />
      <BoxGrowth meta={slot.meta} />
      <LuckAchList meta={slot.meta} />
      <OddBook meta={slot.meta} />
    </div>
  );
}

/** 기묘한 조합 도감: the funny pairings won with in 완전 운빨 대전, newest first. */
function OddBook({ meta }: { meta: Meta }) {
  const list = Object.entries(meta.oddDex ?? {}).sort((a, b) => b[1].at - a[1].at);
  return (
    <div className="box col" style={{ gap: 8 }}>
      <div className="spread"><h2 style={{ margin: 0 }}>📜 기묘한 조합 도감</h2><span className="chip">{list.length}종</span></div>
      <p className="muted" style={{ fontSize: 12, margin: 0 }}>완전 운빨 대전에서 이긴 경기에 나온 이상한 조합이 모여요. 천하장사 잉어킹, 불꽃몸 배바닐라처럼 원래는 있을 수 없는 특성이나, 약한 포켓몬의 필살기 같은 것들이에요. 기술은 실제로 써야 올라가요. 새로 오를 때마다 {(ODD_BP).toLocaleString()} TP.</p>
      {!list.length && <span className="muted">아직 한 칸도 없어요.</span>}
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 6 }}>
        {list.map(([k, e]) => (
          <div key={k} className="card" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 6, color: 'var(--ink)' }}>
            <Sprite species={e.species} size={40} />
            <div className="col" style={{ gap: 0, minWidth: 0 }}>
              <b style={{ fontSize: 13 }}>{e.label}</b>
              <span className="muted" style={{ fontSize: 11 }}>{e.why} · {new Date(e.at).toLocaleDateString('ko-KR')}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** 완전 운빨 대전 업적 (TP only). */
function LuckAchList({ meta }: { meta: Meta }) {
  const got = new Set(meta.luckAch?.got ?? []);
  return (
    <div className="box col" style={{ gap: 8 }}>
      <div className="spread"><h2 style={{ margin: 0 }}>🏅 완전 운빨 대전 업적</h2><span className="chip">{got.size}/{LUCK_ACH.length}</span></div>
      <p className="muted" style={{ fontSize: 12, margin: 0 }}>혼자 할 때와 친구와 함께 할 때 모두 세요. 처음 달성하면 TP를 받아요.</p>
      <details>
      <summary style={{ cursor: 'pointer', fontSize: 13 }}>업적 목록 보기</summary>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 6, marginTop: 6 }}>
        {LUCK_ACH.map(a => (
          <div key={a.id} className="card" style={{ padding: 8, gap: 2, color: 'var(--ink)', opacity: got.has(a.id) ? 1 : 0.55 }}>
            <div className="spread" style={{ flexWrap: 'nowrap' }}><b style={{ fontSize: 13 }}>{got.has(a.id) ? '✔ ' : ''}{a.name}</b><span className="chip" style={{ fontSize: 11 }}>{(a.bp).toLocaleString()} TP</span></div>
            <span className="muted" style={{ fontSize: 11 }}>{a.desc}</span>
          </div>
        ))}
      </div>
      </details>
    </div>
  );
}

/** 모드별 통계: the species used most in each mode, with their win rate. */
function UsageStats({ meta }: { meta: Meta }) {
  const modes = (Object.keys(MODE_KO) as StatMode[]).filter(m => Object.keys(meta.usage?.[m] ?? {}).length);
  const [mode, setMode] = useState<StatMode | null>(null);
  const cur = mode && modes.includes(mode) ? mode : modes[0];
  return (
    <div className="box col" style={{ gap: 6 }}>
      <b>모드별 사용 통계</b>
      {!cur ? <span className="muted" style={{ fontSize: 12 }}>아직 기록이 없어요. 등반·시설·PvP에서 싸우면 많이 쓴 포켓몬과 승률이 쌓여요.</span> : (
        <>
          <div className="tabs">{modes.map(m => <button key={m} className={'tab' + (cur === m ? ' on' : '')} onClick={() => setMode(m)}>{MODE_KO[m]}</button>)}</div>
          <span className="muted" style={{ fontSize: 11 }}>{cur === 'climb' ? '등반이 끝날 때의 파티 기준 (판 수 / 정복 수)' : '배틀마다 낸 포켓몬 기준 (출전 / 승리)'}</span>
          <div className="col" style={{ gap: 2, fontSize: 13 }}>
            {topUsage(meta, cur).map(([sp, n, w], i) => (
              <div key={sp} className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                <span className="num muted" style={{ width: 18 }}>{i + 1}</span>
                <Sprite species={sp} size={28} />
                <span className="grow">{koSpecies(sp)}</span>
                <span className="num">{n}{cur === 'climb' ? '판' : '전'} · {w}{cur === 'climb' ? '정복' : '승'} ({Math.round((100 * w) / n)}%)</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/** 성장 기록: box Pokemon with the most facility / PvP wins. */
function BoxGrowth({ meta }: { meta: Meta }) {
  const mons = storageOf(meta).mons.filter(m => m.rec?.battles).sort((a, b) => (b.rec!.wins ?? 0) - (a.rec!.wins ?? 0)).slice(0, 10);
  if (!mons.length) return null;
  return (
    <div className="box col" style={{ gap: 6 }}>
      <b>성장 기록 (박스 포켓몬)</b>
      <span className="muted" style={{ fontSize: 11 }}>시설과 PvP에서 함께 이긴 횟수예요. 10·50·100·300·1000승과 7·21·50·100연승마다 리본을 받아요.</span>
      {mons.map(m => (
        <div key={m.uid} className="row" style={{ gap: 6, flexWrap: 'nowrap', fontSize: 13 }}>
          <Sprite species={m.species} size={28} shiny={m.shiny} />
          <span className="grow">{m.nickname ?? koSpecies(m.species)}</span>
          <span className="num">{m.rec!.battles}전 {m.rec!.wins ?? 0}승 · 최고 {m.rec!.streak ?? 0}연승 · 리본 {m.ribbons?.length ?? 0}</span>
        </div>
      ))}
    </div>
  );
}
