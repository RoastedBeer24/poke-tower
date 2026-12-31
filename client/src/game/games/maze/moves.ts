// 시공의 미궁: what a real move does in your own hands. Its way, reach, strength and how long until it can be used again all follow from the move itself.
import { Dex } from '../../dex';
import { FX, OWN_FX, TINT, WAY, fxDefault } from './moveFx';
import { move2, type More } from './moves2';

/** arc = strikes in front, dash = you rush through, bolt = something flies, beam = a straight ray, cone = breath, burst = all round you, fall = comes down where you point, self = on yourself. */
export type MWay = 'arc' | 'dash' | 'bolt' | 'beam' | 'cone' | 'burst' | 'fall' | 'self';
export type Ail = 'brn' | 'psn' | 'par' | 'chill' | 'slow' | 'seed';
export interface MMove {
  id: string; type: string; el: string; way: MWay; look: string; /** its own picture among the moves of its way (moveFx.ts) */ fx: string; /** the colour it is drawn in */ tint: string; phys: boolean; bp: number; dmg: number; cd: number; wind: number; rec: number;
  n: number; len: number; r: number; half: number; v: number; drain: number; recoil: number; crit: number; kb: number;
  ail?: Ail; ailP: number; self?: { atk?: number; def?: number; spe?: number }; foe?: { atk?: number; def?: number; spe?: number }; heal?: number; guard?: number;
  quick: boolean; contact: boolean; sound: boolean; punch: boolean; slice: boolean;
  /** 미궁 2.0 only (moves2.ts): what the move does besides, as in the main games */ x?: More;
}
/** Which of the two mazes is being played: 1 = 시공의 미궁 as it has always been, 2 = 시공의 미궁 2.0, where moves behave as they do in the main games (moves2.ts). Set by whoever opens one of them; a page plays one at a time. */
let table: 1 | 2 = 1;
export const edition = () => table, useEdition = (e: 1 | 2) => { table = e; };
export const ELEMENT: Record<string, string> = { Fire: 'fire', Water: 'water', Grass: 'grass', Electric: 'volt', Ice: 'ice', Psychic: 'psy', Ghost: 'ghost', Dark: 'dark', Dragon: 'dragon', Fairy: 'fairy', Poison: 'poison', Ground: 'ground', Rock: 'rock', Steel: 'steel', Fighting: 'fight', Normal: 'normal', Flying: 'wind', Bug: 'bug' };
export const WAY_KO: Record<MWay, string> = { arc: '앞을 휘두르기', dash: '돌진', bolt: '날려 보내기', beam: '곧은 광선', cone: '내뿜기', burst: '둘레로 퍼짐', fall: '겨눈 자리에 떨어짐', self: '자신에게' };
const RAY = /beam|cannon|pump|solarbeam|flashcannon|dragonpulse|darkpulse|hyperbeam|gigaimpact$/, BREATH = /flamethrower|breath|overheat|fierydance|heatwave|icywind|mist|gas|smog|powdersnow|frostbreath|incinerate|bubblebeam|sludgewave|eruption|waterspout|acid$/;
const FALL = /rockslide|stoneedge|rocktomb|ancientpower|dracometeor|meteor|thunder$|thunderbolt|icicle|avalanche|hydrocannon|frenzyplant|blastburn|earthpower|leafstorm|futuresight|skyattack|moonblast|powergem|grassknot|whirlpool|firespin|sandtomb|magmastorm|hurricane|bouncybubble|hail|geyser|rockblast|rockthrow|hex$|blizzard|thundercage/;
const RUSH = /tackle|charge|rush|wheel|headbutt|takedown|doubleedge|blitz|wildcharge|quickattack|extremespeed|aquajet|machpunch|bulletpunch|iceshard|shadowsneak|suckerpunch|aerialace|acrobatics|flycharge|bravebird|wingattack|zenheadbutt|ironhead|skullbash|waterfall|steamroller|megahorn|drillrun|drillpeck|dive$|dig$|phantomforce|dragonrush|outrage|closecombat|headsmash|flareblitz|volttackle|accelerock|firstimpression|uturn|voltswitch|flipturn|trailblaze|rapidspin|gyroball|rollout|iceball/;
const NO = /^(struggle|dreameater|snore|sleeptalk|focuspunch|fakeout|futuresight|doomdesire|lastresort|belch|synchronoise|fling|naturalgift|spitup|finalgambit|counter|mirrorcoat|metalburst|bide|hiddenpower|terablast|return|frustration|skyattack|endeavor|naturepower|assist|copycat|metronome|mefirst|mimic|sketch|round|echoedvoice|secretpower|weatherball|judgment|technoblast|multiattack|revelationdance|pursuit|payback|avalanche|revenge|superfang|guillotine|horndrill|sheercold|fissure)$/;
/** The partner Eevee's moves (레츠고! 이브이): what they do besides hurting, in the games by a script of their own and so nothing the data tells. */
const PARTNER_DOES: Record<string, Partial<MMove>> = { glitzyglow: { foe: { atk: -1 } }, baddybad: { foe: { atk: -1 } }, sappyseed: { ail: 'seed', ailP: 1 }, freezyfrost: { ail: 'chill', ailP: 1 } };
const memo = new Map<string, MMove | null>();
const shotLook = (el: string, id: string) => (/leaf|feather/.test(id) ? 'leaf' : /star|swift/.test(id) ? 'star' : /ball|orb|sphere/.test(id) ? 'dorb' : /blade|cutter|slash|shuriken/.test(id) ? 'blade' : { fire: 'flame', water: 'bubble', grass: 'leaf', volt: 'spark', ice: 'shard', rock: 'rock', ground: 'rock', ghost: 'dorb', dark: 'dorb', wind: 'blade', fairy: 'heart', normal: 'star', steel: 'disc', bug: 'needle', poison: 'bubble' }[el] ?? 'orb') + '.' + el;
const fallLook = (el: string) => ({ volt: 'bolt', rock: 'fall', ice: 'fall', fire: 'fall', ground: 'spike', steel: 'fall', water: 'pillar', grass: 'bloom', dragon: 'fall', psy: 'pillar', fairy: 'pillar', ghost: 'pillar', dark: 'pillar', wind: 'pillar' }[el] ?? 'blast') + '.' + el;

/** Null = nothing it could do here. */
export const mmove = (id: string): MMove | null => (table === 2 ? move2(id) : plainMove(id));
/** `any` = made even though the first maze leaves it out, as strong as `bp` says (moves2.ts). */
export function plainMove(id: string, any?: { bp: number; mh?: number }): MMove | null {
  const got = any ? undefined : memo.get(id); if (got !== undefined) return got;
  const m = Dex.moves.get(id), f = m.flags as Record<string, number>, el = ELEMENT[m.type] ?? 'normal'; let out: MMove | null = null;
  const base = { id: m.id, type: m.type, el, fx: '', tint: el, phys: m.category === 'Physical', rec: 0.16, n: 1, len: 0, r: 0, half: 0, v: 0, drain: 0, recoil: 0, crit: 0, kb: 40, ailP: 0, contact: !!f.contact, sound: !!f.sound, punch: !!f.punch, slice: !!f.slicing, quick: false };
  if (!m.exists || m.isZ || m.isMax || (!any && (m.ohko || m.selfdestruct || NO.test(m.id)))) { memo.set(id, null); return null; }
  if (m.category === 'Status') {
    const st: string = m.status ?? '', ail: Ail | undefined = st === 'brn' ? 'brn' : st === 'par' ? 'par' : st === 'psn' || st === 'tox' ? 'psn' : st === 'slp' || m.volatileStatus === 'confusion' || m.volatileStatus === 'yawn' ? 'slow' : m.id === 'leechseed' ? 'seed' : undefined;
    const mine = m.target === 'self' || m.target === 'allySide' || m.target === 'allies' || m.target === 'adjacentAllyOrSelf', b = (mine ? m.boosts ?? m.self?.boosts : undefined) as Record<string, number> | undefined, fb = (!mine ? m.boosts : undefined) as Record<string, number> | undefined;
    const pack = (q?: Record<string, number>) => { if (!q) return undefined; const o: { atk?: number; def?: number; spe?: number } = {}, a = Math.max(q.atk ?? 0, q.spa ?? 0) || Math.min(q.atk ?? 0, q.spa ?? 0), d = Math.max(q.def ?? 0, q.spd ?? 0) || Math.min(q.def ?? 0, q.spd ?? 0); if (a) o.atk = a; if (d) o.def = d; if (q.spe) o.spe = q.spe; return Object.keys(o).length ? o : undefined; };
    const self = pack(b), foe = pack(fb), heal = m.heal && mine ? m.heal[0]! / m.heal[1]! : ['moonlight', 'synthesis', 'morningsun', 'shoreup'].includes(m.id) ? 0.5 : 0, guard = m.stallingMove ? 1.3 : 0;
    if (ail || foe) out = { ...base, way: 'burst', look: `bloom.${el}`, bp: 0, dmg: 0, cd: 9, wind: 0.2, r: 78, kb: 0, ...(ail ? { ail, ailP: 1 } : {}), ...(foe ? { foe } : {}) };
    else if (self || heal || guard) out = { ...base, way: 'self', look: `bloom.${el}`, bp: 0, dmg: 0, cd: heal ? 24 : guard ? 9 : 11, wind: 0.15, ...(self ? { self } : {}), ...(heal ? { heal: Math.min(0.25, heal * 0.45) } : {}), ...(guard ? { guard } : {}) };
  } else {
    const mh = any?.mh ?? (Array.isArray(m.multihit) ? 3 : typeof m.multihit === 'number' ? m.multihit : 1), bp0 = any?.bp || m.basePower || (/seismictoss|nightshade/.test(m.id) ? 60 : /lowkick|grassknot|gyroball|electroball|heavyslam|heatcrash|reversal|flail/.test(m.id) ? 70 : 0);
    if (!bp0) { memo.set(id, null); return null; }
    const wait = f.charge || f.recharge, bp = Math.min(170, bp0 * mh), wide = m.target === 'allAdjacentFoes' || m.target === 'allAdjacent' || m.target === 'all', sec = m.secondary ?? m.secondaries?.[0], st = sec?.status;
    const way: MWay = (OWN_FX ? WAY[m.id] : undefined) ?? (f.sound ? 'burst' : f.contact ? (RUSH.test(m.id) || (m.priority ?? 0) > 0 ? 'dash' : 'arc') : BREATH.test(m.id) ? 'cone' : RAY.test(m.id) ? 'beam' : FALL.test(m.id) ? 'fall' : wide ? (m.type === 'Rock' || m.type === 'Ice' ? 'fall' : 'burst') : 'bolt');
    const quick = bp <= 65 && !wait && mh < 4 && (way === 'arc' || way === 'bolt' || way === 'dash');
    // seconds until the next: strength decides, sure and quick moves are ready sooner, heavy ones and those that weaken you later
    const down = m.self?.boosts && Object.values(m.self.boosts).some(v => (v ?? 0) < 0), cd = (1.9 + bp / 24) * ((m.priority ?? 0) > 0 ? 0.8 : 1) * (wait ? 1.35 : 1) * (down ? 1.2 : 1);
    const k = (way === 'arc' ? 1.18 : way === 'dash' ? 1.05 : way === 'bolt' ? 1 : way === 'beam' ? 0.98 : way === 'cone' ? 0.95 : way === 'burst' ? 0.86 : 1.06) * (m.accuracy !== true && m.accuracy < 85 ? 1.08 : 1);
    const ail: Ail | undefined = st === 'brn' ? 'brn' : st === 'par' ? 'par' : st === 'psn' || st === 'tox' ? 'psn' : m.type === 'Ice' ? 'chill' : sec?.volatileStatus === 'confusion' || sec?.boosts?.spe ? 'slow' : undefined;
    out = { ...base, way, look: '', bp, dmg: Math.round((8 + bp * 0.42) * k), cd: Math.round(cd * 10) / 10, wind: Math.round((0.08 + bp / 900 + (wait ? 0.3 : 0)) * 100) / 100, quick,
      drain: m.drain ? (m.drain[0]! / m.drain[1]!) * 0.1 : 0, recoil: m.recoil ? 3 : 0, crit: (m.critRatio ?? 1) > 1 || m.willCrit ? 0.18 : 0, kb: way === 'dash' ? 90 : way === 'arc' ? 70 : 50, ...(ail ? { ail, ailP: Math.min(1, ((sec?.chance ?? 60) / 100) * 1.6) } : {}) };
    const big = Math.min(1, bp / 130);
    switch (way) {
      case 'arc': Object.assign(out, { len: 40 + big * 18, half: 0.85 + big * 0.35, n: Math.min(3, mh), look: `${/claw|slash|cut|blade|scissor|sword|chop/.test(m.id) || f.slicing || f.bite ? 'claw' : 'slam'}.${el}` }); break;
      case 'dash': Object.assign(out, { len: (m.priority ?? 0) > 0 ? 96 : 78 + big * 26, r: 15 + big * 6, look: `dash.${el}` }); break;
      case 'bolt': Object.assign(out, { v: f.bullet || f.pulse ? 250 : 300, r: 5 + big * 6, len: 330, n: Math.min(5, mh), look: shotLook(el, m.id) }); break;
      case 'beam': Object.assign(out, { len: 330, r: 9 + big * 9, look: `beam.${el}` }); break;
      case 'cone': Object.assign(out, { len: 92 + big * 26, half: 0.42 + (wide ? 0.16 : 0), look: `breath.${el}` }); break;
      case 'burst': Object.assign(out, { r: 58 + big * 26, look: `${m.type === 'Ground' || m.type === 'Rock' ? 'slam' : m.type === 'Fire' ? 'blast' : 'bloom'}.${el}` }); break;
      case 'fall': Object.assign(out, { r: 26 + big * 18, len: 190, n: m.id === 'dracometeor' ? 4 : m.id === 'rockslide' ? 3 : 1, look: fallLook(el) }); break;
    }
    if (m.self?.boosts && !down) { const b = m.self.boosts as Record<string, number>; if (b.atk || b.spa) out.self = { atk: 1 }; else if (b.spe) out.self = { spe: 1 }; else if (b.def || b.spd) out.self = { def: 1 }; }
    if (sec?.boosts && (sec.chance ?? 0) >= 50) { const b = sec.boosts as Record<string, number>; if (b.def || b.spd) out.foe = { def: -1 }; else if (b.atk || b.spa) out.foe = { atk: -1 }; }
  }
  if (out && PARTNER_DOES[m.id]) Object.assign(out, PARTNER_DOES[m.id]);
  if (out) { // the move's own picture among those of its way, and a colour of its own where its type would paint it wrong
    const own = OWN_FX ? FX[m.id] : undefined, fx = !OWN_FX ? '' : own && own.way === out.way ? own.fx : fxDefault(out.way, m.id, f), tint = (OWN_FX ? TINT[m.id] : undefined) ?? el, i = out.look.indexOf('.'), shape = i < 0 ? out.look : out.look.slice(0, i);
    out.fx = fx; out.tint = tint; out.look = `${out.way === 'bolt' && fx && own ? SHOT_BASE[fx] ?? shape : shape}${fx ? ':' + fx : ''}.${tint}`;
  }
  if (!any) memo.set(id, out); return out;
}
/** What a flying thing of an own shape leaves behind it (the engine's shape decides its trail and its end). */
const SHOT_BASE: Record<string, string> = { shuriken: 'blade', crescent: 'blade', pulse: 'orb', wave: 'orb', drop: 'bubble', spray: 'bubble', steam: 'bubble', seed: 'leaf', bomb: 'leaf', glob: 'bubble', junk: 'rock', clod: 'rock', sand: 'rock', bone: 'rock', arrow: 'needle', zap: 'spark', glyph: 'flame', fireorb: 'flame', orbit: 'orb', lotus: 'flame', saturn: 'orb', prism: 'shard', tri: 'orb', coin: 'disc', flake: 'shard' };
/** As the quick attack (the first place): no waiting, weaker. */
export const BASIC_K = 0.24, BASIC_T: Record<string, number> = { arc: 0.3, bolt: 0.34, dash: 0.46 };
/** A first-place blow (owner's call, 2026-12: whoever fights up close is in reach a fifth of the time, whoever shoots four fifths): it reaches further than it did (40 / 34 px) and hurts `BASIC_BLOW` as much as a first-place shot of its strength. */
export const BASIC_BLOW = 1.25, BASIC_ARC = 50, BASIC_DASH = 44, basicK = (m: MMove) => BASIC_K * (m.contact ? BASIC_BLOW : 1);
