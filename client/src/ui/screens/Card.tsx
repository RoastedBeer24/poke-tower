import { useEffect, useState } from 'react';
import { useApp, go, toast } from '../store';
import { updateSlot } from '../save';
import { api } from '../../net/api';
import type { Meta, SaveSlot } from '../../game/types';
import { storageOf } from '../../game/storage';
import { koSpecies, ALL_SPECIES, species } from '../../game/dex';
import { TITLES } from '../../game/meta';
import { Sprite, TrainerSprite } from '../components/Sprite';
import { Modal } from '../components/bits';
import { sfx } from '../audio';

export interface CardData {
  name: string;
  avatar: string;
  title?: string;
  comment?: string;
  showcase: { species: string; level: number; shiny: boolean; nickname?: string; ribbons: number }[];
  stats: { clears: number; bestStage: number; ascension: number; caught: number; shiny: number; pvpW: number; pvpL: number; raids: number; marks: number };
}

/** What other players see on your trainer card. */
export function buildCard(slot: SaveSlot): CardData {
  const m = slot.meta;
  const box = storageOf(m).mons;
  const show = (m.card?.showcase ?? []).map(uid => box.find(x => x.uid === uid)).filter(Boolean).slice(0, 6);
  return {
    name: slot.character.name,
    avatar: slot.character.avatar,
    title: m.title ? TITLES[m.title] : undefined,
    comment: m.card?.comment,
    showcase: show.map(x => ({ species: x!.species, level: x!.level, shiny: x!.shiny, nickname: x!.nickname, ribbons: x!.ribbons?.length ?? 0 })),
    stats: {
      clears: m.clears, bestStage: m.bestStage, ascension: (m.ascensionCleared ?? -1) + 1, caught: m.caught.length, shiny: m.shinyDex?.length ?? 0,
      pvpW: m.pvp?.wins ?? 0, pvpL: m.pvp?.losses ?? 0, raids: (m.raids ?? []).filter(r => !r.startsWith('7star:')).length, marks: (m.raids ?? []).filter(r => r.startsWith('7star:')).length,
    },
  };
}
export function CardView({ card }: { card: CardData }) {
  const s = card.stats;
  return (
    <div className="trainer-card col" style={{ gap: 10 }}>
      <div className="row" style={{ flexWrap: 'nowrap' }}>
        <TrainerSprite sprite={card.avatar} size={72} still />
        <div className="col" style={{ gap: 2 }}>
          <b style={{ fontSize: 18 }}>{card.name}</b>
          <span style={{ fontSize: 12 }}>{card.title ? `「${card.title}」` : '칭호 없음'}</span>
          {card.comment && <span className="muted" style={{ fontSize: 12 }}>"{card.comment}"</span>}
        </div>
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
        <span>레이드 <b>{s.raids}</b></span><span>최강의 증표 <b>{s.marks}</b></span>
      </div>
    </div>
  );
}

/** Edit your own card: pick up to six Pokemon from the external box. */
export function CardScreen() {
  const slot = useApp(s => (s.slot !== null ? s.slots[s.slot] : null));
  const account = useApp(s => s.account);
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
          <button className="btn" onClick={() => go('lobby')}>돌아가기</button>
        </div>
      </div>
      <div className="box"><CardView card={card} /></div>
      <div className="box col" style={{ gap: 8 }}>
        <label className="field">한마디<input id="card-comment" type="text" maxLength={40} defaultValue={slot.meta.card?.comment ?? ''} onBlur={e => save(m => { m.card!.comment = e.target.value.trim() || undefined; })} /></label>
        <b>대표 포켓몬 ({showcase.length}/6) · 외부 박스에서 골라요</b>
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

/** Your collections: shiny Pokedex and raid marks / ribbons. */
export function CollectionScreen() {
  const slot = useApp(s => (s.slot !== null ? s.slots[s.slot] : null));
  const [tab, setTab] = useState<'shiny' | 'marks'>('shiny');
  if (!slot) return null;
  const m = slot.meta;
  const shiny = new Set((m.shinyDex ?? []).map(id => species(id).num));
  const all = ALL_SPECIES.filter(id => !species(id).forme);
  const marks = (m.raids ?? []).filter(r => r.startsWith('7star:')).map(r => r.slice(6));
  const ribbons = new Map<string, number>();
  for (const x of storageOf(m).mons) for (const r of x.ribbons ?? []) ribbons.set(r, (ribbons.get(r) ?? 0) + 1);
  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="spread"><h1>컬렉션</h1><button className="btn" onClick={() => go('lobby')}>돌아가기</button></div>
      <div className="tabs">
        <button className={'tab' + (tab === 'shiny' ? ' on' : '')} onClick={() => setTab('shiny')}>이로치 도감 {shiny.size}/{all.length}</button>
        <button className={'tab' + (tab === 'marks' ? ' on' : '')} onClick={() => setTab('marks')}>증표 · 리본</button>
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
            <b>최강의 증표 (★7 레이드)</b>
            {marks.length ? <div className="row">{marks.map(sp => <div key={sp} className="col" style={{ alignItems: 'center' }}><Sprite species={sp} size={56} /><span style={{ fontSize: 11 }}>{koSpecies(sp)}</span></div>)}</div> : <span className="muted">아직 없어요.</span>}
          </div>
          <div className="box col" style={{ gap: 6 }}>
            <b>외부 박스 포켓몬들의 리본</b>
            {ribbons.size ? <div className="row">{[...ribbons].map(([r, n]) => <span key={r} className="chip ribbon">🎀 {r} ×{n}</span>)}</div> : <span className="muted">아직 없어요.</span>}
          </div>
        </div>
      )}
    </div>
  );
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
