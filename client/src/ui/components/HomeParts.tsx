// 마이 하우스 window (X menu 「마이 하우스」, the farm's gardener / 펠리퍼 / mailbox): the house, the field and its tools, seeds,
// shipping, furniture, the house Pokemon and visits. Rules in game/home.ts.
import { BgmPicker } from './BgmPicker';
import { BGM_TRACKS, bgmName } from '../bgmList';
import { GRAMOPHONE, GRAMOPHONE_PRICE, MUSIC_PLACES, hasGramophone, setHomeMusic, type MusicPlace } from '../../game/home';
import { QtyGo, canBuy } from './QtyInput';
import { useState } from 'react';
import { LURES, lureOf, guestSlots } from '../../game/gardenGuests';
import type { HomeSave } from '../../game/home';
import { Modal } from './bits';
import { Sprite } from './Sprite';
import { currentSlot, toast, useApp } from '../store';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { koSpecies } from '../../game/dex';
import { tpText } from '../../game/tp';
import {
  DECOR, DECOR_IDS, GOOD_IDS, GOOD_NAME, buyDecor, flipDecor, SKINS, buySkin, setSkin, ownsSkin, type SkinKind, decorFree, goodIcon, homeOf, type GoodId, DECOR_CATS, ART_PENDING, takeDecor, SHIPDEX_GIFTS, MUTATIONS, pondCandidates, pondFish, togglePond, POND_MAX,
  type DecorCat, type Placed
} from '../../game/home';
import { eul, ro } from '../../game/battle/josa';
import type { Meta } from '../../game/types';
import { FISH } from '../../game/games/fishing';
import { askYes } from '../ask';

const BASE = import.meta.env.BASE_URL;

/** A piece of furniture: the first frame of its field sprite, fitted into a 32 px box. */
function DecorPic({ id }: { id: string }) {
  const d = DECOR[id], w = d?.w ?? 16, h = d?.h ?? 16, k = Math.min(2, 32 / Math.max(w, h));
  return (
    <span style={{ width: 32, height: 32, flex: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
      <span style={{ width: w * k, height: h * k, backgroundImage: `url(${BASE}town/chars/${id}.png)`, backgroundPosition: '0 0', backgroundSize: `${w * (d?.frames ?? 9) * k}px ${h * k}px`, imageRendering: 'pixelated', display: 'inline-block' }} />
    </span>
  );
}
const GoodPic = ({ g }: { g: GoodId }) => <img src={goodIcon(g)} alt="" width={28} height={28} style={{ imageRendering: 'pixelated', flex: 'none' }} />;

export interface DecorMove { here: string; moving: Placed | null; setMoving: (p: Placed | null) => void; nudge: (p: Placed, dx: number, dy: number) => Promise<string>; visiting?: boolean }

export type BuyFn = (f: (m: import('../../game/types').Meta) => { ok: boolean; why?: string; back?: number }, done: string) => void;


const PLACED_TAB = 'placed' as const;
const SKIN_TAB = 'skin' as const, MUSIC_TAB = 'music' as const;
const ARROWS: [string, number, number][] = [['↑', 0, -1], ['←', -1, 0], ['→', 1, 0], ['↓', 0, 1]];
/** The 꾸미기 tab: buy and put furniture by kind, and move what is already put on this map. */
/** 바닥 · 벽지: real Emerald floors and walls for every room of the house (game/home.ts SKINS). */
function SkinPicker({ h, tp, buy }: { h: ReturnType<typeof homeOf>; tp: number; buy: BuyFn }) {
  const sheet = import.meta.env.BASE_URL + 'region/asdal/home_skins.png';
  const row = (kind: SkinKind, label: string) => (
    <div className="col" style={{ gap: 6 }}>
      <b style={{ fontSize: 13 }}>{label}</b>
      <div className="skin-grid">
        <button className={'skin-card' + (!h.skin?.[kind] ? ' on' : '')} onClick={() => { updateSlot(s => { setSkin(homeOf(s.meta), kind, null); }); sfx('select'); }}>
          <span className="skin-pic plain">기본</span><span>원래대로</span>
        </button>
        {SKINS[kind].map(d => {
          const own = ownsSkin(h, kind, d.id), on = h.skin?.[kind] === d.id;
          return (
            <button key={d.id} className={'skin-card' + (on ? ' on' : '')} disabled={!own && tp < d.price} onClick={async () => {
              if (own) { updateSlot(s => { setSkin(homeOf(s.meta), kind, d.id); }); sfx('select'); return; }
              const what = kind === 'floor' ? '바닥을' : '벽을';
              if ((await askYes(`${tpText(d.price)}를 내고 ${what} ${ro(d.name)} 바꿀까요?`))) buy(m => buySkin(m, kind, d.id), `${what} ${ro(d.name)} 바꿨어요.`);
            }}>
              <span className="skin-pic" style={{ backgroundImage: `url(${sheet})`, backgroundPosition: kind === 'floor' ? `-${d.i * 48}px 0` : `-${d.i * 48}px -48px`, height: kind === 'floor' ? 48 : 96 }} />
              <span>{d.name}</span>
              <span className="muted" style={{ fontSize: 11 }}>{on ? '사용 중' : own ? '가지고 있음' : tpText(d.price)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
  return (
    <div className="col" style={{ gap: 10 }}>
      <span className="muted" style={{ fontSize: 12 }}>집 안의 모든 방 바닥과 벽을 바꿔요. 한 번 산 것은 언제든 다시 고를 수 있어요.</span>
      {row('floor', '바닥')}
      {row('wall', '벽지')}
    </div>
  );
}

/** 축음기 (owner's pick 12): which track plays in each place of the home. */
function Gramophone({ h, tp, buy }: { h: ReturnType<typeof homeOf>; tp: number; buy: BuyFn }) {
  const favs = useApp(s => s.settings.bgmFavs?.length ?? 0);
  const [pick, setPick] = useState<MusicPlace | null>(null);
  const set = (k: MusicPlace, t: string) => { updateSlot(s => { setHomeMusic(homeOf(s.meta), k, t); }); sfx('select'); };
  if (!hasGramophone(h)) return (
    <div className="col" style={{ gap: 8 }}>
      <span>축음기를 들이면 농장과 온실, 집 안에서 흐르는 음악을 게임에 나오는 {BGM_TRACKS.length}곡 가운데 골라 둘 수 있어요.</span>
      <div className="row"><button className="btn primary" disabled={tp < GRAMOPHONE_PRICE} onClick={async () => { if ((await askYes(`${tpText(GRAMOPHONE_PRICE)}를 내고 축음기를 살까요?`))) buy(m => buyDecor(m, GRAMOPHONE), '축음기를 들였어요. 듣고 싶은 곡을 골라 보세요!'); }}>축음기 사기 {tpText(GRAMOPHONE_PRICE)}</button></div>
    </div>
  );
  const name = MUSIC_PLACES.find(p => p[0] === pick);
  return (
    <div className="col" style={{ gap: 8 }}>
      <span className="muted" style={{ fontSize: 12 }}>장소마다 흐를 곡을 골라요. ★ 즐겨찾기는 전투 브금과 함께 쓰고, 「무작위」는 그 장소에 들어올 때마다 즐겨찾기 중 한 곡이 나와요.</span>
      {MUSIC_PLACES.map(([k, l, usual]) => {
        const cur = h.music?.[k] ?? '';
        return (
          <div key={k} className="box row wrap" style={{ gap: 8, alignItems: 'center', justifyContent: 'flex-start' }}>
            <b style={{ minWidth: 90 }}>{l}</b>
            <span className="grow" style={{ fontSize: 13 }}>{cur === '*fav' ? '즐겨찾기 중 무작위' : cur ? bgmName(cur) : `원래 음악 (${usual === 'menu' ? "포켓몬스터의 세계에 잘 왔단다!" : bgmName(usual)})`}</span>
            {cur && <button className="btn small" onClick={() => set(k, '')}>원래대로</button>}
            {cur !== '*fav' && <button className="btn small" disabled={!favs} title={favs ? '' : '곡 목록에서 ★를 눌러 즐겨찾기를 만들어요'} onClick={() => set(k, '*fav')}>무작위</button>}
            <button className="btn small primary" onClick={() => setPick(k)}>곡 고르기</button>
          </div>
        );
      })}
      {pick && <BgmPicker title={`축음기 · ${name![1]}`} note="고른 곡은 이 장소에 있는 동안 흘러요. 다시 누르면 원래 음악으로 돌아가요." current={h.music?.[pick] ?? ''} onPick={v => set(pick, v)} onClose={() => { setPick(null); setTimeout(() => window.dispatchEvent(new Event('pt:music'))); }} />}
    </div>
  );
}

export function DecorTab({ h, tp, buy, placeAhead, onClose, move, music, onDecorate }: { onDecorate?: () => void; music?: boolean; h: ReturnType<typeof homeOf>; tp: number; buy: BuyFn; placeAhead: (id: string) => Promise<string>; onClose: () => void; move: DecorMove }) {
  const [cat, setCat] = useState<DecorCat | typeof PLACED_TAB | typeof SKIN_TAB | typeof MUSIC_TAB>(music ? MUSIC_TAB : move.moving ? PLACED_TAB : 'doll');
  const here = move.visiting ? [] : h.placed.filter(p => p.map === move.here); // at a friend's: their pieces, not yours
  const [busy, setBusy] = useState(false);
  const step = (p: Placed, dx: number, dy: number) => {
    if (busy) return;
    setBusy(true);
    void move.nudge(p, dx, dy).then(why => { setBusy(false); if (why) { sfx('error'); toast(why); } else sfx('select'); });
  };
  return (
    <div className="col" style={{ gap: 6 }}>
      <button className="btn primary" style={{ alignSelf: 'flex-start' }} disabled={!onDecorate} title={onDecorate ? undefined : '내 집이나 농장에 있을 때 열 수 있어요.'} onClick={onDecorate}>🖱️ 마우스로 꾸미기{onDecorate ? '' : ' (마이 하우스에서)'}</button>
      <span className="muted" style={{ fontSize: 12 }}>「앞에 놓기」는 지금 바라보는 칸에 놓아요(집 안이나 농장에서). 포스터는 집 안의 벽을 바라보고 붙여요. 놓은 가구는 말을 걸어 옮기거나 치울 수 있어요.</span>
      <div className="tabs" role="tablist">
        {DECOR_CATS.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={cat === k} className={'tab' + (cat === k ? ' on' : '')} onClick={() => setCat(k)}>{l}</button>)}
        <button type="button" role="tab" aria-selected={cat === PLACED_TAB} className={'tab' + (cat === PLACED_TAB ? ' on' : '')} onClick={() => setCat(PLACED_TAB)}>놓은 가구 ({here.length})</button>
        <button type="button" role="tab" aria-selected={cat === SKIN_TAB} className={'tab' + (cat === SKIN_TAB ? ' on' : '')} onClick={() => setCat(SKIN_TAB)}>바닥 · 벽지</button>
        <button type="button" role="tab" aria-selected={cat === MUSIC_TAB} className={'tab' + (cat === MUSIC_TAB ? ' on' : '')} onClick={() => setCat(MUSIC_TAB)}>축음기</button>
      </div>
      {cat === MUSIC_TAB ? <Gramophone h={h} tp={tp} buy={buy} /> : cat === SKIN_TAB ? <SkinPicker h={h} tp={tp} buy={buy} /> : cat === PLACED_TAB ? (
        <div className="col" style={{ gap: 6 }}>
          {!here.length && <span className="muted">{move.visiting ? '친구 집에서는 내 가구를 옮기거나 치울 수 없어요.' : '이 방(또는 농장)에 놓은 가구가 없어요.'}</span>}
          {here.map(p => {
            const d = DECOR[p.id], on = move.moving && move.moving.x === p.x && move.moving.y === p.y && move.moving.map === p.map;
            return (
              <div key={`${p.x},${p.y}`} className={'row home-placed' + (on ? ' on' : '')} style={{ gap: 6 }}>
                <DecorPic id={p.id} />
                <span className="grow" style={{ fontSize: 13 }}>{d?.name ?? p.id}</span>
                {ARROWS.map(([l, dx, dy]) => <button key={l} className="btn small" disabled={busy} aria-label={`${l} 옮기기`} onClick={() => { move.setMoving(p); step(p, dx, dy); }}>{l}</button>)}
                <button className="btn small" aria-pressed={!!p.f} onClick={() => { updateSlot(s => { flipDecor(homeOf(s.meta), p.map, p.x, p.y); }); sfx('select'); }}>좌우 반전</button>
                <button className="btn small" onClick={() => { updateSlot(s => { takeDecor(homeOf(s.meta), p.map, p.x, p.y); }); move.setMoving(null); sfx('select'); }}>치우기</button>
              </div>
            );
          })}
          <span className="muted" style={{ fontSize: 12 }}>화살표로 한 칸씩 옮겨요. 치운 가구는 「앞에 놓기」로 다른 곳에 다시 놓을 수 있어요.</span>
        </div>
      ) : (
        <>
        {cat === 'garden' && <GardenLureNote h={h} />}
        <div className="home-decor">
          {DECOR_IDS.filter(id => DECOR[id]!.cat === cat && !ART_PENDING.has(id)).map(id => {
            const d = DECOR[id]!, own = h.decor[id] ?? 0, free = decorFree(h, id);
            return (
              <div key={id} className="row" style={{ gap: 6 }}>
                <DecorPic id={id} />
                <div className="col grow" style={{ gap: 0, minWidth: 0 }}>
                  <span style={{ fontSize: 13 }}>{d.name}</span>
                  <span className="muted" style={{ fontSize: 11 }}>{own ? `가짐 ${own} · 남음 ${free}` : d.forged ? '대장간에서 만들어요' : d.corner ? '게임코너 경품' : d.gift ? '농장 포켓몬의 선물' : tpText(d.price)}</span>
                  {LURES[id] && <span className="muted" style={{ fontSize: 11 }}>🌿 {LURES[id]!.note}</span>}
                </div>
                {free > 0 && <button className="btn small primary" onClick={() => void placeAhead(id).then(why => { if (why) { sfx('error'); toast(why); } else { sfx('confirm'); onClose(); } })}>앞에 놓기</button>}
                {!(d.forged || d.corner || d.gift) && <QtyGo width={36} maxButton={false} max={canBuy(tp, d.price, 99)} disabled={tp < d.price} title={tpText(d.price)} label={n => (n > 1 ? tpText(d.price * n) : '사기')}
                  onGo={async n => { if ((await askYes(`${tpText(d.price * n)}를 내고 ${n > 1 ? `${d.name} ${n}개를` : eul(d.name)} 살까요?`))) buy(m => buyDecor(m, id, n), n > 1 ? `${d.name} ${n}개를 샀어요.` : `${eul(d.name)} 샀어요.`); }} />}
              </div>
            );
          })}
        </div>
        </>
      )}
    </div>
  );
}




/** 출하 도감: every good, how many were ever shipped; rewards by kinds. */
export function ShipDex() {
  const meta = useApp(s => s.slots[s.slot!]!.meta);
  const sent = meta.farm?.shipped ?? {}, n = GOOD_IDS.filter(g => (sent[g] ?? 0) > 0).length;
  const hint = (g: GoodId) => { const m = MUTATIONS.find(x => x[2] === g); return m ? `${GOOD_NAME[m[0]]} + ${GOOD_NAME[m[1]]}의 변이` : ''; };
  return (
    <div className="col" style={{ gap: 6 }}>
      <span style={{ fontSize: 12 }}>보낸 적 있는 것 <b>{n}</b> / {GOOD_IDS.length}종 · 보상: {SHIPDEX_GIFTS.map(([k, tp]) => <span key={k} className={n >= k ? '' : 'muted'}>{k}종 {tpText(tp)}{n >= k ? ' ✓' : ''} </span>)}</span>
      <span className="muted" style={{ fontSize: 12 }}>보상은 알림함으로 와요.</span>
      <div className="home-dex">
        {GOOD_IDS.map(g => {
          const k = sent[g] ?? 0;
          return (
            <div key={g} className={'home-dex-cell' + (k ? '' : ' unknown')} title={k ? `${GOOD_NAME[g]} · ${k}개 보냄` : hint(g) || '아직 보낸 적 없어요'}>
              <GoodPic g={g} />
              <span>{k ? GOOD_NAME[g] : '???'}</span>
              {k > 0 && <span className="muted">{k}개</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** 은별 / 금별 among a good (shipped first, x1.25 / x1.5). */



/** 수족관 연못: up to POND_MAX kinds from the 낚시 도감 swim in the farm pond (friends see them on a visit). */
export function PondPicker({ meta }: { meta: Meta }) {
  const can = pondCandidates(meta), on = pondFish(meta).length, chosen = new Set(meta.home?.pond ?? []);
  return (
    <div className="col" style={{ gap: 6, marginTop: 10 }}>
      <b>수족관 연못 <span className="muted" style={{ fontSize: 12 }}>({on}/{POND_MAX})</span></b>
      <span className="muted" style={{ fontSize: 12 }}>낚시 도감에 오른 포켓몬을 농장 연못에 {POND_MAX}마리까지 풀어 둘 수 있어요. 낚은 포켓몬이 박스에 들어오는 건 아니고, 연못에서 헤엄치는 모습을 구경해요. 친구가 놀러 오면 친구도 볼 수 있어요. (보스 제외, 빛나는 개체를 낚은 적이 있으면 빛나는 모습)</span>
      {!can.length && <span className="muted">아직 낚은 포켓몬이 없어요. 물빛 해변이나 농장 연못에서 낚아 보세요.</span>}
      <div className="home-pets">
        {can.map(id => {
          const sp = FISH.find(f => f.id === id)?.sp ?? id;
          return (
            <button key={id} type="button" className={'home-pet' + (chosen.has(id) ? ' on' : '')} title={koSpecies(sp)} onClick={() => {
              let why = '';
              updateSlot(s => { why = togglePond(s.meta, id); });
              if (why) { sfx('error'); toast(why); } else sfx('select');
            }}>
              <Sprite species={sp} size={40} shiny={!!meta.fishDex?.[id]?.shiny} />
              <span>{koSpecies(sp)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}


/** Writing in a friend's guestbook. */
export function BookWrite({ owner, onSend, onClose }: { owner: string; onSend: (text: string) => void; onClose: () => void }) {
  const [text, setText] = useState('');
  return (
    <Modal title={`${owner}의 방명록`} onClose={onClose}>
      <div className="col" style={{ gap: 8, minWidth: 260 }}>
        <input className="input" autoFocus maxLength={40} value={text} placeholder="남길 말 (40자까지)" onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && text.trim()) onSend(text.trim()); }} />
        <button className="btn primary" disabled={!text.trim()} onClick={() => onSend(text.trim())}>남기기</button>
      </div>
    </Modal>
  );
}
void currentSlot;

const TYPE_KO: Record<string, string> = { normal: '노말', fire: '불꽃', water: '물', grass: '풀', electric: '전기', ice: '얼음', fighting: '격투', poison: '독', ground: '땅', flying: '비행', psychic: '에스퍼', bug: '벌레', rock: '바위', ghost: '고스트', dragon: '드래곤', dark: '악', steel: '강철', fairy: '페어리' };
/** 정원 손님 (game/gardenGuests.ts): what the 야외 가구 on the farm call now. */
function GardenLureNote({ h }: { h: HomeSave }) {
  const l = lureOf(h), slots = guestSlots(l.pieces);
  const types = Object.entries(l.types).filter(([, v]) => Math.abs(v) > 0.001).sort((a, b) => b[1] - a[1]);
  return (
    <div className="card" style={{ padding: 8, fontSize: 12 }}>
      <b>🌿 정원 손님</b> · 농장에 놓은 야외 가구 {l.pieces}개 → 손님 최대 {slots}마리
      <div className="muted">{slots ? (types.length ? types.map(([t, v]) => `${TYPE_KO[t] ?? t} ${v > 0 ? '+' : ''}${Math.round(v * 100)}%`).join(' · ') : '특별히 부르는 타입은 없어요.') : '야외 가구를 농장에 놓으면 근처에 야생 포켓몬이 놀러 와요. 가구마다 잘 오는 타입이 달라요.'}</div>
    </div>
  );
}
