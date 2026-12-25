// 낚시 도감 (its own window: from the fishing window and the X menu). The skill tree is ui/components/SkillWindow.tsx.
// Rules / data: game/games/fishing.ts (FISH, meta.fishDex, meta.angler).
import { useEffect, useState } from 'react';
import { api } from '../../../net/api';
import { getState } from '../../store';
import { bossRec } from '../../../game/feed';
import { MaybeModal } from '../bits';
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
const TABS: (Pool | 'boss')[] = ['lake', 'river', 'sea', 'pond', 'ice', 'reef', 'lagoon', 'boss'];
const TAB_KO = { ...POOL_KO, boss: '주인' } as Record<Pool | 'boss', string>;
const where = (x: Fish) => x.pools.map(p => POOL_KO[p]).join(' · ');

/** The angler's level line (game/skills.ts). */
export const AnglerBar = () => <ProfBar prof="angler" />;

export function FishDexWindow({ onClose, bare }: { onClose: () => void; bare?: boolean }) {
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
  // 보스 도전 기록: friends' records come from their 친구 소식 posts (the last 14 days; online only).
  const [friends, setFriends] = useState<{ user: string; id: string; cm: number; secs: number }[] | null>(null);
  useEffect(() => {
    if (tab !== 'boss' || friends) return;
    const acc = getState().account;
    if (!acc || acc.offline) { setFriends([]); return; }
    void api.feed().then(r => setFriends(r.events.flatMap(e => { const b = bossRec(e); return b ? [{ user: e.user, ...b }] : []; })), () => setFriends([]));
  }, [tab, friends]);
  const board = (id: string) => {
    const mine = dex[id]?.n ? [{ user: '나', cm: dex[id]!.best, secs: dex[id]!.fast ?? 0 }] : [];
    const best = new Map<string, { user: string; cm: number; secs: number }>();
    for (const r of friends ?? []) {
      if (r.id !== id) continue;
      const o = best.get(r.user);
      best.set(r.user, { user: r.user, cm: Math.max(o?.cm ?? 0, r.cm), secs: o?.secs && o.secs < r.secs ? o.secs : r.secs });
    }
    return [...mine, ...best.values()].sort((a, b) => b.cm - a.cm || (a.secs || 1e9) - (b.secs || 1e9));
  };
  return (
    <MaybeModal bare={bare} title="🐟 낚시 도감" onClose={onClose}>
      <div className="col" style={{ gap: 10 }}>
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
                ? <span style={{ fontSize: 12 }}>{e.n.toLocaleString()}마리 낚음 · 최고 {e.best}cm (평균 {avg(f)}cm){f.boss && e.fast ? ` · 최단 ${e.fast}초` : ''} · 기본 {f.tp} TP</span>
                : <span className="muted" style={{ fontSize: 12 }}>아직 낚아 본 적이 없다.</span>}
              {f.boss && (() => {
                const rows = board(f.id);
                return (
                  <div className="col" style={{ gap: 2, marginTop: 4 }}>
                    <b style={{ fontSize: 12 }}>도전 기록 (크기순 · 나와 친구들)</b>
                    {friends === null ? <span className="muted" style={{ fontSize: 11 }}>불러오는 중…</span>
                      : !rows.length ? <span className="muted" style={{ fontSize: 11 }}>아직 기록이 없다. 친구가 최근 14일 안에 낚으면 여기에 나온다.</span>
                      : rows.slice(0, 8).map((r, k) => <span key={r.user} style={{ fontSize: 12 }}>{k + 1}. <b>{r.user}</b> · {r.cm}cm{r.secs ? ` · ${r.secs}초` : ''}</span>)}
                  </div>
                );
              })()}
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
                <img src={monIcon7(species(spOf(x)).num)} alt="" loading="lazy" />
                <span className="fdex-name">{d?.n || x.boss ? name(x) : '???'}{d?.shiny && !x.boss?.shiny ? '✨' : ''}{x.night === 'only' ? '🌙' : ''}</span>
                <span className="muted fdex-sub">{d?.n ? `${d.n}마리 · ${d.best}cm${x.boss && d.fast ? ` · ${d.fast}초` : ''}` : MOTION_KO[x.motion] + '형'}</span>
              </button>
            );
          })}
        </div>
        <b style={{ fontSize: 13 }}>걸리는 보물</b>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          {TREASURES.map(t => <span key={t.id} className="chip"><img src={fishIcon(t.id)} alt="" style={{ width: 20, height: 20, imageRendering: 'pixelated', verticalAlign: 'middle' }} /> {t.name} {t.tp} TP</span>)}
        </div>
      </div>
    </MaybeModal>
  );
}
