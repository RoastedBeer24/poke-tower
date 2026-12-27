import { Kbd } from '../components/Kbd';
import { markTitle } from '../../game/marks';
import { useEffect, useState } from 'react';
import { useApp, go, toast, currentSlot } from '../store';
import { updateSlot } from '../save';
import { api } from '../../net/api';
import type { Meta, SaveSlot } from '../../game/types';
import { storageOf } from '../../game/storage';
import { payTp } from '../../game/tp';
import { koSpecies, ALL_SPECIES, species } from '../../game/dex';
import { TITLES } from '../../game/meta';
import { cardTheme, symbolCount, cardFrame, CARD_FRAMES, CARD_THEMES, frameOpen } from '../../game/cardThemes';
import { achDef, achIcon, ACHIEVEMENTS, type AchievementDef } from '../../game/achievements';
import { AchBadge } from '../components/AchBadge';
import { Sprite, TrainerSprite } from '../components/Sprite';
import { Modal } from '../components/bits';
import { sfx } from '../audio';
import { useCloseKey } from '../useCloseKey';
import { heroOf, heroBust, heroAvatarBust, HERO_NAME, type Hero } from '../avatars';
import { REGIONS } from '../../game/regions';
import type { RegionId } from '../../game/types';
import type { HistoryEntry, HistorySummary } from '../social';
import { recordsOf, cleanRecords } from '../../game/compare';
import { RecordCompare } from '../components/RecordCompare';
import { askYes } from '../ask';

export interface CardData {
  name: string;
  avatar: string;
  /** the protagonist: the card shows their portrait */
  hero?: Hero;
  title?: string;
  comment?: string;
  theme?: string;
  /** 테두리 (cardThemes.ts CARD_FRAMES id; unknown = none) */
  frame?: string;
  /** up to 3 achievement badges, resolved so any client can draw them */
  stickers?: { icon: string; name: string; tier?: number }[];
  /** 대표 포켓몬 (shown big in the header) */
  lead?: { species: string; level: number; shiny: boolean; nickname?: string; title?: string };
  facility?: { symbols: number; tower: number; pwt: number; floor: number; luck: number };
  showcase: { species: string; level: number; shiny: boolean; nickname?: string; ribbons: number }[];
  stats: { clears: number; bestStage: number; ascension: number; caught: number; shiny: number; pvpW: number; pvpL: number };
}

/** What other players see on your trainer card. */
export function buildCard(slot: SaveSlot): CardData {
  const m = slot.meta;
  const box = storageOf(m).mons;
  const lead = m.card?.lead ? box.find(x => x.uid === m.card!.lead) : undefined;
  const show = (m.card?.showcase ?? []).map(uid => box.find(x => x.uid === uid)).filter(Boolean).slice(0, 6);
  return {
    name: slot.character.name,
    avatar: slot.character.avatar,
    hero: heroOf(m),
    title: m.title ? TITLES[m.title] : undefined,
    comment: m.card?.comment,
    theme: m.card?.theme,
    frame: m.card?.frame,
    stickers: (m.card?.stickers ?? []).map(id => achDef(id)).filter((a): a is AchievementDef => !!a && (m.achievements ?? []).includes(a.id)).slice(0, 3)
      .map(a => ({ icon: achIcon(a), name: a.name, ...(a.tier ? { tier: a.tier } : {}) })),
    lead: lead ? { species: lead.species, level: lead.level, shiny: lead.shiny, ...(lead.nickname ? { nickname: lead.nickname } : {}), ...(markTitle(lead) ? { title: markTitle(lead) } : {}) } : undefined,
    facility: {
      symbols: symbolCount(m),
      tower: Math.max(0, ...[50, 100].map(l => m.facilities?.[`tower:${l}`]?.best ?? 0)),
      pwt: [50, 100].reduce((n, l) => n + (m.facilities?.[`pwt:${l}`]?.titles ?? 0), 0),
      luck: [50, 100].reduce((n, l) => n + (m.facilities?.[`luck:${l}`]?.titles ?? 0), 0),
      floor: Math.max(0, ...[50, 100].map(l => m.facilities?.[`adversity:${l}`]?.floor ?? 0)),
    },
    showcase: show.map(x => ({ species: x!.species, level: x!.level, shiny: x!.shiny, nickname: x!.nickname, ribbons: x!.ribbons?.length ?? 0 })),
    stats: {
      clears: m.clears, bestStage: m.bestStage, ascension: (m.ascensionCleared ?? -1) + 1, caught: m.caught.length, shiny: m.shinyDex?.length ?? 0,
      pvpW: m.pvp?.wins ?? 0, pvpL: m.pvp?.losses ?? 0,
    },
  };
}
export function CardView({ card }: { card: CardData }) {
  const s = card.stats;
  const frame = cardFrame(card.frame);
  const lead = card.lead;
  return (
    <div className={'card-frame' + (frame.id === 'none' ? ' none' : '')} style={{ background: frame.bg, boxShadow: frame.glow }}>
    <div className="trainer-card col" style={{ gap: 10, background: cardTheme(card.theme).bg, borderRadius: 12, padding: 12 }}>
      <div className="row" style={{ flexWrap: 'nowrap', alignItems: 'center', gap: 8 }}>
        {card.hero
          ? <img src={heroAvatarBust(card.avatar) ?? heroBust(card.hero)} alt={HERO_NAME[card.hero]} style={{ width: lead ? 88 : 104, height: lead ? 88 : 104, objectFit: 'contain', flexShrink: 0, filter: 'drop-shadow(0 2px 3px rgba(0,0,0,.35))' }} />
          : <TrainerSprite sprite={card.avatar} size={72} still />}
        <div className="col" style={{ gap: 2, flex: 1, minWidth: 0 }}>
          <b style={{ fontSize: 18, overflowWrap: 'anywhere' }}>{card.name}</b>
          <span style={{ fontSize: 12 }}>{card.title ? `「${card.title}」` : '칭호 없음'}</span>
          {card.comment && <span className="muted" style={{ fontSize: 12, overflowWrap: 'anywhere' }}>"{card.comment}"</span>}
          {!!card.stickers?.length && (
            <div className="row" style={{ gap: 6, marginTop: 2 }}>
              {card.stickers.map((b, i) => <AchBadge key={i} icon={b.icon} tier={b.tier} size={32} title={b.name} />)}
            </div>
          )}
        </div>
        {lead && (
          <div className="col" style={{ alignItems: 'center', gap: 0, flexShrink: 0, width: 92 }} data-tip="대표 포켓몬">
            <Sprite species={lead.species} size={84} shiny={lead.shiny} />
            <span style={{ fontSize: 11, textAlign: 'center', overflowWrap: 'anywhere' }}>{lead.title ? <span className="muted" style={{ display: 'block', fontSize: 10 }}>{lead.title}</span> : null}{lead.nickname ?? koSpecies(lead.species)}{lead.shiny ? ' ✦' : ''}</span>
            <span className="muted" style={{ fontSize: 10 }}>Lv.{lead.level}</span>
          </div>
        )}
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
        {Array.from({ length: 6 }, (_, i) => card.showcase[i]).map((m, i) => (
          <div key={i} className="card" style={{ alignItems: 'center', cursor: 'default', minHeight: 92 }}>
            {m ? <><Sprite species={m.species} size={52} shiny={m.shiny} /><span style={{ fontSize: 11 }}>{m.nickname ?? koSpecies(m.species)}{m.shiny ? ' ✦' : ''}</span><span className="muted" style={{ fontSize: 10 }}>Lv.{m.level}{m.ribbons ? ` · 🎀${m.ribbons}` : ''}</span></> : <span className="muted" style={{ fontSize: 11 }}>비어 있음</span>}
          </div>
        ))}
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 4, fontSize: 12 }}>
        <span>탑 정복 <b>{s.clears}</b></span><span>최고 스테이지 <b>{s.bestStage}</b></span><span>승천 <b>{s.ascension}</b></span>
        <span>도감 <b>{s.caught}</b></span><span>이로치 <b>{s.shiny}</b></span><span>PvP <b>{s.pvpW}승 {s.pvpL}패</b></span>
        {card.facility && <>
          <span>상징 <b>{card.facility.symbols}/16</b></span><span>타워 최고 <b>{card.facility.tower}연승</b></span><span>난관 <b>{card.facility.floor}층</b></span>
          <span>월드 토너먼트 우승 <b>{card.facility.pwt}</b></span><span>운빨 대전 우승 <b>{card.facility.luck}</b></span>
        </>}
      </div>
    </div>
    </div>
  );
}

/** Edit your own card: pick up to six Pokemon from the external box. */
export function CardScreen() {
  const slot = useApp(s => (s.slot !== null ? s.slots[s.slot] : null));
  const account = useApp(s => s.account);
  const [pick, setPick] = useState<null | 'lead' | number>(null); // the 대표 포켓몬 or a badge slot being chosen
  useCloseKey('card', true, () => go('lobby'));
  if (!slot) return null;
  const box = storageOf(slot.meta).mons;
  const showcase = slot.meta.card?.showcase ?? [];
  const save = (fn: (m: Meta) => void) => {
    updateSlot(s => { s.meta.card ??= { showcase: [] }; fn(s.meta); });
  };
  const card = buildCard(slot);
  return (
    <div className="col" style={{ gap: 12, maxWidth: 720, width: '100%', alignSelf: 'center' }}>
      <div className="spread">
        <h1>트레이너 카드</h1>
        <div className="row">
          {account && !account.offline && <button className="btn primary" onClick={() => api.putProfile(JSON.stringify(card)).then(() => toast('카드를 공개했어요. 친구가 볼 수 있어요.'), () => toast('올리지 못했어요.'))}>카드 공개하기</button>}
          <button className="btn" onClick={() => go('lobby')}><Kbd k="Esc" />돌아가기</button>
        </div>
      </div>
      <div className="box"><CardView card={card} /></div>
      <CardDecor meta={slot.meta} save={save} onPick={setPick} />
      <CardThemes meta={slot.meta} save={save} />
      {pick === 'lead' && (
        <Modal title="대표 포켓몬 고르기" onClose={() => setPick(null)}>
          <div className="col" style={{ gap: 8 }}>
            <span className="muted" style={{ fontSize: 12 }}>카드 위쪽에 크게 보이고, 타워 광장에서 뒤를 따라다녀요. 포켓몬 박스에서 골라요.</span>
            {slot.meta.card?.lead && <button className="btn small" style={{ alignSelf: 'flex-start' }} onClick={() => { sfx('select'); save(m => { delete m.card!.lead; }); setPick(null); }}>비우기</button>}
            {box.length ? (
              <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(84px, 1fr))', gap: 6 }}>
                {box.filter(m => m.trialDay === undefined).map(m => {
                  const on = slot.meta.card?.lead === m.uid;
                  return (
                    <button key={m.uid} className={'card' + (on ? ' sel' : '')} aria-pressed={on} style={{ alignItems: 'center', color: 'var(--ink)' }} onClick={() => { sfx('select'); save(mm => { mm.card!.lead = m.uid; }); setPick(null); }}>
                      <Sprite species={m.species} size={48} shiny={m.shiny} />
                      <span style={{ fontSize: 11 }}>{m.nickname ?? koSpecies(m.species)}{m.shiny ? ' ✦' : ''}</span>
                    </button>
                  );
                })}
              </div>
            ) : <span className="muted">박스에 포켓몬이 없어요. 스카우트에서 영입해 보세요.</span>}
          </div>
        </Modal>
      )}
      {typeof pick === 'number' && <BadgePicker meta={slot.meta} index={pick} onClose={() => setPick(null)} onPick={id => { sfx('select'); save(m => {
        const list = [...(m.card!.stickers ?? [])].slice(0, 3);
        while (list.length < 3) list.push('');
        if (id) for (let j = 0; j < 3; j++) if (list[j] === id) list[j] = '';
        list[pick] = id ?? '';
        const keep = list.some(Boolean);
        if (keep) m.card!.stickers = list; else delete m.card!.stickers;
      }); setPick(null); }} />}
      <div className="box col" style={{ gap: 8 }}>
        <label className="field">한마디<input id="card-comment" type="text" maxLength={40} defaultValue={slot.meta.card?.comment ?? ''} onBlur={e => save(m => { m.card!.comment = e.target.value.trim() || undefined; })} /></label>
        <b>진열 포켓몬 ({showcase.length}/6) · 포켓몬 박스에서 골라요</b>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(92px, 1fr))' }}>
          {box.map(m => {
            const on = showcase.includes(m.uid);
            return (
              <button key={m.uid} className={'card' + (on ? ' sel' : '')} aria-pressed={on} style={{ alignItems: 'center', color: 'var(--ink)' }} onClick={() => { sfx('select'); save(mm => { const sc = mm.card!.showcase; mm.card!.showcase = on ? sc.filter(x => x !== m.uid) : sc.length < 6 ? [...sc, m.uid] : sc; }); }}>
                <Sprite species={m.species} size={48} shiny={m.shiny} />
                <span style={{ fontSize: 11 }}>{m.nickname ?? koSpecies(m.species)}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** 카드 꾸미기: 대표 포켓몬, three badge slots and the frame (테두리). */
function CardDecor({ meta, save, onPick }: { meta: Meta; save: (fn: (m: Meta) => void) => void; onPick: (p: 'lead' | number) => void }) {
  const lead = meta.card?.lead ? storageOf(meta).mons.find(x => x.uid === meta.card!.lead) : undefined;
  const stickers = meta.card?.stickers ?? [];
  const cur = meta.card?.frame ?? 'none';
  return (
    <div className="box col" style={{ gap: 10 }}>
      <b>카드 꾸미기</b>
      <div className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
        <div className="col" style={{ gap: 4 }}>
          <span style={{ fontSize: 12 }}>대표 포켓몬</span>
          <button className="card" style={{ width: 96, minHeight: 96, alignItems: 'center', justifyContent: 'center', color: 'var(--ink)' }} onClick={() => { sfx('select'); onPick('lead'); }}>
            {lead ? <><Sprite species={lead.species} size={52} shiny={lead.shiny} /><span style={{ fontSize: 11 }}>{lead.nickname ?? koSpecies(lead.species)}</span></> : <span className="muted" style={{ fontSize: 12 }}>+ 고르기</span>}
          </button>
        </div>
        <div className="col" style={{ gap: 4, flex: 1, minWidth: 0 }}>
          <span style={{ fontSize: 12 }}>배지 (업적 3개까지)</span>
          <div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
            {[0, 1, 2].map(i => {
              const a = stickers[i] ? achDef(stickers[i]!) : undefined;
              return (
                <button key={i} className="card" style={{ flex: 1, minWidth: 0, maxWidth: 110, minHeight: 96, alignItems: 'center', justifyContent: 'center', color: 'var(--ink)' }} onClick={() => { sfx('select'); onPick(i); }}>
                  {a ? <><AchBadge icon={achIcon(a)} tier={a.tier} size={40} /><span style={{ fontSize: 10, textAlign: 'center', overflowWrap: 'anywhere' }}>{a.name}</span></> : <span className="muted" style={{ fontSize: 12 }}>+ 배지</span>}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <span style={{ fontSize: 12 }}>테두리</span>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))', gap: 6 }}>
        {CARD_FRAMES.map(f => {
          const open = frameOpen(meta, f), on = cur === f.id;
          return (
            <button key={f.id} className={'card' + (on ? ' sel' : '') + (open ? '' : ' off')} disabled={!open} aria-pressed={on} style={{ alignItems: 'center', color: 'var(--ink)', gap: 3 }}
              onClick={() => { sfx('select'); save(m => { if (f.id === 'none') delete m.card!.frame; else m.card!.frame = f.id; }); }}>
              <div className="frame-swatch" style={{ background: f.id === 'none' ? '#2b3550' : f.bg, boxShadow: f.glow }}><i /></div>
              <span style={{ fontSize: 11 }}>{open ? '' : '🔒 '}{f.name}</span>
              {!open && f.need && <span className="muted" style={{ fontSize: 9, textAlign: 'center' }}>{f.need}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Trainer card backgrounds: buy with TP, then use one (friends see it on your card). */
function CardThemes({ meta, save }: { meta: Meta; save: (fn: (m: Meta) => void) => void }) {
  const owned = new Set(['default', ...(meta.cardThemes ?? [])]);
  const cur = meta.card?.theme ?? 'default';
  const [locked, setLocked] = useState(false); // show the achievement backgrounds not earned yet
  const achAll = CARD_THEMES.filter(t => t.ach), achOpen = achAll.filter(t => t.ok!(meta));
  return (
    <div className="box col" style={{ gap: 6 }}>
      <b>카드 배경</b>
      {[['TP로 사는 배경', CARD_THEMES.filter(t => !t.ach)], [`업적 배경 (${achOpen.length}/${achAll.length} · 업적을 달성하면 열려요)`, locked ? achAll : achOpen]].map(([title, list]) => (
      <div key={title as string} className="col" style={{ gap: 4 }}>
      <span className="muted" style={{ fontSize: 12 }}>{title as string}</span>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 6 }}>
        {(list as typeof CARD_THEMES).map(t => {
          const locked = t.ok && !t.ok(meta);
          const have = owned.has(t.id) || (!!t.ach && !locked);
          return (
            <div key={t.id} className="card" style={{ cursor: 'default', gap: 4, opacity: locked ? 0.55 : 1 }}>
              <div style={{ height: 36, borderRadius: 6, background: t.bg, outline: cur === t.id ? '2px solid var(--gold)' : undefined }} />
              <span style={{ fontSize: 12 }}>{t.name}</span>
              {t.need && <span className="muted" style={{ fontSize: 10 }}>조건: {t.need}</span>}
              {have ? <button className="btn small" disabled={cur === t.id} onClick={() => { sfx('select'); save(m => { m.card!.theme = t.id; }); }}>{cur === t.id ? '사용 중' : '사용'}</button>
                : locked ? <span className="muted" style={{ fontSize: 11 }}>🔒 조건을 달성하면 열려요</span>
                : <button className="btn small primary" disabled={meta.tp < t.price} onClick={async () => { if (!(await askYes(`${t.name} 배경을 ${t.price.toLocaleString()} TP에 살까요?`))) return; save(m => { if (!payTp(m, t.price, 'card')) return; (m.cardThemes ??= []).push(t.id); m.card!.theme = t.id; }); toast(`${t.name} 배경을 샀다!`); }}>{t.price.toLocaleString()} TP</button>}
            </div>
          );
        })}
      </div>
      </div>
      ))}
      <button className="btn small" style={{ alignSelf: 'flex-start' }} onClick={() => setLocked(v => !v)}>{locked ? '잠긴 업적 배경 숨기기' : `잠긴 업적 배경 보기 (${achAll.length - achOpen.length}개)`}</button>
    </div>
  );
}

/** Choose the achievement shown in badge slot `index` (earned ones only). */
function BadgePicker({ meta, index, onClose, onPick }: { meta: Meta; index: number; onClose: () => void; onPick: (id: string | null) => void }) {
  const earned = ACHIEVEMENTS.filter(a => meta.achievements.includes(a.id));
  const cur = meta.card?.stickers?.[index];
  return (
    <Modal title={`배지 고르기 (${index + 1}번째 칸)`} onClose={onClose}>
      <div className="col" style={{ gap: 8 }}>
        {cur && <button className="btn small" style={{ alignSelf: 'flex-start' }} onClick={() => onPick(null)}>비우기</button>}
        {earned.length ? (
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))', gap: 6 }}>
            {earned.map(a => (
              <button key={a.id} className={'card' + (cur === a.id ? ' sel' : '')} aria-pressed={cur === a.id} style={{ alignItems: 'center', color: 'var(--ink)' }} onClick={() => onPick(a.id)}>
                <AchBadge icon={achIcon(a)} tier={a.tier} size={40} />
                <span style={{ fontSize: 10, textAlign: 'center', overflowWrap: 'anywhere' }}>{a.name}</span>
              </button>
            ))}
          </div>
        ) : <span className="muted">아직 달성한 업적이 없어요. 업적을 달성하면 배지로 달 수 있어요.</span>}
      </div>
    </Modal>
  );
}

/** Your collections: shiny Pokedex and ribbons. */
export function CollectionScreen() {
  const slot = useApp(s => (s.slot !== null ? s.slots[s.slot] : null));
  const [tab, setTab] = useState<'shiny' | 'marks'>('shiny');
  if (!slot) return null;
  const m = slot.meta;
  const shiny = new Set((m.shinyDex ?? []).map(id => species(id).num));
  const all = ALL_SPECIES.filter(id => !species(id).forme);
  const ribbons = new Map<string, number>();
  for (const x of storageOf(m).mons) for (const r of x.ribbons ?? []) ribbons.set(r, (ribbons.get(r) ?? 0) + 1);
  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="spread"><h1>컬렉션</h1><button className="btn" onClick={() => go('lobby')}><Kbd k="Esc" />돌아가기</button></div>
      <div className="tabs">
        <button className={'tab' + (tab === 'shiny' ? ' on' : '')} onClick={() => setTab('shiny')}>이로치 도감 {shiny.size}/{all.length}</button>
        <button className={'tab' + (tab === 'marks' ? ' on' : '')} onClick={() => setTab('marks')}>리본</button>
      </div>
      {tab === 'shiny' ? (
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(72px, 1fr))', gap: 4 }}>
          {all.map(id => (
            <div key={id} className="card" style={{ alignItems: 'center', cursor: 'default', padding: 4 }} title={shiny.has(species(id).num) ? koSpecies(id) : '???'}>
              {shiny.has(species(id).num) ? <Sprite species={id} size={44} shiny /> : <div style={{ width: 44, height: 44, borderRadius: 8, background: '#0d1220' }} />}
              <span className="muted num" style={{ fontSize: 9 }}>{String(species(id).num).padStart(4, '0')}</span>
            </div>
          ))}
        </div>
      ) : (
        <div className="col" style={{ gap: 8 }}>
          <div className="box col" style={{ gap: 6 }}>
            <b>포켓몬 박스 포켓몬들의 리본</b>
            {ribbons.size ? <div className="row">{[...ribbons].map(([r, n]) => <span key={r} className="chip ribbon">🎀 {r} ×{n}</span>)}</div> : <span className="muted">아직 없어요.</span>}
          </div>
        </div>
      )}
    </div>
  );
}

const MODE_KO: Record<string, string> = { solo: '혼자', coop: '협동', versus: '대전' };
function RunLine({ r }: { r: HistoryEntry }) {
  return (
    <div className="col" style={{ gap: 2, padding: '6px 0', borderBottom: '1px solid #2b3550' }}>
      <span style={{ fontSize: 12 }}>
        <b style={{ color: r.won ? 'var(--gold)' : undefined }}>{r.won ? '정복' : `스테이지 ${r.stage} · ${r.floor}층`}</b>
        {' · '}{REGIONS[r.region as RegionId]?.name ?? r.region} · {MODE_KO[r.mode] ?? r.mode}{r.ascension ? ` · 승천 ${r.ascension}` : ''}
        <span className="muted"> · {new Date(r.endedAt).toLocaleDateString()}</span>
      </span>
      <div className="row" style={{ gap: 2 }}>
        {r.party.map((p, i) => <span key={i} className="tip" data-tip={`${koSpecies(p.species)} Lv.${p.level}`}><Sprite species={p.species} size={36} shiny={p.shiny} /></span>)}
      </div>
    </div>
  );
}

/** A friend's profile: trainer card, last clear party and recent runs (friends only). */
export function FriendProfile({ username, onClose }: { username: string; onClose: () => void }) {
  const [data, setData] = useState<{ card: CardData | null; history: HistorySummary | null } | 'err' | null>(null);
  useEffect(() => {
    api.friendProfile(username).then(
      r => setData({ card: r.card ? (JSON.parse(r.card) as CardData) : null, history: r.history ? (JSON.parse(r.history) as HistorySummary) : null }),
      () => setData('err'),
    );
  }, [username]);
  let body: React.ReactNode;
  if (data === null) body = <span className="muted">불러오는 중...</span>;
  else if (data === 'err') body = <span className="muted">정보를 불러오지 못했어요. 서로 친구인지 확인해 주세요.</span>;
  else body = (
    <div className="col" style={{ gap: 12 }}>
      {data.card ? <CardView card={data.card} /> : <span className="muted">아직 공개한 트레이너 카드가 없어요.</span>}
      <div className="col" style={{ gap: 4 }}>
        <b>기록 비교</b>
        {(() => {
          const theirs = cleanRecords(data.history?.records), me = currentSlot()?.meta;
          return theirs && me ? <RecordCompare mine={recordsOf(me)} theirs={theirs} name={username} /> : <span className="muted" style={{ fontSize: 12 }}>아직 비교할 기록이 올라오지 않았어요. (친구가 광장에 들르면 올라와요.)</span>;
        })()}
      </div>
      <div className="col" style={{ gap: 4 }}>
        <b>최근 정복 파티</b>
        {data.history?.lastClear ? <RunLine r={data.history.lastClear} /> : <span className="muted" style={{ fontSize: 12 }}>아직 정복 기록이 없어요.</span>}
      </div>
      <div className="col" style={{ gap: 0 }}>
        <b>최근 등반 기록</b>
        {data.history?.recent.length ? data.history.recent.map((r, i) => <RunLine key={i} r={r} />) : <span className="muted" style={{ fontSize: 12 }}>아직 기록이 없어요.</span>}
      </div>
    </div>
  );
  return <Modal title={`${username}의 프로필`} className="wide" onClose={onClose}>{body}</Modal>;
}

/** A friend's card, fetched from the server. */
export function FriendCard({ username, onClose }: { username: string; onClose: () => void }) {
  const [card, setCard] = useState<CardData | null | 'none'>(null);
  useEffect(() => {
    api.profile(username).then(r => setCard(JSON.parse(r.data) as CardData), () => setCard('none'));
  }, [username]);
  return (
    <Modal title={`${username}의 트레이너 카드`} onClose={onClose}>
      {card === null ? <span className="muted">불러오는 중...</span> : card === 'none' ? <span className="muted">아직 공개한 카드가 없어요.</span> : <CardView card={card} />}
    </Modal>
  );
}
