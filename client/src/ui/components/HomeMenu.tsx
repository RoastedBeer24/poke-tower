// 마이 하우스 window (X menu 「마이 하우스」, the farm's gardener / 펠리퍼 / mailbox): the house, the field and its tools, seeds,
// shipping, furniture, the house Pokemon and visits. Rules in game/home.ts.
import { BgmPicker } from './BgmPicker';
import { BGM_TRACKS, bgmName } from '../bgmList';
import { GRAMOPHONE, GRAMOPHONE_PRICE, MUSIC_PLACES, hasGramophone, setHomeMusic, type MusicPlace } from '../../game/home';
import { QtyInput, QtyGo, canBuy } from './QtyInput';
import { ItemPic, GradeTag } from '../home/Hotbar';
import { useEffect, useState } from 'react';
import { LURES, lureOf, guestSlots } from '../../game/gardenGuests';
import type { HomeSave } from '../../game/home';
import { redoBatches, rerunBatches } from '../../game/rerun';
import { Modal } from './bits';
import { Kbd } from './Kbd';
import { Sprite } from './Sprite';
import { currentSlot, toast, useApp } from '../store';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { koSpecies } from '../../game/dex';
import { tpOf, tpText } from '../../game/tp';
import {
  CANS, COAL_FUEL, CROPS, CROP_IDS, DECOR, DECOR_IDS, GOOD_IDS, BAG_SIZES, BAG_PRICE, HOTBAR, buyBag, buySprinkler, sprinklersOwned, GOOD_NAME, HOES, HOUSE_LEVELS, LANDS, MAX_PETS, MAX_SPRINKLERS,
  SPRINKLER_PRICE, shipPrice, seedPrice, farmSkills, buyDecor, flipDecor, SKINS, buySkin, setSkin, ownsSkin, type SkinKind, buyLand, buySeeds, decorFree, farmLevel, goodIcon, homeOf,
  nextLevelXp, setPets, ship, upgradeHouse, timeText, type GoodId, type VisitRule,
  DECOR_CATS, ART_PENDING, SEASON_KO, inSeason, seasonAt, weatherAt, RECIPES, PRODUCT_IDS, productShown, buyMill, MILL_PRICE, MILL_LEVEL, machineSlots, startBatch, collectBatches, takeDecor,
  GREENHOUSE, HIVES, CASKS, AGEABLE, GOOD_NAME as GOOD_KO, SHIPDEX_GIFTS, buyGreenhouse, buyHive, buyCask, toBag, berryToSeed, isBerry, shippedKinds, MUTATIONS, type BerryId,
  pondCandidates, pondFish, togglePond, POND_MAX,
  type DecorCat, type Placed, FERTS, compostNeed, buyFert, compost, type FertId, STORES, buyStore, basketCount, basketCap, haveGood, goodId, heldItem, shipWorth, STARS, STAR_PAY, bagCount,
} from '../../game/home';
import { iga, eul, ro } from '../../game/battle/josa';
import { bookNow, onBook, pullHelp } from '../home/homeNet';
import { housePost } from '../../game/feed';
import { postFeed } from '../feed';
import type { HomeTab } from '../home/useHome';
import { SmithyUpgrade } from './SmithyUpgrade';
import { BUILDINGS, builtOf, type BuildingId } from '../../game/homeLots';
import type { Meta } from '../../game/types';
import { DecorLikes, JobBoard, LogTab, PetLife } from './FarmPets';
import { BarnTab } from './BarnTab';
import { MushTab } from './MushTab';
import { LineTab } from './LineTab';
import { MUSHROOM_HOUSES, buyMush, mushLevel } from '../../game/mushroom';
import { BARNS, barnLevel, buyBarn } from '../../game/barn';
import { FISH } from '../../game/games/fishing';
import { askYes } from '../ask';

const TABS: [HomeTab, string][] = [['house', '집'], ['field', '땅 · 도구'], ['seeds', '씨앗'], ['craft', '가공'], ['ship', '택배'], ['decor', '꾸미기'], ['pets', '포켓몬'], ['barn', '축사'], ['mush', '버섯'], ['line', '자동 설비'], ['log', '농장 일지'], ['dex', '출하 도감'], ['visit', '방문']];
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
/** One of the farm's own icons (public/home/items: fertilizers, buildings; PixelLab, tools/home.py). */
const HomeIcon = ({ id, size = 24 }: { id: string; size?: number }) => <img src={`${BASE}home/items/${id}.png`} alt="" width={size} height={size} style={{ imageRendering: 'pixelated', flex: 'none' }} />;
const GoodPic = ({ g }: { g: GoodId }) => <img src={goodIcon(g)} alt="" width={28} height={28} style={{ imageRendering: 'pixelated', flex: 'none' }} />;

export interface DecorMove { here: string; moving: Placed | null; setMoving: (p: Placed | null) => void; nudge: (p: Placed, dx: number, dy: number) => Promise<string>; visiting?: boolean }
export function HomeMenu({ tab: start, onClose, placeAhead, online, move, onPlace, onDecorate }: { onDecorate?: () => void; tab: HomeTab; onClose: () => void; placeAhead: (id: string) => Promise<string>; online: boolean; move: DecorMove; onPlace?: (id: BuildingId) => void }) {
  const slot = useApp(s => (s.slot !== null ? s.slots[s.slot]! : null))!;
  const meta = slot.meta;
  const h = homeOf(structuredClone({ home: meta.home }) as typeof meta);
  const [tab, setTab] = useState<HomeTab>(start === 'music' ? 'decor' : start);
  const tp = tpOf(meta);
  const lv = farmLevel(h.xp), nx = nextLevelXp(h.xp);
  const se = seasonAt(), wx = weatherAt();
  const buy = (f: (m: typeof meta) => { ok: boolean; why?: string; back?: number }, done: string): boolean => {
    let r: { ok: boolean; why?: string; back?: number } = { ok: false };
    updateSlot(s => { r = f(s.meta); });
    if (r.ok) { sfx('buy'); toast(done + (r.back ? ` 예전 방에 놓았던 가구 ${r.back}개는 다시 놓을 수 있게 돌아왔어요.` : '')); } else { sfx('error'); toast(r.why ?? '할 수 없어요.'); }
    return r.ok;
  };
  return (
    <Modal title="마이 하우스" onClose={onClose} className="home-menu">
      <div className="col" style={{ gap: 10 }}>
        <div className="row" style={{ gap: 10, flexWrap: 'wrap', fontSize: 13 }}>
          <b>{HOUSE_LEVELS[h.level]!.name}</b>
          <span className="muted">농사 레벨 {lv}{nx !== null ? ` (경험 ${h.xp} / ${nx})` : ' (최고)'}</span>
          <span className="muted">보유 {tpText(tp)}</span>
        </div>
        <div className="tabs" role="tablist">
          {TABS.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={'tab' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{l}</button>)}
        </div>
        {tab === 'house' && (
          <div className="col" style={{ gap: 8 }}>
            {HOUSE_LEVELS.map((l, i) => (
              <div key={l.name} className="row" style={{ gap: 8, opacity: i < h.level ? 0.55 : 1 }}>
                <div className="col grow" style={{ gap: 0 }}>
                  <b>{l.name}{i === h.level ? ' (지금)' : ''}</b>
                  <span className="muted" style={{ fontSize: 12 }}>{l.note}</span>
                </div>
                {i === h.level + 1 && (
                  <button className="btn small primary" disabled={tp < l.price} onClick={async () => {
                    if (!(await askYes(`${tpText(l.price)}를 내고 집을 「${l.name}」${ro(l.name).slice(l.name.length)} 늘릴까요?`))) return;
                    if (buy(upgradeHouse, `집이 「${l.name}」${iga(l.name).slice(l.name.length)} 됐어요!`)) postFeed([housePost(i, l.name)]);
                  }}>{tpText(l.price)}</button>
                )}
              </div>
            ))}
            <FarmBuildings h={h} tp={tp} lv={lv} buy={buy} onPlace={onPlace} smithy={meta.works?.forge?.home ?? 0} />
            <SmithyUpgrade meta={meta} onBuilt={() => onPlace?.('smithy')} />
            <span className="muted" style={{ fontSize: 12 }}>집은 농장 왼쪽 위의 문으로 들어가요. 농장 포켓몬은 집 안에 들이지 않고 늘 농장에서 지내요.</span>
          </div>
        )}
        {tab === 'field' && <FieldTab buy={buy} />}
        {tab === 'seeds' && (
          <div className="col" style={{ gap: 6 }}>
            <span className="muted" style={{ fontSize: 12 }}>물을 주면 그 단계가 끝날 때까지 자라요. 세 번 물을 주면 다 자라요. (♻ = 거둔 뒤에도 다시 열려요)</span>
            <FertBox />
            <span style={{ fontSize: 12 }}>지금은 <b>{SEASON_KO[se]}</b>{wx === 'rain' ? ' · 오늘은 비가 와서 밭이 하루 종일 젖어 있어요' : wx === 'snow' ? ' · 오늘은 눈이 와요' : ''}. <span className="home-season">제철</span> 작물은 25% 빨리 자라고 수확할 때 40% 확률로 하나 더 열려요. 제철이 아니어도 키울 수 있어요.</span>
            <span className="muted" style={{ fontSize: 12 }}>열매 나무는 몇 번이고 다시 열려요. 짝이 맞는 두 나무를 바로 옆(상하좌우)에 심으면 가끔 새 열매가 함께 열려요(변이). 거둔 열매를 심기용으로 바꿀 수도 있어요.</span>
            {CROP_IDS.map(c => {
              const d = CROPS[c], locked = lv < d.level, ripe = inSeason(c, se);
              return (
                <div key={c} className="row" style={{ gap: 8, opacity: locked ? 0.5 : 1 }}>
                  <GoodPic g={c} />
                  <div className="col grow" style={{ gap: 0, minWidth: 0 }}>
                    <span><b>{d.name}</b> {ripe && <span className="home-season">제철</span>} <span className="muted" style={{ fontSize: 12 }}>가진 씨앗 {bagCount(h, `seed:${c}`) + (h.seeds[c] ?? 0)} · 제철 {d.seasons.map(x => SEASON_KO[x]).join('·')}</span></span>
                    <span className="muted" style={{ fontSize: 11 }}>
                      {timeText(d.hours * 3600_000)} · {d.yield[0] === d.yield[1] ? d.yield[0] : `${d.yield[0]}~${d.yield[1]}`}개 · 개당 {tpText(shipPrice(meta, c))}{d.regrow ? ` · ♻ ${timeText(d.regrow * 3600_000)}마다` : ''}
                    </span>
                  </div>
                  {d.berry && haveGood(h, c) > 0 && (
                    <button className="btn small" onClick={() => { updateSlot(s => { berryToSeed(homeOf(s.meta), c as BerryId); }); sfx('select'); }}>거둔 열매 심기용으로 ({haveGood(h, c)})</button>
                  )}
                  {d.mutant ? <span className="muted" style={{ fontSize: 12 }}>변이로만</span> : locked ? <span className="muted" style={{ fontSize: 12 }}>레벨 {d.level}</span> : (
                    <QtyGo primary max={canBuy(tp, seedPrice(meta, c))} disabled={tp < seedPrice(meta, c)} label={n => tpText(seedPrice(meta, c) * n)} onGo={async n => {
                      if (seedPrice(meta, c) * n >= 1000 && !(await askYes(`${tpText(seedPrice(meta, c) * n)}를 내고 씨앗 ${n}개를 살까요?`))) return;
                      let why = '';
                      updateSlot(s => { why = buySeeds(s.meta, c, n); });
                      if (why) { sfx('error'); toast(why); } else { sfx('buy'); toast(`${d.name} 씨앗 ${n}개를 샀어요.`); }
                    }} />
                  )}
                </div>
              );
            })}
          </div>
        )}
        {tab === 'ship' && <ShipTab />}
        {tab === 'dex' && <ShipDex />}
        {tab === 'decor' && <DecorTab music={start === 'music'} h={h} tp={tp} buy={buy} placeAhead={placeAhead} onClose={onClose} move={move} onDecorate={onDecorate} />}
        {tab === 'craft' && <CraftTab />}
        {tab === 'pets' && <PetsTab />}
        {tab === 'barn' && <BarnTab onPlace={onPlace} />}
        {tab === 'mush' && <MushTab onPlace={onPlace} />}
        {tab === 'line' && <LineTab />}
        {tab === 'log' && <LogTab />}
        {tab === 'visit' && <VisitTab online={online} />}
      </div>
    </Modal>
  );
}

export type BuyFn = (f: (m: import('../../game/types').Meta) => { ok: boolean; why?: string; back?: number }, done: string) => void;

function FieldTab({ buy }: { buy: BuyFn }) {
  const meta = useApp(s => s.slots[s.slot!]!.meta);
  const h = homeOf(structuredClone({ home: meta.home }) as typeof meta);
  const tp = tpOf(meta), lv = farmLevel(h.xp);
  const land = h.land ?? 0, nextLand = LANDS[land + 1];
  const next = CANS[h.can + 1], hoe = HOES[h.hoe ?? 0]!, nextHoe = HOES[(h.hoe ?? 0) + 1];
  const owned = sprinklersOwned(h), bagLv = h.bagLv ?? 0;
  return (
    <div className="col" style={{ gap: 10 }}>
      <div className="row" style={{ gap: 8 }}>
        <div className="col grow" style={{ gap: 0 }}>
          <b>땅 넓히기{nextLand ? ` → ${nextLand.name}` : ''}</b>
          <span className="muted" style={{ fontSize: 12 }}>{nextLand ? `숲 너머의 농장 구역을 열어요. 길을 막은 ${nextLand.gfx === 'fallen_log' ? '통나무' : '바위'}를 치우고 새 밭 자리가 생겨요. (농사 레벨 ${nextLand.level}부터)` : '농장 구역을 모두 열었어요.'}</span>
        </div>
        {nextLand
          ? <button className="btn small primary" disabled={tp < nextLand.price || lv < nextLand.level} onClick={async () => { if ((await askYes(`${tpText(nextLand.price)}를 내고 「${nextLand.name}」을 열까요?`))) buy(buyLand, `「${nextLand.name}」이 열렸어요!`); }}>{lv < nextLand.level ? `Lv.${nextLand.level}` : tpText(nextLand.price)}</button>
          : <span className="muted">최대</span>}
      </div>
      <div className="row" style={{ gap: 8 }}>
        <div className="col grow" style={{ gap: 0 }}>
          <b>{hoe.name}</b>
          <span className="muted" style={{ fontSize: 12 }}>바라보는 방향으로 {hoe.reach}칸의 풀밭을 갈아요{nextHoe ? ` → ${nextHoe.name}: ${nextHoe.reach}칸` : ''}</span>
        </div>
        {nextHoe ? <span className="muted" style={{ fontSize: 11, maxWidth: 120, textAlign: 'right' }}>대장간의 「도구 강화」에서 만들어요</span> : <span className="muted">최고</span>}
      </div>
      <div className="row" style={{ gap: 8 }}>
        <div className="col grow" style={{ gap: 0 }}>
          <b>{CANS[h.can]!.name}</b>
          <span className="muted" style={{ fontSize: 12 }}>바라보는 방향으로 {CANS[h.can]!.reach}칸에 물 주기 · 심기 · 수확{next ? ` → ${next.name}: ${next.reach}칸` : ''}</span>
        </div>
        {next ? <span className="muted" style={{ fontSize: 11, maxWidth: 120, textAlign: 'right' }}>대장간의 「도구 강화」에서 만들어요</span> : <span className="muted">최고</span>}
      </div>
      <div className="row" style={{ gap: 8 }}>
        <DecorPic id="lotad_doll" />
        <div className="col grow" style={{ gap: 0 }}>
          <b>연꽃몬 스프링클러 ({owned}/{MAX_SPRINKLERS})</b>
          <span className="muted" style={{ fontSize: 12 }}>가방에 들어와요. 핫바에서 골라 빈 땅을 바라보고 A를 누르면 놓이고, 둘레 8칸이 늘 젖어 있어요. 곡괭이로 다시 거둘 수 있어요.</span>
        </div>
        <QtyGo max={canBuy(tp, SPRINKLER_PRICE, MAX_SPRINKLERS - owned)} disabled={owned >= MAX_SPRINKLERS || tp < SPRINKLER_PRICE} label={n => owned >= MAX_SPRINKLERS ? '다 가졌어요' : tpText(SPRINKLER_PRICE * n)}
          onGo={async n => { if ((await askYes(`${tpText(SPRINKLER_PRICE * n)}를 내고 스프링클러 ${n}개를 살까요?`))) buy(m => { let r = buySprinkler(m); for (let k = 1; k < n && r.ok; k++) r = buySprinkler(m); return r; }, `스프링클러 ${n}개를 샀어요. 가방을 보세요.`); }} />
      </div>
      <div className="row" style={{ gap: 8 }}>
        <div className="col grow" style={{ gap: 0 }}>
          <b>가방 {BAG_SIZES[bagLv]}칸{BAG_SIZES[bagLv + 1] ? ` → ${BAG_SIZES[bagLv + 1]}칸` : ''}</b>
          <span className="muted" style={{ fontSize: 12 }}>앞의 {HOTBAR}칸이 핫바예요. 거둔 작물은 가방에 들어가고, 가방이 차면 작물이 밭에 남아요.</span>
        </div>
        {BAG_SIZES[bagLv + 1]
          ? <button className="btn small primary" disabled={tp < BAG_PRICE} onClick={async () => { if ((await askYes(`${tpText(BAG_PRICE)}를 내고 가방을 ${BAG_SIZES[bagLv + 1]}칸으로 늘릴까요?`))) buy(buyBag, '가방이 커졌어요!'); }}>{tpText(BAG_PRICE)}</button>
          : <span className="muted">최대</span>}
      </div>
      <span className="muted" style={{ fontSize: 12 }}>밭은 농장의 풀밭 어디든 괭이로 갈아 만들어요(길·꽃밭·연못·건물 자리는 안 돼요). 곡괭이로 빈 밭을 다시 풀밭으로 되돌리고, 자라는 작물을 뽑을 수도 있어요(뽑기 전에 물어요).</span>
      <span className="muted" style={{ fontSize: 12 }}>물포켓몬은 한 시간에 세 칸씩 물을 주고, 풀포켓몬은 작물을 10%씩 빨리 키워요(최대 30%). 「포켓몬」 탭에서 농장에 데려올 수 있어요.</span>
    </div>
  );
}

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
                  <DecorLikes id={id} />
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

/** The 가공기: crops into goods that ship for more and serve as the café's premium ingredients. */
function CraftTab() {
  const meta = useApp(s => s.slots[s.slot!]!.meta);
  const h = homeOf(structuredClone({ home: meta.home }) as typeof meta);
  const [, setT] = useState(0);
  const [fuel, setFuel] = useState(false);
  const coal = meta.works?.forge?.ore.coal ?? 0;
  useEffect(() => {
    // Finished batches go into the basket as soon as the tab is open, and the timers tick.
    const take = () => {
      let got: Partial<Record<string, number>> = {};
      updateSlot(s => { got = collectBatches(homeOf(s.meta), Date.now()); });
      const list = Object.entries(got).map(([g, n]) => `${GOOD_NAME[g as GoodId]} ${n}개`);
      if (list.length) { sfx('level'); toast(`가공기 완성: ${list.join(', ')} (바구니에 들어갔어요)`); }
      setT(n => n + 1);
    };
    take();
    const t = setInterval(take, 15_000);
    return () => clearInterval(t);
  }, []);
  const now = Date.now(), slots = machineSlots(h.level, farmSkills(meta)), runs = h.machines ?? [];
  const start = (id: (typeof PRODUCT_IDS)[number], from: (typeof RECIPES)[keyof typeof RECIPES]['from'][number]) => {
    let why = '';
    let burnt = false, end = 0;
    updateSlot(s => {
      const ore = s.meta.works?.forge?.ore, burn = fuel && (ore?.coal ?? 0) > 0;
      why = startBatch(homeOf(s.meta), id, from, Date.now(), farmSkills(s.meta), Math.random, burn);
      if (!why && burn) { ore!.coal = ore!.coal! - 1; burnt = true; }
      if (!why) end = homeOf(s.meta).machines!.at(-1)!.end;
    });
    if (why) { sfx('error'); toast(why); } else { sfx('confirm'); toast(`${eul(RECIPES[id].name)} 만들기 시작했어요${burnt ? ' (석탄 1개를 땠어요)' : ''}. ${timeText(end - Date.now())} 뒤에 바구니에 들어가요.`); }
  };
  const redo = redoBatches(structuredClone({ home: meta.home, skills: meta.skills }) as typeof meta);
  const again = () => {
    let r = { got: [] as string[], started: [] as string[], failed: [] as string[] };
    updateSlot(s => { r = rerunBatches(s.meta); });
    sfx(r.started.length ? 'confirm' : 'error');
    if (r.started.length) toast(`다시 돌리기 시작했어요: ${r.started.join(', ')}`);
    if (r.failed.length) toast(r.failed.join(' / '));
  };
  return (
    <div className="col" style={{ gap: 8 }}>
      <span className="muted" style={{ fontSize: 12 }}>거둔 작물을 넣으면 시간이 지나 더 비싼 물건이 돼요(게임을 꺼 둬도 돌아가요). 펠리퍼 택배로 보내거나, 포켓몬 카페에 가져가면 특별 메뉴 재료가 돼요. 가공기는 집이 커지면 늘어나요.</span>
      <label className="row" style={{ gap: 6, fontSize: 13 }}><input type="checkbox" checked={fuel && coal > 0} disabled={!coal} onChange={e => setFuel(e.target.checked)} /> 석탄 넣기: 한 번에 석탄 1개로 가공 시간 {Math.round((1 - COAL_FUEL) * 100)}% 단축 (가진 석탄 {coal}개)</label>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        {Array.from({ length: Math.max(slots, runs.length) }, (_, i) => {
          const b = runs[i];
          return (
            <div key={i} className="home-machine">
              {b ? <><GoodPic g={b.p} /><span style={{ fontSize: 12 }}>{GOOD_NAME[b.p]}<br /><span className="muted">{b.end > now ? `${timeText(b.end - now)} 남음` : '완성!'}</span></span></> : <span className="muted" style={{ fontSize: 12 }}>비어 있음</span>}
            </div>
          );
        })}
        {redo.length > 0 && <button className="btn small primary" onClick={again}>지난번처럼 다시 돌리기: {redo.map(x => RECIPES[x.p].name).join(', ')}</button>}
      </div>
      {PRODUCT_IDS.filter(productShown).map(id => {
        const r = RECIPES[id];
        return (
          <div key={id} className="row" style={{ gap: 8 }}>
            <GoodPic g={id} />
            <div className="col grow" style={{ gap: 0, minWidth: 0 }}>
              <b>{r.name}</b>
              <span className="muted" style={{ fontSize: 11 }}>{r.from.map(c => GOOD_NAME[c]).join(' 또는 ')} {r.n}개 → {timeText(r.hours * 3600_000)} · 개당 {tpText(shipPrice(meta, id))} (재료 {tpText(shipPrice(meta, r.from[0]!) * r.n)})</span>
            </div>
            {r.from.map(c => (
              <button key={c} className="btn small" disabled={runs.length >= slots || haveGood(h, c) < r.n} onClick={() => start(id, c)} title={`${iga(GOOD_NAME[c])} ${haveGood(h, c)}개 있어요`}>
                {r.from.length > 1 ? GOOD_NAME[c] : '넣기'} ({haveGood(h, c)})
              </button>
            ))}
          </div>
        );
      })}
    </div>
  );
}

function ShipTab() {
  const meta = useApp(s => s.slots[s.slot!]!.meta);
  const h = homeOf(structuredClone({ home: meta.home }) as typeof meta);
  // One row a grade (owner's call: 은별 / 금별 are things of their own). Everything is chosen until you change a number.
  const have = GOOD_IDS.flatMap(g => STARS.map(st => ({ g, st, id: goodId(g, st), n: heldItem(h, goodId(g, st)) }))).filter(x => x.n > 0);
  const [pick, setPick] = useState<Record<string, number>>({});
  const of = (x: { id: string; n: number }) => Math.min(pick[x.id] ?? x.n, x.n);
  const cart = Object.fromEntries(have.map(x => [x.id, of(x)])), total = shipWorth(meta, cart), count = have.reduce((a, x) => a + of(x), 0);
  const send = () => {
    let r: [number, number] = [0, 0];
    updateSlot(s => { r = ship(s.meta, cart); });
    if (!r[0] && !r[1]) return;
    sfx('buy'); setPick(Object.fromEntries(have.filter(x => of(x) < x.n).map(x => [x.id, 0])));   // what was held back stays out
    toast(`펠리퍼가 날아갔다! ${tpText(r[0])}를 받았어요.`);
  };
  return (
    <div className="col" style={{ gap: 6 }}>
      <div className="row wrap" style={{ gap: 6 }}>
        <span className="muted grow" style={{ fontSize: 12 }}>창고와 가방에 든 것을 함께 보여요. 창고 {basketCount(h).toLocaleString()} / {basketCap(h).toLocaleString()}개. 숫자 위에서 마우스 휠을 굴리거나 직접 적어서 개수를 정해요.</span>
        {have.length > 0 && <><button className="btn small" onClick={() => setPick({})}>모두 고르기</button><button className="btn small" onClick={() => setPick(Object.fromEntries(have.map(x => [x.id, 0])))}>모두 빼기</button></>}
      </div>
      {!have.length && <span className="muted">보낼 것이 없어요. 다 자란 작물을 거둬 오세요.</span>}
      {have.map(x => (
        <div key={x.id} className="row" style={{ gap: 8, opacity: of(x) ? 1 : 0.6 }}>
          <ItemPic id={x.id} meta={meta} size={28} />
          <span className="grow">{x.st > 0 && <GradeTag star={x.st} />}{GOOD_NAME[x.g]} <span className="muted" style={{ fontSize: 12 }}>개당 {tpText(Math.round(shipPrice(meta, x.g) * STAR_PAY[x.st]!))}</span></span>
          <span className="qty-go" data-qty>
            <QtyInput value={of(x)} set={v => setPick(p => ({ ...p, [x.id]: v }))} min={0} max={x.n} width={52} />
            <span className="muted" style={{ fontSize: 12, minWidth: 40 }}>/ {x.n}</span>
          </span>
          {isBerry(x.g) && <button className="btn small" disabled={!of(x)} title="고른 만큼 아이템 가방으로 (박스 포켓몬에게 지니게 할 수 있어요)" onClick={() => {
            let k = 0;
            updateSlot(s => { k = toBag(s.meta, x.g as never, of(x), x.st); });
            if (k) { sfx('confirm'); toast(`${GOOD_NAME[x.g]} ${k}개를 아이템 가방에 넣었어요.`); }
          }}>가방으로</button>}
        </div>
      ))}
      {have.length > 0 && (
        <div className="row ship-foot" style={{ gap: 8, justifyContent: 'flex-end' }}>
          <span className="muted" style={{ fontSize: 12 }}>{count.toLocaleString()}개</span>
          <button className="btn primary" data-numkeys disabled={!total} onClick={send}><Kbd k="1" />{tpText(total)}어치 보내기</button>
        </div>
      )}
    </div>
  );
}

/** 창고 / 온실 / 양봉통 (the house tab). */
function FarmBuildings({ h, tp, lv, buy, onPlace, smithy }: { h: ReturnType<typeof homeOf>; tp: number; lv: number; buy: (f: (m: Meta) => { ok: boolean; why?: string }, done: string) => boolean; onPlace?: (id: BuildingId) => void; smithy: number }) {
  const hives = h.hives ?? 0, casks = h.casks ?? 0;
  const store = h.store ?? 0, nextStore = STORES[store + 1];
  const row = (icon: string, name: string, note: string, price: number | null, level: number, run: () => void) => (
    <div className="row" style={{ gap: 8 }}>
      <HomeIcon id={icon} />
      <div className="col grow" style={{ gap: 0 }}><b>{name}</b><span className="muted" style={{ fontSize: 12 }}>{note}</span></div>
      {price !== null && (lv < level ? <span className="muted" style={{ fontSize: 12 }}>레벨 {level}</span>
        : <button className="btn small primary" disabled={tp < price} onClick={run}>{tpText(price)}</button>)}
    </div>
  );
  const built = builtOf(h, smithy);
  return (
    <div className="col home-fert" style={{ gap: 6 }}>
      {onPlace && <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}>
        <b style={{ fontSize: 13 }}>건물 배치</b><span className="muted" style={{ fontSize: 12 }}>빈 풀밭 어디로든 옮길 수 있어요 (무료).</span>
        {built.map(id => <button key={id} className="btn small" onClick={() => onPlace(id)}>{BUILDINGS[id].name}{/^(hive|cask)/.test(id) ? ` ${Number(id.slice(4)) + 1}` : ''} 옮기기</button>)}
      </div>}
      {row('store', `${STORES[store]!.name}${nextStore ? ` → ${nextStore.name}` : ' (최고)'}`, `창고에 ${basketCap(h).toLocaleString()}개까지 넣어 둬요 (지금 ${basketCount(h).toLocaleString()}개). 가방의 작물을 옮겨 둘 수 있어요.${nextStore ? ` → ${nextStore.cap.toLocaleString()}개` : ''}`, nextStore ? nextStore.price : null, nextStore?.level ?? 0, async () => {
        if (!nextStore || !(await askYes(`${tpText(nextStore.price)}를 내고 「${nextStore.name}」${eul(nextStore.name).slice(nextStore.name.length)} ${store ? '늘릴' : '지을'}까요?`))) return;
        if (buy(buyStore, `「${nextStore.name}」${iga(nextStore.name).slice(nextStore.name.length)} 생겼어요! 바구니에 ${nextStore.cap.toLocaleString()}개까지 담을 수 있어요.`) && !store) onPlace?.('shed');
      })}
      {row('greenhouse', h.green ? '온실 (지음)' : '온실', '농장의 빈 풀밭에 유리 온실을 지어요. 안에 8×4 밭이 있고, 계절과 상관없이 늘 제철이에요. (비는 들지 않으니 물을 주세요)', h.green ? null : GREENHOUSE.price, GREENHOUSE.level, async () => {
        if (!(await askYes(`${tpText(GREENHOUSE.price)}를 내고 온실을 지을까요?`))) return;
        if (buy(buyGreenhouse, '온실을 지었어요! 지을 자리를 골라 주세요. 온실 안의 밭은 늘 제철이에요.')) onPlace?.('green');
      })}
      {row('hive', `양봉통 ${hives}/${HIVES.max}`, '하루에 하나씩 달콤한꿀이 바구니에 쌓여요.', hives < HIVES.max ? HIVES.price : null, HIVES.level, async () => {
        if (!(await askYes(`${tpText(HIVES.price)}를 내고 양봉통을 놓을까요?`))) return;
        if (buy(buyHive, '양봉통을 샀어요! 놓을 자리를 골라 주세요. 내일부터 꿀이 쌓여요.')) onPlace?.(`hive${hives}` as BuildingId);
      })}
      {row('cask', `숙성통 ${casks}/${CASKS.max}`, `가공품을 ${CASKS.hold}개까지 넣어 두면 날이 갈수록 ★ 은별 → 금별이 돼요 (게임을 꺼 둬도 익어요). 넣을 수 있는 것: ${(Object.keys(AGEABLE) as (keyof typeof GOOD_KO)[]).map(g => GOOD_KO[g]).join(', ')}.`, casks < CASKS.max ? CASKS.price : null, CASKS.level, async () => {
        if (!(await askYes(`${tpText(CASKS.price)}를 내고 숙성통을 놓을까요?`))) return;
        if (buy(buyCask, '숙성통을 샀어요! 놓을 자리를 골라 주세요. 숙성통에 말을 걸어 가공품을 넣어 보세요.')) onPlace?.(`cask${casks}` as BuildingId);
      })}
      {!ART_PENDING.has('mill') && row('mill', `풍차${h.mill ? ' (지음)' : ''}`, '밀을 밀가루로 빻아요(가공기 목록의 「밀가루」). 밀가루는 가공기에서 빵으로 구워요. 집에서 구운 빵은 샌드위치를 만들 때 넣으면 효과가 더 오래가요.', h.mill ? null : MILL_PRICE, MILL_LEVEL, async () => {
        if (!(await askYes(`${tpText(MILL_PRICE)}를 내고 풍차를 지을까요?`))) return;
        if (buy(buyMill, '풍차를 지었어요! 세울 자리를 골라 주세요.')) onPlace?.('mill');
      })}
      {row('barn', h.barn ? BARNS[barnLevel(h)]!.name + ' (지음)' : '축사', '우유 · 알 · 양털 · 꿀을 내는 포켓몬을 농장 6마리와 따로 들여요. 밀로 만든 사료를 먹이면 은별 · 금별이 나와요. (「축사」 탭)', barnLevel(h) < BARNS.length - 1 ? BARNS[barnLevel(h) + 1]!.price : null, BARNS[Math.min(BARNS.length - 1, barnLevel(h) + 1)]!.level, async () => {
        const nx = BARNS[barnLevel(h) + 1]!, first = !barnLevel(h);
        if (!(await askYes(`${tpText(nx.price)}를 내고 ${first ? '축사를 지을' : '축사를 늘릴'}까요?`))) return;
        if (buy(buyBarn, first ? '축사를 지었어요! 세울 자리를 골라 주세요.' : '축사를 늘렸어요! 8마리까지 들일 수 있어요.') && first) onPlace?.('barn');
      })}
      {row('mush', h.mush ? MUSHROOM_HOUSES[mushLevel(h)]!.name + ' (지음)' : '버섯 재배장', '햇빛 없는 건물에서 습도를 맞춰 버섯을 길러요. 씨앗 하나로 네 번 따요. (「버섯」 탭)', mushLevel(h) < MUSHROOM_HOUSES.length - 1 ? MUSHROOM_HOUSES[mushLevel(h) + 1]!.price : null, MUSHROOM_HOUSES[Math.min(MUSHROOM_HOUSES.length - 1, mushLevel(h) + 1)]!.level, async () => {
        const nx = MUSHROOM_HOUSES[mushLevel(h) + 1]!, first = !mushLevel(h);
        if (!(await askYes(`${tpText(nx.price)}를 내고 버섯 재배장을 ${first ? '지을' : '늘릴'}까요?`))) return;
        if (buy(buyMush, first ? '버섯 재배장을 지었어요! 세울 자리를 골라 주세요.' : `버섯 재배장을 늘렸어요! 원목 ${nx.logs}개를 쓸 수 있어요.`) && first) onPlace?.('mush');
      })}
    </div>
  );
}

/** 출하 도감: every good, how many were ever shipped; rewards by kinds. */
export function ShipDex() {
  const meta = useApp(s => s.slots[s.slot!]!.meta);
  const h = homeOf(structuredClone({ home: meta.home }) as typeof meta), n = shippedKinds(h);
  const hint = (g: GoodId) => { const m = MUTATIONS.find(x => x[2] === g); return m ? `${GOOD_NAME[m[0]]} + ${GOOD_NAME[m[1]]}의 변이` : ''; };
  return (
    <div className="col" style={{ gap: 6 }}>
      <span style={{ fontSize: 12 }}>보낸 적 있는 것 <b>{n}</b> / {GOOD_IDS.length}종 · 보상: {SHIPDEX_GIFTS.map(([k, tp]) => <span key={k} className={n >= k ? '' : 'muted'}>{k}종 {tpText(tp)}{n >= k ? ' ✓' : ''} </span>)}</span>
      <span className="muted" style={{ fontSize: 12 }}>보상은 알림함으로 와요.</span>
      <div className="home-dex">
        {GOOD_IDS.map(g => {
          const k = h.shipped?.[g] ?? 0;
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

/** 비료 (fertilizer): bought, made at the compost bin, put in with each planting. */
function FertBox() {
  const meta = useApp(s => s.slots[s.slot!]!.meta);
  const h = homeOf(structuredClone({ home: meta.home }) as typeof meta), tp = tpOf(meta);
  const need = compostNeed(meta), crops = CROP_IDS.filter(c => haveGood(h, c) >= need);
  return (
    <div className="col home-fert" style={{ gap: 4 }}>
      <span style={{ fontSize: 12 }}><b>비료</b> <span className="muted">핫바에서 비료를 골라 갈아 둔 빈 밭에 A로 뿌린 뒤 씨앗을 심으면, 거둔 작물이 은별(×1.25)·금별(×1.5)일 확률이 올라요.</span></span>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        {(Object.keys(FERTS) as FertId[]).map(f => (
          <span key={f} className="chip"><HomeIcon id={`fert_${f}`} size={18} /> {FERTS[f].name} {bagCount(h, `fert:${f}`) + (h.fert?.[f] ?? 0)}개</span>
        ))}
      </div>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        {(Object.keys(FERTS) as FertId[]).map(f => (
          <QtyGo key={f} max={canBuy(tp, FERTS[f].price)} disabled={tp < FERTS[f].price} label={n => `${FERTS[f].name} ${tpText(FERTS[f].price * n)}`} onGo={async n => {
            if (!(await askYes(`${tpText(FERTS[f].price * n)}를 내고 ${FERTS[f].name} ${n}개를 살까요?`))) return;
            let why = '';
            updateSlot(s => { why = buyFert(s.meta, f, n); });
            if (why) { sfx('error'); toast(why); } else sfx('buy');
          }} />
        ))}
      </div>
      <span className="muted" style={{ fontSize: 12 }}>퇴비통: 작물 {need}개(보통 품질부터)로 기본 비료 1개를 만들어요.{crops.length ? '' : ' 지금은 넣을 작물이 모자라요.'}</span>
      {crops.length > 0 && (
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          {crops.map(c => (
            <button key={c} className="btn small" onClick={() => {
              let why = '';
              const out = { extra: false };
              updateSlot(s => { why = compost(s.meta, c, out); });
              if (why) { sfx('error'); toast(why); } else { sfx('confirm'); toast(`${GOOD_NAME[c]} ${need}개로 기본 비료를 만들었어요.${out.extra ? ' 독 타입 포켓몬 덕에 하나 더 나왔어요!' : ''}`); }
            }}>{GOOD_NAME[c]} {need}개 넣기</button>
          ))}
        </div>
      )}
    </div>
  );
}

function PetsTab() {
  const meta = useApp(s => s.slots[s.slot!]!.meta);
  const h = homeOf(structuredClone({ home: meta.home }) as typeof meta);
  const mons = (meta.storage?.mons ?? []).filter(m => !m.trialDay);
  const home = h.pets.filter(u => mons.some(m => m.uid === u)); // a Pokemon sent to the ranch no longer counts
  const toggle = (uid: string) => {
    const cur = home.includes(uid) ? home.filter(u => u !== uid) : [...home, uid];
    if (cur.length > MAX_PETS) { sfx('error'); toast(`농장에는 ${MAX_PETS}마리까지 데려올 수 있어요.`); return; }
    updateSlot(s => { setPets(s.meta, cur); });
    sfx('select');
  };
  return (
    <div className="col" style={{ gap: 6 }}>
      <span className="muted" style={{ fontSize: 12 }}>박스 포켓몬을 {MAX_PETS}마리까지 농장에 풀어 둘 수 있어요({home.length}/{MAX_PETS}). 박스에도 그대로 있어서 배틀에 계속 쓸 수 있어요. 하루 한 번 말을 걸면 친밀도가 오르고, 몇몇은 목장 생산물을 가져와요: 세꿀버리·비퀸(꿀), 밀탱크(우유), 핑복·럭키·해피너스(럭키알), 메리프·우르·배우르·소미안·엘풍(양털), 물건줍기(물건). 친밀도가 높으면 두 개씩 가져오기도 해요. 우유·알은 가공기에서 치즈·마요·버터로 만들 수 있어요.</span>
      {!mons.length && <span className="muted">박스에 포켓몬이 없어요. 스카우트로 데려오세요.</span>}
      <div className="home-pets">
        {mons.map(m => (
          <button key={m.uid} type="button" className={'home-pet' + (home.includes(m.uid) ? ' on' : '')} onClick={() => toggle(m.uid)} title={koSpecies(m.species)}>
            <Sprite species={m.species} size={40} shiny={m.shiny} />
            <span>{m.nickname || koSpecies(m.species)}</span>
          </button>
        ))}
      </div>
      <PetLife />
      <JobBoard />
      <PondPicker meta={meta} />
    </div>
  );
}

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

const RULES: [VisitRule, string, string][] = [
  ['look', '구경만', '친구는 둘러보기만 할 수 있어요.'],
  ['water', '물 주기 허락', '친구가 목마른 밭에 물을 줄 수 있어요.'],
  ['harvest', '물 주기 · 수확 허락', '친구가 다 자란 작물을 거둬 내 바구니에 넣어 줄 수 있어요.'],
];
function VisitTab({ online }: { online: boolean }) {
  const meta = useApp(s => s.slots[s.slot!]!.meta);
  const rule = homeOf(structuredClone({ home: meta.home }) as typeof meta).visit;
  const [book, setBook] = useState(bookNow());
  useEffect(() => { if (online) void pullHelp(); return onBook(() => setBook(bookNow())); }, [online]);
  return (
    <div className="col" style={{ gap: 8 }}>
      <b>친구 방문 설정</b>
      {RULES.map(([k, l, d]) => (
        <label key={k} className="row" style={{ gap: 8, cursor: 'pointer' }}>
          <input type="radio" name="visit" checked={rule === k} onChange={() => { updateSlot(s => { homeOf(s.meta).visit = k; }); sfx('select'); }} />
          <span><b>{l}</b> <span className="muted" style={{ fontSize: 12 }}>{d}</span></span>
        </label>
      ))}
      <span className="muted" style={{ fontSize: 12 }}>친구 집에는 광장이나 농장의 아머까오 택시에서 「친구 집」으로 갈 수 있어요(온라인, 서로 친구일 때).</span>
      <b>방명록</b>
      {!online && <span className="muted">온라인일 때 볼 수 있어요.</span>}
      {online && !book.length && <span className="muted">아직 방명록이 비어 있어요.</span>}
      {book.map((b, i) => (
        <div key={i} className="row" style={{ gap: 8, fontSize: 13 }}>
          <b style={{ flex: 'none' }}>{b.from}</b>
          <span className="grow">{b.text}</span>
          <span className="muted" style={{ fontSize: 11, flex: 'none' }}>{new Date(b.at).toLocaleDateString('ko-KR')}</span>
        </div>
      ))}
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
