import { eul } from '../../game/battle/josa';
import { Kbd } from '../components/Kbd';
import { useMemo, useState } from 'react';
import { useApp, go, toast } from '../store';
import { updateSlot } from '../save';
import { ALL_SPECIES, koSpecies, species, eggMoves, koMove } from '../../game/dex';
import { starterCost, eggMovePrice, ACHIEVEMENTS } from '../../game/meta';
import { DEX_MILESTONE, DEX_REWARD_BP } from '../../game/run';
import { passiveOf, passiveCost, passiveDiscount, passiveUnlocked, unlockPassive } from '../../game/passives';
import { baseForm } from '../../game/dex';
import { REGIONS } from '../../game/regions';
import type { RunRecord } from '../../game/types';
import { Sprite } from '../components/Sprite';
import { TypeBadge, Modal } from '../components/bits';
import { BIOME_POOLS, BIOMES } from '../../game/biomes';
import { REGION_DEX, evolutions, koAbility, abilityTip, prevoOf, koItem } from '../../game/dex';
import type { Meta } from '../../game/types';
import { sfx } from '../audio';
import { dexRewards, claimDexReward, type DexReward } from '../../game/dexRewards';
import { checkAchievements, TITLES } from '../../game/meta';

function Bar({ have, total }: { have: number; total: number }) {
  const pct = total ? Math.min(100, (have / total) * 100) : 0;
  return (
    <div style={{ height: 8, background: '#0d1220', borderRadius: 4, overflow: 'hidden', border: '1px solid #2b3550' }}>
      <div style={{ width: `${pct}%`, height: '100%', background: pct >= 100 ? 'var(--gold)' : '#4fa3ff' }} />
    </div>
  );
}

/** Region completion and shiny dex rewards, claimed by hand. */
function DexRewardsPanel({ meta }: { meta: Meta }) {
  const [open, setOpen] = useState(false);
  const all = dexRewards(meta);
  const ready = [...all.regions.flatMap(r => r.steps), ...all.shiny.steps].filter(s => s.reached && !s.claimed).length;
  const claim = (st: DexReward) => {
    updateSlot(s => {
      const bp = claimDexReward(s.meta, st.id);
      if (!bp) return;
      const got = checkAchievements(s.meta);
      toast(`도감 보상으로 ${eul(`BP ${bp}`)} 받았다!` + (got.length ? ` 칭호 「${TITLES[got[0]]}」 획득!` : ''));
    });
    sfx('catch');
  };
  const steps = (list: DexReward[]) => (
    <div className="row" style={{ gap: 4 }}>
      {list.map(st => (
        <button key={st.id} className={'btn small' + (st.reached && !st.claimed ? ' primary' : '')} disabled={!st.reached || st.claimed} onClick={() => claim(st)}>
          {st.claimed ? '✓ ' : ''}{st.label} · BP {st.bp}
        </button>
      ))}
    </div>
  );
  return (
    <div className="box col" style={{ gap: 8 }}>
      <div className="spread">
        <b>도감 보상{ready ? ` · 받을 수 있는 보상 ${ready}개` : ''}</b>
        <button className="btn small" onClick={() => setOpen(!open)}>{open ? '접기' : '펼치기'}</button>
      </div>
      {open && (
        <>
          <span className="muted" style={{ fontSize: 12 }}>지방 도감을 25/50/75/100% 채우면 BP를 받아요. 100%는 칭호도 함께 받아요. 이로치 도감은 1/10/30/100종마다 보상이 있어요.</span>
          {all.regions.map(r => (
            <div key={r.region} className="col" style={{ gap: 4 }}>
              <div className="spread" style={{ fontSize: 13 }}><span>{REGIONS[r.region].name}</span><span className="num">{r.have} / {r.total}</span></div>
              <Bar have={r.have} total={r.total} />
              {steps(r.steps)}
            </div>
          ))}
          <div className="col" style={{ gap: 4 }}>
            <div className="spread" style={{ fontSize: 13 }}><span>이로치 도감</span><span className="num">{all.shiny.have} / 100</span></div>
            <Bar have={all.shiny.have} total={100} />
            {steps(all.shiny.steps)}
          </div>
        </>
      )}
    </div>
  );
}

const PAGE = 120;

export function Dex() {
  const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]?.meta : null));
  const [page, setPage] = useState(0);
  const [only, setOnly] = useState<'all' | 'caught' | 'seen'>('all');
  const [open, setOpen] = useState<string | null>(null);
  const caughtBase = useMemo(() => new Set((meta?.caught ?? []).map(id => species(id).num)), [meta]);
  const seenBase = useMemo(() => new Set((meta?.seen ?? []).map(id => species(id).num)), [meta]);
  if (!meta) return null;
  const list = ALL_SPECIES.filter(id => only === 'all' || (only === 'caught' ? caughtBase.has(species(id).num) : seenBase.has(species(id).num)));
  const pages = Math.ceil(list.length / PAGE);
  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="spread">
        <h1>도감</h1>
        <div className="row"><span className="chip">포획 {caughtBase.size} / {ALL_SPECIES.length}</span><span className="chip">발견 {seenBase.size}</span><button className="btn" onClick={() => go('lobby')}><Kbd k="Esc" />돌아가기</button></div>
      </div>
      <p className="muted" style={{ fontSize: 12 }}>새로운 포켓몬을 {DEX_MILESTONE}종 잡을 때마다 BP {DEX_REWARD_BP}를 받아요. 잡은 포켓몬은 스타팅으로 고를 수 있어요.</p>
      <DexRewardsPanel meta={meta} />
      <div className="tabs">
        {(['all', 'caught', 'seen'] as const).map(k => <button key={k} className={'tab' + (only === k ? ' on' : '')} onClick={() => { setOnly(k); setPage(0); }}>{{ all: '전체', caught: '잡음', seen: '발견' }[k]}</button>)}
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))' }}>
        {list.slice(page * PAGE, page * PAGE + PAGE).map(id => {
          const n = species(id).num;
          const c = caughtBase.has(n);
          const s = seenBase.has(n);
          return (
            <button key={id} className="card" style={{ alignItems: 'center', color: 'var(--ink)' }} disabled={!s} onClick={() => setOpen(id)}>
              <span className="muted num" style={{ fontSize: 10, alignSelf: 'flex-start' }}>No.{String(n).padStart(4, '0')}</span>
              {s ? <Sprite species={id} size={56} style={{ filter: c ? undefined : 'brightness(0.4)' }} /> : <div style={{ width: 56, height: 56, borderRadius: 8, background: '#0d1220' }} />}
              <span style={{ fontSize: 11 }}>{s ? koSpecies(id) : '???'}</span>
            </button>
          );
        })}
      </div>
      {open && <Modal title={`No.${String(species(open).num).padStart(4, '0')} ${koSpecies(open)}`} onClose={() => setOpen(null)}><DexEntry id={open} caught={caughtBase.has(species(open).num)} meta={meta} /></Modal>}
      <div className="row" style={{ justifyContent: 'center' }}>
        <button className="btn small" disabled={page === 0} onClick={() => setPage(page - 1)}>이전</button>
        <span className="num">{page + 1} / {Math.max(1, pages)}</span>
        <button className="btn small" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>다음</button>
      </div>
    </div>
  );
}

export function EggShop() {
  const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]?.meta : null));
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  if (!meta) return null;
  const list = [...meta.starters].filter(id => eggMoves(id).length && (!q || koSpecies(id).includes(q))).sort((a, b) => species(a).num - species(b).num);
  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="spread">
        <h1>알기술 해금</h1>
        <div className="row"><span className="chip">BP {meta.bp}</span><button className="btn" onClick={() => go('lobby')}><Kbd k="Esc" />돌아가기</button></div>
      </div>
      <p className="muted" style={{ fontSize: 12 }}>포켓몬을 골라 BP를 쓰면 그 포켓몬의 알기술이 모두 영구 해금돼요. 해금한 알기술은 스타팅을 고를 때 가르칠 수 있어요. BP는 등반한 스테이지 수와 도감 보상으로 얻어요.</p>
      <input id="egg-search" type="text" placeholder="이름 검색" value={q} onChange={e => setQ(e.target.value)} style={{ maxWidth: 220 }} />
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))' }}>
        {list.map(id => {
          const owned = meta.eggMoves.includes(id);
          const price = eggMovePrice(id);
          return (
            <div key={id} className={'card' + (open === id ? ' sel' : '')} onClick={() => setOpen(open === id ? null : id)}>
              <Sprite species={id} size={56} />
              <span style={{ fontSize: 12, textAlign: 'center' }}>{koSpecies(id)}</span>
              <div className="row" style={{ justifyContent: 'center' }}>{species(id).types.map(t => <TypeBadge key={t} type={t} />)}</div>
              <span className="muted" style={{ fontSize: 11, textAlign: 'center' }}>코스트 {starterCost(id)} · 알기술 {eggMoves(id).length}개</span>
              {owned ? (
                <span style={{ textAlign: 'center', color: 'var(--good)', fontSize: 12 }}>해금됨</span>
              ) : (
                <button className="btn small primary" disabled={meta.bp < price} onClick={e => {
                  e.stopPropagation();
                  updateSlot(s => { s.meta.bp -= price; s.meta.eggMoves.push(id); });
                  sfx('catch');
                  toast(`${koSpecies(id)}의 알기술을 해금했다!`);
                }}>해금 (BP {price})</button>
              )}
              {open === id && <span className="muted" style={{ fontSize: 10 }}>{eggMoves(id).map(koMove).join(', ')}</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function Achievements() {
  const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]?.meta : null));
  if (!meta) return null;
  return (
    <div className="col" style={{ gap: 12, maxWidth: 720, width: '100%', alignSelf: 'center' }}>
      <div className="spread"><h1>업적 · 칭호</h1><button className="btn" onClick={() => go('lobby')}><Kbd k="Esc" />돌아가기</button></div>
      <p className="muted" style={{ fontSize: 12 }}>달성한 업적은 칭호로 달 수 있어요.</p>
      <div className="col" style={{ gap: 6 }}>
        {ACHIEVEMENTS.map(a => {
          const got = meta.achievements.includes(a.id);
          return (
            <div key={a.id} className="box spread" style={{ opacity: got ? 1 : 0.6, padding: '10px 14px' }}>
              <div className="col" style={{ gap: 0 }}><b>{a.name}</b><span className="muted" style={{ fontSize: 12 }}>{a.desc}</span></div>
              {got ? (
                <button className={'btn small' + (meta.title === a.id ? ' primary' : '')} onClick={() => updateSlot(s => { s.meta.title = s.meta.title === a.id ? undefined : a.id; })}>{meta.title === a.id ? '칭호 사용 중' : '칭호로 달기'}</button>
              ) : <span className="muted" style={{ fontSize: 12 }}>미달성</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const MODE_KO = { solo: '혼자', coop: '협동', versus: '대전' } as const;

export function History() {
  const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]?.meta : null));
  const [open, setOpen] = useState<string | null>(null);
  if (!meta) return null;
  const list = meta.history ?? [];
  const totalMin = list.reduce((a, r) => a + r.minutes, 0);
  // Species with the most knockouts across all recorded runs.
  const kos = new Map<string, number>();
  for (const r of list) for (const p of r.party) kos.set(p.species, (kos.get(p.species) ?? 0) + p.kos);
  const ace = [...kos].sort((a, b) => b[1] - a[1])[0];
  const losses = new Map<string, number>();
  for (const r of list) if (r.lostTo) losses.set(r.lostTo, (losses.get(r.lostTo) ?? 0) + 1);
  const nemesis = [...losses].sort((a, b) => b[1] - a[1])[0];
  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="spread">
        <h1>등반 기록</h1>
        <button className="btn" onClick={() => go('lobby')}><Kbd k="Esc" />돌아가기</button>
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' }}>
        <Stat label="등반 횟수" value={`${list.length}회`} />
        <Stat label="정복" value={`${meta.clears}회`} />
        <Stat label="최고 기록" value={`스테이지 ${meta.bestStage}`} />
        <Stat label="총 플레이" value={totalMin >= 60 ? `${Math.floor(totalMin / 60)}시간 ${totalMin % 60}분` : `${totalMin}분`} />
        {ace && ace[1] > 0 && <Stat label="에이스" value={`${koSpecies(ace[0])} (${ace[1]}KO)`} />}
        {nemesis && <Stat label="천적" value={`${nemesis[0]} (${nemesis[1]}회)`} />}
      </div>
      {!list.length && <p className="muted">아직 끝난 등반이 없어요.</p>}
      <div className="col" style={{ gap: 8 }}>
        {list.map(r => <RecordRow key={r.id} r={r} open={open === r.id} toggle={() => setOpen(open === r.id ? null : r.id)} />)}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="card" style={{ cursor: 'default' }}>
      <span className="muted" style={{ fontSize: 11 }}>{label}</span>
      <b style={{ fontSize: 15 }}>{value}</b>
    </div>
  );
}

function RecordRow({ r, open, toggle }: { r: RunRecord; open: boolean; toggle: () => void }) {
  const mvp = r.party.reduce<RunRecord['party'][number] | null>((a, p) => (p.kos > (a?.kos ?? 0) ? p : a), null);
  const d = new Date(r.endedAt);
  return (
    <div className="box col" style={{ gap: 8 }}>
      <button className="spread" onClick={toggle} style={{ background: 'none', border: 0, color: 'inherit', font: 'inherit', cursor: 'pointer', padding: 0, textAlign: 'left' }} aria-expanded={open}>
        <div className="row" style={{ gap: 8 }}>
          <span className="chip" style={{ background: r.won ? '#3a7d44' : '#7d3a3a', color: '#fff' }}>{r.won ? '정복' : '실패'}</span>
          <b>{REGIONS[r.region]?.name} · 스테이지 {r.stage} {r.floor ? `${r.floor}층` : ''}</b>
          <span className="muted" style={{ fontSize: 12 }}>{MODE_KO[r.mode]} · {r.ascension ? `승천 ${r.ascension}` : '기본'}</span>
        </div>
        <span className="muted" style={{ fontSize: 12 }}>{d.getMonth() + 1}/{d.getDate()} {open ? '▲' : '▼'}</span>
      </button>
      <div className="row" style={{ gap: 2 }}>
        {r.party.slice(0, 7).map((p, i) => <Sprite key={i} species={p.species} size={40} shiny={p.shiny} />)}
      </div>
      {open && (
        <div className="col" style={{ gap: 4, fontSize: 13 }}>
          <span>약 {r.minutes}분 · 배틀 {r.battles}회 · 트레이너 {r.trainers}명 · 포획 {r.caught}마리 · BP {r.bp}</span>
          {r.lostTo && <span>패배: {r.lostTo}</span>}
          {mvp && <span>MVP: {mvp.nickname ?? koSpecies(mvp.species)} ({mvp.kos}마리 쓰러뜨림)</span>}
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 4 }}>
            {r.party.map((p, i) => <span key={i} style={{ fontSize: 12 }}>{p.nickname ?? koSpecies(p.species)} Lv.{p.level} · {p.kos}KO</span>)}
          </div>
        </div>
      )}
    </div>
  );
}

const STAT_KO = { hp: 'HP', atk: '공격', def: '방어', spa: '특수공격', spd: '특수방어', spe: '스피드' } as const;
const TIER_KO: Record<string, string> = { COMMON: '흔함', UNCOMMON: '조금 드묾', RARE: '드묾', SUPER_RARE: '매우 드묾', ULTRA_RARE: '극히 드묾', BOSS: '보스' };

/** Pokedex detail: base stats, abilities, evolutions, where it appears, and your records. */
function DexEntry({ id, caught, meta }: { id: string; caught: boolean; meta: Meta }) {
  const sp = species(id);
  const base = baseOf(id);
  const where = Object.entries(BIOME_POOLS).flatMap(([b, tiers]) => Object.entries(tiers).filter(([, ids]) => ids.includes(base) || ids.includes(id)).map(([t]) => `${BIOMES[b]?.name ?? b} (${TIER_KO[t] ?? t})`));
  const regions = Object.entries(REGION_DEX).filter(([, nums]) => nums.includes(sp.num)).map(([r]) => REGIONS[r as keyof typeof REGIONS]?.name).filter(Boolean);
  const evos = evolutions(id);
  const pre = prevoOf(id);
  const abil = [...new Set(Object.values(sp.abilities as unknown as Record<string, string>))];
  const stored = (meta.storage?.mons ?? []).filter(m => species(m.species).num === sp.num);
  return (
    <div className="col" style={{ gap: 10, fontSize: 13 }}>
      <div className="row">
        <Sprite species={id} size={96} />
        <div className="col" style={{ gap: 4 }}>
          <div className="row">{sp.types.map(t => <TypeBadge key={t} type={t} />)}</div>
          <span>{caught ? '잡음' : '발견만 함'} · 스타팅 코스트 {starterCost(id)}{meta.starters.includes(base) ? ' (해금됨)' : ''}</span>
          <span className="muted">키 {sp.heightm}m · 몸무게 {sp.weightkg}kg</span>
        </div>
      </div>
      <div className="col" style={{ gap: 3 }}>
        <b>종족값 (합계 {sp.bst})</b>
        {(Object.keys(STAT_KO) as (keyof typeof STAT_KO)[]).map(k => (
          <div key={k} className="row" style={{ flexWrap: 'nowrap', fontSize: 12 }}>
            <span style={{ width: 64 }}>{STAT_KO[k]}</span>
            <span className="num" style={{ width: 30, textAlign: 'right' }}>{sp.baseStats[k]}</span>
            <div className="grow hp" style={{ height: 6 }}><i style={{ width: `${Math.min(100, sp.baseStats[k] / 2)}%`, background: sp.baseStats[k] >= 100 ? '#3fbf6a' : sp.baseStats[k] >= 70 ? '#e0b43c' : '#e0663c' }} /></div>
          </div>
        ))}
      </div>
      <div className="col" style={{ gap: 3 }}>
        <b>특성</b>
        {abil.map(a => <span key={a} className="tip-u" data-tip={abilityTip(a)} style={{ fontSize: 12 }}>{koAbility(a)}{(sp.abilities as unknown as Record<string, string>).H === a ? ' (숨겨진 특성)' : ''}</span>)}
      </div>
      {(pre || evos.length > 0) && (
        <div className="col" style={{ gap: 3 }}>
          <b>진화</b>
          {pre && <span style={{ fontSize: 12 }}>← {koSpecies(pre)}에서 진화</span>}
          {evos.map(e => <span key={e.to} style={{ fontSize: 12 }}>→ {koSpecies(e.to)} ({e.by === 'level' ? `레벨 ${e.level}` : e.by === 'item' ? koItem(e.item!) : e.by === 'trade' ? `통신교환${e.item ? ` (${koItem(e.item)})` : ''}` : e.by === 'friendship' ? '친밀도' : '특수 조건'})</span>)}
        </div>
      )}
      <div className="col" style={{ gap: 3 }}>
        <b>출현 장소</b>
        <span style={{ fontSize: 12 }}>{where.length ? where.join(', ') : '야생에서는 나오지 않음 (이벤트, 미라클교환, 레이드 등)'}</span>
        {regions.length > 0 && <span className="muted" style={{ fontSize: 12 }}>지방 도감: {regions.join(', ')} (해당 지방에서 더 자주 나와요)</span>}
      </div>
      {stored.length > 0 && <span style={{ fontSize: 12 }}>외부 박스에 {stored.length}마리 있음 (최고 Lv.{Math.max(...stored.map(m => m.level))})</span>}
    </div>
  );
}
const baseOf = (id: string) => { let s = species(id); while (s.prevo) s = species(s.prevo); return s.id; };

/** Unlock passive abilities (PokeRogue style) for unlocked starters' species lines. */
export function PassiveShop() {
  const slot = useApp(s => (s.slot !== null ? s.slots[s.slot] : null));
  const [q, setQ] = useState('');
  const [only, setOnly] = useState<'all' | 'locked' | 'owned'>('all');
  if (!slot) return null;
  const meta = slot.meta;
  const list = [...meta.starters]
    .filter(id => passiveOf(id) && (!q || koSpecies(id).includes(q)))
    .filter(id => only === 'all' || (only === 'owned') === passiveUnlocked(meta, id))
    .sort((a, b) => species(a).num - species(b).num);
  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="spread">
        <h1>패시브 해금</h1>
        <div className="row"><span className="chip">BP {meta.bp}</span><button className="btn" onClick={() => go('lobby')}><Kbd k="Esc" />돌아가기</button></div>
      </div>
      <p className="muted" style={{ fontSize: 12 }}>해금한 패시브는 그 진화 계열 포켓몬이 원래 특성과 함께 항상 가지고 있어요 (등반, 협동, PvP, 레이드 모두). 코스트가 높은 포켓몬일수록 싸요.</p>
      <div className="row">
        <div className="tabs">{(['all', 'locked', 'owned'] as const).map(k => <button key={k} className={'tab' + (only === k ? ' on' : '')} onClick={() => setOnly(k)}>{{ all: '전체', locked: '잠김', owned: '해금함' }[k]}</button>)}</div>
        <input id="passive-search" type="text" placeholder="이름 검색" value={q} onChange={e => setQ(e.target.value)} style={{ maxWidth: 200 }} />
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))' }}>
        {list.map(id => {
          const ab = passiveOf(id)!;
          const owned = passiveUnlocked(meta, id);
          const price = passiveCost(meta, id);
          const off = passiveDiscount(meta, baseForm(id));
          return (
            <div key={id} className="card" style={{ alignItems: 'center', cursor: 'default' }}>
              <Sprite species={id} size={52} />
              <span style={{ fontSize: 12 }}>{koSpecies(id)}</span>
              <span className="tip-u" data-tip={abilityTip(ab)} style={{ fontSize: 12, color: 'var(--gold)' }}>{koAbility(ab)}</span>
              {owned ? <span style={{ fontSize: 12, color: 'var(--good)' }}>해금됨</span> : (
                <button className="btn small primary" disabled={meta.bp < price} onClick={() => { updateSlot(s => { unlockPassive(s.meta, id); }); sfx('catch'); toast(`${koSpecies(id)}의 패시브 ${eul(koAbility(ab))} 해금했다!`); }}>BP {price}{off ? ` (도감 -${Math.round(off * 100)}%)` : ''}</button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
