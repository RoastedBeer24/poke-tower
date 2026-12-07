// 기묘한 조합 도감 (완전 운빨 대전): funny Pokemon + ability / Pokemon + move pairings that only random sets make, recorded
// when the Pokemon was part of a won battle (a move only once it was actually used). Each new entry pays a little TP.
import type { Meta, Mon } from '../types';
import { addTp } from '../tp';
import { Dex, species, koSpecies, koAbility, koMove, moveLearners } from '../dex';
import { learnableMoves } from '../storage';
import { eul } from '../battle/josa';
import type { FeedEvent } from '../battle/controller';

export const ODD_BP = 20;
export interface OddFind { key: string; label: string; why: string; species: string }
export interface OddEntry { label: string; why: string; species: string; at: number }

/** Abilities that make a weak Pokemon absurd. */
const POWER = ['hugepower', 'purepower', 'wonderguard', 'speedboost', 'moody', 'shadowtag', 'parentalbond', 'magicguard', 'protean', 'libero', 'beastboost', 'adaptability', 'simple', 'contrary', 'sheerforce', 'technician', 'toughclaws', 'multiscale', 'regenerator', 'unaware', 'imposter'];
/** Abilities that cripple a strong one. */
const BURDEN = ['truant', 'slowstart', 'defeatist', 'klutz', 'stall', 'normalize', 'zenmode', 'emergencyexit', 'wimpout'];
/** Abilities that belong to one type: on a Pokemon that type hits hard, it reads like a joke (불꽃몸 배바닐라). */
const THEME: Record<string, string[]> = {
  Fire: ['flashfire', 'flamebody', 'blaze', 'drought', 'magmaarmor', 'steamengine', 'wellbakedbody', 'heatproof'],
  Water: ['waterabsorb', 'swiftswim', 'drizzle', 'torrent', 'stormdrain', 'waterbubble', 'waterveil', 'dryskin', 'hydration', 'raindish'],
  Ice: ['icebody', 'snowcloak', 'slushrush', 'snowwarning', 'refrigerate', 'icescales'],
  Electric: ['voltabsorb', 'motordrive', 'lightningrod', 'static', 'electricsurge', 'galvanize', 'plus', 'minus'],
  Grass: ['sapsipper', 'chlorophyll', 'overgrow', 'grassysurge', 'leafguard', 'flowerveil', 'harvest'],
  Ground: ['sandforce', 'sandrush', 'sandstream', 'sandspit', 'sandveil', 'eartheater'],
  Flying: ['aerilate', 'galewings'],
  Fighting: ['ironfist', 'guts', 'justified'],
  Bug: ['swarm', 'shielddust', 'compoundeyes'],
  Ghost: ['cursedbody', 'wanderingspirit', 'perishbody', 'mummy'],
  Fairy: ['pixilate', 'mistysurge', 'cutecharm'],
  Psychic: ['psychicsurge', 'telepathy', 'magicbounce'],
};
/** Moves that do nothing, on a Pokemon of legend. */
const JOKE_MOVES = ['splash', 'celebrate', 'holdhands', 'happyhour', 'teatime', 'tailwhip', 'growl'];

const bst = (sp: string) => species(sp).bst;
const hasAbility = (sp: string, ab: string) => Object.values(species(sp).abilities as unknown as Record<string, string>).some(x => Dex.abilities.get(x).id === ab);
const weakTo = (sp: string, type: string) => Dex.getImmunity(type, species(sp).types) && Dex.getEffectiveness(type, species(sp).types) > 0;
const TYPE_KO: Record<string, string> = { Fire: '불꽃', Water: '물', Ice: '얼음', Electric: '전기', Grass: '풀', Ground: '땅', Flying: '비행', Fighting: '격투', Bug: '벌레', Ghost: '고스트', Fairy: '페어리', Psychic: '에스퍼' };

/** Why this Pokemon + ability is a funny pairing (null: it is not). */
export function oddAbility(sp: string, ab: string): string | null {
  if (hasAbility(sp, ab)) return null;
  const s = species(sp);
  if (POWER.includes(ab) && (s.bst <= 400 || s.baseStats.atk <= 50 && ['hugepower', 'purepower'].includes(ab))) return '약한 포켓몬에게 너무 센 특성';
  if (BURDEN.includes(ab) && s.bst >= 500) return '강한 포켓몬의 발목을 잡는 특성';
  for (const [type, list] of Object.entries(THEME)) if (list.includes(ab) && weakTo(sp, type)) return `${TYPE_KO[type]}에 약한데 ${TYPE_KO[type]}의 특성`;
  return null;
}
/** Why this Pokemon + move is a funny pairing (null: it is not). */
export function oddMove(m: Pick<Mon, 'species' | 'level'>, mv: string): string | null {
  const move = Dex.moves.get(mv);
  if (!move.exists || learnableMoves(m as Mon).some(x => x.id === move.id)) return null;
  if (JOKE_MOVES.includes(move.id) && bst(m.species) >= 580) return '전설급이 쓰는 아무 효과 없는 기술';
  // A weak Pokemon (잉어킹, 깨비참...) with someone's signature move or a huge attack.
  if (bst(m.species) > 400) return null;
  const n = moveLearners(move.id);
  if (n > 0 && n <= 3 && move.category !== 'Status') return '약한 포켓몬이 쓰는 다른 포켓몬의 전용기';
  if (move.basePower >= 120 || ['shellsmash', 'geomancy', 'quiverdance', 'shiftgear'].includes(move.id)) return '약한 포켓몬의 필살기';
  return null;
}

export const oddLabelAbility = (sp: string, ab: string) => `${koAbility(ab)} ${koSpecies(sp)}`;
export const oddLabelMove = (sp: string, mv: string) => `${eul(koMove(mv))} 쓰는 ${koSpecies(sp)}`;

/** Watches one side of a battle: who came out, which moves they used. */
export class OddTracker {
  private out = new Set<number>();
  private used = new Map<number, Set<string>>();
  constructor(private side: string) {}
  see(evs: FeedEvent[]) {
    for (const e of evs) {
      if (e.t === 'switch' && e.side === this.side) this.out.add(e.index);
      if (e.t === 'move' && e.side === this.side) { this.out.add(e.index); (this.used.get(e.index) ?? this.used.set(e.index, new Set()).get(e.index)!).add(e.move); }
    }
  }
  /** The funny pairings of a won battle, by team order. */
  finds(team: Mon[]): OddFind[] {
    const out: OddFind[] = [];
    team.forEach((m, i) => {
      if (!this.out.has(i)) return;
      const why = oddAbility(m.species, m.ability);
      if (why) out.push({ key: `a:${species(m.species).id}:${m.ability}`, label: oddLabelAbility(m.species, m.ability), why, species: m.species });
      for (const mv of this.used.get(i) ?? []) {
        const w = oddMove(m, mv);
        if (w) out.push({ key: `m:${species(m.species).id}:${Dex.moves.get(mv).id}`, label: oddLabelMove(m.species, mv), why: w, species: m.species });
      }
    });
    return out;
  }
}

/** New entries go into the book and pay TP; returns the new ones. */
export function recordOdd(meta: Meta, finds: OddFind[]): OddFind[] {
  const book = (meta.oddDex ??= {});
  const fresh = finds.filter((f, i) => !book[f.key] && finds.findIndex(g => g.key === f.key) === i);
  for (const f of fresh) book[f.key] = { label: f.label, why: f.why, species: f.species, at: Date.now() };
  addTp(meta, fresh.length * ODD_BP, 'facility');
  return fresh;
}
