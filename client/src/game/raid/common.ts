// 레이드: what an ordinary last stage does (owner's call: five-star ones by hand, bosses/five*.ts, the others from what they are and really learn). Four to six of its own moves, each fought with in its own way (parts.ts), told apart
// by the species: how it leans, which way round, how many. Its walk comes from its body and Speed. The same species always comes out the same.
import genus from '../../data/genus.json';
import { iga } from '../battle/josa';
import { Dex, eggMoves, koSpecies, levelMoves, moveLearners, species, tmMoves } from '../dex';
import type { BossDef, Fight, Script } from '../legend/engine';
import { boss, min, PI, rep, type A, type DRIFT } from '../legend/kit';
import * as P from './parts';
import type { K, Run } from './parts';
import { starsOf } from './stars';

export const EL_OF: Record<string, string> = { Normal: 'normal', Fire: 'fire', Water: 'water', Electric: 'volt', Grass: 'grass', Ice: 'ice', Fighting: 'fight', Poison: 'poison', Ground: 'ground', Flying: 'wind', Psychic: 'psy', Bug: 'bug', Rock: 'rock', Ghost: 'ghost', Dragon: 'dragon', Dark: 'dark', Steel: 'steel', Fairy: 'fairy', Stellar: 'rainbow' };
/** How each move is fought with. `name:look` = the same way with another picture. */
const HOW: Record<string, string> = {
  rushes: 'takedown bodyslam doubleedge headbutt tackle thrash hornattack ragingbull strength retaliate dragonrush playrough spiritbreak highhorsepower headlongrush wildcharge volttackle flareblitz heavyslam psyshieldbash headsmash zingzap spark aquatail waterfall liquidation facade gigaimpact lunge pounce leechlife trailblaze smartstrike ironhead hardpress bravebird submission lashout outrage aurawheel supercellslam doubleshock skittersmack',
  blaze: 'flamecharge flamewheel heatcrash wavecrash burnup ragingfury glaiverush tripledive aquastep',
  star: 'quickattack extremespeed aquajet jetpunch iceshard bulletpunch machpunch vacuumwave accelerock shadowsneak suckerpunch acrobatics aerialace stealthflying uturn flipturn voltswitch jetwing fakeout upperhand feint grassyglide shadowforce firstimpression falsesurrender',
  claws: 'slash dragonclaw shadowclaw metalclaw crushclaw furyswipes scratch direclaw nightslash falseswipe throatchop poisonjab knockoff ripoff insightstrike furycutter covet',
  cross: 'xscissor crosschop crosspoison leafblade solarblade sacredsword bitterblade razorshell aquacutter waveslice kingsword frostsword kowtowcleave ceaselessedge psychocut stoneaxe cut axekick dualwingbeat attackorder',
  'slam:ring': 'bodypress gigatonhammer icehammer woodhammer hammerarm dragonhammer superpower mountaingale crabhammer stomp',
  'slam:rocks': 'highjumpkick megakick meteormash slam flyingpress pyroball stormthrow circlethrow gravapple', 'slam:cross': 'bounce steelroller icespinner brutalswing darkestlariat beatup tripleunit',
  fists: 'firepunch icepunch thunderpunch drainpunch megapunch focuspunch dynamicpunch closecombat armthrust forcepalm brickbreak seismictoss counter reversal shadowpunch ragefist lowkick lowsweep doublekick triplekick tripleaxel tropkick dempseyroll meteorbarrage doublehit populationbomb dragonchomp queensheels blazekick doublehit cometpunch rocksmash',
  sweep: 'powerwhip vinewhip breakingswipe dragontail irontail poisontail wrap bind firelash tailslap grassknot stompingtantrum bonerush shadowbone',
  bite: 'crunch bite psychicfangs firefang icefang thunderfang poisonfang hyperfang superfang jawlock bugbite snaptrap suddeneater visegrip guillotine beakblast savage',
  drill: 'drillrun drillpeck megahorn hornleech horndrill hyperdrill piercedrill peck fellstinger poweruppunch steelwing',
  spin: 'rapidspin gyroball rollout mortalspin spinout flamewheelx defensecurl', dive: 'fly skyattack dive stormdive phantomforce pluck wingattack psychojump', dig: 'dig sandtomb burrow',
  orbs: 'shadowball energyball electroball focusblast sludgebomb weatherball mudshot armorcannon acidspray waterpulse terablast mistball electroshot', 'orbs:flame': 'flamethrower fireblast mysticalfire temperflare ember torchsong flamethrow', 'orbs:rock': 'smackdown rockthrow present fling', 'orbs:dorb': 'nightshade hex infernalparade bittermalice lastrespects comeuppance payback', 'orbs:bubble': 'bubblebeam scald sludge sparklingaria chillingwater purifybubble',
  seekers: 'aurasphere swift futuresight magicalleaf', 'seekers:star': 'dazzlinggleam lusterpurge powergem triattack', 'seekers:leaf': 'leafstorm branchpoke syrupbomb', 'seekers:dorb': 'willowisp spiritshackle strangelamp poltergeist', 'seekers:dragon': 'dragondarts',
  volley: 'razorleaf petalblizzard leafage petaldance flowertrick', 'volley:needle': 'pinmissile bulletseed iciclespear twineedle poisonsting barbbarrage bananaspear', 'volley:rock': 'rockblast scaleshot ancientpower mudslap spitup payday makeitrain', 'volley:shard': 'icywind powdersnow watershuriken frostbreath throwshuriken freezegrowl', 'volley:feather': 'featherdance airslashx', 'volley:spark': 'discharge thundershock overdrive',
  spiral: 'whirlpoolx paraboliccharge mysticreturn', 'spiral:flame': 'firespin inferno fierydance hottoxic', 'spiral:star': 'cosmicpower meteorbeam geomancy moonblast', 'spiral:leaf': 'verdantstorm floralhealing matchagotcha',
  'lob:rock': 'rockslide rocktomb', 'lob:egg': 'eggbomb seedbomb apple acupressure', lob: 'iciclecrash dracometeor appleacid', 'lob:pool': 'gunkshot spicyextract scorchingsands', 
  blades: 'airslash aircutter esperwing razorwind triplearrows swordsdance', boomerang: 'bonemerang shadowbonex steelbeamx bulletseedx', bouncers: 'zapcannon spitupx mirrorcoat magicalmelody',
  beams: 'icebeam thunderbolt flashcannon signalbeam dragonpulse psybeam twinbeam snipeshot meteorbeamx metalburst watergun freezedry aurorabeam chargebeam prismaticlaser', ray: 'hyperbeam solarbeam hydropump steelbeam dragonbreathx hydrocannon frenzyplant luminacrash triattackx chloroblast shellsidearm technoblast eternabeam', fan: 'lightscreen auroraveil darkpulse nightdaze psychicnoise',
  lattice: 'psychic psyshock extrasensory electroweb stringshot stickyweb leafbladex thunderarrow polarspear conversion',
  waves: 'hypervoice boomburst roar growl snarl uproar bugbuzz round echoedvoice alluringvoice disarmingvoice clangingscales eeriespell screech overdrivex sing perishsong supersonic sharpmelody metalsound clangoroussoul torchsongx drumbeating relicsong',
  quake: 'earthquake bulldoze magnitude earthpower stompingtantrumx fissure', bolts: 'thunder shockwave risingvoltage thunderreverb', 'bolts:pillar': 'eruption lavaplume waterspout crimsonlotus mistyexplosionx', 'bolts:bloom': 'gigadrain megadrain absorb drainingkiss strengthsap', 'bolts:fall': 'meteorassault',
  breath: 'heatwave overheat dragonbreath burningjealousy blizzard incinerate dragonenergy ficklebeam icebreath', surf: 'surf muddywater sludgewave sandtempest', pools: 'acid venoshock belch smog toxicspikes toxic poisongas clearsmog acidarmor corrosivegas brine hotpot saltcure', vortex: 'hurricane twister whirlpool gust whirlwind tailwind sandstorm leaftornado fairywind petaldancex bleakwindstorm', 
  pillars: 'blastburn expandingforce terrainpulse grassyterrain mistyterrain psychicterrain electricterrain firepledge grasspledge waterpledge forestrap gravity', 'pillars:spark': 'magneticflux charge', rows: 'spikes ingrain stealthrock stealsteel', 'rows:spike': 'stoneedge', burst: 'explosion selfdestruct mistyexplosion mindblown finalgambit destinybond avalanche',
  nooses: 'confusion hypnosis confuseray imprison spellbind dreameater trickroom wonderroom magicroom meanlook disable zenheadbutt storedpower infestation',
  dance: 'dragondance quiverdance bulkup workup bellydrum shiftgear coil howl victorydance noretreat filletaway acrobaticdance shellsmash icedance tidyup agility', 'dance:petal': 'teeterdance', 'dance:note': 'tailglow', 'dance:star': 'calmmind nastyplot curse',
  powder: 'sleeppowder spore stunspore poisonpowder cottonspore ragepowder magicpowder smokescreen haze mist cottonguard aromaticmist sweetscent sandattack', 'mirage:orb': 'doubleteam substitute mimic', 'mirage:dorb': 'nightveil trickortreat', 'mirage:note': 'copycat encore teatime',
  guard: 'protect irondefense kingsshield spikyshield banefulbunker silktrap harden withdraw stockpile shelter quickguard wideguard amnesia', 'traps': 'leechseed', 'traps:egg': 'softboiled milkdrink wish', 'traps:totem': 'octolock snatch stuffcheeks',
};
const way: Record<string, string> = {}; for (const [k, l] of Object.entries(HOW)) for (const m of l.split(' ')) way[m] ??= k;
type Maker = (k: K, look?: string) => Run;
const make = (how: string, k: K): Run => {
  const [n, look] = how.split(':') as [string, string?];
  if (n === 'slam') return P.slam(k, (look as 'ring') ?? undefined); if (n === 'lob') return look === 'pool' ? P.lob(k, 'fall', true) : P.lob(k, look); if (n === 'traps') return P.traps(k, look && `${look}.${k.el}`);
  if (n === 'seekers' && look === 'dragon') return P.seekers(k, 'dorb');
  return ((P as unknown as Record<string, Maker>)[n]!)(k, ...(look ? [look] : []));
};
export const wayOf = (m: string): string | null => {
  if (way[m]) return way[m]!; const d = Dex.moves.get(m), f = d.flags as Record<string, number>; if (d.category === 'Status' || d.ohko || !d.basePower) return null;
  return f.punch ? 'fists' : f.bite ? 'bite' : f.slicing ? 'cross' : f.sound ? 'waves' : f.bullet ? 'orbs' : f.wind ? 'vortex' : f.contact ? 'rushes' : d.category === 'Physical' ? 'rows' : 'orbs';
};
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return (h ^ (h >>> 15)) >>> 0; };
const FILLER = new Set('protect substitute doubleteam endure round facade terablast gigaimpact hyperbeam snore fling toxic amnesia agility swagger curse raindance sunnyday helpinghand retaliate mimic confide workup headbutt strength rocksmash secretpower naturalgift hiddenpower roar growl takedown sandstorm lightscreen haze mist disable confuseray encore smokescreen imprison charge'.split(' '));
const IMMUNE = new Set(['Normal', 'Fighting', 'Electric', 'Ground', 'Poison', 'Psychic', 'Ghost', 'Dragon']);
/** The moves it fights with, the most its own first. */
export function raidMoves(sp: string, n: number): string[] {
  const s = species(sp), types = s.types as string[], lv = new Map(levelMoves(sp).map(([l, m]) => [m, l])), all = [...new Set([...lv.keys(), ...tmMoves(sp), ...eggMoves(sp)])], phys = s.baseStats.atk >= s.baseStats.spa;
  const rate = (m: string) => {
    const d = Dex.moves.get(m), w = wayOf(m); if (!w) return -1; const st = d.category === 'Status', own = types.includes(d.type), few = moveLearners(m);
    return (own ? 3 : 0) + (lv.has(m) ? 1.8 : 0) + (lv.get(m) === 0 ? 1.5 : 0) + (few <= 3 ? 4 : few <= 12 ? 2.4 : few <= 40 ? 1.2 : few <= 120 ? 0.4 : -0.6) + (st ? (own || few <= 40 ? 0.4 : -1.5) : min(1.8, (Number(d.basePower) || 60) / 65)) - (FILLER.has(m) ? 2.5 : 0) + (st ? 0 : (d.category === 'Physical') === phys ? 0.9 : -0.4) + (hash(sp + m) % 100) / 110;
  };
  const pool = all.map(m => ({ m, r: rate(m), w: wayOf(m)?.split(':')[0] ?? '', el: Dex.moves.get(m).type, st: Dex.moves.get(m).category === 'Status' })).filter(q => q.r > 0), out: typeof pool = [];
  while (out.length < n && pool.length) {
    const v = (q: (typeof pool)[number]) => q.r - out.filter(o => o.w === q.w).length * 4 - out.filter(o => o.el === q.el).length * 0.9 - (q.st ? out.filter(o => o.st).length * 3 : 0) + (types.length > 1 && types.includes(q.el) && !out.some(o => o.el === q.el) ? 1.6 : 0);
    pool.sort((a, b) => v(b) - v(a)); out.push(pool.shift()!);
  }
  // some types do nothing at all to another (Electric to Ground...): whoever has hardly anything else would be helpless against it, so two of its attacks are of other types
  const hits = out.filter(q => !q.st), top = [...IMMUNE].find(t => hits.filter(q => q.el === t).length > hits.length - Math.min(2, hits.length - 1));
  if (top) { const more = pool.filter(q => !q.st && q.el !== top).sort((a, b) => b.r - a.r); while (more.length && hits.filter(q => q.el !== top).length < 2) { const k = out.map(q => q.el === top || q.st).lastIndexOf(true), m = more.shift()!; if (k < 1) break; if (out.some(q => q.w === m.w && q.el !== top)) continue; out[k] = m; hits.splice(0, hits.length, ...out.filter(q => !q.st)); } }
  const l = out.map(q => q.m); if (!l.length) l.push(tmMoves(sp).find(m => wayOf(m)) ?? 'tackle'); return l;
}
/** What it does with a move. */
export function kOf(sp: string, m: string, over: Partial<K> = {}): K {
  const d = Dex.moves.get(m), h = hash(`${sp}:${m}`), bp = d.category === 'Status' ? 60 : Number(d.basePower) || 65, s = species(sp);
  return { el: EL_OF[d.type] ?? 'normal', d: Math.round(15 + Math.max(0, min(7, (bp - 50) / 11))), n: h % 4 === 0 ? 1 : 0, s: h & 16 ? 1 : -1, q: ((h >>> 6) % 97) / 97, slow: s.baseStats.spe < 60 || s.weightkg > 180, ...over };
}
export const act = (sp: string, id: string, m: string, ph: string, w: number, rest: number, over: Partial<K> = {}, how = wayOf(m) ?? 'orbs'): A => [id, m, ph, w, rest, make(how, kOf(sp, m, over))];

// ---- the great attack: everything it has, one thing on top of another, and a last blow one has to find a place against
/** `i` = which of the five it is; `el2` = its other element. */
export function great(i: number, k: K, el2: string): Run {
  const last = (g: Fight, c: Script, t: number) => { c.at(t, () => g.field(`field.${k.el}`, g.safes(4, 40, 0.3, 0.72), 2.0, 38)); return t + 2.5; };
  const mid = (g: Fight, c: Script) => { c.at(0, () => { g.go(0, -20, 300); g.pose('charge', 0); g.boom('charge', 0, -20); }); };
  const { sin, cos } = Math, T = PI * 2;
  return [
    // rings from the middle, open here and there, and its other element from above
    (g: Fight, c: Script) => { mid(g, c); const o = g.rnd(0, T); rep(c, 0.9, 5, 1.05, j => g.ring(`wave.${k.el}`, 0, -20, 0.6, k.d, { rv: 150, live: 2.8, w: 17, gaps: [0, 1, 2].map(q => ({ p: o + j * k.s * 0.7 + (q / 3) * T, w: 0.42 })) })); rep(c, 1.6, 7, 0.7, () => { const [x, y] = g.lead(0.3); g.circ(`fall.${el2}`, x, y, 28, 0.95, k.d - 2); }); return last(g, c, 6.9); },
    // rays that turn like the hands of a clock, orbs between them
    (g: Fight, c: Script) => { mid(g, c); const o = g.rnd(0, T); for (const [t, s] of [[0.9, 1], [4.0, -1]] as const) c.at(t, () => { for (let j = 0; j < 4; j++) g.line(`beam.${k.el}`, 0, -20, o + (j / 4) * T + (s < 0 ? 0.5 : 0), 24, 1.1, k.d + 1, { len: 640, spin: k.s * s * 0.55, live: 1.9, tick: 0.9 }); }); rep(c, 2.0, 6, 0.75, j => g.around(`dorb.${el2}`, 5, 98, 7, k.d - 6, { x: 0, y: -20, tell: 0.35, live: 3.4 }, o + j * 0.5)); return last(g, c, 7.2); },
    // the ground in squares, one half and then the other, faster each time
    (g: Fight, c: Script) => { mid(g, c); let t = 0.8; for (let w = 0; w < 5; w++) { c.at(t, () => { for (let y = -3; y <= 3; y++) for (let x = -4; x <= 4; x++) if ((x + y + w + 20) % 2 === 0 && Math.hypot((x * 78) / g.def.rx, (y * 74) / g.def.ry) < 0.99) g.circ(`${w % 2 ? 'fall' : 'pillar'}.${w % 2 ? el2 : k.el}`, x * 78, y * 74, 33, 1.15 - w * 0.07, k.d); }); t += 1.3 - w * 0.07; } return last(g, c, t + 0.3); },
    // run after run right through, shards off every one
    (g: Fight, c: Script) => { let t = 0.05; c.at(0, () => g.boom('charge', g.boss.x, g.boss.y)); for (let j = 0; j < 5; j++) t = g.rush(c, t, { look: `dash.${j % 2 ? el2 : k.el}`, tell: j ? 0.56 : 0.9, v: 640, w: g.def.body * 2.2, dmg: k.d + 1, len: 560, done: () => g.around(`shard.${j % 2 ? k.el : el2}`, 9, 122, 6, k.d - 6, { tell: 0.3, live: 2.6 }) }) - 0.12; c.at(t, () => mid(g, c)); return last(g, c, t + 0.5); },
    // spirals two ways at once, blasts where one stands still
    (g: Fight, c: Script) => { mid(g, c); const o = g.rnd(0, T); rep(c, 0.9, 24, 0.23, j => { g.around(`orb.${k.el}`, 3, 112, 8, k.d - 5, { x: 0, y: -20, tell: 0.25, live: 4 }, o + j * 0.21); if (j % 2) g.around(`spark.${el2}`, 2, 134, 6, k.d - 6, { x: 0, y: -20, tell: 0.25, live: 3.4 }, -o - j * 0.27); }); rep(c, 1.8, 5, 0.95, () => { const h = g.hero, a = g.rnd(0, T); g.circ(`blast.${el2}`, h.x, h.y, 34, 0.9, k.d); g.circ(`blast.${el2}`, h.x + cos(a) * 80, h.y + sin(a) * 74, 30, 1.05, k.d); }); return last(g, c, 7.0); },
  ][i % 5]!;
}

// ---- words
type Say = [string, string, string];
const SAY: Record<string, Say> = {
  normal: ['땅을 구르며 이쪽을 노려본다!', '숨을 크게 들이쉬었다. 눈빛이 달라졌다!', '온몸에 힘을 주고 마지막 공격에 나선다!'], fire: ['주위의 공기가 뜨겁게 일렁인다!', '몸에서 불길이 치솟는다!', '불꽃이 하얗게 타오르기 시작한다!'], water: ['발밑에 물이 차오르기 시작한다!', '물살이 거세진다!', '거대한 물보라가 솟구친다!'], volt: ['공기가 따끔따끔하다!', '온몸에서 불꽃이 튄다!', '번개가 쉴 새 없이 내리꽂힌다!'],
  grass: ['풀과 덩굴이 발밑에서 술렁인다!', '꽃가루가 짙게 흩날린다!', '땅속 깊은 곳에서 뿌리가 꿈틀거린다!'], ice: ['입김이 하얗게 얼어붙는다!', '바닥에 서리가 번져 간다!', '모든 것이 얼어붙을 듯한 냉기가 몰아친다!'], fight: ['자세를 낮추고 손짓한다. 덤벼 보라는 듯하다!', '근육이 부풀어 오른다!', '모든 힘을 주먹과 발에 모았다!'], poison: ['코를 찌르는 냄새가 퍼진다!', '독이 부글부글 끓어오른다!', '발밑이 온통 독으로 물든다!'],
  ground: ['땅이 낮게 울린다!', '지면이 갈라지기 시작한다!', '대지가 크게 뒤흔들린다!'], wind: ['머리 위로 커다란 그림자가 지나간다!', '바람이 거세게 휘몰아친다!', '폭풍이 전투장을 뒤덮는다!'], psy: ['머릿속이 웅웅 울린다!', '주위의 돌이 떠오르기 시작한다!', '공간이 일그러져 보인다!'], bug: ['날갯소리와 발소리가 사방에서 들려온다!', '움직임이 눈에 띄게 빨라졌다!', '온몸을 떨며 마지막 공격에 나선다!'],
  rock: ['돌 부스러기가 굴러떨어진다!', '바위 같은 몸이 삐걱거리며 솟아오른다!', '커다란 바위가 하늘을 가린다!'], ghost: ['등 뒤에서 차가운 기운이 느껴진다…', '그림자가 길게 늘어난다…', '사방에서 웃음소리가 들려온다…'], dragon: ['낮은 울음소리가 배 속까지 울린다!', '용의 기운이 소용돌이친다!', '하늘까지 울리는 포효를 내지른다!'], dark: ['어둠 속에서 눈이 번뜩인다!', '무언가를 노리며 천천히 주위를 돌기 시작한다!', '주위의 빛이 빨려 들어간다!'],
  steel: ['쇠가 부딪치는 소리가 울려 퍼진다!', '몸이 거울처럼 번쩍인다!', '강철의 몸이 새빨갛게 달아오른다!'], fairy: ['반짝이는 가루가 흩날린다!', '빛이 한층 짙어진다!', '눈부신 빛이 전투장을 가득 채운다!'],
};
const WEATHER: Record<string, string> = { Drizzle: 'raindance', Drought: 'sunnyday', 'Sand Stream': 'sandstorm', 'Snow Warning': 'snow', 'Sand Spit': 'sandstorm' };
export const genusOf = (sp: string) => (genus as Record<string, string>)[String(species(sp).num)] ?? '';
const FLOATS = new Set('gengar mismagius chandelure trevenant dhelmise drifblim dusknoir froslass cofagrigus runerigus banette vikavolt eelektross flygon weezing weezinggalar claydol bronzong carnivine cryogonal vanilluxe klinklang magnezone rotom reuniclus gothitelle beheeyem musharna starmie orbeetle dragapult polteageist sinistcha mimikyu milotic florges comfey glimmora revavroom bellossom ribombee butterfree beautifly dustox venomoth yanmega volcarona vivillon frosmoth solrock lunatone minior carbink porygonz porygon2 wailord mantine huntail gorebyss luvdisc sableye'.split(' '));

/** What every boss of the raids is told by: how it moves, its body, its lines. Hand-made ones give their own acts and what they want different. */
export function common(sp: string, acts?: A[], o: { drift?: keyof typeof DRIFT | ((g: Fight) => void); say?: Say; walk?: number; look?: string; weather?: string | (string | undefined)[]; onPhase?: (g: Fight, n: number) => void } = {}): BossDef {
  const s = species(sp), t = s.types as string[], el = o.look ?? EL_OF[t[0]!]!, el2 = EL_OF[t[1] ?? '']!, stars = starsOf(sp), h = hash(sp), air = t.includes('Flying') || FLOATS.has(sp) || Object.values(s.abilities as unknown as Record<string, string>).includes('Levitate'), big = s.heightm > 2.2 || s.weightkg > 200;
  const l = acts?.some(a => a[3] === 0) ? acts : acts ? [...acts, ['great', acts[0]![1], '2', 0, 0, great(h % 5, kOf(sp, acts[0]![1], { el }), el === 'normal' ? 'rainbow' : 'light')] as A] : (() => {
    const n = stars >= 5 ? 6 : stars === 4 ? 5 : 4, m = raidMoves(sp, n), rest = (s.baseStats.spe > 95 ? 0.6 : s.baseStats.spe < 50 ? 1.0 : 0.8), a = m.map((x, i): A => act(sp, x, x, i >= 3 && i === m.length - 1 ? '12' : '012', i < 2 ? 13 : 10, rest));
    const own = m.find(x => Dex.moves.get(x).category !== 'Status' && t.includes(Dex.moves.get(x).type)) ?? m[0]!, k = kOf(sp, own), other = m.map(x => EL_OF[Dex.moves.get(x).type]!).find(e => e !== k.el) ?? k.el;
    a.push(['great', own, '2', 0, 0, great(h % 5, k, other)]); return a;
  })();
  const spa = s.baseStats.spa > s.baseStats.atk + 10, spe = s.baseStats.spe, say = o.say ?? SAY[el] ?? SAY.normal!, ko = koSpecies(sp), g = genusOf(sp), w = Object.values(s.abilities as unknown as Record<string, string>).map(a => WEATHER[a]).find(Boolean); void el2;
  const def = boss(sp, g ? `${g} 포켓몬` : ko, '', { look: el, float: air || undefined, drift: o.drift ?? (big && !spa ? 'chase' : spa ? (air ? 'flit' : 'keep') : spe > 90 ? 'circle' : air ? 'flit' : h % 2 ? 'circle' : 'chase'), walk: o.walk ?? Math.round(40 + spe * 0.42), weather: o.weather ?? w, onPhase: o.onPhase, intro: `${iga(ko)} 모습을 드러냈다! ${say[0]}`, two: say[1], three: say[2] }, l);
  def.body = Math.max(def.body, 14); if (def.forms.some(f => !f)) def.forms = [sp, sp, sp]; return def;
}
