import { eul, ro } from '../../game/battle/josa';
import { BALLS, ballDef, ballIcon, type BallDef } from '../../game/balls';
import { CARD_THEMES } from '../../game/cardThemes';
import { Kbd } from '../components/Kbd';
import { PadNav, touchPad } from './TownUI';
import { MonExtras } from '../components/MonExtras';
import { useMemo, useState } from 'react';
import { useApp, go, toast } from '../store';
import { updateSlot } from '../save';
import type { Meta, Mon, StatId } from '../../game/types';
import { STAT_IDS } from '../../game/types';
import { koSpecies, koMove, koAbility, koNature, koType, species, Dex, NATURES, TYPES, moveTip, abilityTip } from '../../game/dex';
import { calcStats, setEv, evTotal, MAX_EV_TOTAL } from '../../game/mon';
import { itemName, itemDesc } from '../../game/items';
import {
  storageOf, expandPrice, expand, release, learnableMoves, moveBpPrice, knows, buyMove, setMove, forgetMove, BP_ITEMS, itemBpPrice, buyItem, equip,
  NATURE_BP, TERA_BP, CANDY_BP, EXP_CANDIES, useExpCandy, buyCandies, evolveOptions, evolveStored, abilityOptions, changeNature, changeAbility, changeTera, changeBall, STORAGE_MAX, type MoveSource,
} from '../../game/storage';
import { Sprite } from '../components/Sprite';
import { TypeBadge, ItemIcon } from '../components/bits';
import { sfx } from '../audio';

/** Emerald's box wallpapers (tools/town/wallpapers.py). */
const WALLS: [string, string][] = [['forest', '숲'], ['city', '도시'], ['desert', '사막'], ['savanna', '사바나'], ['crag', '바위산'], ['volcano', '화산'], ['snow', '눈'], ['cave', '동굴'],
  ['beach', '해변'], ['seafloor', '해저'], ['river', '강'], ['sky', '하늘'], ['polkadot', '물방울'], ['pokecenter', '포켓몬센터'], ['machine', '기계'], ['plain', '심플']];
const WALL_URL = (w: string) => `${import.meta.env.BASE_URL}box/${w}.png`;
export const MARKS = ['●', '▲', '■', '♥'];
const MAX_BOXES = 16;
const boxesOf = (meta: Meta) => meta.storage?.boxes?.length ? meta.storage.boxes : [{ name: '박스 1', wall: 'forest' }];

const STAT_KO: Record<StatId, string> = { hp: 'HP', atk: '공격', def: '방어', spa: '특수공격', spd: '특수방어', spe: '스피드' };
const SOURCE_KO: Record<MoveSource, string> = { level: '레벨업', tm: '기술머신', egg: '알기술' };

// The save slot object changes on every update, so select it (not meta) to re-render.
const useMeta = () => useApp(s => (s.slot !== null ? s.slots[s.slot] : null))?.meta ?? null;
const act = (fn: (meta: Meta) => boolean | void, ok?: string) => {
  let done: boolean | void = false;
  updateSlot(s => { done = fn(s.meta); });
  if (done === false) { sfx('error'); return; }
  sfx('confirm');
  if (ok) toast(ok);
};

export function StorageScreen() {
  const meta = useMeta();
  const [sel, setSel] = useState<string | null>(null);
  const [sort, setSortRaw] = useState<'new' | 'old' | 'level' | 'bst' | 'dex'>(() => { try { const v = localStorage.getItem('pt-box-sort'); return v === 'old' || v === 'level' || v === 'bst' || v === 'dex' ? v : 'new'; } catch { return 'new'; } });
  const setSort = (v: typeof sort) => { setSortRaw(v); try { localStorage.setItem('pt-box-sort', v); } catch { /* private mode */ } };
  const [q, setQ] = useState('');
  const [bulk, setBulk] = useState<string[] | null>(null); // release mode: picked uids
  const [box, setBox] = useState(-1); // -1 = every box
  const [markF, setMarkF] = useState(0); // only those with these marks
  const [wallPick, setWallPick] = useState(false);
  if (!meta) return null;
  const boxes = boxesOf(meta);
  const editBoxes = (fn: (b: { name: string; wall: string }[]) => void) => updateSlot(s => { const st = storageOf(s.meta); st.boxes = boxesOf(s.meta).map(b => ({ ...b })); fn(st.boxes); });
  const moveTo = (uids: string[], to: number) => updateSlot(s => { for (const m of storageOf(s.meta).mons) if (uids.includes(m.uid)) m.box = to || undefined; });
  const st = storageOf(meta);
  const mon = st.mons.find(m => m.uid === sel) ?? null;
  // Sorting and searching only change what is shown; the box keeps its order.
  const order = st.mons.map((m, i) => ({ m, i }));
  const key = ({ m, i }: { m: Mon; i: number }) => sort === 'new' ? -i : sort === 'old' ? i : sort === 'level' ? -m.level : sort === 'bst' ? -species(m.species).bst : species(m.species).num;
  // Space-separated words must all match: name, type, ability, move, item, nature, or 이로치 / 즐겨찾기.
  const words = q.trim().split(/\s+/).filter(Boolean);
  const hay = (m: Mon) => [m.nickname ?? '', koSpecies(m.species), ...species(m.species).types.map(koType), koAbility(m.ability), ...m.moves.map(x => koMove(x.id)), m.item ? itemName(m.item) : '', koNature(m.nature), m.shiny ? '이로치' : '', m.fav ? '즐겨찾기' : '', ...MARKS.filter((_, i) => (m.marks ?? 0) & (1 << i))].join('|');
  const shown = order.filter(({ m }) => (box < 0 || (m.box ?? 0) === box) && ((m.marks ?? 0) & markF) === markF)
    .filter(({ m }) => { if (!words.length) return true; const h = hay(m); return words.every(w => h.includes(w)); })
    .sort((a, b) => Number(!!b.m.fav) - Number(!!a.m.fav) || key(a) - key(b)).map(x => x.m);
  const releaseMany = () => {
    const out = (bulk ?? []).filter(u => !st.mons.find(m => m.uid === u)?.fav);
    if (!out.length || !confirm(`${out.length}마리를 놓아줄까요? 지닌 도구는 가방으로 돌아가요. 되돌릴 수 없어요.${out.length < bulk!.length ? '\n(즐겨찾기한 포켓몬은 빼고)' : ''}`)) return;
    act(m => { for (const u of out) release(m, u); }, `${out.length}마리를 놓아주었다.`);
    setBulk(null);
    setSel(null);
  };
  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="spread">
        <h1>외부 박스</h1>
        <div className="row">
          <span className="chip">BP {meta.bp}</span>
          <span className="chip">{st.mons.length} / {st.capacity}</span>
          <button className="btn" onClick={() => go('bpshop')}>BP 상점</button>
          <button className="btn" onClick={() => go('lobby')}><Kbd k="Esc" />돌아가기</button>
        </div>
      </div>
      <p className="muted" style={{ fontSize: 12 }}>아스달 모험, 레이드, 피라미드 탐사, 사파리 같은 바깥 콘텐츠에서 얻은 포켓몬이 모여요. 박스의 포켓몬은 BP로 기술, 도구, 성격, 특성을 바꿀 수 있고, 노력치는 무료로 다시 분배할 수 있어요.</p>
      <div className="row" style={{ gap: 6 }}>
        <div className="tabs">
          {([['new', '최근'], ['old', '오래된'], ['level', '레벨'], ['bst', '종족값'], ['dex', '도감']] as const).map(([k, l]) => <button key={k} className={'tab' + (sort === k ? ' on' : '')} onClick={() => setSort(k)}>{l}</button>)}
        </div>
        <input id="box-search" type="text" placeholder="이름·타입·특성·기술·도구" title="띄어쓰기로 여러 조건 (예: 불꽃 화염방사)" value={q} onChange={e => setQ(e.target.value)} style={{ maxWidth: 200 }} />
        <div className="row box-marks" style={{ gap: 2 }} title="표시로 거르기">
          {MARKS.map((k, i) => <button key={k} className={'btn small' + (markF & (1 << i) ? ' primary' : '')} onClick={() => setMarkF(markF ^ (1 << i))}>{k}</button>)}
        </div>
        {bulk ? <>
          <button className="btn small dark" disabled={!bulk.length} onClick={releaseMany}>{bulk.length}마리 놓아주기</button>
          {boxes.length > 1 && <select id="bulk-move" value="" disabled={!bulk.length} onChange={e => { moveTo(bulk, +e.target.value); toast(`${bulk.length}마리를 ${boxes[+e.target.value].name}에 옮겼다.`); setBulk(null); }}>
            <option value="" disabled>박스로 옮기기</option>
            {boxes.map((b, i) => <option key={i} value={i}>{b.name}</option>)}
          </select>}
          <button className="btn small" onClick={() => setBulk(null)}>취소</button>
        </> : <button className="btn small" onClick={() => { setBulk([]); setSel(null); }}>여러 마리 고르기</button>}
      </div>
      <div className="tabs box-tabs">
        <button className={'tab' + (box < 0 ? ' on' : '')} onClick={() => setBox(-1)}>전체</button>
        {boxes.map((b, i) => <button key={i} className={'tab' + (box === i ? ' on' : '')} onClick={() => setBox(i)}>{b.name} <span className="muted">{st.mons.filter(m => (m.box ?? 0) === i).length}</span></button>)}
        {boxes.length < MAX_BOXES && <button className="tab" title="박스 추가" onClick={() => { editBoxes(b => { b.push({ name: `박스 ${b.length + 1}`, wall: WALLS[b.length % WALLS.length][0] }); }); setBox(boxes.length); }}>＋</button>}
      </div>
      {box >= 0 && boxes[box] && (
        <div className="row" style={{ gap: 6 }}>
          <button className="btn small" onClick={() => { const n = prompt('박스 이름', boxes[box].name)?.trim(); if (n) editBoxes(b => { b[box].name = n.slice(0, 12); }); }}>이름 바꾸기</button>
          <button className="btn small" onClick={() => setWallPick(!wallPick)}>배경 바꾸기</button>
          {box > 0 && box === boxes.length - 1 && !st.mons.some(m => m.box === box) && <button className="btn small dark" onClick={() => { editBoxes(b => { b.pop(); }); setBox(box - 1); }}>빈 박스 지우기</button>}
        </div>
      )}
      {wallPick && box >= 0 && (
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(72px, 1fr))', gap: 6 }}>
          {WALLS.map(([w, ko]) => (
            <button key={w} className={'card' + (boxes[box]?.wall === w ? ' sel' : '')} style={{ padding: 4, gap: 2, alignItems: 'center' }} onClick={() => { editBoxes(b => { b[box].wall = w; }); setWallPick(false); }}>
              <img src={WALL_URL(w)} alt="" style={{ width: 64, imageRendering: 'pixelated' }} /><span style={{ fontSize: 11 }}>{ko}</span>
            </button>
          ))}
        </div>
      )}
      {bulk && <span className="muted" style={{ fontSize: 12 }}>포켓몬을 눌러 고른 뒤 놓아주거나 다른 박스로 옮기세요. ★ 즐겨찾기한 포켓몬은 놓아줄 수 없어요.</span>}
      <div className={'grid' + (box >= 0 ? ' box-wall' : '')} style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))', ...(box >= 0 && boxes[box] ? { backgroundImage: `url(${WALL_URL(boxes[box].wall)})` } : {}) }}>
        {box >= 0 && boxes[box] && <div className="box-wall-name">{boxes[box].name}</div>}
        {shown.map(m => (
          <button key={m.uid} className={'card' + (m.uid === sel || bulk?.includes(m.uid) ? ' sel' : '')} onClick={() => {
            sfx('select');
            if (bulk) setBulk(bulk.includes(m.uid) ? bulk.filter(u => u !== m.uid) : [...bulk, m.uid]);
            else setSel(m.uid);
          }} style={{ color: 'var(--ink)', alignItems: 'center', position: 'relative' }}>
            <span role="button" title="즐겨찾기" style={{ position: 'absolute', left: 6, top: 4, color: m.fav ? '#ffd24a' : 'var(--muted)', cursor: 'pointer' }} onClick={e => { e.stopPropagation(); updateSlot(s => { const t = storageOf(s.meta).mons.find(x => x.uid === m.uid); if (t) t.fav = !t.fav || undefined; }); }}>{m.fav ? '★' : '☆'}</span>
            <span className="num" style={{ fontSize: 11, alignSelf: 'flex-end' }}>Lv.{m.level}</span>
            <Sprite species={m.species} size={56} shiny={m.shiny} />
            <span style={{ fontSize: 12 }}>{m.nickname ?? koSpecies(m.species)}</span>
            {m.item && <ItemIcon id={m.item} size={16} />}
            {!!m.marks && <span className="box-mark-row">{MARKS.filter((_, i) => m.marks! & (1 << i)).join('')}</span>}
          </button>
        ))}
        {box < 0 && Array.from({ length: st.capacity - st.mons.length }, (_, i) => <div key={'e' + i} className="card off" style={{ minHeight: 96 }} />)}
      </div>
      {mon && <StoredMon key={mon.uid} mon={mon} meta={meta} onClose={() => setSel(null)} />}
    </div>
  );
}

function StoredMon({ mon, meta, onClose }: { mon: Mon; meta: Meta; onClose: () => void }) {
  const [tab, setTab] = useState<'info' | 'ev' | 'moves' | 'item'>('info');
  const stats = calcStats(mon);
  const find = (m: Meta) => storageOf(m).mons.find(x => x.uid === mon.uid)!;
  return (
    <div className="box col" style={{ gap: 10 }}>
      <div className="spread">
        <div className="row">
          <Sprite species={mon.species} size={72} shiny={mon.shiny} />
          <div className="col" style={{ gap: 2 }}>
            <b>{mon.nickname ?? koSpecies(mon.species)} Lv.{mon.level}{mon.shiny ? ' ✦' : ''}</b>
            <div className="row">{species(mon.species).types.map(t => <TypeBadge key={t} type={t} />)}</div>
          </div>
        </div>
        <div className="row">
          <button className="btn small dark" onClick={() => { if (confirm(`${eul(koSpecies(mon.species))} 놓아줄까요? 지닌 도구는 가방으로 돌아가요.`)) { act(m => release(m, mon.uid)); onClose(); } }}>놓아주기</button>
          <button className="btn small" onClick={onClose}><Kbd k="Esc" />닫기</button>
        </div>
      </div>
      <div className="tabs">
        {([['info', '정보'], ['ev', '노력치'], ['moves', '기술'], ['item', '도구']] as const).map(([k, l]) => <button key={k} className={'tab' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      {tab === 'info' && (
        <div className="col" style={{ gap: 8, fontSize: 13 }}>
          <div className="row">
            <span>이상한사탕 (BP {CANDY_BP}/개)</span>
            {[1, 5, 10].map(n => <button key={n} className="btn small" disabled={mon.level >= 100 || meta.bp < CANDY_BP} onClick={() => act(m => buyCandies(m, find(m), n) > 0, '레벨이 올랐다!')}>×{n}</button>)}
          </div>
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
                <button key={o.to} className="btn small primary" disabled={meta.bp < o.price} onClick={() => act(m => evolveStored(m, find(m), o.to), `${ro(koSpecies(o.to))} 진화했다!`)}>
                  {ro(String(koSpecies(o.to)))} 진화 ({o.why}{o.price ? ` · BP ${o.price}` : ' · 무료'})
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
              <select id="st-box" value={mon.box ?? 0} onChange={e => updateSlot(s => { find(s.meta).box = +e.target.value || undefined; })}>
                {boxesOf(meta).map((b, i) => <option key={i} value={i}>{b.name}</option>)}
              </select>
            </>}
          </div>
          <label className="field">특성 <span className="tip-u" data-tip={abilityTip(mon.ability)}>{koAbility(mon.ability)}</span>
            <div className="row">
              {abilityOptions(mon).filter(a => a.id !== mon.ability).map(a => (
                <button key={a.id} className="btn small" data-tip={abilityTip(a.id)} disabled={meta.bp < a.price} onClick={() => act(m => changeAbility(m, find(m), a.id), `특성을 ${ro(koAbility(a.id))} 바꿨다!`)}>
                  {koAbility(a.id)}{a.hidden ? ' (숨겨진)' : ''} · BP {a.price}
                </button>
              ))}
            </div>
          </label>
          <label className="field">성격 (BP {NATURE_BP})
            <select id="st-nature" value={mon.nature} disabled={meta.bp < NATURE_BP} onChange={e => act(m => changeNature(m, find(m), e.target.value), `성격을 ${ro(koNature(e.target.value))} 바꿨다!`)}>
              {NATURES.map(n => <option key={n} value={n}>{koNature(n)}</option>)}
            </select>
          </label>
          <BallPicker mon={mon} meta={meta} onPick={b => act(m => changeBall(m, find(m), b.id), `${ro(b.ko)} 옮겼다!`)} />
          <label className="field">테라스탈 타입 (BP {TERA_BP})
            <select id="st-tera" value={mon.teraType} disabled={meta.bp < TERA_BP} onChange={e => act(m => changeTera(m, find(m), e.target.value), `테라스탈 타입을 ${ro(koType(e.target.value))} 바꿨다!`)}>
              {TYPES.map(t => <option key={t} value={t}>{koType(t)}</option>)}
            </select>
          </label>
<MonExtras mon={mon} onRename={name => updateSlot(s => { find(s.meta).nickname = name; })} />
        </div>
      )}
      {tab === 'ev' && (
        <div className="col" style={{ gap: 6 }}>
          <span className="num" style={{ fontSize: 12 }}>남은 노력치 {MAX_EV_TOTAL - evTotal(mon.evs)} / {MAX_EV_TOTAL} (무료)</span>
          {STAT_IDS.map(st => (
            <label key={st} className="row" style={{ flexWrap: 'nowrap', fontSize: 12 }}>
              <span style={{ width: 70 }}>{STAT_KO[st]}</span>
              <input id={`sev-${st}`} type="range" min={0} max={252} step={4} value={mon.evs[st]} onChange={e => updateSlot(s => setEv(find(s.meta), st, +e.target.value))} />
              <span className="num" style={{ width: 32, textAlign: 'right' }}>{mon.evs[st]}</span>
            </label>
          ))}
          <button className="btn small" onClick={() => updateSlot(s => STAT_IDS.forEach(st => setEv(find(s.meta), st, 0)))}>초기화</button>
        </div>
      )}
      {tab === 'moves' && <MoveEditor mon={mon} meta={meta} find={find} />}
      {tab === 'item' && <ItemEditor mon={mon} meta={meta} find={find} />}
    </div>
  );
}

function MoveEditor({ mon, meta, find }: { mon: Mon; meta: Meta; find: (m: Meta) => Mon }) {
  const [slot, setSlot] = useState(0);
  const [q, setQ] = useState('');
  const [only, setOnly] = useState<'all' | 'owned'>('all');
  const all = useMemo(() => learnableMoves(mon), [mon.species, mon.level]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = all
    .filter(x => !q || koMove(x.id).includes(q))
    .filter(x => only === 'all' || knows(mon, x.id))
    .sort((a, b) => Number(knows(mon, b.id)) - Number(knows(mon, a.id)) || koMove(a.id).localeCompare(koMove(b.id)));
  return (
    <div className="col" style={{ gap: 8 }}>
      <span className="muted" style={{ fontSize: 12 }}>바꿀 칸을 고른 뒤 아래 목록에서 기술을 고르세요. 한 번 산 기술은 언제든 무료로 다시 배울 수 있어요.</span>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 6 }}>
        {[0, 1, 2, 3].map(i => {
          const m = mon.moves[i];
          const mv = m && Dex.moves.get(m.id);
          return (
            <button key={i} className={'btn small' + (slot === i ? ' primary' : '')} onClick={() => setSlot(i)} data-tip={m ? moveTip(m.id) : undefined}>
              {m ? <>{koMove(m.id)} <TypeBadge type={mv!.category === 'Status' ? 'Status' : mv!.type} /></> : '빈 칸'}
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
              <TypeBadge type={mv.category === 'Status' ? 'Status' : mv.type} />
              <span className="grow tip-u" data-tip={moveTip(id)}>{koMove(id)}</span>
              <span className="muted">{SOURCE_KO[source]} · {mv.basePower ? `위력 ${mv.basePower}` : '변화'}</span>
              {inUse ? <span className="muted" style={{ width: 92, textAlign: 'center' }}>사용 중</span>
                : owned ? <button className="btn small" style={{ width: 92 }} onClick={() => { updateSlot(s => setMove(find(s.meta), slot, id)); sfx('level'); }}>배우기</button>
                : <button className="btn small primary" style={{ width: 92 }} disabled={meta.bp < price} onClick={() => act(m => { const t = find(m); if (!buyMove(m, t, id, source)) return false; setMove(t, slot, id); }, `${eul(koMove(id))} 배웠다!`)}>{price ? `BP ${price}` : '무료'}</button>}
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
      {!bag.length && <p className="muted" style={{ fontSize: 12 }}>가방이 비어 있어요. BP 상점에서 도구를 살 수 있어요. <button className="btn small" onClick={() => go('bpshop')}>BP 상점</button></p>}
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
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<'held' | 'mega' | 'z'>('held');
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
        <h1>BP 상점</h1>
        <div className="row"><span className="chip">BP {meta.bp}</span><button className="btn" onClick={() => go('storage')}>외부 박스</button><button className="btn" onClick={() => go('lobby')}><Kbd k="Esc" />돌아가기</button></div>
      </div>
      <div className="box spread">
        <div className="col" style={{ gap: 2 }}>
          <b>외부 박스 확장 (+1칸)</b>
          <span className="muted" style={{ fontSize: 12 }}>지금 {st.capacity}칸 · 최대 {STORAGE_MAX}칸</span>
        </div>
        <button className="btn primary" disabled={st.capacity >= STORAGE_MAX || meta.bp < ePrice} onClick={() => act(m => expand(m), '외부 박스가 넓어졌다!')}>BP {ePrice}</button>
      </div>
      <div className="box row" style={{ gap: 8, fontSize: 12 }}>
        <span className="grow">BP는 배틀 시설(타워·하우스·팩토리·룰렛·난관·월드 토너먼트·운빨 대전)과 등반에서 벌 수 있어요.</span>
        <button className="btn small" onClick={() => go('records')}>🏅 시설 기록</button>
      </div>
      <CardThemes meta={meta} />
      <p className="muted" style={{ fontSize: 12 }}>산 도구는 가방에 들어가고, 외부 박스에서 포켓몬에게 줄 수 있어요. 기술은 외부 박스의 기술 탭에서 바로 살 수 있어요.</p>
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
              <button className="btn small primary" disabled={meta.bp < price} onClick={() => act(m => buyItem(m, k), `${eul(itemName(k))} 샀다!`)}>BP {price}</button>
            </div>
          );
        })}
      </div>
      <PadNav onBack={() => go('lobby')} />
      {touchPad() && <div style={{ height: 190 }} />}
    </div>
  );
}

/** Move the Pokemon into another ball (BP). */
function BallPicker({ mon, meta, onPick }: { mon: Mon; meta: Meta; onPick: (b: BallDef) => void }) {
  const cur = mon.ball ?? 'pokeball';
  return (
    <div className="col" style={{ gap: 4 }}>
      <span>볼 · 지금 <b>{ballDef(cur).ko}</b> <span className="muted" style={{ fontSize: 11 }}>(전투에서 꺼낼 때의 볼과 이펙트)</span></span>
      <div className="row" style={{ gap: 4 }}>
        {BALLS.map(b => (
          <button key={b.id} className={'btn small' + (b.id === cur ? ' primary' : '')} title={`${b.ko} · BP ${b.price}`} disabled={b.id === cur || meta.bp < b.price}
            onClick={() => { if (confirm(`${ro(b.ko)} 옮길까요? (BP ${b.price})`)) onPick(b); }} style={{ padding: '2px 4px', display: 'flex', alignItems: 'center', gap: 2 }}>
            <img src={ballIcon(b.id)} alt={b.ko} width={24} height={24} style={{ imageRendering: 'pixelated' }} /><span style={{ fontSize: 10 }}>{b.price}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Trainer card backgrounds: buy with BP, then use one (friends see it on your card). */
function CardThemes({ meta }: { meta: Meta }) {
  const owned = new Set(['default', ...(meta.cardThemes ?? [])]);
  const cur = meta.card?.theme ?? 'default';
  return (
    <div className="box col" style={{ gap: 6 }}>
      <b>트레이너 카드 배경</b>
      {[['상점 배경', CARD_THEMES.filter(t => !t.ach)], [`업적 배경 (${CARD_THEMES.filter(t => t.ach && t.ok!(meta)).length}/${CARD_THEMES.filter(t => t.ach).length} · 업적을 달성하면 열려요)`, CARD_THEMES.filter(t => t.ach)]].map(([title, list]) => (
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
              {have ? <button className="btn small" disabled={cur === t.id} onClick={() => updateSlot(s => { s.meta.card = { showcase: s.meta.card?.showcase ?? [], ...s.meta.card, theme: t.id }; })}>{cur === t.id ? '사용 중' : '사용'}</button>
                : locked ? <span className="muted" style={{ fontSize: 11 }}>🔒 조건을 달성하면 열려요</span>
                : <button className="btn small primary" disabled={meta.bp < t.price} onClick={() => act(m => { if (m.bp < t.price) return false; m.bp -= t.price; (m.cardThemes ??= []).push(t.id); }, `${t.name} 배경을 샀다!`)}>BP {t.price}</button>}
            </div>
          );
        })}
      </div>
      </div>
      ))}
    </div>
  );
}
