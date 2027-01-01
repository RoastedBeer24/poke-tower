// 포켓몬 카드 배틀 · PCB 상점: looks for the card table (the back of one's cards, the table, the PP stones, the dice, the name plate), bought once each with GP or with card dust. No strength in any of them. Drawn by ui/components/games/tcgFace.ts and tcgLook.tsx.
// What is kept: `meta.tcg.deco` = the ids owned, `meta.tcg.wear` = what is on, by kind. The other one sees my back and my name plate; table, stones and dice are for my own eyes.
import type { Meta } from '../../types';
import { addGp, gpOf } from '../gpCore';
import { noteStat } from '../../stats';
import { cardName, isPoke, rarityOf, TYPE_COLOR, typeKo, TYPES, type Ty } from './cards';
import { have, tcgOf } from './collect';

export type DecoKind = 'back' | 'mat' | 'gem' | 'dice' | 'name';
export const DECO_KO: Record<DecoKind, [string, string]> = { back: ['카드 뒷면', '덱과 뒤집힌 카드의 그림이에요. 친구 대전에서는 상대에게도 보여요.'], mat: ['대전 판', '대전하는 자리의 바탕이에요. 내 화면에만 보여요.'], gem: ['PP 돌', 'PP를 나타내는 돌의 색이에요. 내 화면에만 보여요.'], dice: ['주사위', 'd6과 d20의 색이에요. 내 화면에만 보여요.'], name: ['이름표', '내 이름이 적히는 판이에요. 친구 대전에서는 상대에게도 보여요.'] };
export const DECO_KINDS = Object.keys(DECO_KO) as DecoKind[];
/** a back: rim, ground, the pattern's colour and shape, what stands in the middle */
export type Pattern = 'zig' | 'wave' | 'flame' | 'leaf' | 'bolt' | 'ring' | 'snow' | 'cross' | 'drop' | 'brick' | 'feather' | 'swirl' | 'scale' | 'rock' | 'mist' | 'star' | 'plate' | 'heart' | 'check' | 'turn' | 'sun' | 'peak' | 'facet' | 'mask';
export interface BackArt { rim: string; ground: string; line: string; pat: Pattern; /** a type's symbol; none = the cut stone in these three colours */ ty?: Ty; stone?: [string, string, string] }
export interface Deco { id: string; k: DecoKind; name: string; gp: number; dust: number; back?: BackArt; /** a game arena (PokeRogue's), or colours */ mat?: { arena?: string; css?: string }; /** edge, body, heart */ gem?: [string, string, string]; /** the d6's body and pips, the d20's body at a hit and at a miss */ dice?: { six: [number, number, number]; pip: string; hit: [number, number, number]; miss: [number, number, number] }; plate?: { css: string; edge: string } }

const mix = (a: string, b: string, k: number) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
const PAT: Record<Ty, Pattern> = { Normal: 'ring', Fire: 'flame', Water: 'wave', Grass: 'leaf', Electric: 'bolt', Ice: 'snow', Fighting: 'cross', Poison: 'drop', Ground: 'brick', Flying: 'feather', Psychic: 'swirl', Bug: 'plate', Rock: 'rock', Ghost: 'mist', Dragon: 'scale', Dark: 'check', Steel: 'plate', Fairy: 'heart' } as Record<Ty, Pattern>;
export const BASE_BACK: BackArt = { rim: '#d9b25a', ground: '#17324a', line: '#2c5674', pat: 'zig', stone: ['#2f7f8c', '#6fc3c4', '#1f5a6c'] };
/** card dust is worth half a GP (owner's call, 2026-12-31): 800 GP or 1,600 dust */
export const DUST_GP = 2;
const back = (id: string, name: string, gp: number, a: BackArt): Deco => ({ id: `back:${id}`, k: 'back', name, gp, dust: gp * DUST_GP, back: a });
const mat = (id: string, name: string, gp: number, m: Deco['mat']): Deco => ({ id: `mat:${id}`, k: 'mat', name, gp, dust: gp * DUST_GP, mat: m });
const gem = (id: string, name: string, c: [string, string, string]): Deco => ({ id: `gem:${id}`, k: 'gem', name, gp: 200, dust: 200 * DUST_GP, gem: c });
const dice = (id: string, name: string, gp: number, six: [number, number, number], pip: string, hit: [number, number, number], miss: [number, number, number]): Deco => ({ id: `dice:${id}`, k: 'dice', name, gp, dust: gp * DUST_GP, dice: { six, pip, hit, miss } });
const plate = (id: string, name: string, gp: number, css: string, edge: string): Deco => ({ id: `name:${id}`, k: 'name', name, gp, dust: gp * DUST_GP, plate: { css, edge } });
export const DECOS: Deco[] = [
  ...TYPES.map(t => back(t.toLowerCase(), `${typeKo(t)} 뒷면`, 300, { rim: mix(TYPE_COLOR[t][1], '#ffffff', 0.15), ground: mix(TYPE_COLOR[t][0], '#0c0a18', 0.6), line: mix(TYPE_COLOR[t][0], '#0c0a18', 0.22), pat: PAT[t], ty: t })),
  back('night', '밤하늘', 800, { rim: '#c8d4ff', ground: '#0c1030', line: '#8c9cff', pat: 'star', stone: ['#3b3f9c', '#a9b6ff', '#1f2260'] }),
  back('rose', '장미 정원', 800, { rim: '#f3d9c0', ground: '#4a1226', line: '#8c2c48', pat: 'heart', stone: ['#c23a5e', '#ff9fb4', '#7c1c3a'] }),
  back('jade', '비취', 800, { rim: '#efe2b0', ground: '#0e3a30', line: '#1f6a54', pat: 'scale', stone: ['#2f9c74', '#a4f0cc', '#1a5c46'] }),
  back('silver', '은세공', 1500, { rim: '#f4f7fb', ground: '#5c6878', line: '#93a2b4', pat: 'plate', stone: ['#9fb0c4', '#ffffff', '#5a6a80'] }),
  back('gold', '황금', 3000, { rim: '#fff0b4', ground: '#a8741c', line: '#e2b44a', pat: 'zig', stone: ['#ffd45a', '#fff8d8', '#a86a10'] }),
  mat('green', '초록 펠트', 200, { css: 'radial-gradient(circle at 50% 45%, #2c6a4c, #143a2a 78%)' }), mat('wine', '자주 벨벳', 200, { css: 'radial-gradient(circle at 50% 45%, #6a2848, #30101f 78%)' }), mat('navy', '남색 융단', 200, { css: 'radial-gradient(circle at 50% 45%, #2c4478, #121c38 78%)' }), mat('walnut', '호두나무', 300, { css: 'repeating-linear-gradient(90deg, #00000022 0 2px, #0000 2px 96px), linear-gradient(#5a3a24, #3a2416)' }),
  ...([['forest', '깊은 숲'], ['beach', '해변'], ['volcano', '화산'], ['ice_cave', '얼음 동굴'], ['seabed', '바닷속'], ['desert', '사막'], ['power_plant', '발전소'], ['dojo', '도장'], ['ruins', '유적'], ['space', '우주']] as const).map(([a, n]) => mat(a, n, 600, { arena: a })),
  gem('ruby', '루비', ['#5a1220', '#c2324a', '#ffb0b8']), gem('emerald', '에메랄드', ['#12442c', '#2a9a62', '#b0f4cc']), gem('topaz', '토파즈', ['#6a430c', '#dc9a28', '#ffecac']), gem('amethyst', '자수정', ['#3a1c5e', '#8a4ec8', '#e2c4ff']), gem('rose', '장미석영', ['#74304e', '#e07ca4', '#ffe0ec']), gem('pearl', '진주', ['#7c7a88', '#dcdce8', '#ffffff']), gem('onyx', '흑요석', ['#07070c', '#34344a', '#a8a8cc']),
  dice('ruby', '붉은 주사위', 300, [206, 52, 60], '#fff4e0', [232, 84, 60], [96, 30, 46]), dice('sea', '푸른 주사위', 300, [48, 112, 196], '#eef8ff', [52, 176, 214], [34, 52, 104]), dice('leaf', '초록 주사위', 300, [52, 146, 84], '#f4ffe8', [120, 196, 62], [30, 74, 58]), dice('night', '검은 주사위', 500, [54, 50, 70], '#ffd76a', [222, 178, 64], [42, 38, 58]), dice('gold', '황금 주사위', 1200, [236, 186, 74], '#5a2c08', [255, 206, 84], [150, 104, 44]),
  plate('wood', '나무 이름표', 200, 'linear-gradient(#8a5a34, #5e3a20)', '#c08a54'), plate('sea', '물결 이름표', 300, 'linear-gradient(100deg, #14486e, #2a86ac 60%, #14486e)', '#8adcf0'), plate('fire', '불꽃 이름표', 300, 'linear-gradient(100deg, #6e1c14, #cc5a24 60%, #6e1c14)', '#ffc46a'), plate('forest', '숲 이름표', 300, 'linear-gradient(100deg, #1c4a28, #4c8e44 60%, #1c4a28)', '#c4ec94'), plate('aurora', '오로라 이름표', 1000, 'linear-gradient(100deg, #264a8a, #2f9c8c 34%, #7a58c0 68%, #b8568e)', '#dff6ff'), plate('gold', '황금 이름표', 2000, 'linear-gradient(100deg, #8a5a10, #e8b844 45%, #fff0b0 54%, #c08a24)', '#fff4c8'),
];
const BY = new Map(DECOS.map(d => [d.id, d]));
export const deco = (id: string | undefined | null): Deco | undefined => (id ? BY.get(id) : undefined);
export const ownsDeco = (meta: Meta, id: string) => !!meta.tcg?.deco?.includes(id);
/** what is on (only what is owned) */
export const wearing = (meta: Meta | null | undefined, k: DecoKind): Deco | undefined => { const d = deco(meta?.tcg?.wear?.[k]); return d && d.k === k && meta!.tcg!.deco?.includes(d.id) ? d : undefined; };
export type Coin = 'gp' | 'dust';
/** Buy one; '' = done (and put on), else why not. */
export function buyDeco(meta: Meta, id: string, by: Coin): string {
  const d = deco(id), t = tcgOf(meta); if (!d) return '없는 물건이에요.'; if (ownsDeco(meta, id)) return '이미 가지고 있어요.';
  if (by === 'gp') { if (gpOf(meta) < d.gp) return '게임 포인트가 모자라요.'; addGp(meta, -d.gp); } else { if ((t.dust ?? 0) < d.dust) return '카드 가루가 모자라요.'; t.dust = t.dust! - d.dust; }
  t.deco = [...(t.deco ?? []), id]; wearDeco(meta, d.k, id); noteStat(meta, 'tcg:deco'); return '';
}
/** null = the plain one again */
export function wearDeco(meta: Meta, k: DecoKind, id: string | null) { const w = (tcgOf(meta).wear ??= {}); w[k] = id && ownsDeco(meta, id) && deco(id)?.k === k ? id : ''; }

// ---- the 이로치 look of a card one has
/** dust by rarity */
export const SHINY_DUST = [0, 300, 400, 600, 900];
export const shinyWhy = (meta: Meta, id: string): string => (!isPoke(id) ? '포켓몬 카드만 이로치판이 있어요.' : meta.tcg?.shiny?.includes(id) ? '이미 이로치판이 있어요.' : !have(meta, id) ? `${cardName(id)} 카드가 있어야 해요.` : (meta.tcg?.dust ?? 0) < SHINY_DUST[rarityOf(id)]! ? '카드 가루가 모자라요.' : '');
export function makeShiny(meta: Meta, id: string): string { const why = shinyWhy(meta, id); if (why) return why; const t = tcgOf(meta); t.dust = t.dust! - SHINY_DUST[rarityOf(id)]!; t.shiny = [...(t.shiny ?? []), id]; return ''; }

/** the computers of the 도전 have looks of their own */
export const RIVAL_BACK: Record<string, string> = { kid: 'back:normal', lass: 'back:fairy', hiker: 'back:ground', lab: 'back:steel', brock: 'back:rock', misty: 'back:water', surge: 'back:electric', erika: 'back:grass', sabrina: 'back:psychic', giovanni: 'back:dark', lance: 'back:dragon', red: 'back:gold', 'p:morty': 'back:ghost', 'p:pryce': 'back:ice', 'p:karen': 'back:dark', 'p:clair': 'back:dragon', 'f:petrel': 'back:poison', 'f:will': 'back:psychic', 'f:bruno': 'back:fighting', 'f:n': 'back:night', 'a:ilima': 'back:normal', 'a:kiawe': 'back:fire', 'a:mina': 'back:fairy', 'a:nanu': 'back:dark' };
