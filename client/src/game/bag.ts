import type { Mon, Run } from './types';
import { itemDef, itemName } from './items';
import { maxHp, maxPP, setLevel, healMon, isFainted, type GrowthEvent } from './mon';
import { evolutions, evoConditionMet, tmMoves, levelMoves, species, toID, koSpecies, koMove, bst, baseForm } from './dex';
import { starterCost } from './meta';
import { isRare } from './passives';
import { isNight } from './daylight';
import { eun, eul } from './battle/josa';

export interface UseResult {
  ok: boolean;
  text: string;
  growth?: GrowthEvent[];
}

function consume(run: Run, key: string) {
  run.bag[key]--;
  if (run.bag[key] <= 0) delete run.bag[key];
}

/** Base stat total of the strongest final evolution this Pokemon can still reach (itself if fully evolved). */
function finalBst(id: string): number {
  let best = 0;
  const walk = (sp: string, depth: number) => {
    const evos = (species(sp).evos ?? []).map(toID).filter(e => species(e).exists && !species(e).isNonstandard);
    if (!evos.length || depth > 4) { best = Math.max(best, bst(sp)); return; }
    for (const e of evos) walk(e, depth + 1);
  };
  walk(species(id).id, 0);
  return best;
}
/**
 * Money a TM costs to use on this Pokemon: 0 if it can learn the move normally; for a move outside
 * its learnset, the final evolution's base stat total x10 + the line's starter cost x800 (rounded to 100).
 * null if it never can: restricted / mythical / sub-legendary / rare and 600-BST lines (the same
 * classes as passive pricing, isRare).
 */
export function tmCost(mon: Mon, move: string): number | null {
  const learnable = new Set([...tmMoves(mon.species), ...levelMoves(mon.species).map(([, m]) => m)]);
  if (learnable.has(move)) return 0;
  if (isRare(mon.species)) return null;
  return Math.round((finalBst(mon.species) * 10 + starterCost(baseForm(mon.species)) * 800) / 100) * 100;
}

export function canEquip(key: string) {
  const k = itemDef(key).kind;
  return k === 'held' || k === 'mega' || k === 'z' || (k === 'evo' && key !== 'linkingcord' && !key.endsWith('stone'));
}

export function equip(run: Run, key: string, mon: Mon): UseResult {
  if (!canEquip(key)) return { ok: false, text: '지닐 수 없는 도구예요.' };
  consume(run, key);
  if (mon.item) run.bag[mon.item] = (run.bag[mon.item] ?? 0) + 1;
  mon.item = key;
  return { ok: true, text: `${eun(koSpecies(mon.species))} ${eul(itemName(key))} 지녔다.` };
}

/** Use a bag item on a Pokemon outside battle. `extra` carries a chosen nature / tera type. */
export function useOn(run: Run, key: string, mon: Mon, extra?: string): UseResult {
  const d = itemDef(key);
  const nm = koSpecies(mon.species);
  switch (d.kind) {
    case 'heal': {
      if (isFainted(mon)) return { ok: false, text: '기절한 포켓몬에게는 쓸 수 없어요.' };
      if (mon.hp >= maxHp(mon) && !(d.cure && mon.status)) return { ok: false, text: '효과가 없을 것 같아요.' };
      mon.hp = Math.min(maxHp(mon), mon.hp + d.heal!);
      if (d.cure) mon.status = undefined;
      consume(run, key);
      return { ok: true, text: `${nm}의 체력이 회복되었다!` };
    }
    case 'status':
      if (!mon.status) return { ok: false, text: '효과가 없을 것 같아요.' };
      mon.status = undefined;
      consume(run, key);
      return { ok: true, text: `${nm}의 상태이상이 나았다!` };
    case 'revive':
      if (!isFainted(mon)) return { ok: false, text: '기절하지 않은 포켓몬이에요.' };
      mon.hp = Math.max(1, Math.floor(maxHp(mon) * d.revive!));
      mon.status = undefined;
      consume(run, key);
      return { ok: true, text: `${eun(nm)} 기운을 되찾았다!` };
    case 'pp':
      if (mon.moves.every(m => m.pp >= maxPP(m.id))) return { ok: false, text: '효과가 없을 것 같아요.' };
      for (const m of mon.moves) m.pp = Math.min(maxPP(m.id), m.pp + d.pp!);
      consume(run, key);
      return { ok: true, text: `${nm}의 PP가 회복되었다!` };
    case 'level': {
      if (mon.level >= 100) return { ok: false, text: '이미 최고 레벨이에요.' };
      consume(run, key);
      const wasFainted = isFainted(mon);
      if (wasFainted) mon.hp = 1;
      const growth = setLevel(mon, mon.level + 1);
      if (wasFainted) mon.hp = 0;
      return { ok: true, text: `${nm}의 레벨이 올랐다!`, growth };
    }
    case 'evo': {
      const evos = evolutions(mon.species).filter(e =>
        key === 'linkingcord' ? e.by === 'trade' && (!e.item || e.item === toID(mon.item ?? '')) : e.by === 'item' && e.item === key && evoConditionMet(e, mon, isNight()),
      );
      if (!evos.length) {
        if (canEquip(key)) return equip(run, key, mon);
        return { ok: false, text: '효과가 없을 것 같아요.' };
      }
      consume(run, key);
      const held = key === 'linkingcord' && evos[0].item ? mon.item : undefined;
      if (held) mon.item = undefined;
      return { ok: true, text: '', growth: [{ kind: 'evolve', mon: mon.uid, options: evos.map(e => e.to), paid: { item: key, held } }] };
    }
    case 'tm': {
      const move = key.slice(3);
      if (mon.moves.some(m => m.id === move)) return { ok: false, text: '이미 알고 있는 기술이에요.' };
      const cost = tmCost(mon, move);
      if (cost === null) return { ok: false, text: `${eun(nm)} ${eul(koMove(move))} 배울 수 없어요. (초전설·환상·준전설·희귀 포켓몬과 600족은 원래 배울 수 없는 기술을 배울 수 없어요)` };
      if (run.money < cost) return { ok: false, text: `원래 배울 수 없는 기술이라 ${cost.toLocaleString()}원이 필요해요.` };
      run.money -= cost;
      consume(run, key);
      return { ok: true, text: '', growth: [{ kind: 'learn', mon: mon.uid, move, paid: { item: key, money: cost } }] };
    }
    case 'mint':
      if (!extra) return { ok: false, text: '성격을 골라 주세요.' };
      if (extra === mon.nature) return { ok: false, text: '이미 그 성격이에요.' };
      mon.nature = extra;
      consume(run, key);
      return { ok: true, text: `${nm}의 성격이 바뀌었다!` };
    case 'tera':
      if (!extra) return { ok: false, text: '타입을 골라 주세요.' };
      if (extra === mon.teraType) return { ok: false, text: '이미 그 테라스탈 타입이에요.' };
      mon.teraType = extra;
      consume(run, key);
      return { ok: true, text: `${nm}의 테라스탈 타입이 바뀌었다!` };
    case 'ability': {
      const ab = species(mon.species).abilities;
      if (key === 'abilitypatch') {
        if (!ab.H || toID(ab.H) === mon.ability) return { ok: false, text: '효과가 없을 것 같아요.' };
        mon.ability = toID(ab.H);
      } else {
        const a0 = toID(ab[0]);
        const a1 = ab[1] ? toID(ab[1]) : null;
        if (!a1) return { ok: false, text: '바꿀 수 있는 특성이 없어요.' };
        if (mon.ability !== a0 && mon.ability !== a1) return { ok: false, text: '숨겨진 특성은 특성캡슐로 바꿀 수 없어요.' };
        mon.ability = mon.ability === a0 ? a1 : a0;
      }
      consume(run, key);
      return { ok: true, text: `${nm}의 특성이 바뀌었다!` };
    }
    case 'held':
    case 'mega':
    case 'z':
      return equip(run, key, mon);
    default:
      return { ok: false, text: '지금은 쓸 수 없어요.' };
  }
}

export function fullHeal(run: Run) {
  for (const m of run.party) healMon(m);
}

/** Would using this item on this Pokemon do anything? (A dry run on copies, so nothing changes.) */
export function wouldWork(run: Run, key: string, mon: Mon, extra?: string): boolean {
  const r = structuredClone({ bag: run.bag, party: run.party, box: run.box, money: run.money }) as Run;
  const m = [...r.party, ...r.box].find(x => x.uid === mon.uid);
  if (!m) return false;
  try { return useOn({ ...run, ...r } as Run, key, m, extra).ok; } catch { return false; }
}
