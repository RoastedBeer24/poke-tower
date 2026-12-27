// 마이 하우스's bag (Stardew Valley style, owner's call 2026-12): the hotbar along the bottom of the farm / house / greenhouse
// (keys 1-0, -, =, the mouse wheel; Q = 넓게 쓰기) and the bag + shed window (E, or the hotbar's 가방 button): drag a slot onto
// another (or click one, then the other) to swap, the shed's things go into the bag with a click, a bag slot goes to the shed.
// Rules in game/home.ts (bagOf, bagMove, toShed, fromShed).
import { useEffect, useState } from 'react';
import { Modal } from '../components/bits';
import { Kbd } from '../components/Kbd';
import { useApp, toast } from '../store';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import {
  BAG_SIZES, CANS, bagSort, bagStoreAll, bagGoods, shipBag, CROP_IDS, DECOR, DECOR_IDS, FERTS, GOOD_IDS, HOES, HOTBAR, bagMove, bagOf, basketCap, basketCount, canCap, fromShed, goodIcon,
  homeOf, itemKind, FORGED, itemName, shedCount, goodId, STARS, STAR_NAME, ship, shipWorth, toShed, waterOf, type BagSlot, type FertId, type HomeSave, type ItemId,
} from '../../game/home';
import { QtyInput } from '../components/QtyInput';
import '../../game/forge'; // fills FORGED (made pieces' names and icons)
import { TOOLS, TOOL_BASE_ICON, toolTier, type ToolId } from '../../game/forge';
import type { Meta } from '../../game/types';
import { askYes } from '../ask';

const BASE = import.meta.env.BASE_URL;
/** Hotbar keys: 1-9, 0, -, =. */
export const HOT_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '='];

export function toolIcon(meta: Meta, t: ToolId | 'sickle'): string {
  if (t === 'sickle') return `${BASE}forge/goods/sickle.png`;
  const tier = toolTier(meta, t);
  return `${BASE}forge/goods/${(tier > 0 ? TOOLS[t].tiers[tier - 1]?.icon : undefined) ?? TOOL_BASE_ICON[t]}.png`;
}
/** An item's picture (fitted into `size`). */
export function ItemPic({ id, meta, size = 32 }: { id: ItemId; meta: Meta; size?: number }) {
  const it = itemKind(id);
  if (!it) return null;
  if (it.kind === 'forge') return <img src={FORGED.icon(it.key)} alt="" width={size} height={size} draggable={false} style={{ imageRendering: 'pixelated', objectFit: 'contain', flex: 'none' }} />;
  if (it.kind === 'decor' || it.kind === 'spr') {
    const key = it.kind === 'spr' ? 'lotad_doll' : it.key, d = DECOR[key], w = d?.w ?? 16, hh = d?.h ?? 16, frames = d?.frames ?? 9, k = Math.min(2, size / Math.max(w, hh));
    return (
      <span style={{ width: size, height: size, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
        <span style={{ width: w * k, height: hh * k, backgroundImage: `url(${BASE}town/chars/${key}.png)`, backgroundPosition: '0 0', backgroundSize: `${w * frames * k}px ${hh * k}px`, imageRendering: 'pixelated', display: 'inline-block' }} />
      </span>
    );
  }
  const src = it.kind === 'tool' ? toolIcon(meta, it.key as ToolId) : it.kind === 'fert' ? goodIcon(`fert_${it.key}` as never) : goodIcon(it.key as never);
  return (
    <span style={{ position: 'relative', width: size, height: size, display: 'inline-block', flex: 'none' }}>
      <img src={src} alt="" width={size} height={size} draggable={false} style={{ imageRendering: 'pixelated' }} />
      {it.kind === 'seed' && <span className="bag-seed">🌱</span>}
      {!!it.star && <span className={'bag-star ' + (it.star === 2 ? 'gold' : 'silver')} aria-hidden="true">★</span>}
    </span>
  );
}

/** 「★금별」 before a good's name. */
export const GradeTag = ({ star }: { star: number }) => <span className={'home-star ' + (star === 2 ? 'gold' : 'silver')}>★{STAR_NAME[star]} </span>;

function SlotBox({ s, k, meta, on, onClick, onDouble, onDrop, hot }: { onDouble?: () => void; s: BagSlot | null; k: number; meta: Meta; on: boolean; onClick: () => void; onDrop: (from: number) => void; hot?: string }) {
  const h = meta.home ? homeOf(structuredClone({ home: meta.home }) as Meta) : null;
  return (
    <button type="button" data-qty-zone={on && s ? '' : undefined} className={'bag-slot' + (on ? ' on' : '') + (s ? '' : ' empty')} title={s ? `${itemName(s.id, h ?? undefined)}${s.n > 1 ? ` ×${s.n}` : ''}` : '빈 칸'}
      draggable={!!s} onDragStart={e => { e.dataTransfer.setData('text/bag', String(k)); e.dataTransfer.effectAllowed = 'move'; }}
      onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); const f = Number(e.dataTransfer.getData('text/bag')); if (Number.isInteger(f)) onDrop(f); }}
      onClick={onClick} onDoubleClick={onDouble}>
      {hot && <span className="bag-key">{hot}</span>}
      {s && <ItemPic id={s.id} meta={meta} />}
      {s && s.n > 1 && <span className="bag-n">{s.n}</span>}
    </button>
  );
}

/** The hotbar: the bag's first HOTBAR slots along the bottom of the screen. */
export function Hotbar({ sel, onSelect, wide, onWide, onOpen }: { sel: number; onSelect: (k: number) => void; wide: boolean; onWide: () => void; onOpen: () => void }) {
  const meta = useApp(s => s.slots[s.slot!]!.meta);
  const h = homeOf(structuredClone({ home: meta.home }) as Meta), bag = bagOf(h).slice(0, HOTBAR), cur = bag[sel];
  const it = cur ? itemKind(cur.id) : null, reach = it?.kind === 'tool' && it.key === 'hoe' ? HOES[h.hoe ?? 0]!.reach : CANS[h.can]!.reach;
  return (
    <div className="hotbar" onWheel={e => { e.stopPropagation(); onSelect((sel + (e.deltaY > 0 ? 1 : HOTBAR - 1)) % HOTBAR); }}>
      <div className="hotbar-label">
        {cur ? itemName(cur.id, h) : '빈 손'}
        {it?.kind === 'tool' && it.key === 'can' && <span className="muted"> · 물 {waterOf(h, meta)}/{canCap(h, meta)}</span>}
        {reach > 1 && <button type="button" className={'chip' + (wide ? ' on' : '')} onClick={onWide} title="괭이·물뿌리개를 앞으로 여러 칸 쓰기"><Kbd act="wide" />{wide ? `넓게 ${reach}칸` : '한 칸씩'}</button>}
      </div>
      <div className="hotbar-row">
        {bag.map((s, k) => <SlotBox key={k} s={s} k={k} meta={meta} on={k === sel} hot={HOT_KEYS[k]} onClick={() => onSelect(k)}
          onDrop={f => { updateSlot(x => bagMove(homeOf(x.meta), f, k)); onSelect(k); }} />)}
        <button type="button" className="bag-slot bag-open" onClick={onOpen} title="가방 · 창고"><Kbd act="bag" />가방</button>
      </div>
    </div>
  );
}

const SHED_GROUPS: [string, (h: HomeSave) => ItemId[]][] = [
  ['씨앗', () => CROP_IDS.map(c => `seed:${c}`)],
  ['비료 · 스프링클러', () => [...(Object.keys(FERTS) as FertId[]).map(f => `fert:${f}`), 'spr']],
  ['거둔 것', () => GOOD_IDS.flatMap(g => STARS.map(st => goodId(g, st)))],
  ['가구', () => DECOR_IDS.map(d => `decor:${d}`)],
  ['대장간 제작품', h => Object.keys(h.forged ?? {}).sort().map(k => `forge:${k}`)],
];
/** The bag and the shed side by side. */
export function BagWindow({ onClose, atHome = true }: { onClose: () => void; atHome?: boolean }) {
  const meta = useApp(s => s.slots[s.slot!]!.meta);
  const h = homeOf(structuredClone({ home: meta.home }) as Meta), bag = bagOf(h);
  const [pick, setPick] = useState<number | null>(null), [shed, setShed] = useState<ItemId | null>(null), [qty, setQty] = useState(1);
  useEffect(() => { if (pick !== null && !bag[pick]) setPick(null); if (shed && shedCount(h, shed) <= 0) setShed(null); });
  /** Pick a bag slot or a thing in the shed: all of it, until the number is changed (wheel over it, typed, 「최대」). */
  const choose = (k: number | null, id: ItemId | null = null) => { setPick(k); setShed(id); setQty(k !== null ? bag[k]?.n ?? 1 : id ? shedCount(h, id) : 1); };
  const click = (k: number) => {
    if (pick === null) { if (bag[k]) { choose(k); sfx('select'); } return; }
    if (pick !== k) { updateSlot(x => bagMove(homeOf(x.meta), pick, k)); sfx('select'); }
    setPick(null);
  };
  const away = () => { sfx('error'); toast('창고는 마이 하우스에서 쓸 수 있어요.'); };
  const store = (k = pick, many = qty) => {
    if (k === null) return;
    if (!atHome) return away();
    let n = 0;
    updateSlot(x => { n = toShed(homeOf(x.meta), k, many); });
    if (n) { sfx('confirm'); setQty(q => Math.max(1, Math.min(q, (bag[k]?.n ?? 1) - n))); } else { sfx('error'); toast(bag[k]?.id.startsWith('tool:') ? '도구는 가방에 넣고 다녀요.' : '창고가 가득 찼어요. 창고를 늘리거나 펠리퍼 택배로 보내세요.'); }
  };
  /** Send this many of the chosen good by 펠리퍼 택배. */
  const post = (id: ItemId, n: number) => {
    if (!atHome) return away();
    let tp = 0;
    updateSlot(x => { tp = ship(x.meta, { [id]: n })[0]; });
    if (tp) { sfx('buy'); toast(`${itemName(id, h)} ${n}개를 보내고 ${tp.toLocaleString()} TP를 받았어요.`); }
  };
  const take = (id: ItemId, many = Infinity) => {
    if (!atHome) return away();
    let n = 0;
    updateSlot(x => { n = fromShed(homeOf(x.meta), id, many); });
    if (n) sfx('select'); else { sfx('error'); toast('가방에 빈 칸이 없어요.'); }
  };
  const p = pick !== null ? bag[pick] : null;
  const sortBag = () => { updateSlot(x => bagSort(homeOf(x.meta))); setPick(null); sfx('select'); };
  const storeAll = () => {
    if (!atHome) return away();
    let n = 0;
    updateSlot(x => { n = bagStoreAll(homeOf(x.meta)); });
    setPick(null);
    if (n) { sfx('confirm'); toast(`${n.toLocaleString()}개를 창고에 넣었어요. (핫바와 도구는 그대로)`); } else { sfx('error'); toast('창고로 보낼 게 없거나 창고가 가득 찼어요.'); }
  };
  const goods = bagGoods(h), goodN = Object.values(goods).reduce((a, n) => a + (n ?? 0), 0);
  const goodTp = shipWorth(meta, goods);
  const sellAll = async () => {
    if (!atHome) return away();
    if (!goodN) return;
    if (!(await askYes(`가방의 생산물 ${goodN.toLocaleString()}개를 펠리퍼 택배로 보내 ${goodTp.toLocaleString()} TP를 받을까요? (핫바는 빼고)`))) return;
    let tp = 0;
    updateSlot(x => { tp = shipBag(x.meta); });
    setPick(null);
    if (tp) { sfx('confirm'); toast(`${tp.toLocaleString()} TP를 받았어요.`); }
  };
  return (
    <Modal title="가방 · 창고" onClose={onClose} className="wide" help="farm">
      <div className="bag-cols">
        <div className="col" style={{ gap: 6 }}>
          <b>가방 ({bag.filter(Boolean).length}/{BAG_SIZES[h.bagLv ?? 0]}칸)</b>
          <span className="muted" style={{ fontSize: 12 }}>Tab으로 열고 닫아요. 칸을 끌어다 놓거나, 한 칸을 누르고 다른 칸을 눌러 자리를 바꿔요. 고른 칸 위에서 마우스 휠을 굴리면 개수가 바뀌고, 두 번 누르면 한꺼번에 창고로 가요. 맨 윗줄이 핫바예요. 대장간에서 만든 물건도 여기 들어와요.</span>
          <div className="bag-grid">
            {bag.map((s, k) => <SlotBox key={k} s={s} k={k} meta={meta} on={k === pick} hot={k < HOTBAR ? HOT_KEYS[k] : undefined} onClick={() => click(k)} onDouble={() => { if (bag[k] && !bag[k]!.id.startsWith('tool:')) store(k, Infinity); }}
              onDrop={f => { updateSlot(x => bagMove(homeOf(x.meta), f, k)); setPick(null); }} />)}
          </div>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <button className="btn small" onClick={sortBag} title="같은 물건을 합치고 핫바 아래를 종류별로 정렬해요">정렬</button>
            <button className="btn small" onClick={storeAll} disabled={!atHome} title="핫바 아래의 도구가 아닌 물건을 모두 창고로">창고로 모두 보내기</button>
            <button className="btn small" onClick={sellAll} disabled={!atHome || !goodN} title="핫바 아래의 생산물을 모두 택배로">생산물 한 번에 팔기{goodN ? ` (${goodTp.toLocaleString()} TP)` : ''}</button>
          </div>
          <div className="row" style={{ gap: 6, minHeight: 32 }}>
            {p ? <>
              <ItemPic id={p.id} meta={meta} size={24} />
              <span className="grow">{itemName(p.id, h)}{p.n > 1 ? ` ×${p.n}` : ''}</span>
              {!p.id.startsWith('tool:') && <span className="qty-go" data-qty>
                {p.n > 1 && <QtyInput key={`${pick}:${p.id}`} value={Math.min(qty, p.n)} set={setQty} max={p.n} width={48} zone=".bag-slot[data-qty-zone]" />}
                <button className="btn small primary" disabled={!atHome} onClick={() => store()}>창고에 넣기</button>
                {p.id.startsWith('good:') && <button className="btn small" disabled={!atHome} onClick={() => post(p.id, Math.min(qty, p.n))}>택배 {shipWorth(meta, { [p.id]: Math.min(qty, p.n) }).toLocaleString()} TP</button>}
              </span>}
            </> : <span className="muted" style={{ fontSize: 12 }}>칸을 누르면 고를 수 있어요.</span>}
          </div>
        </div>
        <div className="col" style={{ gap: 6 }}>
          <b>창고 <span className="muted" style={{ fontSize: 12, fontWeight: 400 }}>거둔 것 {basketCount(h).toLocaleString()} / {basketCap(h).toLocaleString()}개</span></b>
          <span className="muted" style={{ fontSize: 12 }}>{atHome ? '누르고 개수를 정해(위에서 마우스 휠, 직접 입력, 최대) 꺼내거나 택배로 보내요. 두 번 누르면 한꺼번에 꺼내요.' : '창고는 마이 하우스에서만 넣고 꺼낼 수 있어요. 여기서는 보기만 해요.'}</span>
          {atHome && (
            <div className="row shed-bar" style={{ gap: 6 }}>{/* always there, so the list under it never jumps */}
              {!shed ? <span className="muted" style={{ fontSize: 12 }}>꺼낼 것을 누르세요.</span> : <>
              <ItemPic id={shed} meta={meta} size={24} />
              <span className="grow">{itemName(shed, h)} ×{shedCount(h, shed)}</span>
              <span className="qty-go" data-qty>
                {shedCount(h, shed) > 1 && <QtyInput key={shed} value={Math.min(qty, shedCount(h, shed))} set={setQty} max={shedCount(h, shed)} width={48} zone=".shed-item[data-qty-zone]" />}
                <button className="btn small primary" onClick={() => take(shed, qty)}>꺼내기</button>
                {shed.startsWith('good:') && <button className="btn small" onClick={() => post(shed, Math.min(qty, shedCount(h, shed)))}>택배 {shipWorth(meta, { [shed]: Math.min(qty, shedCount(h, shed)) }).toLocaleString()} TP</button>}
              </span></>}
            </div>
          )}
          {SHED_GROUPS.map(([label, ids]) => {
            const list = ids(h).filter(id => shedCount(h, id) > 0);
            if (!list.length) return null;
            return (
              <div key={label} className="col" style={{ gap: 4 }}>
                <span className="muted" style={{ fontSize: 12 }}>{label}</span>
                <div className="shed-list">
                  {list.map(id => {
                    return (
                      <button key={id} type="button" className={'shed-item' + (shed === id ? ' on' : '')} data-qty-zone={shed === id ? '' : undefined} title={itemName(id, h)}
                        onClick={e => { if (!atHome) return away(); if (e.detail >= 2) { take(id); return; } if (shed === id) return choose(null); choose(null, id); sfx('select'); }}>
                        <ItemPic id={id} meta={meta} size={24} />
                        <span className="grow">{itemName(id, h)}</span>
                        <b>{shedCount(h, id)}</b>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
          {SHED_GROUPS.every(([, ids]) => !ids(h).some(id => shedCount(h, id) > 0)) && <span className="muted">창고가 비어 있어요.</span>}
        </div>
      </div>
    </Modal>
  );
}
