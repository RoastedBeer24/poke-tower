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
  BAG_SIZES, CANS, bagSort, bagStoreAll, bagGoods, shipBag, shipPrice, CROP_IDS, DECOR, DECOR_IDS, FERTS, GOOD_IDS, HOES, HOTBAR, bagMove, bagOf, basketCap, basketCount, canCap, fromShed, goodIcon,
  homeOf, itemKind, FORGED, itemName, shedCount, starsOf, toShed, waterOf, type BagSlot, type FertId, type HomeSave, type ItemId,
} from '../../game/home';
import '../../game/forge'; // fills FORGED (made pieces' names and icons)
import { TOOLS, TOOL_BASE_ICON, toolTier, type ToolId } from '../../game/forge';
import type { Meta } from '../../game/types';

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
    </span>
  );
}

function SlotBox({ s, k, meta, on, onClick, onDrop, hot }: { s: BagSlot | null; k: number; meta: Meta; on: boolean; onClick: () => void; onDrop: (from: number) => void; hot?: string }) {
  const h = meta.home ? homeOf(structuredClone({ home: meta.home }) as Meta) : null;
  return (
    <button type="button" className={'bag-slot' + (on ? ' on' : '') + (s ? '' : ' empty')} title={s ? `${itemName(s.id, h ?? undefined)}${s.n > 1 ? ` ×${s.n}` : ''}` : '빈 칸'}
      draggable={!!s} onDragStart={e => { e.dataTransfer.setData('text/bag', String(k)); e.dataTransfer.effectAllowed = 'move'; }}
      onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); const f = Number(e.dataTransfer.getData('text/bag')); if (Number.isInteger(f)) onDrop(f); }}
      onClick={onClick}>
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
  ['거둔 것', () => GOOD_IDS.map(g => `good:${g}`)],
  ['가구', () => DECOR_IDS.map(d => `decor:${d}`)],
  ['대장간 제작품', h => Object.keys(h.forged ?? {}).sort().map(k => `forge:${k}`)],
];
/** The bag and the shed side by side. */
export function BagWindow({ onClose, atHome = true }: { onClose: () => void; atHome?: boolean }) {
  const meta = useApp(s => s.slots[s.slot!]!.meta);
  const h = homeOf(structuredClone({ home: meta.home }) as Meta), bag = bagOf(h);
  const [pick, setPick] = useState<number | null>(null);
  useEffect(() => { if (pick !== null && !bag[pick]) setPick(null); }, [pick, bag]);
  const click = (k: number) => {
    if (pick === null) { if (bag[k]) setPick(k); return; }
    if (pick !== k) { updateSlot(x => bagMove(homeOf(x.meta), pick, k)); sfx('select'); }
    setPick(null);
  };
  const away = () => { sfx('error'); toast('창고는 마이 하우스에서 쓸 수 있어요.'); };
  const store = () => {
    if (pick === null) return;
    if (!atHome) return away();
    let n = 0;
    updateSlot(x => { n = toShed(homeOf(x.meta), pick); });
    if (n) { sfx('confirm'); setPick(null); } else { sfx('error'); toast(bag[pick]?.id.startsWith('tool:') ? '도구는 가방에 넣고 다녀요.' : '창고가 가득 찼어요. 창고를 늘리거나 펠리퍼 택배로 보내세요.'); }
  };
  const take = (id: ItemId) => {
    if (!atHome) return away();
    let n = 0;
    updateSlot(x => { n = fromShed(homeOf(x.meta), id); });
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
  const goodTp = (Object.entries(goods) as [string, number][]).reduce((a, [g, n]) => a + Math.round(shipPrice(meta, g as never) * n), 0);
  const sellAll = () => {
    if (!atHome) return away();
    if (!goodN) return;
    if (!confirm(`가방의 생산물 ${goodN.toLocaleString()}개를 펠리퍼 택배로 보내 ${goodTp.toLocaleString()} TP를 받을까요? (핫바는 빼고)`)) return;
    let tp = 0;
    updateSlot(x => { tp = shipBag(x.meta); });
    setPick(null);
    if (tp) { sfx('confirm'); toast(`${tp.toLocaleString()} TP를 받았어요.`); }
  };
  return (
    <Modal title="가방 · 창고" onClose={onClose} className="wide" help="farm">
      <div className="bag-layout">
        <div className="col" style={{ gap: 6 }}>
          <b>가방 ({bag.filter(Boolean).length}/{BAG_SIZES[h.bagLv ?? 0]}칸)</b>
          <span className="muted" style={{ fontSize: 12 }}>Tab으로 열고 닫아요. 칸을 끌어다 놓거나, 한 칸을 누르고 다른 칸을 눌러 자리를 바꿔요. 맨 윗줄이 핫바예요. 대장간에서 만든 물건도 여기 들어와요.</span>
          <div className="bag-grid">
            {bag.map((s, k) => <SlotBox key={k} s={s} k={k} meta={meta} on={k === pick} hot={k < HOTBAR ? HOT_KEYS[k] : undefined} onClick={() => click(k)}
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
              {!p.id.startsWith('tool:') && <button className="btn small" onClick={store}>창고에 넣기</button>}
            </> : <span className="muted" style={{ fontSize: 12 }}>칸을 누르면 고를 수 있어요.</span>}
          </div>
        </div>
        <div className="col" style={{ gap: 6 }}>
          <b>창고 <span className="muted" style={{ fontSize: 12, fontWeight: 400 }}>거둔 것 {basketCount(h).toLocaleString()} / {basketCap(h).toLocaleString()}개</span></b>
          <span className="muted" style={{ fontSize: 12 }}>{atHome ? '누르면 가방으로 꺼내요. 별이 붙은 작물은 창고에 두고 택배·가공에 바로 써요.' : '창고는 마이 하우스에서만 넣고 꺼낼 수 있어요. 여기서는 보기만 해요.'}</span>
          {SHED_GROUPS.map(([label, ids]) => {
            const list = ids(h).filter(id => shedCount(h, id) > 0);
            if (!list.length) return null;
            return (
              <div key={label} className="col" style={{ gap: 4 }}>
                <span className="muted" style={{ fontSize: 12 }}>{label}</span>
                <div className="shed-list">
                  {list.map(id => {
                    const st = id.startsWith('good:') ? starsOf(h, id.slice(5) as never) : [0, 0];
                    return (
                      <button key={id} type="button" className="shed-item" onClick={() => take(id)} title={`${itemName(id, h)} 꺼내기`}>
                        <ItemPic id={id} meta={meta} size={24} />
                        <span className="grow">{itemName(id, h)}</span>
                        <b>{shedCount(h, id)}</b>
                        {(st[0] || st[1]) ? <span className="muted" style={{ fontSize: 11 }}>(★{st[0] + st[1]})</span> : null}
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
