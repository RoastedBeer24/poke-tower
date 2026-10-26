import { eul } from '../../game/battle/josa';
import { MonExtras } from './MonExtras';
import { passiveOf, passiveUnlocked } from '../../game/passives';
import { Synergy } from './Synergy';
import { Hint } from './Hint';
import { useState } from 'react';
import type { Mon, Run, StatId } from '../../game/types';
import { STAT_IDS } from '../../game/types';
import { koSpecies, koMove, koAbility, koNature, koItem, species, Dex, expForLevel, relearnable, koType, abilityTip, eggMoves, baseForm } from '../../game/dex';
import { calcStats, maxHp, setEv, evTotal, MAX_EV_TOTAL, learnMove, forget } from '../../game/mon';
import { currentSlot } from '../store';
import { boxMax } from '../../game/run';
import { Sprite } from './Sprite';
import { MoveInfo } from './MoveInfo';
import { Kbd } from './Kbd';
import { HpBar, StatusTag, TypeBadge, ItemIcon } from './bits';
import { sfx } from '../audio';
import { itemName, itemDesc, itemDef } from '../../game/items';
import { useOn as applyItem, equip, canEquip, wouldWork, tmCost } from '../../game/bag';
import { NATURES, TYPES as ALL_TYPES } from '../../game/dex';
import type { GrowthEvent } from '../../game/mon';
import { toast } from '../store';

const STAT_KO: Record<StatId, string> = { hp: 'HP', atk: '공격', def: '방어', spa: '특수공격', spd: '특수방어', spe: '스피드' };

interface Props {
  run: Run;
  onChange: () => void;
  allowRelearn?: boolean;
  readOnly?: boolean;
  /** Solo runs: use and equip bag items from the Pokemon's own page. */
  onGrowth?: (g: GrowthEvent[]) => void;
  /** Co-op: item use goes to the host instead of changing the run here. */
  onUseItem?: (key: string, monUid: string, mode: 'use' | 'equip', extra?: string) => void;
}

export function PartyPanel({ run, onChange, allowRelearn, readOnly, onGrowth, onUseItem }: Props) {
  const [sel, setSel] = useState<string | null>(run.party[0]?.uid ?? null);
  const all = [...run.party, ...run.box];
  const mon = all.find(m => m.uid === sel) ?? run.party[0];
  const inBox = run.box.some(m => m.uid === mon?.uid);

  const move = (fn: () => void) => {
    fn();
    sfx('select');
    onChange();
  };

  return (
    <div className="col" style={{ gap: 10 }}>
      <Hint id="party" />
      <Synergy mons={run.party} />
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(118px, 1fr))' }}>
        {run.party.map((m, i) => <MonCard key={m.uid} m={m} sel={m.uid === mon?.uid} label={i === 0 ? '선두' : undefined} onClick={() => setSel(m.uid)} />)}
        {run.box.map(m => <MonCard key={m.uid} m={m} sel={m.uid === mon?.uid} label="박스" onClick={() => setSel(m.uid)} />)}
        {run.box.length < boxMax(run) && <div className="card off" style={{ alignItems: 'center', justifyContent: 'center', cursor: 'default' }}><span className="muted" style={{ fontSize: 12 }}>박스 빈칸</span></div>}
      </div>
      {mon && <MonDetail key={mon.uid} mon={mon} run={run} inBox={inBox} readOnly={readOnly} allowRelearn={allowRelearn} onChange={onChange} move={move} onGrowth={onGrowth} onUseItem={onUseItem} />}
    </div>
  );
}

function MonCard({ m, sel, label, onClick }: { m: Mon; sel: boolean; label?: string; onClick: () => void }) {
  return (
    <button className={'card' + (sel ? ' sel' : '')} onClick={() => { sfx('select'); onClick(); }} style={{ color: 'var(--ink)' }}>
      <div className="spread"><span style={{ fontSize: 11 }} className="muted">{label ?? ''}</span><span className="num" style={{ fontSize: 11 }}>Lv.{m.level}</span></div>
      <Sprite species={m.species} size={64} shiny={m.shiny} />
      <span style={{ fontSize: 12, textAlign: 'center' }}>{m.nickname ?? koSpecies(m.species)}</span>
      <HpBar hp={m.hp} max={maxHp(m)} />
      <div className="row" style={{ justifyContent: 'center', gap: 4 }}>{m.hp <= 0 ? <StatusTag status="fnt" /> : <StatusTag status={m.status} />}{m.item && <span className="tip" data-tip={`${itemName(m.item)}: ${itemDesc(m.item)}`}><ItemIcon id={m.item} size={18} /></span>}</div>
    </button>
  );
}

function MonDetail({ mon, run, inBox, readOnly, allowRelearn, onChange, move, onGrowth, onUseItem }: { mon: Mon; run: Run; inBox: boolean; readOnly?: boolean; allowRelearn?: boolean; onChange: () => void; move: (fn: () => void) => void; onGrowth?: (g: GrowthEvent[]) => void; onUseItem?: Props['onUseItem'] }) {
  const [tab, setTab] = useState<'info' | 'ev' | 'moves' | 'items'>('info');
  const [confirmRelease, setConfirmRelease] = useState(false);
  const [relearn, setRelearn] = useState(false);
  const [swap, setSwap] = useState<string | null>(null);
  const sp = species(mon.species);
  const stats = calcStats(mon);
  const nat = Dex.natures.get(mon.nature);
  const curExp = expForLevel(mon.species, mon.level);
  const nextExp = expForLevel(mon.species, mon.level + 1);
  const idx = run.party.findIndex(m => m.uid === mon.uid);

  return (
    <div className="frame col" style={{ gap: 10 }}>
      <div className="row" style={{ gap: 14, alignItems: 'flex-start' }}>
        <Sprite species={mon.species} size={112} shiny={mon.shiny} />
        <div className="col grow" style={{ gap: 4 }}>
          <div className="row"><h3>{mon.nickname ?? koSpecies(mon.species)}</h3>{mon.shiny && <span className="chip" style={{ color: 'var(--gold)' }}>색이 다름</span>}</div>
          <div className="row">{sp.types.map(t => <TypeBadge key={t} type={t} />)}<span className="muted" style={{ fontSize: 12 }}>테라스탈 {koType(mon.teraType)}</span></div>
          <span className="num" style={{ fontSize: 12 }}>Lv.{mon.level} · HP {mon.hp}/{maxHp(mon)} {mon.level < 100 ? `· 다음 레벨까지 ${nextExp - mon.exp}` : ''}</span>
          {mon.level < 100 && <div className="hp" style={{ height: 5 }}><i style={{ width: `${((mon.exp - curExp) / Math.max(1, nextExp - curExp)) * 100}%`, background: '#5aa9ff' }} /></div>}
          <MonExtras mon={mon} onRename={readOnly ? undefined : name => move(() => { mon.nickname = name; })} />
          {!readOnly && <label className="row" style={{ fontSize: 12 }}><input id={`noevo-${mon.uid}`} type="checkbox" checked={!!mon.noEvolve} onChange={e => move(() => { mon.noEvolve = e.target.checked || undefined; })} /> 이번 등반에서 진화하지 않기</label>}
          <span style={{ fontSize: 12 }}>특성 <span className="tip-u" data-tip={abilityTip(mon.ability)}>{koAbility(mon.ability)}</span>{passiveFor(mon) && <> + 패시브 <span className="tip-u" data-tip={abilityTip(passiveFor(mon)!)} style={{ color: 'var(--gold)' }}>{koAbility(passiveFor(mon)!)}</span></>} · 성격 {koNature(mon.nature)} · 도구 {mon.item ? koItem(mon.item) : '없음'}</span>
        </div>
      </div>
      <div className="tabs">
        <button className={'tab' + (tab === 'info' ? ' on' : '')} onClick={() => setTab('info')}>능력치</button>
        <button className={'tab' + (tab === 'moves' ? ' on' : '')} onClick={() => setTab('moves')}>기술</button>
        <button className={'tab' + (tab === 'ev' ? ' on' : '')} onClick={() => setTab('ev')}>노력치</button>
        {(onGrowth || onUseItem) && !readOnly && !inBox && <button className={'tab' + (tab === 'items' ? ' on' : '')} onClick={() => setTab('items')}>도구</button>}
      </div>
      {tab === 'items' && (onGrowth || onUseItem) && <MonItems mon={mon} run={run} onChange={onChange} onGrowth={onGrowth ?? (() => undefined)} onUseItem={onUseItem} />}
      {tab === 'info' && (
        <div className="col" style={{ gap: 4 }}>
          {STAT_IDS.map(st => (
            <div key={st} className="row" style={{ flexWrap: 'nowrap', fontSize: 12 }}>
              <span style={{ width: 70, color: nat.plus === st ? '#ff8a7a' : nat.minus === st ? '#7ab8ff' : undefined }}>{STAT_KO[st]}</span>
              <span className="num" style={{ width: 36, textAlign: 'right' }}>{stats[st]}</span>
              <div className="grow hp" style={{ height: 6 }}><i style={{ width: `${Math.min(100, (stats[st] / 400) * 100)}%`, background: '#5aa9ff' }} /></div>
              <span className="muted num" style={{ width: 70, fontSize: 11 }}>종족 {sp.baseStats[st]}</span>
            </div>
          ))}
        </div>
      )}
      {tab === 'moves' && (
        <div className="col" style={{ gap: 6 }}>
          {mon.moves.map((m, i) => (
            <div key={m.id} className="row" style={{ flexWrap: 'nowrap', gap: 6 }}>
              <span className="grow" style={{ minWidth: 0 }}><MoveInfo id={m.id} pp={m.pp} /></span>
              {!readOnly && i > 0 && <button className="btn small" aria-label="위로" title="위로 (전투에서 번호 순서)" onClick={() => move(() => { const t = mon.moves[i - 1]; mon.moves[i - 1] = mon.moves[i]; mon.moves[i] = t; })}>▲</button>}
              {!readOnly && mon.moves.length > 1 && <button className="btn small dark" onClick={() => move(() => forget(mon, i))}>잊기</button>}
            </div>
          ))}
          {allowRelearn && !readOnly && <button className="btn small" onClick={() => { setRelearn(!relearn); setSwap(null); }}>{relearn ? '떠올리기 닫기' : '기술 떠올리기'}</button>}
          {relearn && !swap && (
            <div className="col" style={{ gap: 4 }}>
              <span className="muted" style={{ fontSize: 12 }}>떠올릴 기술을 고르세요.{mon.moves.length >= 4 ? ' 기술이 4개라 다음에 잊을 기술을 골라요.' : ''}</span>
              <div className="move-pick" data-numkeys>
                {rememberable(mon).filter(m => !mon.moves.some(x => x.id === m)).map(m => (
                  <button key={m} className="btn small" onClick={() => (mon.moves.length >= 4 ? setSwap(m) : move(() => learnMove(mon, m)))}><MoveInfo id={m} /></button>
                ))}
              </div>
              {!rememberable(mon).some(m => !mon.moves.some(x => x.id === m)) && <span className="muted" style={{ fontSize: 12 }}>떠올릴 수 있는 기술이 없어요.</span>}
            </div>
          )}
          {relearn && swap && (
            <div className="col" style={{ gap: 4 }}>
              <span style={{ fontSize: 12 }}><b>{koMove(swap)}</b> 대신 잊을 기술을 고르세요.</span>
              <div className="move-pick" data-numkeys>
                {mon.moves.map((m, i) => (
                  <button key={m.id} className="btn small" onClick={() => { move(() => learnMove(mon, swap, i)); setSwap(null); }}><MoveInfo id={m.id} pp={m.pp} /></button>
                ))}
              </div>
              <button className="btn small dark" data-esc onClick={() => setSwap(null)}><Kbd k="Esc" />다른 기술 고르기</button>
            </div>
          )}
        </div>
      )}
      {tab === 'ev' && (
        <div className="col" style={{ gap: 6 }}>
          <span className="num" style={{ fontSize: 12 }}>남은 노력치 {MAX_EV_TOTAL - evTotal(mon.evs)} / {MAX_EV_TOTAL}</span>
          {STAT_IDS.map(st => (
            <label key={st} className="row" style={{ flexWrap: 'nowrap', fontSize: 12 }}>
              <span style={{ width: 70 }}>{STAT_KO[st]}</span>
              <input id={`ev-${mon.uid}-${st}`} type="range" min={0} max={252} step={4} value={mon.evs[st]} disabled={readOnly} onChange={e => { setEv(mon, st, +e.target.value); onChange(); }} />
              <span className="num" style={{ width: 32, textAlign: 'right' }}>{mon.evs[st]}</span>
            </label>
          ))}
          {!readOnly && <button className="btn small" onClick={() => move(() => STAT_IDS.forEach(st => setEv(mon, st, 0)))}>초기화</button>}
        </div>
      )}
      {!readOnly && (
        <div className="row">
          {!inBox && idx > 0 && <button className="btn small" onClick={() => move(() => { run.party.splice(idx, 1); run.party.unshift(mon); })}>선두로</button>}
          {!inBox && run.party.length > 1 && run.box.length < boxMax(run) && <button className="btn small" onClick={() => move(() => { run.party.splice(idx, 1); run.box.push(mon); })}>박스에 맡기기</button>}
          {!inBox && run.box.length >= boxMax(run) && <button className="btn small" onClick={() => move(() => { const b = run.box[0]; run.box[0] = mon; run.party[idx] = b; })}>박스와 교체</button>}
          {inBox && run.party.length < 6 && <button className="btn small" onClick={() => move(() => { run.box = run.box.filter(m => m.uid !== mon.uid); run.party.push(mon); })}>파티로</button>}
          {mon.item && <button className="btn small" onClick={() => move(() => { run.bag[mon.item!] = (run.bag[mon.item!] ?? 0) + 1; mon.item = undefined; })}>도구 빼기</button>}
          {(run.party.length + run.box.length > 1) && <button className="btn small dark" onClick={() => setConfirmRelease(true)}>놓아주기</button>}
        </div>
      )}
      {confirmRelease && (
        <div className="box col" style={{ gap: 8 }}>
          <p>{eul(String(mon.nickname ?? koSpecies(mon.species)))} 놓아줄까요? 다시 돌아오지 않아요.</p>
          <div className="row">
            <button className="btn primary small" onClick={() => move(() => {
              if (mon.item) run.bag[mon.item] = (run.bag[mon.item] ?? 0) + 1;
              run.party = run.party.filter(m => m.uid !== mon.uid);
              run.box = run.box.filter(m => m.uid !== mon.uid);
              if (!run.party.length && run.box.length) run.party.push(run.box.shift()!);
              setConfirmRelease(false);
            })}>놓아준다</button>
            <button className="btn small" onClick={() => setConfirmRelease(false)}>취소</button>
          </div>
        </div>
      )}
    </div>
  );
}

/** What a Pokemon Center can remind a Pokemon of: level-up moves so far, unlocked egg moves, and anything it once knew. */
const ITEM_ORDER = ['heal', 'status', 'revive', 'pp', 'level', 'evo', 'tm', 'mint', 'tera', 'ability', 'held', 'mega', 'z'];
/** Every bag item that can be used on or given to this Pokemon, in one list. */
function MonItems({ mon, run, onChange, onGrowth, onUseItem }: { mon: Mon; run: Run; onChange: () => void; onGrowth: (g: GrowthEvent[]) => void; onUseItem?: Props['onUseItem'] }) {
  const [choice, setChoice] = useState<Record<string, string>>({});
  const keys = Object.keys(run.bag).filter(k => run.bag[k] > 0 && itemDef(k).kind !== 'ball' && itemDef(k).kind !== 'key')
    .sort((a, b) => ITEM_ORDER.indexOf(itemDef(a).kind) - ITEM_ORDER.indexOf(itemDef(b).kind) || itemName(a).localeCompare(itemName(b)));
  const apply = (k: string, mode: 'use' | 'equip') => {
    if (onUseItem) {
      onUseItem(k, mon.uid, mode, choice[k] || undefined);
      sfx('confirm');
      return;
    }
    const res = mode === 'equip' ? equip(run, k, mon) : applyItem(run, k, mon, choice[k] || undefined);
    if (res.text) toast(res.text);
    sfx(res.ok ? 'confirm' : 'error');
    if (res.ok) {
      onChange();
      if (res.growth?.length) onGrowth(res.growth);
    }
  };
  if (!keys.length) return <p className="muted" style={{ fontSize: 12 }}>쓸 수 있는 도구가 없어요.</p>;
  return (
    <div className="col" style={{ gap: 4 }}>
      {mon.item && <div className="row" style={{ fontSize: 12 }}>지닌 도구: <ItemIcon id={mon.item} size={20} />{itemName(mon.item)}<button className="btn small" onClick={() => { run.bag[mon.item!] = (run.bag[mon.item!] ?? 0) + 1; mon.item = undefined; sfx('select'); onChange(); }}>도구 빼기</button></div>}
      {keys.map(k => {
        const d = itemDef(k);
        const held = d.kind === 'held' || d.kind === 'mega' || d.kind === 'z';
        return (
          <div key={k} className="row tip" data-tip={itemDesc(k)} style={{ flexWrap: 'nowrap', fontSize: 12 }}>
            <ItemIcon id={k} size={24} />
            <span className="grow">{itemName(k)} ×{run.bag[k]}</span>
            {d.kind === 'mint' && <select id={`mint-${k}`} value={choice[k] ?? ''} onChange={e => setChoice({ ...choice, [k]: e.target.value })}><option value="">성격</option>{NATURES.map(n => <option key={n} value={n}>{koNature(n)}</option>)}</select>}
            {d.kind === 'tera' && <select id={`tera-${k}`} value={choice[k] ?? ''} onChange={e => setChoice({ ...choice, [k]: e.target.value })}><option value="">타입</option>{[...ALL_TYPES, 'Stellar'].map(t => <option key={t} value={t}>{koType(t)}</option>)}</select>}
            {!held && (() => {
              const needs = (d.kind === 'mint' || d.kind === 'tera') && !choice[k];
              const works = needs || onUseItem ? true : wouldWork(run, k, mon, choice[k] || undefined);
              const cost = d.kind === 'tm' ? tmCost(mon, k.slice(3)) : 0;
              const label = d.kind === 'tm' ? (cost === null ? '배울 수 없음' : cost ? `배우기 (${cost.toLocaleString()}원)` : '배우기') : works ? '사용' : '효과 없음';
              return <button className="btn small" disabled={needs || !works} onClick={() => apply(k, 'use')}>{label}</button>;
            })()}
            {canEquip(k) && <button className="btn small" onClick={() => apply(k, 'equip')}>지니게 하기</button>}
          </div>
        );
      })}
    </div>
  );
}

function rememberable(mon: Mon): string[] {
  const meta = currentSlot()?.meta;
  const egg = meta?.eggMoves.includes(baseForm(mon.species)) ? eggMoves(mon.species) : [];
  return [...new Set([...relearnable(mon.species, mon.level), ...egg, ...(mon.learned ?? [])])];
}

/** The passive shown for a party member: the one it carries, or the unlocked one for its line. */
function passiveFor(mon: Mon): string | undefined {
  return mon.passive ?? (passiveUnlocked(currentSlot()?.meta, mon.species) ? passiveOf(mon.species) : undefined);
}
