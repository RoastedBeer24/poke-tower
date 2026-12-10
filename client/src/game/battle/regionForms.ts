// Regional forms of the 포모나 region (the owner's 리전폼 구상안, first planned for a Minecraft server): new formes added to the
// simulator's Pokedex like Alolan or Galarian ones. custom.ts imports this first, so the data is in place before anything
// reads it. Sprites: tools/regionforms.py → public/pokemon/[back/][shiny/]<num>-pomona (ui/assets.ts LOCAL_MONS).
/* eslint-disable @typescript-eslint/no-explicit-any */
import { Dex } from '@pkmn/sim';

const P = Dex.data.Pokedex as any;
const FD = Dex.data.FormatsData as any;

interface RegionForm {
  base: string;
  forme: string;
  types: string[];
  abilities: Record<string, string>;
  baseStats: Record<'hp' | 'atk' | 'def' | 'spa' | 'spd' | 'spe', number>;
  /** How it evolves from the base form's pre-evolution: the same item as the original, with a condition. */
  evo?: { from: string; item: string; condition: string; night?: boolean; faints?: number; friendship?: number; moveType?: string; trade?: boolean };
  /** Counted with the rare classes (passives.ts passivePrice: facility limits, scout special individuals). */
  rare?: boolean;
  /** Learnset: the original's, minus `drop`, plus `level` (all at Lv.1 for a stone evolution) and `machine`. */
  drop: string[];
  level: string[];
  /** Moves learnt on evolving (level 0, like Tsareena's Trop Kick). */
  evoMoves?: string[];
  machine: string[];
}

export const REGION_FORMS: Record<string, RegionForm> = {
  // 몽얌나 (포모나의 모습): Ghost / Fire. "Its high body heat keeps it always in fitful sleep; the smoke of its suffering
  // spreads fear all around." Evolves from Munna with a Moon Stone at night. 공포가스 was made for it.
  musharnapomona: {
    base: 'musharna', forme: 'Pomona', types: ['Ghost', 'Fire'],
    abilities: { 0: 'Cursed Body', 1: 'Oblivious', H: 'Levitate' },
    baseStats: { hp: 96, atk: 44, def: 55, spa: 117, spd: 106, spe: 69 },
    evo: { from: 'munna', item: 'Moon Stone', condition: 'at night', night: true },
    drop: ['psybeam', 'psychicterrain', 'expandingforce', 'zenheadbutt', 'mistyexplosion', 'moonblast', 'dazzlinggleam', 'storedpower'],
    level: ['terrorgas', 'hex', 'willowisp', 'ember', 'mysticalfire', 'infernalparade', 'nightshade', 'curse', 'spite'],
    machine: ['flamethrower', 'fireblast', 'heatwave', 'overheat', 'flamecharge', 'burningjealousy', 'scorchingsands', 'willowisp', 'hex',
      'darkpulse', 'nastyplot', 'nightshade', 'spite', 'curse', 'destinybond', 'bittermalice', 'sunnyday', 'terrorgas'],
  },
  // 아쿠스타 (포모나의 모습): Dark / Psychic, a living shuriken. "Its core cracked and lost most of its psychic power; to survive
  // it changed and turned vicious." Evolves from a Staryu that has fainted 10 times or more, with a Water Stone (Mon.faints).
  // 기습수리검 was made for it.
  starmiepomona: {
    base: 'starmie', forme: 'Pomona', types: ['Dark', 'Psychic'],
    abilities: { 0: 'Mimicry', 1: 'Color Change', H: 'Protean' },
    baseStats: { hp: 60, atk: 100, def: 85, spa: 65, spd: 85, spe: 125 },
    evo: { from: 'staryu', item: 'Water Stone', condition: 'after fainting 10 times', faints: 10 },
    drop: ['brine', 'hydropump', 'surf', 'watergun', 'scald', 'dive', 'waterfall', 'waterpulse', 'whirlpool', 'flipturn', 'blizzard',
      'icebeam', 'icywind', 'avalanche', 'hail', 'raindance', 'thunder', 'thunderbolt', 'dazzlinggleam', 'meteorbeam', 'psybeam'],
    level: ['throwshuriken', 'nightslash', 'psychocut', 'suckerpunch', 'knockoff', 'feint', 'spikes', 'agility'],
    machine: ['throwshuriken', 'knockoff', 'darkpulse', 'throatchop', 'lashout', 'foulplay', 'suckerpunch', 'nightslash', 'uturn',
      'swordsdance', 'taunt', 'spikes', 'toxicspikes', 'acrobatics', 'aerialace', 'xscissor', 'zenheadbutt', 'drillrun', 'snarl', 'torment'],
  },
  // 야부엉 (포모나의 모습): Grass / Fairy, a forest druid. "To guard the forest it planted seeds in its wings and let them grow,
  // until it became one with the woods; it lures trespassers into traps and torments them." Hoothoot + a Leaf Stone.
  // 포레스트랩 was made for it.
  noctowlpomona: {
    base: 'noctowl', forme: 'Pomona', types: ['Grass', 'Fairy'],
    abilities: { 0: 'Keen Eye', 1: 'Harvest', H: 'Grassy Surge' },
    baseStats: { hp: 120, atk: 105, def: 60, spa: 31, spd: 95, spe: 41 },
    evo: { from: 'hoothoot', item: 'Leaf Stone', condition: '' },
    drop: ['airslash', 'aircutter', 'hurricane', 'skyattack', 'fly', 'bravebird', 'dualwingbeat', 'steelwing', 'defog', 'tailwind',
      'featherdance', 'confusion', 'extrasensory', 'psybeam', 'psychic', 'psychicnoise', 'storedpower', 'futuresight', 'heatwave',
      'ominouswind', 'silverwind', 'twister'],
    level: ['forestrap', 'hornleech', 'woodhammer', 'leechseed', 'ingrain', 'synthesis', 'playrough', 'grassyglide', 'spikyshield',
      'strengthsap'],
    machine: ['forestrap', 'seedbomb', 'leafblade', 'powerwhip', 'bulletseed', 'trailblaze', 'grassknot', 'solarblade', 'grassyterrain',
      'mistyterrain', 'drainingkiss', 'playrough', 'bulkup', 'swordsdance', 'knockoff', 'bodypress', 'leechseed', 'magicalleaf',
      'energyball', 'gigadrain'],
  },
  // 그라에나 (포모나의 모습): Psychic / Ice. "Polar radiation changed its body; still as violent as ever, it tries to attack
  // everything around it." Poochyena + a Dawn Stone at night.
  mightyenapomona: {
    base: 'mightyena', forme: 'Pomona', types: ['Psychic', 'Ice'],
    abilities: { 0: 'Magic Mirror', 1: 'Sheer Force', H: 'Tangled Feet' },
    baseStats: { hp: 60, atk: 105, def: 60, spa: 30, spd: 60, spe: 105 },
    evo: { from: 'poochyena', item: 'Dawn Stone', condition: 'at night', night: true },
    drop: ['firefang', 'incinerate', 'sunnyday'],
    level: ['frostfrenzy', 'icefang', 'psychicfangs', 'iceshard', 'iciclecrash', 'zenheadbutt', 'iciclespear', 'agility'],
    machine: ['psychicfangs', 'zenheadbutt', 'iciclecrash', 'iciclespear', 'iceshard', 'avalanche', 'icywind', 'snowscape', 'agility',
      'trickroom', 'lightscreen', 'reflect', 'bodyslam'],
  },
  // 독개굴 (포모나의 모습): Poison. "Living for ages in a swamp soaked with poison, its venom grew extremely strong; the
  // venom it fires at high heat and pressure melts even steel." Croagunk + a Dawn Stone. 고열맹독 is its signature.
  // It lost the Fighting type, so its fighting moves go too (Focus Blast stays as special coverage).
  toxicroakpomona: {
    base: 'toxicroak', forme: 'Pomona', types: ['Poison'],
    abilities: { 0: 'Toxic Chain', 1: 'Corrosion', H: 'Adaptability' },
    baseStats: { hp: 83, atk: 66, def: 65, spa: 126, spd: 85, spe: 65 },
    evo: { from: 'croagunk', item: 'Dawn Stone', condition: '' },
    drop: ['lowkick', 'lowsweep', 'brickbreak', 'closecombat', 'drainpunch', 'dualchop', 'focuspunch', 'poweruppunch', 'revenge',
      'reversal', 'vacuumwave', 'upperhand', 'coaching', 'bulkup', 'rocksmash', 'crosschop', 'dynamicpunch'],
    level: ['hottoxic', 'sludge', 'smog', 'clearsmog', 'acidspray', 'sludgewave', 'venomdrench', 'toxicspikes', 'acidarmor'],
    machine: ['hottoxic', 'sludgewave', 'acidspray', 'clearsmog', 'toxicspikes', 'venomdrench', 'corrosivegas', 'scald', 'mudbomb',
      'flamethrower', 'acidarmor'],
  },
  // 드래캄 (포모나의 모습): Dragon / Fire. "Living in clean water, the poison drained from its body; as it left, heat began to
  // swirl around it, and it learned to wield it." Skrelp + a Fire Stone (owner's call). 고열맹독 is its signature here (the
  // original Dragalge never learns it). Poison moves and snow weather go; its sea moves stay (it still lives in water).
  dragalgepomona: {
    base: 'dragalge', forme: 'Pomona', types: ['Dragon', 'Fire'],
    abilities: { 0: 'Flame Body', H: 'Adaptability' },
    baseStats: { hp: 65, atk: 75, def: 70, spa: 107, spd: 123, spe: 54 },
    evo: { from: 'skrelp', item: 'Fire Stone', condition: '' },
    drop: ['acid', 'poisontail', 'sludgebomb', 'toxic', 'acidspray', 'gunkshot', 'sludgewave', 'toxicspikes', 'venomdrench',
      'venoshock', 'hail', 'snowscape'],
    level: ['hottoxic', 'ember', 'dragonbreath', 'incinerate', 'willowisp', 'flamethrower', 'heatwave'],
    machine: ['hottoxic', 'flamethrower', 'fireblast', 'heatwave', 'overheat', 'willowisp', 'flamecharge', 'scorchingsands',
      'burningjealousy', 'sunnyday', 'dragonbreath', 'breakingswipe'],
  },
  // 달코퀸 (포모나의 모습): Grass / Fairy. "It picked up people's jewellery to adorn itself, and its nature changed; its strength
  // is the same as ever, so beware its kicks." Steenee levelling up with friendship 220+ while it knows a Fairy move.
  // 여왕의광채 (hidden) and 퀸즈힐 (learnt on evolving) are its own (owner's designs, custom.ts).
  tsareenapomona: {
    base: 'tsareena', forme: 'Pomona', types: ['Grass', 'Fairy'],
    abilities: { 0: 'Queenly Majesty', 1: 'Pixilate', H: 'Queenly Radiance' },
    baseStats: { hp: 72, atk: 120, def: 98, spa: 50, spd: 98, spe: 72 },
    evo: { from: 'steenee', item: '', condition: 'with high friendship while knowing a Fairy-type move', friendship: 220, moveType: 'Fairy' },
    drop: [],
    evoMoves: ['queensheels'],
    level: ['playrough', 'drainingkiss', 'charm', 'disarmingvoice'],
    machine: ['playrough', 'spiritbreak', 'dazzlinggleam', 'mistyterrain', 'drainingkiss', 'charm', 'facade', 'knockoff'],
  },
  // 스완나 (포모나의 모습): Water / Fairy. "As its bond with people deepened it groomed itself ever more beautifully; it can no
  // longer fly freely, but it seems content." Ducklett levelling up with friendship 220+ while it knows a Fairy move.
  // 매지컬멜로디 is learnt on evolving. It lost the Flying type: its flying attacks and Fly / Tailwind go (it still preens:
  // Roost, Defog, Feather Dance stay). Its battle sprite keeps only the original's idle breathing (no wing-spreading flight).
  swannapomona: {
    base: 'swanna', forme: 'Pomona', types: ['Water', 'Fairy'],
    abilities: { 0: 'Misty Surge', H: 'Fairy Aura' },
    baseStats: { hp: 115, atk: 37, def: 63, spa: 102, spd: 103, spe: 68 },
    evo: { from: 'ducklett', item: '', condition: 'with high friendship while knowing a Fairy-type move', friendship: 220, moveType: 'Fairy' },
    drop: ['wingattack', 'aerialace', 'airslash', 'bravebird', 'hurricane', 'acrobatics', 'aircutter', 'fly', 'skyattack', 'steelwing',
      'pluck', 'tailwind'],
    evoMoves: ['magicalmelody'],
    level: ['disarmingvoice', 'drainingkiss', 'alluringvoice', 'dazzlinggleam', 'mistyterrain', 'moonblast', 'calmmind'],
    machine: ['magicalmelody', 'moonblast', 'dazzlinggleam', 'mistyterrain', 'drainingkiss', 'calmmind', 'mistyexplosion', 'healpulse',
      'charm'],
  },
  // 독케일 (포모나의 모습): Poison / Ice. "It changed as it adapted to the polar cold; its venom is as strong as ever, so beware of
  // touching it." Cascoon + an Ice Stone (owner's call). 빙설의춤 at Lv.1. Sun moves go.
  dustoxpomona: {
    base: 'dustox', forme: 'Pomona', types: ['Poison', 'Ice'],
    abilities: { 0: 'Ice Body', 1: 'Shield Dust', H: 'Ice Scales' },
    baseStats: { hp: 70, atk: 95, def: 55, spa: 95, spd: 90, spe: 70 },
    evo: { from: 'cascoon', item: 'Ice Stone', condition: '' },
    drop: ['sunnyday', 'solarbeam'],
    level: ['icedance', 'powdersnow', 'icywind', 'aurorabeam', 'mist', 'haze', 'icebeam'],
    machine: ['icedance', 'icebeam', 'blizzard', 'icywind', 'freezedry', 'snowscape', 'auroraveil', 'haze', 'toxicspikes', 'sludgewave'],
  },  // 루카리오 (포모나의 모습): Ground / Ghost, Anubis. "Once worshipped as a god in an ancient kingdom; time took most of its power,
  // but what is left is enough to live on." Riolu traded holding a Reaper Cloth (owner's call); a rare class (catch rate 3).
  // 결전대비 is learnt on evolving; the aura and steel moves are gone.
  lucariopomona: {
    base: 'lucario', forme: 'Pomona', types: ['Ground', 'Ghost'],
    abilities: { 0: 'Wandering Spirit', 1: 'Mummy', H: 'Guard Dog' },
    baseStats: { hp: 70, atk: 85, def: 85, spa: 85, spd: 85, spe: 70 },
    evo: { from: 'riolu', item: 'Reaper Cloth', condition: 'traded holding a Reaper Cloth', trade: true },
    rare: true,
    drop: ['aurasphere', 'metalclaw', 'meteormash', 'metalsound', 'flashcannon', 'steelbeam', 'magnetrise'],
    evoMoves: ['finalstand'],
    level: ['shadowbone', 'shadowclaw', 'bulldoze', 'sandattack', 'curse', 'earthpower'],
    machine: ['shadowbone', 'earthpower', 'earthquake', 'shadowball', 'phantomforce', 'sandstorm', 'curse', 'destinybond', 'poltergeist', 'highhorsepower'],
  },  // 아마루르가 (포모나의 모습): Ice / Water. "It lived in the water for ages and so escaped extinction; gentle by nature, it is not
  // strong." Amaura + a Water Stone (owner's call; the original still evolves at Lv.39). 큐어레인 at Lv.1; its rock attacks go.
  auroruspomona: {
    base: 'aurorus', forme: 'Pomona', types: ['Ice', 'Water'],
    abilities: { 0: 'Refrigerate', H: 'Drizzle' },
    baseStats: { hp: 123, atk: 57, def: 87, spa: 99, spd: 117, spe: 38 },
    evo: { from: 'amaura', item: 'Water Stone', condition: '' },
    drop: ['rockblast', 'rockslide', 'rocktomb', 'stoneedge', 'meteorbeam', 'rockpolish', 'stealthrock', 'sandstorm'],
    level: ['curerain', 'watergun', 'aquaring', 'bubblebeam', 'surf', 'raindance', 'lifedew', 'hydropump'],
    machine: ['curerain', 'surf', 'hydropump', 'scald', 'whirlpool', 'lifedew', 'chillingwater', 'muddywater', 'raindance', 'waterpulse'],
  },


};
export const REGION_FORM_IDS = Object.keys(REGION_FORMS);
// Shadow Bone is "Past" in Gen 9; 포모나 루카리오 learns it, so it is back (Alolan Marowak's signature returns with it).
(Dex.data.Moves as any).shadowbone = { ...(Dex.data.Moves as any).shadowbone, isNonstandard: null };

for (const [id, f] of Object.entries(REGION_FORMS)) {
  const base = P[f.base];
  const name = `${base.name}-${f.forme}`;
  P[id] = {
    num: base.num, name, baseSpecies: base.name, forme: f.forme, types: f.types, genderRatio: base.genderRatio, gender: base.gender,
    baseStats: f.baseStats, abilities: f.abilities, heightm: base.heightm, weightkg: base.weightkg, color: base.color,
    eggGroups: base.eggGroups, gen: 9,
    ...(f.evo ? { prevo: P[f.evo.from].name, evoCondition: f.evo.condition,
      ...(f.evo.friendship ? { evoType: 'levelFriendship' } : f.evo.trade ? { evoType: 'trade', ...(f.evo.item ? { evoItem: f.evo.item } : {}) }
        : { evoType: 'useItem', evoItem: f.evo.item }) } : {}),
  };
  P[f.base] = { ...base, otherFormes: [...(base.otherFormes ?? []), name], formeOrder: [...(base.formeOrder ?? [base.name]), name] };
  if (f.evo) P[f.evo.from] = { ...P[f.evo.from], evos: [...(P[f.evo.from].evos ?? []), name] };
  FD[id] = { tier: 'OU', isNonstandard: null };
}
