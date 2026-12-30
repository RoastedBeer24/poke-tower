import { QtyGo, canBuy } from '../components/QtyInput';
import { eul, eun, ro } from '../../game/battle/josa';
import { diaryLines } from '../../game/growth';
import { shopFind } from '../handoff';
import { BALLS, ballDef, ballIcon, type BallDef } from '../../game/balls';
import { Kbd } from '../components/Kbd';
import { PadNav, touchPad } from './TownUI';
import { MonExtras } from '../components/MonExtras';
import { signTrial, signPrice, candidates, ticketExtra } from '../../game/scout';
import { ticketsOf } from '../../game/tickets';
import { useEffect, lazy, Suspense, useMemo, useState } from 'react';
import { useApp, go, toast } from '../store';
import { updateSlot } from '../save';
import { WALLS as WALL_DEFS, hasWall, buyWall } from '../../game/boxWalls';
import { tpText } from '../../game/tp';
import { MARKS as WMARKS, titledName } from '../../game/marks';
import type { Meta, Mon, StatId } from '../../game/types';
import { STAT_IDS } from '../../game/types';
import { koSpecies, koMove, koAbility, koNature, koType, species, Dex, NATURES, TYPES, moveTip, moveType, abilityTip } from '../../game/dex';
import { calcStats } from '../../game/mon';
import { speedMarks } from '../../game/storage';
import { itemName, itemDesc } from '../../game/items';
import {
  boxesOf, newBox, inBoxCount, moveToBox, BOX_SIZE, MAX_BOXES, storageOf, partyCount, boxCount, capOf, boxFull, expandPrice, expandLeft, expand, toRanch, fromRanch, STORAGE_STEP, learnableMoves, moveBpPrice, knows, buyMove, setMove, forgetMove, BP_ITEMS, itemBpPrice, buyItem, equip,
  NATURE_BP, TERA_BP, EXP_CANDIES, useExpCandy, canBuyMove, spBudget, spUsed, spOf, spPrice, buySp, setSp, applySpPreset, SP_PRESETS, SP_TOTAL, SP_MAX, SP_TP, evolveOptions, evolveStored, abilityOptions, changeNature, changeAbility, changeTera, changeBall, STORAGE_MAX, type MoveSource,
  boxFilterOn, boxFilterMatch, markMany, sortBox, caughtKeys, type BoxFilter, type BoxOrder,
  viewOrder, VIEW_SORTS, VIEW_DESC, searchWords, boxSearchMatch, type ViewSort,
} from '../../game/storage';
import { Sprite } from '../components/Sprite';
import { TypeBadge, ItemIcon, Modal } from '../components/bits';
import { scoutPost } from '../../game/feed';
import { postFeed } from '../feed';
import { sfx } from '../audio';
import { planText } from '../../game/coach';
import { askYes, askLine } from '../ask';
const RefreshWindow = lazy(() => import('../components/Refresh').then(m => ({ default: m.RefreshWindow })));
const SealEditor = lazy(() => import('../components/SealEditor').then(m => ({ default: m.SealEditor })));
const RecommendWindow = lazy(() => import('../components/Coach').then(m => ({ default: m.RecommendWindow })));
const GrowthCoach = lazy(() => import('../components/Coach').then(m => ({ default: m.GrowthCoach })));

/** Emerald's box wallpapers (tools/town/wallpapers.py; game/boxWalls.ts: the 16 ordinary ones free, the 「Friends」 ones bought). */
const WALL_URL = (w: string) => `${import.meta.env.BASE_URL}box/${w}.png`;
export const MARKS = ['●', '▲', '■', '♥'];

const STAT_KO: Record<StatId, string> = { hp: 'HP', atk: '공격', def: '방어', spa: '특수공격', spd: '특수방어', spe: '스피드' };
const SOURCE_KO: Record<MoveSource, string> = { level: '레벨업', tm: '기술머신', egg: '알기술' };

// The save slot object changes on every update, so select it (not meta) to re-render.
const useMeta = () => useApp(s => (s.slot !== null ? s.slots[s.slot] : null))?.meta ?? null;
const act = (fn: (meta: Meta) => boolean | void, ok?: string): boolean => {
  let done: boolean | void = false;
  updateSlot(s => { done = fn(s.meta); });
  if (done === false) { sfx('error'); return false; }
  sfx('confirm');
  if (ok) toast(ok);
  return true;
};

const SORT_KEY = 'pt-box-sort', DIR_KEY = 'pt-box-desc';
/** 정렬: the one-shot sorts that rewrite a box's order in the save (`sortBox`). */
const ORDERS: [BoxOrder, string, string][] = [['dex', '도감 번호', '도감 번호 순으로'], ['level', '레벨', '레벨이 높은 순으로'], ['caught', '잡은 순서', '잡은 순서대로'], ['name', '이름', '이름 순으로']];

export function StorageScreen() {
  const meta = useMeta();
  const [sel, setSel] = useState<string | null>(null);
  // How the box is shown ('box' = the saved order, which 정렬 rewrites). 'old' was the saved order's old name.
  // The view sort and its direction are remembered on this device.
  const [sort, setSortRaw] = useState<ViewSort>(() => { try { const v = localStorage.getItem(SORT_KEY); return v === 'old' ? 'box' : VIEW_SORTS.some(([k]) => k === v) ? v as ViewSort : 'new'; } catch { return 'new'; } });
  const [desc, setDescRaw] = useState<boolean>(() => { try { const v = localStorage.getItem(DIR_KEY); return v === '1' ? true : v === '0' ? false : VIEW_DESC[sort]; } catch { return VIEW_DESC[sort]; } });
  const setDesc = (v: boolean) => { setDescRaw(v); try { localStorage.setItem(DIR_KEY, v ? '1' : '0'); } catch { /* private mode */ } };
  // Picking a sort starts in its usual direction (high level / newest first...); picking it again flips it.
  const setSort = (v: ViewSort) => {
    if (v === sort) { setDesc(!desc); return; }
    setSortRaw(v); setDesc(VIEW_DESC[v]);
    try { localStorage.setItem(SORT_KEY, v); } catch { /* private mode */ }
  };
  const [q, setQ] = useState('');
  const [bulk, setBulk] = useState<string[] | null>(null); // 여러 마리 선택: picked uids
  const [box, setBox] = useState(-1); // -1 = every box
  const [markF, setMarkF] = useState(0); // only those with these marks
  const [typeF, setTypeF] = useState('');
  const [shinyF, setShinyF] = useState(false);
  const [trainF, setTrainF] = useState(false);
  const [trialF, setTrialF] = useState(false);
  const [wmarkF, setWmarkF] = useState(false);
  const [lvMin, setLvMin] = useState(1);
  const [lvMax, setLvMax] = useState(100);
  const [filterOpen, setFilterOpen] = useState(false);
  const [sortPick, setSortPick] = useState(false);
  const [wallPick, setWallPick] = useState(false);
  const [ranchOpen, setRanchOpen] = useState(false);
  const [recOpen, setRecOpen] = useState(false); // 추천 파티 (ui/components/Coach.tsx)
  if (!meta) return null;
  const boxes = boxesOf(meta);
  const editBoxes = (fn: (b: { name: string; wall: string }[]) => void) => updateSlot(s => { const st = storageOf(s.meta); st.boxes = boxesOf(s.meta).map(b => ({ ...b })); fn(st.boxes); });
  /** Into another box, as many as it has room for (one box = BOX_SIZE). */
  const moveTo = (uids: string[], to: number) => {
    let n = 0;
    updateSlot(s => { n = moveToBox(s.meta, uids, to); });
    if (n) { sfx('confirm'); toast(`${n}마리를 ${boxes[to]!.name}에 옮겼다.${n < uids.length ? ' (나머지는 자리가 없거나 이미 그 박스에 있어요)' : ''}`); } else { sfx('error'); toast(`${boxes[to]!.name}에 빈자리가 없어요.`); }
  };
  const st = storageOf(meta);
  const mon = st.mons.find(m => m.uid === sel) ?? null;
  // The view sorts only change what is shown; 정렬 (below) rewrites the box's order.
  const caught = caughtKeys(st.mons);
  // The adventure party (the first six) is shown apart above the box and isn't in it.
  const nParty = partyCount(st);
  const order = st.mons.map((m, i) => ({ m, i })).filter(({ i }) => i >= nParty);
  // Space-separated words must all match: name (Korean or English), type, ability, move, item, nature, or 이로치 / 즐겨찾기.
  const words = searchWords(q);
  const filter: BoxFilter = { type: typeF || undefined, marks: markF, shiny: shinyF, minLv: lvMin, maxLv: lvMax, train: trainF, trial: trialF, wmark: wmarkF };
  const filterCount = (typeF ? 1 : 0) + (markF ? 1 : 0) + (shinyF ? 1 : 0) + (trainF ? 1 : 0) + (trialF ? 1 : 0) + (wmarkF ? 1 : 0) + (lvMin > 1 || lvMax < 100 ? 1 : 0);
  // While searching or filtering, matches come from every box (each card says which box).
  const filtering = words.length > 0 || boxFilterOn(filter);
  const clearFilters = () => { setQ(''); setTypeF(''); setMarkF(0); setShinyF(false); setTrainF(false); setTrialF(false); setLvMin(1); setLvMax(100); };
  const shown = viewOrder(order.filter(({ m }) => filtering ? boxFilterMatch(m, filter) : box < 0 || (m.box ?? 0) === box)
    .filter(({ m }) => boxSearchMatch(m, words, MARKS)), sort, desc, caught).map(x => x.m);
  const inBox = !filtering && box >= 0 && !!boxes[box];
  const picked = (bulk ?? []).filter(u => st.mons.some(m => m.uid === u));
  const pickedMons = st.mons.filter(m => picked.includes(m.uid));
  const allShownPicked = shown.length > 0 && shown.every(m => picked.includes(m.uid));
  // 목장 (Pokemon Champions' 돌려보내기): out of the box, kept as they are, back whenever there is room. Trials can't go.
  const ranchMany = () => {
    const out = picked.filter(u => st.mons.find(m => m.uid === u)?.trialDay === undefined);
    if (!out.length) return;
    act(m => { for (const u of out) toRanch(m, u); }, `${out.length}마리를 목장으로 보냈다.${out.length < picked.length ? ' (체험 중인 포켓몬은 빼고)' : ''}`);
    setBulk(null);
    setSel(null);
  };

  const markPicked = (i: number) => {
    const on = !pickedMons.every(m => (m.marks ?? 0) & (1 << i));
    updateSlot(s => markMany(storageOf(s.meta).mons, picked, i, on));
    sfx('confirm');
    toast(`${picked.length}마리에 ${MARKS[i]} 표시를 ${on ? '붙였다' : '뗐다'}.`);
  };
  const sortNow = (by: BoxOrder, how: string) => {
    updateSlot(s => { const t = storageOf(s.meta); t.mons = sortBox(t.mons, box < 0 ? null : box, by); });
    setSort('box');
    setSortPick(false);
    sfx('confirm');
    toast(`${box < 0 ? '모든 박스를' : eul(boxes[box].name)} ${how} 정렬했다.`);
  };
  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="spread">
        <h1>포켓몬 박스 · 트레이닝</h1>
        <div className="row">
          <span className="chip">{(meta.tp).toLocaleString()} TP</span>
          <span className="chip">{boxCount(st)} / {capOf(st)}</span>
          <button className="btn" onClick={() => setRecOpen(true)}>⭐ 추천 파티</button>
          <button className="btn" onClick={() => setRanchOpen(true)}>목장 {st.ranch?.length ?? 0}</button>
          <button className="btn" onClick={() => go('bpshop')}>TP 상점</button>
          <button className="btn" onClick={() => go('lobby')}><Kbd k="Esc" />돌아가기</button>
        </div>
      </div>
      <p className="muted" style={{ fontSize: 12 }}>스카우트로 데려온 포켓몬이 모여요. 박스의 포켓몬은 TP로 기술, 도구, 성격, 특성을 바꿀 수 있고, 스탯 포인트(모두 66, 한 능력치에 32까지)는 TP로 사서 자유롭게 나눌 수 있어요.</p>
      {nParty > 0 && (
        <div className="box col box-party" style={{ gap: 4 }}>
          <span style={{ fontSize: 12 }}><b>모험 파티</b> <span className="muted">· 함께 다니는 {nParty}마리 (박스 칸을 차지하지 않아요. 순서는 X 메뉴의 모험 파티에서)</span></span>
          <div className="row" style={{ gap: 4, flexWrap: 'nowrap', overflowX: 'auto' }}>
            {st.mons.slice(0, nParty).map(m => (
              <button key={m.uid} className={'card box-party-mon' + (m.uid === sel ? ' sel' : '')} onClick={() => { sfx('select'); setSel(m.uid); }} style={{ color: 'var(--ink)' }} title={m.nickname ?? koSpecies(m.species)}>
                <Sprite species={m.species} size={40} shiny={m.shiny} />
                <span className="num" style={{ fontSize: 10 }}>Lv.{m.level}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="row box-tools" style={{ gap: 6 }}>
        <input id="box-search" type="text" placeholder="이름·타입·특성·기술·도구" title="띄어쓰기로 여러 조건 (예: 불꽃 화염방사). 영어 이름도 돼요." value={q} onChange={e => setQ(e.target.value)} />
        <button className={'btn small' + (filterOpen || filterCount ? ' primary' : '')} aria-expanded={filterOpen} onClick={() => setFilterOpen(!filterOpen)}>필터{filterCount ? ` ${filterCount}` : ''}</button>
        {!bulk && <button className="btn small" onClick={() => { setBulk([]); setSel(null); setSortPick(false); }}>여러 마리 선택</button>}
        {!bulk && !filtering && <button className={'btn small' + (sortPick ? ' primary' : '')} aria-expanded={sortPick} onClick={() => setSortPick(!sortPick)}>정렬</button>}
      </div>
      {filterOpen && (
        <div className="col box-filter" style={{ gap: 6 }}>
          <div className="row box-type-chips" style={{ gap: 4 }}>
            {TYPES.map(t => <button key={t} className={`type t-${t} box-type-chip` + (typeF === t ? ' on' : '')} aria-pressed={typeF === t} onClick={() => setTypeF(typeF === t ? '' : t)}>{koType(t)}</button>)}
          </div>
          <div className="row" style={{ gap: 6 }}>
            <div className="row box-marks" style={{ gap: 2 }} title="이 표시가 모두 있는 포켓몬">
              {MARKS.map((k, i) => <button key={k} className={'btn small' + (markF & (1 << i) ? ' primary' : '')} aria-pressed={!!(markF & (1 << i))} onClick={() => setMarkF(markF ^ (1 << i))}>{k}</button>)}
            </div>
            <button className={'btn small' + (shinyF ? ' primary' : '')} aria-pressed={shinyF} onClick={() => setShinyF(!shinyF)}>✦ 이로치만</button>
            <button className={'btn small' + (trainF ? ' primary' : '')} aria-pressed={trainF} title="스탯 포인트를 덜 샀거나 덜 나눈 포켓몬" onClick={() => setTrainF(!trainF)}>육성 덜 됨</button>
            <button className={'btn small' + (trialF ? ' primary' : '')} aria-pressed={trialF} onClick={() => setTrialF(!trialF)}>체험 중</button>
            <button className={'btn small' + (wmarkF ? ' primary' : '')} aria-pressed={wmarkF} title="야생에서 잡을 때 증표가 붙은 포켓몬" onClick={() => setWmarkF(!wmarkF)}>🎖 증표</button>
            <label className="row" style={{ gap: 4, fontSize: 12, flexWrap: 'nowrap' }}>Lv.
              <input id="box-lv-min" type="number" inputMode="numeric" min={1} max={100} value={lvMin} onChange={e => setLvMin(Math.max(1, Math.min(100, Math.round(+e.target.value) || 1)))} style={{ width: 56 }} />
              ~
              <input id="box-lv-max" type="number" inputMode="numeric" min={1} max={100} value={lvMax} onChange={e => setLvMax(Math.max(1, Math.min(100, Math.round(+e.target.value) || 100)))} style={{ width: 56 }} />
            </label>
          </div>
        </div>
      )}
      {filtering && (
        <div className="spread">
          <span className="muted" style={{ fontSize: 12 }}>모든 박스에서 찾은 포켓몬 {shown.length}마리</span>
          <button className="btn small" onClick={clearFilters}>검색·필터 지우기</button>
        </div>
      )}
      <div className="row" style={{ gap: 6 }}>
        <span className="muted" style={{ fontSize: 12 }}>보기</span>
        <div className="tabs">
          {VIEW_SORTS.map(([k, l]) => <button key={k} className={'tab' + (sort === k ? ' on' : '')} aria-pressed={sort === k} onClick={() => setSort(k)}>{l}{sort === k ? (desc ? ' ▼' : ' ▲') : ''}</button>)}
        </div>
        <button id="box-sort-dir" className="btn small" title="정렬 방향 바꾸기" onClick={() => setDesc(!desc)}>{desc ? '내림차순 ▼' : '오름차순 ▲'}</button>
      </div>
      {sortPick && !bulk && !filtering && (
        <div className="row box-sort-pick" style={{ gap: 6 }}>
          <span style={{ fontSize: 12 }}>{box < 0 ? '모든 박스를 각각' : eul(boxes[box].name)} 정렬:</span>
          {ORDERS.map(([k, l, how]) => <button key={k} className="btn small" onClick={() => sortNow(k, how)}>{l}</button>)}
          <span className="muted" style={{ fontSize: 11 }}>박스에 놓인 순서 자체가 바뀌어요.</span>
        </div>
      )}
      <div className="tabs box-tabs">
        {/* Picking a box while searching leaves the search for that box. */}
        <button className={'tab' + (!filtering && box < 0 ? ' on' : '')} onClick={() => { clearFilters(); setBox(-1); }}>전체</button>
        {boxes.map((b, i) => <button key={i} className={'tab' + (!filtering && box === i ? ' on' : '')} onClick={() => { clearFilters(); setBox(i); }}>{b.name} <span className="muted">{order.filter(({ m }) => (m.box ?? 0) === i).length}</span></button>)}
        {boxes.length < MAX_BOXES && <button className="tab" title="박스 추가" onClick={() => { editBoxes(b => { b.push(newBox(b.length)); }); clearFilters(); setBox(boxes.length); }}>＋</button>}
      </div>
      {inBox && !bulk && (
        <div className="row" style={{ gap: 6 }}>
          <button className="btn small" onClick={async () => { const n = (await askLine('박스 이름', boxes[box].name))?.trim(); if (n) editBoxes(b => { b[box].name = n.slice(0, 12); }); }}>이름 바꾸기</button>
          <button className="btn small" onClick={() => setWallPick(!wallPick)}>배경 바꾸기</button>
          {box > 0 && box === boxes.length - 1 && !st.mons.some(m => m.box === box) && <button className="btn small dark" onClick={() => { editBoxes(b => { b.pop(); }); setBox(box - 1); }}>빈 박스 지우기</button>}
        </div>
      )}
      {wallPick && inBox && !bulk && (
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(72px, 1fr))', gap: 6 }}>
          {WALL_DEFS.map(d => {
            const w = d.id, own = hasWall(meta, w);
            const pick = async () => {
              if (own) { editBoxes(b => { b[box].wall = w; }); setWallPick(false); return; }
              if (d.gp) { sfx('error'); toast(`${d.name} 배경은 게임코너 경품 교환소에서 GP로 바꿀 수 있어요.`); return; }
              if (!(await askYes(`${d.name} 배경을 ${tpText(d.tp ?? 0)}에 살까요?`))) return;
              let why = '';
              updateSlot(s => { why = buyWall(s.meta, w); if (!why) { const st = storageOf(s.meta); st.boxes = boxesOf(s.meta).map(b => ({ ...b })); st.boxes[box]!.wall = w; } });
              if (why) { sfx('error'); toast(why); } else { sfx('confirm'); setWallPick(false); }
            };
            return (
              <button key={w} className={'card' + (boxes[box]?.wall === w ? ' sel' : '')} style={{ padding: 4, gap: 2, alignItems: 'center', opacity: own ? 1 : 0.75 }} onClick={pick}>
                <img src={WALL_URL(w)} alt="" style={{ width: 64, imageRendering: 'pixelated' }} /><span style={{ fontSize: 11 }}>{d.name}</span>
                {!own && <span className="muted" style={{ fontSize: 10 }}>{d.tp ? tpText(d.tp) : `경품 ${d.gp?.toLocaleString()} GP`}</span>}
              </button>
            );
          })}
        </div>
      )}
      {bulk && (
        <div className="box col box-bulk" style={{ gap: 6 }}>
          <div className="row" style={{ gap: 6 }}>
            <b className="grow">{picked.length}마리 선택</b>
            <button className="btn small" disabled={!shown.length} onClick={() => setBulk(allShownPicked ? picked.filter(u => !shown.some(m => m.uid === u)) : [...new Set([...picked, ...shown.map(m => m.uid)])])}>{allShownPicked ? '선택 해제' : '보이는 포켓몬 모두 선택'}</button>
            <button className="btn small" onClick={() => setBulk(null)}><Kbd k="Esc" />취소</button>
          </div>
          <div className="row" style={{ gap: 6 }}>
            <span style={{ fontSize: 12 }}>표시</span>
            <div className="row" style={{ gap: 2 }}>
              {MARKS.map((k, i) => {
                const all = picked.length > 0 && pickedMons.every(m => (m.marks ?? 0) & (1 << i));
                return <button key={k} className={'btn small' + (all ? ' primary' : '')} disabled={!picked.length} title={all ? `${k} 표시 떼기` : `${k} 표시 붙이기`} onClick={() => markPicked(i)}>{k}</button>;
              })}
            </div>
            {boxes.length > 1 && <select id="bulk-move" value="" disabled={!picked.length} onChange={e => { const to = +e.target.value; moveTo(picked, to); setBulk(null); }}>
              <option value="" disabled>박스로 옮기기</option>
              {boxes.map((b, i) => <option key={i} value={i} disabled={pickedMons.every(m => (m.box ?? 0) === i) || inBoxCount(st, i) >= BOX_SIZE}>{b.name} ({inBoxCount(st, i)}/{BOX_SIZE})</option>)}
            </select>}
            <button className="btn small dark" disabled={!picked.length} onClick={ranchMany}>목장으로 보내기</button>
          </div>
          <span className="muted" style={{ fontSize: 11 }}>포켓몬을 눌러 고르세요. 표시는 고른 포켓몬 모두에 붙이고, 모두 붙어 있으면 떼요. 목장으로 보낸 포켓몬은 그대로 보관되고, 박스에 빈칸이 있으면 언제든 다시 데려올 수 있어요.</span>
        </div>
      )}
      {(() => {
        const card = (m: Mon) => {
          const on = picked.includes(m.uid);
          return (
            <button key={m.uid} className={'card' + (m.uid === sel || on ? ' sel' : '')} aria-pressed={bulk ? on : undefined} onClick={() => {
              sfx('select');
              if (bulk) setBulk(on ? picked.filter(u => u !== m.uid) : [...picked, m.uid]);
              else setSel(m.uid);
            }} style={{ color: 'var(--ink)', alignItems: 'center', position: 'relative' }}>
              <span role="button" title="즐겨찾기" style={{ position: 'absolute', left: 6, top: 4, color: m.fav ? '#ffd24a' : 'var(--muted)', cursor: 'pointer' }} onClick={e => { e.stopPropagation(); updateSlot(s => { const t = storageOf(s.meta).mons.find(x => x.uid === m.uid); if (t) t.fav = !t.fav || undefined; }); }}>{m.fav ? '★' : '☆'}</span>
              {bulk && <span className={'box-pick' + (on ? '' : ' off')} aria-hidden="true">✓</span>}
              <span className="num" style={{ fontSize: 10, alignSelf: 'flex-end' }}>Lv.{m.level}</span>
              <Sprite species={m.species} size={44} shiny={m.shiny} />
              <span className="box-name" style={{ fontSize: 11 }} title={titledName(m, String(m.nickname ?? koSpecies(m.species)))}>{m.nickname ?? koSpecies(m.species)}{m.wmark && !m.titleOff ? ' 🎖' : ''}</span>
              {m.trialDay !== undefined && <span className="box-where" style={{ color: 'var(--accent)' }}>체험</span>}
              {m.item && <ItemIcon id={m.item} size={16} />}
              {!!m.marks && <span className="box-mark-row">{MARKS.filter((_, i) => m.marks! & (1 << i)).join('')}</span>}
              {filtering && boxes.length > 1 && <span className="box-where">{boxes[m.box ?? 0]?.name ?? boxes[0].name}</span>}
            </button>
          );
        };
        // 「전체」 in box order = every box as its own board; any other sort (or a search) runs through all boxes in one grid.
        const boards = inBox ? [box] : !filtering && box < 0 && sort === 'box' ? boxes.map((_, i) => i) : null;
        if (!boards) return (
          <div className="grid box-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(76px, 1fr))' }}>
            {filtering && !shown.length && <p className="muted" style={{ fontSize: 12, gridColumn: '1 / -1' }}>조건에 맞는 포켓몬이 없어요.</p>}
            {shown.map(card)}
            {box < 0 && !filtering && Array.from({ length: Math.max(0, capOf(st) - boxCount(st)) }, (_, i) => <div key={'e' + i} className="card off" style={{ minHeight: 84 }} />)}
          </div>
        );
        return (
          <div className={'box-walls' + (boards.length > 1 ? ' many' : '')}>
            {boards.map(b => {
              const l = inBox ? shown : shown.filter(m => (m.box ?? 0) === b);
              return (
                <div key={b} className="box-wall" style={{ backgroundImage: `url(${WALL_URL(boxes[b]!.wall)})` }}>
                  <div className="box-wall-name">{boxes[b]!.name} · {l.length}/{BOX_SIZE}</div>
                  <div className="box-wall-cells">{l.map(card)}</div>
                </div>
              );
            })}
          </div>
        );
      })()}
      {mon && !bulk && <StoredMon key={mon.uid} mon={mon} meta={meta} onClose={() => setSel(null)} />}
      {recOpen && <Suspense fallback={null}><RecommendWindow onClose={() => setRecOpen(false)} /></Suspense>}
      {ranchOpen && <Ranch meta={meta} box={box < 0 ? 0 : box} sort={sort} desc={desc} onClose={() => setRanchOpen(false)} />}
    </div>
  );
}

function StoredMon({ mon, meta, onClose }: { mon: Mon; meta: Meta; onClose: () => void }) {
  const [tab, setTab] = useState<'info' | 'ev' | 'moves' | 'item' | 'diary'>('info');
  const [refreshing, setRefreshing] = useState(false);   // 포켓리프레 (ui/components/Refresh.tsx)
  const [sealing, setSealing] = useState<'mon' | 'all' | null>(null);   // 볼 꾸미기 (ui/components/SealEditor.tsx)
  const [coaching, setCoaching] = useState(false);       // 성장 상담 (ui/components/Coach.tsx)
  const stats = calcStats(mon);
  // 육성 비교: the stats as they were when this Pokemon was opened, to compare with every change since
  const [base] = useState(() => calcStats(mon));
  const find = (m: Meta) => storageOf(m).mons.find(x => x.uid === mon.uid)!;
  const trial = mon.trialDay !== undefined;
  const trialCand = trial ? candidates(meta).find(c => `${c.mon.uid}-t` === mon.uid) : undefined;
  return (
    <div className="box col" style={{ gap: 10 }}>
      {refreshing && <Suspense fallback={null}><RefreshWindow uid={mon.uid} onClose={() => setRefreshing(false)} /></Suspense>}
      {sealing && <Suspense fallback={null}><SealEditor key={sealing} mon={sealing === 'mon' ? mon : null} onClose={() => setSealing(null)} /></Suspense>}
      {coaching && <Suspense fallback={null}><GrowthCoach uid={mon.uid} onClose={() => setCoaching(false)} /></Suspense>}
      <div className="spread">
        <div className="row">
          <Sprite species={mon.species} size={72} shiny={mon.shiny} />
          <div className="col" style={{ gap: 2 }}>
            <b>{titledName(mon, String(mon.nickname ?? koSpecies(mon.species)))} Lv.{mon.level}{mon.shiny ? ' ✦' : ''}</b>
            <div className="row">{species(mon.species).types.map(t => <TypeBadge key={t} type={t} />)}{mon.gmax && <span className="chip" style={{ fontSize: 11, color: '#d2386c' }} title="거다이맥스를 쓸 수 있는 배틀에서 거다이맥스의 모습이 돼요.">거다이맥스</span>}</div>
            {mon.wmark && WMARKS[mon.wmark] && !trial && (
              <label className="row muted" style={{ gap: 4, fontSize: 11, alignItems: 'center' }} title={`${WMARKS[mon.wmark]!.name}: ${WMARKS[mon.wmark]!.note}`}>
                <input type="checkbox" checked={!mon.titleOff} onChange={e => { const on = e.target.checked; act(m => { const x = storageOf(m).mons.find(y => y.uid === mon.uid); if (x) { if (on) delete x.titleOff; else x.titleOff = true; } }, on ? '칭호를 다시 달았다.' : '칭호를 숨겼다.'); }} />
                🎖 {WMARKS[mon.wmark]!.name} · 칭호 「{WMARKS[mon.wmark]!.title}」 달기
              </label>
            )}
          </div>
        </div>
        <div className="row">
          {!trial && (meta.card?.lead === mon.uid ? <span className="chip" title="트레이너 카드에 크게 보이고, 광장에서 뒤를 따라다녀요">⭐ 대표 포켓몬</span>
            : <button className="btn small" title="트레이너 카드에 크게 보이고, 광장에서 뒤를 따라다녀요" onClick={() => act(m => { (m.card ??= { showcase: [] }).lead = mon.uid; return true; }, `${eul(String(mon.nickname ?? koSpecies(mon.species)))} 대표 포켓몬으로 정했다!`)}>⭐ 대표로 정하기</button>)}
          {!trial && <button className="btn small" onClick={() => setCoaching(true)}>🤖 성장 상담</button>}
          {!trial && <button className="btn small" onClick={() => setRefreshing(true)}>💗 포켓리프레</button>}
          {!trial && <button className="btn small dark" onClick={() => { act(m => toRanch(m, mon.uid), `${eul(String(mon.nickname ?? koSpecies(mon.species)))} 목장으로 보냈다.`); onClose(); }}>목장으로 보내기</button>}
          <button className="btn small" onClick={onClose}><Kbd k="Esc" />닫기</button>
        </div>
      </div>
      {trial && (
        <div className="box row" style={{ gap: 8, justifyContent: 'space-between' }}>
          <span style={{ fontSize: 12 }}>스카우트에서 오늘 하루 체험 중인 포켓몬이에요. 내일이 되면 돌아가요. 영입하면 스탯 포인트·기술·도구를 정할 수 있어요.</span>
          {trialCand && <button className="btn small primary" disabled={(meta.tp ?? 0) < signPrice(meta, trialCand)} onClick={() => { if (act(m => signTrial(m, mon.uid).ok, `${eul(koSpecies(mon.species))} 영입했다!`)) postFeed([scoutPost(trialCand)]); }}>영입 {signPrice(meta, trialCand) ? `${signPrice(meta, trialCand).toLocaleString()} TP` : '(무료)'}</button>}
          {trialCand && signPrice(meta, trialCand) > 0 && ticketsOf(meta) > 0 && <button className="btn small primary" disabled={(meta.tp ?? 0) < ticketExtra(trialCand)} onClick={async () => { if (!(await askYes(`스카우트 티켓 1장${ticketExtra(trialCand) ? `과 ${ticketExtra(trialCand).toLocaleString()} TP로` : '으로'} 영입할까요?`))) return; if (act(m => signTrial(m, mon.uid, true).ok, `${eul(koSpecies(mon.species))} 티켓으로 영입했다!`)) postFeed([scoutPost(trialCand)]); }}>🎫 티켓{ticketExtra(trialCand) ? ` + ${ticketExtra(trialCand).toLocaleString()} TP` : ''}</button>}
        </div>
      )}
      <div className="tabs">
        {([['info', '정보'], ['ev', '스탯 포인트'], ['moves', '기술'], ['item', '도구'], ['diary', '일기']] as const).map(([k, l]) => <button key={k} className={'tab' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      <fieldset disabled={trial} style={{ border: 0, padding: 0, margin: 0, minWidth: 0, display: 'contents' }}>
      {tab === 'info' && (
        <div className="col" style={{ gap: 8, fontSize: 13 }}>
          {mon.plan && <div className="box" style={{ fontSize: 12, whiteSpace: 'pre-wrap' }}><b>📋 육성 계획</b>{'\n'}{planText(mon.plan)} <button className="btn small" onClick={() => setCoaching(true)}>성장 상담 열기</button></div>}
          {Object.keys(EXP_CANDIES).some(k => (meta.itemBag?.[k] ?? 0) > 0) && (
            <div className="row">
              <span>경험사탕</span>
              {Object.entries(EXP_CANDIES).filter(([k]) => (meta.itemBag?.[k] ?? 0) > 0).map(([k, c]) => (
                <button key={k} className="btn small" disabled={mon.level >= 100} onClick={() => act(m => useExpCandy(m, find(m), k) >= 0, `${eul(c.name)} 먹였다!`)}>
                  <ItemIcon id={k} size={16} /> {c.name} ×{meta.itemBag![k]}
                </button>
              ))}
            </div>
          )}
          {evolveOptions(mon).length > 0 && (
            <div className="row">
              {evolveOptions(mon).map(o => (
                <button key={o.to} className="btn small primary" disabled={meta.tp < o.price} onClick={() => act(m => evolveStored(m, find(m), o.to), `${ro(koSpecies(o.to))} 진화했다!`)}>
                  {ro(String(koSpecies(o.to)))} 진화 ({o.why}{o.price ? ` · ${(o.price).toLocaleString()} TP` : ' · 무료'})
                </button>
              ))}
            </div>
          )}
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 4 }}>
            {STAT_IDS.map(st => <span key={st}>{STAT_KO[st]} <b className="num">{stats[st]}</b></span>)}
          </div>
          <div className="row" style={{ gap: 6 }}>
            <span>표시</span>
            {MARKS.map((k, i) => <button key={k} className={'btn small' + ((mon.marks ?? 0) & (1 << i) ? ' primary' : '')} onClick={() => updateSlot(s => { const t = find(s.meta); t.marks = ((t.marks ?? 0) ^ (1 << i)) || undefined; })}>{k}</button>)}
            {boxesOf(meta).length > 1 && <>
              <span style={{ marginLeft: 8 }}>박스</span>
              <select id="st-box" value={mon.box ?? 0} onChange={e => { const to = +e.target.value; updateSlot(s => { moveToBox(s.meta, [mon.uid], to); }); }}>
                {boxesOf(meta).map((b, i) => <option key={i} value={i} disabled={(mon.box ?? 0) !== i && inBoxCount(storageOf(meta), i) >= BOX_SIZE}>{b.name} ({inBoxCount(storageOf(meta), i)}/{BOX_SIZE})</option>)}
              </select>
            </>}
          </div>
          <label className="field">특성 <span className="tip-u" data-tip={abilityTip(mon.ability)}>{koAbility(mon.ability)}</span>
            <div className="row">
              {abilityOptions(mon).filter(a => a.id !== mon.ability).map(a => (
                <button key={a.id} className="btn small" data-tip={abilityTip(a.id)} disabled={meta.tp < a.price} onClick={async () => { if ((await askYes(`특성을 ${ro(koAbility(a.id))} 바꿀까요? (${a.price.toLocaleString()} TP)`))) act(m => changeAbility(m, find(m), a.id), `특성을 ${ro(koAbility(a.id))} 바꿨다!`); }}>
                  {koAbility(a.id)}{a.hidden ? ' (숨겨진)' : ''} · {(a.price).toLocaleString()} TP
                </button>
              ))}
            </div>
          </label>
          <label className="field">성격 ({(NATURE_BP).toLocaleString()} TP)
            <select id="st-nature" value={mon.nature} disabled={meta.tp < NATURE_BP} onChange={async e => { const n = e.target.value; if ((await askYes(`성격을 ${ro(koNature(n))} 바꿀까요? (${NATURE_BP.toLocaleString()} TP)\n\n${statDiff(stats, calcStats({ ...mon, nature: n }))}`))) act(m => changeNature(m, find(m), n), `성격을 ${ro(koNature(n))} 바꿨다!`); }}>
              {NATURES.map(n => { const d = Dex.natures.get(n); return <option key={n} value={n}>{koNature(n)}{d.plus ? ` (${STAT_KO[d.plus as StatId]}↑ ${STAT_KO[d.minus as StatId]}↓)` : ' (보정 없음)'}</option>; })}
            </select>
          </label>
          <BallPicker mon={mon} meta={meta} onPick={b => act(m => changeBall(m, find(m), b.id), `${ro(b.ko)} 옮겼다!`)} />
          <div className="row" style={{ gap: 6, alignItems: 'center' }}>
            <button className="btn small" onClick={() => setSealing('mon')}>🎨 볼 꾸미기{mon.seals?.length ? ` · 실 ${mon.seals.length}개` : ''}</button>
            <button className="btn small" title="따로 꾸미지 않은 내 포켓몬 모두에게 쓰는 장식이에요. 등반과 대여 포켓몬에도 나와요." onClick={() => setSealing('all')}>모든 포켓몬의 공통 장식{meta.seals?.all?.length ? ` · 실 ${meta.seals.all.length}개` : ''}</button>
          </div>
          <label className="field">테라스탈 타입 ({(TERA_BP).toLocaleString()} TP)
            <select id="st-tera" value={mon.teraType} disabled={meta.tp < TERA_BP} onChange={async e => { const t = e.target.value; if ((await askYes(`테라스탈 타입을 ${ro(koType(t))} 바꿀까요? (${TERA_BP.toLocaleString()} TP)`))) act(m => changeTera(m, find(m), t), `테라스탈 타입을 ${ro(koType(t))} 바꿨다!`); }}>
              {TYPES.map(t => <option key={t} value={t}>{koType(t)}</option>)}
            </select>
          </label>
<MonExtras mon={mon} onRename={name => updateSlot(s => { find(s.meta).nickname = name; })} />
        </div>
      )}
      {tab === 'ev' && (
        <div className="col" style={{ gap: 6 }}>
          <span className="num" style={{ fontSize: 12 }}>남은 포인트 {spBudget(mon) - spUsed(mon)} · 산 포인트 {spBudget(mon)} / {SP_TOTAL}</span>
          <span className="muted" style={{ fontSize: 11 }}>스탯 포인트는 1포인트에 {SP_TP} TP예요. 모두 {SP_TOTAL}포인트, 한 능력치에 {SP_MAX}포인트까지 넣을 수 있고, 산 만큼은 언제든 다시 나눌 수 있어요. 개체값은 모두 최고로 고정이에요.</span>
          {spBudget(mon) < SP_TOTAL && (
            <div className="row" style={{ gap: 4 }}>
              <QtyGo primary unit="포인트" max={Math.min(SP_TOTAL - spBudget(mon), Math.max(1, Math.floor(meta.tp / SP_TP)))} disabled={meta.tp < SP_TP} label={n => `${spPrice(n).toLocaleString()} TP에 사기`}
                onGo={async n => { if ((await askYes(`스탯 포인트 ${n}포인트를 ${spPrice(n).toLocaleString()} TP에 살까요?`))) act(m => buySp(m, find(m), n) > 0, `스탯 포인트를 샀다!`); }} />
            </div>
          )}
          {spBudget(mon) > 0 && (
            <div className="row" style={{ gap: 4 }}>
              <span className="muted" style={{ fontSize: 11 }}>한 번에 나누기</span>
              {SP_PRESETS.map(p => <button key={p.id} className="btn small" title={p.order.map(k => STAT_KO[k]).join(' → ')} onClick={() => updateSlot(s => applySpPreset(find(s.meta), p.order))}>{p.name}</button>)}
            </div>
          )}
          {STAT_IDS.map(st => {
            const nat = Dex.natures.get(mon.nature);
            const arrow = nat.plus === st ? '↑' : nat.minus === st ? '↓' : '';
            return (
              <label key={st} className="row" style={{ flexWrap: 'nowrap', fontSize: 12 }}>
                <span style={{ width: 84, whiteSpace: 'nowrap', color: arrow === '↑' ? 'var(--bad)' : arrow === '↓' ? '#3a7bd5' : undefined }}>{STAT_KO[st]}{arrow}</span>
                <input id={`sev-${st}`} type="range" min={0} max={SP_MAX} step={1} value={spOf(mon, st)} onChange={e => updateSlot(s => setSp(find(s.meta), st, +e.target.value))} />
                <span className="num" style={{ width: 32, textAlign: 'right' }}>{spOf(mon, st)}</span>
                <span className="num muted" style={{ width: 44, textAlign: 'right' }} title="실제 능력치">{stats[st]}</span>
                <span className="num" style={{ width: 40, textAlign: 'right', fontSize: 11, color: stats[st] > base[st] ? 'var(--good, #2e9e4f)' : stats[st] < base[st] ? 'var(--bad)' : 'transparent' }} title="창을 연 때와 비교">{stats[st] === base[st] ? '±0' : (stats[st] > base[st] ? '+' : '') + (stats[st] - base[st])}</span>
              </label>
            );
          })}
          <span className="muted" style={{ fontSize: 11 }}>오른쪽 숫자는 실제 능력치예요 (빨강↑ 성격으로 오르는 능력치, 파랑↓ 내리는 능력치). 그 옆은 이 창을 연 때보다 오르거나 내린 만큼이에요.</span>
          <SpeedLine mon={mon} />
          <button className="btn small" onClick={() => updateSlot(s => STAT_IDS.forEach(st => setSp(find(s.meta), st, 0)))}>다시 나누기 (모두 0으로)</button>
        </div>
      )}
      {tab === 'moves' && <MoveEditor mon={mon} meta={meta} find={find} />}
      {tab === 'item' && <ItemEditor mon={mon} meta={meta} find={find} />}
      {tab === 'diary' && <Diary mon={mon} />}
      </fieldset>
    </div>
  );
}

/** 육성 비교: what a change does to the real stats, in one line per changed stat (for the confirm). */
function statDiff(a: Record<StatId, number>, b: Record<StatId, number>): string {
  const lines = STAT_IDS.filter(st => a[st] !== b[st]).map(st => `${STAT_KO[st]} ${a[st]} → ${b[st]} (${b[st] > a[st] ? '+' : ''}${b[st] - a[st]})`);
  return lines.length ? lines.join('\n') : '실제 능력치는 그대로예요.';
}

/** 육성 비교: where its Speed stands at Lv.50 against 최속 / 준속 Pokemon of each base Speed. */
function SpeedLine({ mon }: { mon: Mon }) {
  const spe = calcStats({ ...mon, level: 50 }).spe, m = speedMarks(spe);
  const part = (x: ReturnType<typeof speedMarks>['fast'], label: string) =>
    `${label} ${x.beat !== undefined ? `${x.beat}족(${x.beatAt})까지 앞섬` : '모두에게 밀림'}${x.lose !== undefined ? ` · ${x.lose}족(${x.loseAt})부터 밀림` : ''}`;
  return (
    <div className="box col" style={{ gap: 2, fontSize: 12, padding: '6px 8px' }}>
      <b>Lv.50 스피드 {spe}</b>
      <span>{part(m.fast, '최속')}</span>
      <span>{part(m.even, '준속')}</span>
      <span className="muted" style={{ fontSize: 11 }}>최속 = 스피드 올리는 성격에 32포인트, 준속 = 보정 없는 성격에 32포인트. 같으면 반반이라 「밀림」으로 셌어요.</span>
    </div>
  );
}

/** 포켓몬 일기: what happened to it, newest first (`growth.ts` diaryLines). */
function Diary({ mon }: { mon: Mon }) {
  const lines = diaryLines(mon).reverse();
  const name = String(mon.nickname ?? koSpecies(mon.species));
  return (
    <div className="col box-diary" style={{ gap: 4, fontSize: 13 }}>
      {!lines.length && <span className="muted" style={{ fontSize: 12 }}>아직 일기에 적힌 일이 없어요. {eun(name)} 배틀에서 이기거나 리본을 받거나 진화하면 여기에 적혀요.</span>}
      <ol className="col" style={{ gap: 4, listStyle: 'none', margin: 0, padding: 0, maxHeight: 360, overflowY: 'auto' }}>
        {lines.map(([date, text], i) => (
          <li key={i} className="row" style={{ gap: 8, flexWrap: 'nowrap', alignItems: 'baseline' }}>
            <span className="num muted" style={{ fontSize: 11, minWidth: 64, flex: 'none' }}>{date}</span>
            <span>{text}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function MoveEditor({ mon, meta, find }: { mon: Mon; meta: Meta; find: (m: Meta) => Mon }) {
  const [slot, setSlot] = useState(0);
  const [q, setQ] = useState('');
  const [only, setOnly] = useState<'all' | 'owned'>('all');
  // TM moves can't be bought any more: only ones already learnt stay in the list.
  const all = useMemo(() => learnableMoves(mon).filter(x => canBuyMove(x.source) || knows(mon, x.id)), [mon.species, mon.level, mon.learned?.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = all
    .filter(x => !q || koMove(x.id).includes(q))
    .filter(x => only === 'all' || knows(mon, x.id))
    .sort((a, b) => Number(knows(mon, b.id)) - Number(knows(mon, a.id)) || koMove(a.id).localeCompare(koMove(b.id)));
  return (
    <div className="col" style={{ gap: 8 }}>
      <span className="muted" style={{ fontSize: 12 }}>바꿀 칸을 고른 뒤 아래 목록에서 기술을 고르세요. 레벨업 기술은 무료, 그 밖의 기술(알 기술·기술머신)은 하나에 2,500 TP예요. 한 번 산 기술은 언제든 무료로 다시 배울 수 있어요.</span>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 6 }}>
        {[0, 1, 2, 3].map(i => {
          const m = mon.moves[i];
          return (
            <button key={i} className={'btn small' + (slot === i ? ' primary' : '')} onClick={() => setSlot(i)} data-tip={m ? moveTip(m.id) : undefined}>
              {m ? <>{koMove(m.id)} <TypeBadge type={moveType(m.id)} /></> : '빈 칸'}
            </button>
          );
        })}
      </div>
      {mon.moves[slot] && mon.moves.length > 1 && <button className="btn small dark" style={{ alignSelf: 'flex-start' }} onClick={() => updateSlot(s => forgetMove(find(s.meta), slot))}>이 칸 비우기</button>}
      <div className="row">
        <input id="mv-search" type="text" placeholder="기술 검색" value={q} onChange={e => setQ(e.target.value)} style={{ maxWidth: 180 }} />
        <div className="tabs">
          <button className={'tab' + (only === 'all' ? ' on' : '')} onClick={() => setOnly('all')}>배울 수 있는 기술 {all.length}</button>
          <button className={'tab' + (only === 'owned' ? ' on' : '')} onClick={() => setOnly('owned')}>산 기술</button>
        </div>
      </div>
      <div className="col" style={{ gap: 4, maxHeight: 360, overflowY: 'auto' }}>
        {list.map(({ id, source }) => {
          const mv = Dex.moves.get(id);
          const owned = knows(mon, id);
          const inUse = mon.moves.some(x => x.id === id);
          const price = moveBpPrice(id, source);
          return (
            <div key={id} className="row" style={{ flexWrap: 'nowrap', fontSize: 12 }}>
              <TypeBadge type={moveType(id)} />
              <span className="grow tip-u" data-tip={moveTip(id)}>{koMove(id)}</span>
              <span className="muted">{SOURCE_KO[source]} · {mv.basePower ? `위력 ${mv.basePower}` : '변화'}</span>
              {inUse ? <span className="muted" style={{ width: 92, textAlign: 'center' }}>사용 중</span>
                : owned ? <button className="btn small" style={{ width: 92 }} onClick={() => { updateSlot(s => setMove(find(s.meta), slot, id)); sfx('level'); }}>배우기</button>
                : <button className="btn small primary" style={{ width: 92 }} disabled={meta.tp < price} onClick={async () => { if (price && !(await askYes(`${eul(koMove(id))} ${price.toLocaleString()} TP에 배울까요? 한 번 배우면 언제든 무료로 바꿔 넣을 수 있어요.`))) return; act(m => { const t = find(m); if (!buyMove(m, t, id, source)) return false; setMove(t, slot, id); }, `${eul(koMove(id))} 배웠다!`); }}>{price ? `${(price).toLocaleString()} TP` : '무료'}</button>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ItemEditor({ mon, meta, find }: { mon: Mon; meta: Meta; find: (m: Meta) => Mon }) {
  const bag = Object.entries(meta.itemBag ?? {}).filter(([k, n]) => n > 0 && !EXP_CANDIES[k]);
  return (
    <div className="col" style={{ gap: 8 }}>
      <div className="row" style={{ fontSize: 13 }}>
        지닌 도구: {mon.item ? <span className="row tip" data-tip={itemDesc(mon.item)} style={{ gap: 4 }}><ItemIcon id={mon.item} />{itemName(mon.item)}</span> : '없음'}
        {mon.item && <button className="btn small dark" onClick={() => updateSlot(s => equip(s.meta, find(s.meta), null))}>빼기</button>}
      </div>
      {!bag.length && <p className="muted" style={{ fontSize: 12 }}>가방이 비어 있어요. TP 상점에서 도구를 살 수 있어요. <button className="btn small" onClick={() => go('bpshop')}>TP 상점</button></p>}
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 6 }}>
        {bag.map(([k, n]) => (
          <button key={k} className="card tip" data-tip={itemDesc(k)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }} onClick={() => { updateSlot(s => equip(s.meta, find(s.meta), k)); sfx('confirm'); }}>
            <ItemIcon id={k} /><span className="grow" style={{ fontSize: 12 }}>{itemName(k)}</span><span className="num">×{n}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function BpShop() {
  const meta = useMeta();
  const [ask] = useState(() => shopFind.key);   // 빠른 검색 opened the shop for this item
  useEffect(() => { shopFind.key = null; }, []);
  const [q, setQ] = useState(() => (ask ? itemName(ask) : ''));
  const [cat, setCat] = useState<'held' | 'mega' | 'z'>(() => { const it = ask ? Dex.items.get(ask) : null; return it?.megaStone ? 'mega' : it?.zMove ? 'z' : 'held'; });
  if (!meta) return null;
  const st = storageOf(meta);
  const items = BP_ITEMS.filter(k => {
    const it = Dex.items.get(k);
    const c = it.megaStone ? 'mega' : it.zMove ? 'z' : 'held';
    return c === cat && (!q || itemName(k).includes(q));
  });
  const ePrice = expandPrice(st);
  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="spread">
        <h1>TP 상점</h1>
        <div className="row"><span className="chip">{(meta.tp).toLocaleString()} TP</span><button className="btn" onClick={() => go('storage')}>포켓몬 박스</button><button className="btn" onClick={() => go('lobby')}><Kbd k="Esc" />돌아가기</button></div>
      </div>
      <div className="box spread">
        <div className="col" style={{ gap: 2 }}>
          <b>포켓몬 박스 확장</b>
          <span className="muted" style={{ fontSize: 12 }}>지금 {capOf(st)}칸 · 최대 {STORAGE_MAX}칸 · 한 번에 {STORAGE_STEP}칸씩</span>
        </div>
        {expandLeft(st) > 0
          ? <QtyGo primary maxButton width={44} unit="번" max={canBuy(meta.tp, ePrice, expandLeft(st))} disabled={meta.tp < ePrice} label={n => `+${n * STORAGE_STEP}칸 · ${(ePrice * n).toLocaleString()} TP`}
            onGo={async n => { if ((await askYes(`포켓몬 박스를 ${(ePrice * n).toLocaleString()} TP에 ${n * STORAGE_STEP}칸 넓힐까요?`))) act(m => expand(m, n), '포켓몬 박스가 넓어졌다!'); }} />
          : <span className="chip">끝까지 넓혔어요</span>}
      </div>
      <div className="box row" style={{ gap: 8, fontSize: 12 }}>
        <span className="grow">TP는 배틀 시설(타워·하우스·팩토리·룰렛·난관·월드 토너먼트·운빨 대전)과 등반에서 벌 수 있어요.</span>
        <button className="btn small" onClick={() => go('records')}>🏅 시설 기록</button>
      </div>
      <p className="muted" style={{ fontSize: 12 }}>산 도구는 가방에 들어가고, 포켓몬 박스에서 포켓몬에게 줄 수 있어요. 알 기술은 포켓몬 박스의 기술 탭에서 살 수 있어요.</p>
      <div className="row">
        <div className="tabs">
          {([['held', '지닌 도구'], ['mega', '메가스톤'], ['z', 'Z크리스탈']] as const).map(([k, l]) => <button key={k} className={'tab' + (cat === k ? ' on' : '')} onClick={() => setCat(k)}>{l}</button>)}
        </div>
        <input id="bp-search" type="text" placeholder="도구 검색" value={q} onChange={e => setQ(e.target.value)} style={{ maxWidth: 180 }} />
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 6 }}>
        {items.map(k => {
          const price = itemBpPrice(k);
          return (
            <div key={k} className="card tip" data-tip={itemDesc(k)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, cursor: 'default' }}>
              <ItemIcon id={k} />
              <div className="col grow" style={{ gap: 0 }}>
                <span style={{ fontSize: 12 }}>{itemName(k)}</span>
                <span className="muted" style={{ fontSize: 10 }}>보유 {meta.itemBag?.[k] ?? 0}</span>
              </div>
              <QtyGo primary width={36} max={canBuy(meta.tp, price, 99)} disabled={meta.tp < price} label={n => (price * n).toLocaleString()}
                onGo={async n => { if ((await askYes(`${n > 1 ? `${itemName(k)} ${n}개를` : eul(itemName(k))} ${(price * n).toLocaleString()} TP에 살까요?`))) act(m => { if (m.tp < price * n) return false; for (let i = 0; i < n; i++) buyItem(m, k); return true; }, n > 1 ? `${itemName(k)} ${n}개를 샀다!` : `${eul(itemName(k))} 샀다!`); }} />
            </div>
          );
        })}
      </div>
      <PadNav onBack={() => go('lobby')} />
      {touchPad() && <div style={{ height: 190 }} />}
    </div>
  );
}

/** Move the Pokemon into another ball (TP). */
function BallPicker({ mon, meta, onPick }: { mon: Mon; meta: Meta; onPick: (b: BallDef) => void }) {
  const cur = mon.ball ?? 'pokeball';
  return (
    <div className="col" style={{ gap: 4 }}>
      <span>볼 · 지금 <b>{ballDef(cur).ko}</b> <span className="muted" style={{ fontSize: 11 }}>(전투에서 꺼낼 때의 볼과 이펙트)</span></span>
      <div className="row" style={{ gap: 4 }}>
        {BALLS.map(b => (
          <button key={b.id} className={'btn small' + (b.id === cur ? ' primary' : '')} title={`${b.ko} · ${(b.price).toLocaleString()} TP`} disabled={b.id === cur || meta.tp < b.price}
            onClick={async () => { if ((await askYes(`${ro(b.ko)} 옮길까요? (${(b.price).toLocaleString()} TP)`))) onPick(b); }} style={{ padding: '2px 4px', display: 'flex', alignItems: 'center', gap: 2 }}>
            <img src={ballIcon(b.id)} alt={b.ko} width={24} height={24} style={{ imageRendering: 'pixelated' }} /><span style={{ fontSize: 10 }}>{b.price}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** 목장: Pokemon sent out of the box. Bring one back into the box (the one being looked at) while there is room. */
function Ranch({ meta, box, sort, desc, onClose }: { meta: Meta; box: number; sort: ViewSort; desc: boolean; onClose: () => void }) {
  const st = storageOf(meta);
  const all = st.ranch ?? [];
  const [q, setQ] = useState('');
  // The box's view sort and the same search.
  const list = viewOrder(all.map((m, i) => ({ m, i })).filter(({ m }) => boxSearchMatch(m, searchWords(q), MARKS)), sort, desc).map(x => x.m);
  const full = boxFull(st);
  return (
    <Modal title={`목장 · ${all.length}마리`} onClose={onClose}>
      <div className="col" style={{ gap: 8, minWidth: 280, maxWidth: 520 }}>
        <span className="muted" style={{ fontSize: 12 }}>박스에서 보낸 포켓몬이 지내는 곳이에요. 칸 제한이 없고, 박스에 빈칸이 있으면 그대로 다시 데려올 수 있어요. (박스 {boxCount(st)} / {capOf(st)})</span>
        {all.length > 0 && <input id="ranch-search" type="text" placeholder="이름·타입·특성·기술 검색" value={q} onChange={e => setQ(e.target.value)} />}
        {!all.length && <span className="muted">아직 목장에 있는 포켓몬이 없어요. 박스의 「여러 마리 선택」에서 보낼 수 있어요.</span>}
        {all.length > 0 && !list.length && <span className="muted" style={{ fontSize: 12 }}>조건에 맞는 포켓몬이 없어요.</span>}
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))', gap: 6, maxHeight: '60vh', overflowY: 'auto' }}>
          {list.map(m => (
            <div key={m.uid} className="card col" style={{ alignItems: 'center', gap: 2, padding: 4 }}>
              <Sprite species={m.species} size={48} shiny={m.shiny} />
              <span style={{ fontSize: 11 }}>{m.nickname ?? koSpecies(m.species)} <span className="num">Lv.{m.level}</span></span>
              <button className="btn small" disabled={full} onClick={() => act(x => fromRanch(x, m.uid, box), `${eul(String(m.nickname ?? koSpecies(m.species)))} 박스로 데려왔다.`)}>데려오기</button>
            </div>
          ))}
        </div>
        {full && all.length > 0 && <span className="muted" style={{ fontSize: 12 }}>박스가 가득 찼어요. 박스에서 목장으로 보내거나 TP 상점에서 박스를 넓혀 주세요.</span>}
      </div>
    </Modal>
  );
}
