// 마이 하우스 window (X menu 「마이 하우스」, the farm's gardener / 펠리퍼 / mailbox): the house, the field and its tools, seeds,
// shipping, furniture, the house Pokemon and visits. Rules in game/home.ts.
import { useEffect, useState } from 'react';
import { Modal } from './bits';
import { Kbd } from './Kbd';
import { Sprite } from './Sprite';
import { currentSlot, toast, useApp } from '../store';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { koSpecies } from '../../game/dex';
import { tpOf, tpText, carryTotal } from '../../game/tp';
import {
  CANS, CROPS, CROP_IDS, DECOR, DECOR_IDS, FIELD_W, GOOD_IDS, GOOD_NAME, HOUSE_LEVELS, MAX_PETS, MAX_SPRINKLERS, PLOT_PRICES, PRICE,
  SHIP_CAP, SPRINKLER_PRICE, START_PLOTS, buyDecor, buyPlots, buySeeds, decorFree, farmLevel, goodIcon, homeOf, moveSprinkler,
  nextLevelXp, placeSprinkler, setPets, ship, shipLeft, upgradeCan, upgradeHouse, timeText, type GoodId, type VisitRule,
} from '../../game/home';
import { bookNow, onBook, pullHelp } from '../home/homeNet';
import { housePost } from '../../game/feed';
import { iga } from '../../game/battle/josa';
import { postFeed } from '../feed';
import type { HomeTab } from '../home/useHome';

const TABS: [HomeTab, string][] = [['house', '집'], ['field', '밭 · 도구'], ['seeds', '씨앗'], ['ship', '택배'], ['decor', '꾸미기'], ['pets', '포켓몬'], ['visit', '방문']];
const BASE = import.meta.env.BASE_URL;

function DecorPic({ id }: { id: string }) {
  const big = DECOR[id]?.big, s = big ? 32 : 16, k = big ? 1.25 : 2;
  return <span style={{ width: s * k, height: s * k, flex: 'none', backgroundImage: `url(${BASE}town/chars/${id}.png)`, backgroundPosition: '0 0', backgroundSize: `${s * 9 * k}px ${s * k}px`, imageRendering: 'pixelated', display: 'inline-block' }} />;
}
const GoodPic = ({ g }: { g: GoodId }) => <img src={goodIcon(g)} alt="" width={28} height={28} style={{ imageRendering: 'pixelated', flex: 'none' }} />;

export function HomeMenu({ tab: start, onClose, placeAhead, online }: { tab: HomeTab; onClose: () => void; placeAhead: (id: string) => Promise<string>; online: boolean }) {
  const slot = useApp(s => (s.slot !== null ? s.slots[s.slot]! : null))!;
  const meta = slot.meta;
  const h = homeOf(structuredClone({ home: meta.home }) as typeof meta);
  const [tab, setTab] = useState<HomeTab>(start);
  const tp = tpOf(meta);
  const lv = farmLevel(h.xp), nx = nextLevelXp(h.xp);
  const buy = (f: (m: typeof meta) => { ok: boolean; why?: string }, done: string): boolean => {
    let r: { ok: boolean; why?: string } = { ok: false };
    updateSlot(s => { r = f(s.meta); });
    if (r.ok) { sfx('buy'); toast(done); } else { sfx('error'); toast(r.why ?? '할 수 없어요.'); }
    return r.ok;
  };
  return (
    <Modal title="마이 하우스" onClose={onClose} className="home-menu">
      <div className="col" style={{ gap: 10 }}>
        <div className="row" style={{ gap: 10, flexWrap: 'wrap', fontSize: 13 }}>
          <b>{HOUSE_LEVELS[h.level]!.name}</b>
          <span className="muted">재배 레벨 {lv}{nx !== null ? ` (경험 ${h.xp} / ${nx})` : ' (최고)'}</span>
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
                  <button className="btn small primary" disabled={tp < l.price} onClick={() => {
                    if (!confirm(`${tpText(l.price)}를 내고 집을 「${l.name}」(으)로 늘릴까요?`)) return;
                    if (buy(upgradeHouse, `집이 「${l.name}」${iga(l.name).slice(l.name.length)} 됐어요!`)) postFeed([housePost(i, l.name)]);
                  }}>{tpText(l.price)}</button>
                )}
              </div>
            ))}
            <span className="muted" style={{ fontSize: 12 }}>집은 농장 왼쪽 위의 문으로 들어가요. 밤에는 집 포켓몬들이 집 안에서 쉬어요.</span>
          </div>
        )}
        {tab === 'field' && <FieldTab buy={buy} />}
        {tab === 'seeds' && (
          <div className="col" style={{ gap: 6 }}>
            <span className="muted" style={{ fontSize: 12 }}>물을 주면 그 단계가 끝날 때까지 자라요. 세 번 물을 주면 다 자라요. (♻ = 거둔 뒤에도 다시 열려요)</span>
            {CROP_IDS.map(c => {
              const d = CROPS[c], locked = lv < d.level;
              return (
                <div key={c} className="row" style={{ gap: 8, opacity: locked ? 0.5 : 1 }}>
                  <GoodPic g={c} />
                  <div className="col grow" style={{ gap: 0, minWidth: 0 }}>
                    <span><b>{d.name}</b> <span className="muted" style={{ fontSize: 12 }}>가진 씨앗 {h.seeds[c] ?? 0}</span></span>
                    <span className="muted" style={{ fontSize: 11 }}>
                      {timeText(d.hours * 3600_000)} · {d.yield[0] === d.yield[1] ? d.yield[0] : `${d.yield[0]}~${d.yield[1]}`}개 · 개당 {tpText(PRICE[c])}{d.regrow ? ` · ♻ ${timeText(d.regrow * 3600_000)}마다` : ''}
                    </span>
                  </div>
                  {locked ? <span className="muted" style={{ fontSize: 12 }}>레벨 {d.level}</span> : [1, 6].map(n => (
                    <button key={n} className="btn small" disabled={tp < d.seed * n} onClick={() => {
                      let why = '';
                      updateSlot(s => { why = buySeeds(s.meta, c, n); });
                      if (why) { sfx('error'); toast(why); } else sfx('buy');
                    }}>{n}개 {tpText(d.seed * n)}</button>
                  ))}
                </div>
              );
            })}
          </div>
        )}
        {tab === 'ship' && <ShipTab />}
        {tab === 'decor' && (
          <div className="col" style={{ gap: 6 }}>
            <span className="muted" style={{ fontSize: 12 }}>「앞에 놓기」는 지금 바라보는 칸에 놓아요(집 안이나 농장에서). 놓은 가구는 말을 걸어 치울 수 있어요.</span>
            <div className="home-decor">
              {DECOR_IDS.map(id => {
                const d = DECOR[id]!, own = h.decor[id] ?? 0, free = decorFree(h, id);
                return (
                  <div key={id} className="row" style={{ gap: 6 }}>
                    <DecorPic id={id} />
                    <div className="col grow" style={{ gap: 0, minWidth: 0 }}>
                      <span style={{ fontSize: 13 }}>{d.name}</span>
                      <span className="muted" style={{ fontSize: 11 }}>{own ? `가짐 ${own} · 남음 ${free}` : tpText(d.price)}</span>
                    </div>
                    {free > 0
                      ? <button className="btn small primary" onClick={() => void placeAhead(id).then(why => { if (why) { sfx('error'); toast(why); } else { sfx('confirm'); onClose(); } })}>앞에 놓기</button>
                      : <button className="btn small" disabled={tp < d.price} onClick={() => buy(m => buyDecor(m, id), `${d.name}을(를) 샀어요.`)}>사기</button>}
                  </div>
                );
              })}
            </div>
          </div>
        )}
        {tab === 'pets' && <PetsTab />}
        {tab === 'visit' && <VisitTab online={online} />}
      </div>
    </Modal>
  );
}

type BuyFn = (f: (m: import('../../game/types').Meta) => { ok: boolean; why?: string }, done: string) => void;

function FieldTab({ buy }: { buy: BuyFn }) {
  const meta = useApp(s => s.slots[s.slot!]!.meta);
  const h = homeOf(structuredClone({ home: meta.home }) as typeof meta);
  const tp = tpOf(meta);
  const rows = (h.plots - START_PLOTS) / FIELD_W, plotPrice = PLOT_PRICES[rows];
  const next = CANS[h.can + 1];
  const [pick, setPick] = useState<number | null>(null); // a sprinkler being moved
  const tapPlot = (i: number) => {
    if (i >= h.plots) return;
    if (h.sprinklers.includes(i)) { setPick(pick === i ? null : i); return; }
    if (pick !== null) {
      let ok = false;
      updateSlot(s => { ok = moveSprinkler(s.meta, pick, i); });
      if (ok) { sfx('confirm'); setPick(null); } else { sfx('error'); toast('빈 밭으로만 옮길 수 있어요.'); }
      return;
    }
    const c = h.field[i]?.c;
    if (c) {
      if (!confirm(`${CROPS[c].name}을(를) 뽑아 버릴까요? 씨앗은 돌아오지 않아요.`)) return;
      updateSlot(s => { homeOf(s.meta).field[i] = {}; });
      sfx('select');
      return;
    }
    if (!confirm(`이 칸에 연꽃몬 스프링클러를 놓을까요? (${tpText(SPRINKLER_PRICE)})`)) return;
    buy(m => placeSprinkler(m, i), '스프링클러를 놓았어요. 둘레 8칸이 늘 젖어 있어요.');
  };
  return (
    <div className="col" style={{ gap: 10 }}>
      <div className="row" style={{ gap: 8 }}>
        <div className="col grow" style={{ gap: 0 }}>
          <b>밭 넓히기</b>
          <span className="muted" style={{ fontSize: 12 }}>지금 {h.plots}칸 · 한 줄(6칸)씩 늘어나요</span>
        </div>
        {plotPrice !== undefined
          ? <button className="btn small primary" disabled={tp < plotPrice} onClick={() => buy(buyPlots, '밭이 한 줄 넓어졌어요!')}>{tpText(plotPrice)}</button>
          : <span className="muted">최대</span>}
      </div>
      <div className="row" style={{ gap: 8 }}>
        <div className="col grow" style={{ gap: 0 }}>
          <b>{CANS[h.can]!.name}</b>
          <span className="muted" style={{ fontSize: 12 }}>바라보는 방향으로 {CANS[h.can]!.reach}칸에 물 주기 · 심기 · 수확{next ? ` → ${next.name}: ${next.reach}칸` : ''}</span>
        </div>
        {next ? <button className="btn small primary" disabled={tp < next.price} onClick={() => buy(upgradeCan, `${next.name}을(를) 받았어요!`)}>{tpText(next.price)}</button> : <span className="muted">최고</span>}
      </div>
      <div className="col" style={{ gap: 4 }}>
        <b>연꽃몬 스프링클러 ({h.sprinklers.length}/{MAX_SPRINKLERS})</b>
        <span className="muted" style={{ fontSize: 12 }}>
          {pick !== null ? '옮길 빈 칸을 누르세요.' : `빈 칸을 눌러 놓아요 (${tpText(SPRINKLER_PRICE)}). 놓인 스프링클러를 누르면 다른 칸으로 옮기고, 작물이 있는 칸을 누르면 뽑을 수 있어요.`}
        </span>
        <div className="home-grid" style={{ gridTemplateColumns: `repeat(${FIELD_W}, 1fr)` }}>
          {h.field.map((p, i) => (
            <button key={i} type="button" disabled={i >= h.plots} className={'home-cell' + (h.sprinklers.includes(i) ? ' spr' : p.c ? ' crop' : '') + (pick === i ? ' on' : '')} onClick={() => tapPlot(i)}>
              {h.sprinklers.includes(i) ? <DecorPic id="lotad_doll" /> : p.c ? <img src={goodIcon(p.c)} alt="" width={20} height={20} /> : ''}
            </button>
          ))}
        </div>
      </div>
      <span className="muted" style={{ fontSize: 12 }}>물포켓몬은 한 시간에 세 칸씩 물을 주고, 풀포켓몬은 작물을 10%씩 빨리 키워요(최대 30%). 「포켓몬」 탭에서 집에 데려올 수 있어요.</span>
    </div>
  );
}

function ShipTab() {
  const meta = useApp(s => s.slots[s.slot!]!.meta);
  const h = homeOf(structuredClone({ home: meta.home }) as typeof meta);
  const have = GOOD_IDS.filter(g => (h.goods[g] ?? 0) > 0);
  const [pick, setPick] = useState<Partial<Record<GoodId, number>>>({});
  useEffect(() => setPick(Object.fromEntries(have.map(g => [g, h.goods[g]!]))), [meta.home?.goods]); // eslint-disable-line react-hooks/exhaustive-deps
  const total = have.reduce((a, g) => a + (pick[g] ?? 0) * PRICE[g], 0);
  const left = shipLeft(meta), carry = carryTotal(meta);
  const send = () => {
    let r: [number, number] = [0, 0];
    updateSlot(s => { r = ship(s.meta, pick); });
    if (!r[0] && !r[1]) return;
    sfx('buy');
    toast(`펠리퍼가 날아갔다! ${tpText(r[0])}를 받았어요.${r[1] ? ` 오늘 상한을 넘은 ${tpText(r[1])}는 내일 자동으로 들어와요.` : ''}`);
  };
  return (
    <div className="col" style={{ gap: 6 }}>
      <span className="muted" style={{ fontSize: 12 }}>오늘 바로 받을 수 있는 TP {tpText(left)} / {tpText(SHIP_CAP)} · 넘는 만큼은 다음 날 자동으로 들어와요.{carry ? ` (내일 들어올 몫 ${tpText(carry)})` : ''}</span>
      {!have.length && <span className="muted">바구니가 비어 있어요. 다 자란 작물을 거둬 오세요.</span>}
      {have.map(g => (
        <div key={g} className="row" style={{ gap: 8 }}>
          <GoodPic g={g} />
          <span className="grow">{GOOD_NAME[g]} <span className="muted" style={{ fontSize: 12 }}>개당 {tpText(PRICE[g])}</span></span>
          <button className="btn small" disabled={!(pick[g] ?? 0)} onClick={() => setPick(p => ({ ...p, [g]: (p[g] ?? 0) - 1 }))}>−</button>
          <b style={{ minWidth: 40, textAlign: 'center' }}>{pick[g] ?? 0}/{h.goods[g]}</b>
          <button className="btn small" disabled={(pick[g] ?? 0) >= h.goods[g]!} onClick={() => setPick(p => ({ ...p, [g]: (p[g] ?? 0) + 1 }))}>+</button>
        </div>
      ))}
      {have.length > 0 && (
        <div className="row" style={{ gap: 8, justifyContent: 'flex-end' }}>
          <button className="btn small" onClick={() => setPick({})}>모두 빼기</button>
          <button className="btn primary" data-numkeys disabled={!total} onClick={send}><Kbd k="1" />{tpText(total)}어치 보내기</button>
        </div>
      )}
    </div>
  );
}

function PetsTab() {
  const meta = useApp(s => s.slots[s.slot!]!.meta);
  const h = homeOf(structuredClone({ home: meta.home }) as typeof meta);
  const mons = (meta.storage?.mons ?? []).filter(m => !m.trialDay);
  const toggle = (uid: string) => {
    const cur = h.pets.includes(uid) ? h.pets.filter(u => u !== uid) : [...h.pets, uid];
    if (cur.length > MAX_PETS) { sfx('error'); toast(`집에는 ${MAX_PETS}마리까지 데려올 수 있어요.`); return; }
    updateSlot(s => { setPets(s.meta, cur); });
    sfx('select');
  };
  return (
    <div className="col" style={{ gap: 6 }}>
      <span className="muted" style={{ fontSize: 12 }}>박스 포켓몬을 {MAX_PETS}마리까지 집에 풀어 둘 수 있어요({h.pets.length}/{MAX_PETS}). 박스에도 그대로 있어서 배틀에 계속 쓸 수 있어요. 하루 한 번 말을 걸면 친밀도가 오르고, 몇몇은 선물을 가져와요(꿀·우유·물건줍기).</span>
      {!mons.length && <span className="muted">박스에 포켓몬이 없어요. 스카우트로 데려오세요.</span>}
      <div className="home-pets">
        {mons.map(m => (
          <button key={m.uid} type="button" className={'home-pet' + (h.pets.includes(m.uid) ? ' on' : '')} onClick={() => toggle(m.uid)} title={koSpecies(m.species)}>
            <Sprite species={m.species} size={40} shiny={m.shiny} />
            <span>{m.nickname || koSpecies(m.species)}</span>
          </button>
        ))}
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
