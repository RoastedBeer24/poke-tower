// The evolution lines of the first 포켓몬 오토배틀 (eight trainers; gone since the 2026-12 remake, which lives in `auto/`).
// Only the list is left, because the tower defense's roguelite run (`tdRun.ts`) still draws its Pokemon from it: a line there is one
// here. Nothing of the 오토배틀 itself reads this file any more; it goes when the tower defense no longer needs it.
import { species } from '../dex';

export type Kind = 'hit' | 'area' | 'line' | 'stun' | 'heal' | 'shield' | 'rage';
/** One evolution line: three stages, price, reach (1 = beside), its move when the gauge is full and what the move does. */
export interface Line { id: string; st: [string, string, string]; cost: 1 | 2 | 3 | 4 | 5; range: number; move: string; kind: Kind }
const L = (cost: Line['cost'], a: string, b: string, c: string, range: number, move: string, kind: Kind): Line => ({ id: a, st: [a, b, c], cost, range, move, kind });
export const LINES: Line[] = [
  L(1, 'caterpie', 'metapod', 'butterfree', 3, 'sleeppowder', 'stun'), L(1, 'weedle', 'kakuna', 'beedrill', 1, 'twineedle', 'hit'), L(1, 'pidgey', 'pidgeotto', 'pidgeot', 3, 'gust', 'line'), L(1, 'geodude', 'graveler', 'golem', 1, 'rockthrow', 'area'),
  L(1, 'poliwag', 'poliwhirl', 'poliwrath', 1, 'waterfall', 'hit'), L(1, 'hoppip', 'skiploom', 'jumpluff', 2, 'synthesis', 'heal'), L(1, 'whismur', 'loudred', 'exploud', 2, 'hypervoice', 'area'), L(1, 'seedot', 'nuzleaf', 'shiftry', 2, 'leafblade', 'hit'),
  L(1, 'spheal', 'sealeo', 'walrein', 1, 'iceball', 'area'), L(1, 'venipede', 'whirlipede', 'scolipede', 1, 'poisontail', 'hit'), L(1, 'fletchling', 'fletchinder', 'talonflame', 1, 'flamecharge', 'rage'), L(1, 'nidoranm', 'nidorino', 'nidoking', 1, 'earthpower', 'hit'),
  L(2, 'machop', 'machoke', 'machamp', 1, 'dynamicpunch', 'stun'), L(2, 'magnemite', 'magneton', 'magnezone', 3, 'flashcannon', 'line'), L(2, 'mareep', 'flaaffy', 'ampharos', 3, 'discharge', 'area'), L(2, 'oddish', 'gloom', 'vileplume', 2, 'gigadrain', 'heal'),
  L(2, 'swinub', 'piloswine', 'mamoswine', 1, 'iciclecrash', 'stun'), L(2, 'shinx', 'luxio', 'luxray', 1, 'crunch', 'hit'), L(2, 'sandile', 'krokorok', 'krookodile', 1, 'earthquake', 'area'), L(2, 'aron', 'lairon', 'aggron', 1, 'irondefense', 'shield'),
  L(2, 'trapinch', 'vibrava', 'flygon', 2, 'dragonbreath', 'line'), L(2, 'tinkatink', 'tinkatuff', 'tinkaton', 1, 'gigatonhammer', 'hit'), L(2, 'rolycoly', 'carkol', 'coalossal', 1, 'tarshot', 'shield'),
  L(2, 'budew', 'roselia', 'roserade', 3, 'sludgebomb', 'area'),
  L(3, 'rowlet', 'dartrix', 'decidueye', 4, 'spiritshackle', 'hit'), L(3, 'bulbasaur', 'ivysaur', 'venusaur', 2, 'petalblizzard', 'area'), L(3, 'charmander', 'charmeleon', 'charizard', 2, 'flamethrower', 'line'), L(3, 'squirtle', 'wartortle', 'blastoise', 2, 'withdraw', 'shield'), L(3, 'abra', 'kadabra', 'alakazam', 4, 'psychic', 'hit'),
  L(3, 'gastly', 'haunter', 'gengar', 3, 'shadowball', 'area'), L(3, 'litwick', 'lampent', 'chandelure', 3, 'hex', 'hit'), L(3, 'hatenna', 'hattrem', 'hatterene', 3, 'healpulse', 'heal'), L(3, 'timburr', 'gurdurr', 'conkeldurr', 1, 'hammerarm', 'hit'), L(3, 'rhyhorn', 'rhydon', 'rhyperior', 1, 'rockwrecker', 'stun'), L(3, 'impidimp', 'morgrem', 'grimmsnarl', 1, 'spiritbreak', 'hit'), L(3, 'togepi', 'togetic', 'togekiss', 3, 'airslash', 'stun'),
  L(4, 'froakie', 'frogadier', 'greninja', 2, 'watershuriken', 'hit'), L(4, 'honedge', 'doublade', 'aegislash', 1, 'kingsshield', 'shield'), L(4, 'larvitar', 'pupitar', 'tyranitar', 1, 'stoneedge', 'area'), L(4, 'ralts', 'kirlia', 'gardevoir', 3, 'moonblast', 'area'), L(4, 'gible', 'gabite', 'garchomp', 1, 'dragonclaw', 'rage'), L(4, 'goomy', 'sliggoo', 'goodra', 2, 'bodyslam', 'shield'), L(4, 'frigibax', 'arctibax', 'baxcalibur', 1, 'glaiverush', 'hit'),
  L(4, 'litten', 'torracat', 'incineroar', 1, 'darkestlariat', 'rage'), L(4, 'piplup', 'prinplup', 'empoleon', 2, 'hydropump', 'line'),
  L(5, 'dratini', 'dragonair', 'dragonite', 2, 'hurricane', 'area'), L(5, 'beldum', 'metang', 'metagross', 1, 'meteormash', 'rage'), L(5, 'deino', 'zweilous', 'hydreigon', 3, 'darkpulse', 'line'), L(5, 'dreepy', 'drakloak', 'dragapult', 4, 'dragondarts', 'hit'), L(5, 'bagon', 'shelgon', 'salamence', 1, 'dragondance', 'rage'),
];
export const lineOf = (id: string) => LINES.find(l => l.id === id)!;
/** A line's types = its last stage's, from the start (so a team doesn't change its bonuses by evolving). */
export const typesOf = (id: string) => species(lineOf(id).st[2]).types as string[];
