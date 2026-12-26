import { koMove, koAbility, koItem, koType, Dex } from '../dex';
import { eul, eun, iga, ro, gwa } from './josa';

/** A move's direct damage (not poison, recoil, items...): critical hit and type effectiveness on that target. */
export interface Hit { crit?: boolean; eff?: 'super' | 'weak' }

export type BEvent =
  | { t: 'msg'; text: string }
  | { t: 'switch'; side: string; slot: number; index: number; species: string; hp: number; maxhp: number; drag?: boolean; replace?: boolean } // drag: Roar, Dragon Tail, Red Card; replace: an Illusion broke (the real one in place, HP unchanged: hp/maxhp -1)
  | { t: 'swap'; side: string; slot: number; to: number } // Ally Switch: the Pokemon in `slot` and the one in `to` trade places
  | { t: 'hp'; side: string; slot: number; index: number; hp: number; maxhp: number; hit?: Hit }
  | { t: 'faint'; side: string; slot: number; index: number }
  | { t: 'move'; side: string; slot: number; index: number; move: string; target?: { side: string; slot: number }; still?: boolean }
  | { t: 'status'; side: string; index: number; status: string | null }
  // species '' = unchanged. types: its types now (Soak, Protean...; null = back to its own); addType: Forest's Curse / Trick-or-Treat;
  // copy: it took the look and types of the Pokemon in that slot (Transform, Imposter; Reflect Type: only the types); gmax: Gigantamax.
  | { t: 'forme'; side: string; slot: number; index: number; species: string; dynamax?: boolean; gmax?: boolean; tera?: string; types?: string[] | null; addType?: string; copy?: { side: string; slot: number; types?: boolean } }
  | { t: 'boost'; side: string; index: number; stat: string; amount: number; clear?: boolean }
  // temp: taken on for now (Trace, Skill Swap...), gone when it leaves the field; quiet: only revealed (no ability strip)
  | { t: 'ability'; side: string; index: number; ability: string; temp?: boolean; quiet?: boolean }
  | { t: 'env'; weather?: string | null; field?: string; side?: string; on?: boolean }
  | { t: 'vol'; side: string; index: number; name: string; on: boolean }
  | { t: 'gimmick'; kind: 'mega' | 'primal' | 'ultra' | 'tera' | 'dmax' | 'dmaxEnd' | 'zpower'; side: string; slot: number; index: number; type?: string; species?: string }
  | { t: 'turn'; n: number }
  | { t: 'shake'; strong: boolean } // a critical or super-effective hit
  | { t: 'item'; side: string; index: number; item: string; gone?: boolean; use?: boolean } // use: it went off (banner) // a held item seen in battle
  | { t: 'escape'; side: string; slot: number; index: number; how: 'blown' | 'teleport' }; // wild battles: it left the field (Roar..., Teleport)

interface Ident {
  side: string;
  slot: number;
  index: number;
}
export function parseIdent(s: string | undefined): Ident | null {
  const m = /^(p\d)([a-c])?: m(\d+)/.exec(s ?? '');
  if (!m) return null;
  return { side: m[1], slot: m[2] ? m[2].charCodeAt(0) - 97 : 0, index: +m[3] };
}
function parseHp(s: string | undefined): { hp: number; maxhp: number; status?: string } {
  if (!s) return { hp: 100, maxhp: 100 };
  const [frac, status] = s.split(' ');
  if (frac === '0') return { hp: 0, maxhp: 1, status };
  const [hp, max] = frac.split('/').map(Number);
  return { hp, maxhp: max || 100, status };
}

const STAT_KO: Record<string, string> = { atk: '공격', def: '방어', spa: '특수공격', spd: '특수방어', spe: '스피드', accuracy: '명중률', evasion: '회피율' };
const STATUS_KO: Record<string, string> = { brn: '화상', par: '마비', slp: '잠듦', frz: '얼음', psn: '독', tox: '맹독' };
const WEATHER_KO: Record<string, [string, string]> = {
  SunnyDay: ['햇살이 강해졌다!', '햇살이 원래대로 돌아왔다!'],
  DesolateLand: ['햇살이 아주 강해졌다!', '아주 강한 햇살이 사라졌다!'],
  RainDance: ['비가 내리기 시작했다!', '비가 그쳤다!'],
  PrimordialSea: ['강한 비가 내리기 시작했다!', '강한 비가 그쳤다!'],
  Sandstorm: ['모래바람이 불기 시작했다!', '모래바람이 가라앉았다!'],
  Snowscape: ['눈이 내리기 시작했다!', '눈이 그쳤다!'],
  Snow: ['눈이 내리기 시작했다!', '눈이 그쳤다!'],
  Hail: ['싸라기눈이 내리기 시작했다!', '싸라기눈이 그쳤다!'],
  DeltaStream: ['수수께끼의 난기류가 불기 시작했다!', '난기류가 사라졌다!'],
};
const FIELD_KO: Record<string, string> = {
  'Electric Terrain': '일렉트릭필드', 'Grassy Terrain': '그래스필드', 'Misty Terrain': '미스트필드', 'Psychic Terrain': '사이코필드',
  'Trick Room': '트릭룸', Gravity: '중력',
};
const SIDE_KO: Record<string, string> = {
  Reflect: '리플렉터', 'Light Screen': '빛의장막', 'Aurora Veil': '오로라베일', Tailwind: '순풍', 'Stealth Rock': '스텔스록', 'G-Max Steelsurge': '스텔스틸',
  Spikes: '압정뿌리기', 'Toxic Spikes': '독압정', 'Sticky Web': '끈적끈적네트', Safeguard: '신비의부적', Mist: '흰안개',
};

/** Korean name for a weather / field / side condition / volatile key from the log. */
export function envName(key: string): string {
  if (WEATHER_KO[key]) return { SunnyDay: '쾌청', DesolateLand: '아주 강한 햇살', RainDance: '비', PrimordialSea: '강한 비', Sandstorm: '모래바람', Snowscape: '설경', Snow: '설경', Hail: '싸라기눈', DeltaStream: '난기류' }[key] ?? key;
  return FIELD_KO[key] ?? SIDE_KO[key] ?? VOL_KO[key] ?? effectName(key);
}
const VOL_KO: Record<string, string> = {
  confusion: '혼란', Substitute: '대타', 'Leech Seed': '씨뿌리기', Taunt: '도발', Encore: '앵콜', Yawn: '하품', 'Focus Energy': '기충전',
  Torment: '트집', Disable: '사슬묶기', Attract: '헤롱헤롱', Curse: '저주', Nightmare: '악몽', Ingrain: '뿌리박기', 'Aqua Ring': '아쿠아링',
  'Magnet Rise': '전자부유', Embargo: '금제', 'Heal Block': '회복봉인', Charge: '충전', Stockpile: '비축', typechange: '타입 변화',
  perish3: '멸망 3', perish2: '멸망 2', perish1: '멸망 1', 'Salt Cure': '소금절이', 'Throat Chop': '지옥찌르기', flashfire: '타오르는불꽃',
  slowstart: '슬로스타트', protosynthesis: '고대활성', quarkdrive: '쿼크차지',
};

function effectName(s: string | undefined): string {
  if (!s) return '';
  const raw = s.replace(/^(move|ability|item): /, '');
  if (s.startsWith('ability: ')) return koAbility(raw);
  if (s.startsWith('item: ')) return koItem(raw);
  if (Dex.moves.get(raw).exists) return koMove(raw);
  if (EFFECT_KO[raw]) return EFFECT_KO[raw];
  if (Dex.abilities.get(raw).exists) return koAbility(raw);
  if (Dex.items.get(raw).exists) return koItem(raw);
  return raw;
}
/** Effects that are neither moves, abilities nor items. */
const EFFECT_KO: Record<string, string> = {
  Sandstorm: '모래바람', Hail: '싸라기눈', Snow: '설경', confusion: '혼란', Recoil: '반동', recoil: '반동', brn: '화상', psn: '독', tox: '맹독',
  par: '마비', slp: '잠듦', frz: '얼음', 'Salt Cure': '소금절이', saltcure: '소금절이', partiallytrapped: '조이기', mustrecharge: '반동', Struggle: '발버둥',
};

export interface Namer {
  (side: string, index: number): string;
}

/** Convert Showdown protocol lines into UI events with Korean text. `perspective` side sees exact HP of its own split lines. */
export function parseLog(lines: string[], name: Namer, perspective = 'p1'): BEvent[] {
  const out: BEvent[] = [];
  const msg = (text: string) => out.push({ t: 'msg', text });
  let lastAug = ''; // the augment that just went off: damage it deals comes "from" the format itself
  // -crit / -supereffective / -resisted come before the -damage line they belong to: kept per target until then.
  // Their messages and the arena shake wait for that damage too, like the games (the HP drops, then "급소에 맞았다!").
  // Any other line in between lets them out where they were.
  const hits: Record<string, Hit> = {};
  const held: Record<string, BEvent[]> = {};
  const shakes: Record<string, boolean> = {};
  // Pokemon whose ability is a borrowed one for now (Transform, Trace, Skill Swap...): what they show next is that one too.
  const swapped = new Set<string>();
  const ab = (who: Ident, a: string, temp = false, quiet = false) => {
    const key = `${who.side}:${who.index}`;
    if (temp) swapped.add(key);
    out.push({ t: 'ability', side: who.side, index: who.index, ability: Dex.abilities.get(a).id, ...(swapped.has(key) ? { temp: true } : {}), ...(quiet ? { quiet } : {}) });
  };
  const release = (only?: string) => {
    for (const k of only !== undefined ? [only] : Object.keys({ ...held, ...shakes })) {
      if (k in shakes) out.push({ t: 'shake', strong: shakes[k] });
      out.push(...(held[k] ?? []));
      delete held[k];
      delete shakes[k];
    }
  };
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    if (line.startsWith('|split|')) {
      const who = line.slice(7);
      // Next line is the secret (exact) version, the one after is public.
      line = who === perspective ? lines[i + 1] : lines[i + 2];
      i += 2;
      if (!line) continue;
    }
    const parts = line.split('|').slice(1);
    const cmd = parts[0];
    const kw: Record<string, string> = {};
    for (const p of parts) {
      const m = /^\[(\w+)\] ?(.*)$/.exec(p);
      if (m) kw[m[1]] = m[2];
    }
    const id = parseIdent(parts[1]);
    const nm = id ? name(id.side, id.index) : '';
    const hitKey = id ? `${id.side}:${id.index}` : '';
    if (!(id && (cmd === '-crit' || cmd === '-supereffective' || cmd === '-resisted' || (cmd === '-damage' && !kw.from)))) release();
    const fromName = effectName(kw.from);
    const of = parseIdent(kw.of);
    // Any ability that shows up in the log is now known to both players. Trace, Receiver and Power of Alchemy name the
    // Pokemon they copied from as [of]: those are the copier's own abilities, and the copied one is now its (and was the source's).
    const copied = cmd === '-ability' && !!id && /^ability: (Trace|Receiver|Power of Alchemy)$/.test(kw.from ?? '');
    if (kw.from?.startsWith('ability: ') && (of ?? id) && !copied) ab((of ?? id)!, kw.from.slice(9));
    if (cmd === '-ability' && id) {
      // Taking on another ability (copied, Role Play, Entrainment, Worry Seed...): the old one shows (parts[3]), then the new one, for now.
      const change = copied || !!kw.from?.startsWith('move: ');
      if (change && !(parts[3] ?? '').startsWith('[') && Dex.abilities.get(parts[3] ?? '').exists) ab(id, parts[3], false, !copied);
      ab(id, parts[2], change);
      if (of && (copied || /^move: (Role Play|Entrainment|Doodle)$/.test(kw.from ?? ''))) ab(of, parts[2], false, true);
    }
    // An ability going off on its own line ("-activate|p2a: X|ability: Sturdy", or a bare name like Orichalcum Pulse).
    if (cmd === '-activate' && id && !kw.from) {
      const a = (parts[2] ?? '').replace(/^ability: /, '');
      if (((parts[2] ?? '').startsWith('ability: ') || (!/^(move|item): /.test(parts[2] ?? '') && !Dex.moves.get(a).exists && Dex.abilities.get(a).exists)) && !/^augment: /.test(parts[2] ?? ''))
        ab(id, a);
    }
    // Lines caused by an ability say whose ability it was first, like the games' ability pop-up.
    if (kw.from?.startsWith('ability: ') && (of ?? id) && ['-immune', '-fail', '-boost', '-unboost', '-status', '-curestatus', '-clearnegativeboost', '-item', '-block', '-cureteam', '-transform', '-setboost', '-sethp', '-fieldstart', '-sidestart', '-formechange', '-clearboost'].includes(cmd))
      msg(`[${name((of ?? id)!.side, (of ?? id)!.index)}의 ${koAbility(kw.from.slice(9))}]`);
    // Held items show up the same way (Leftovers healing, Life Orb recoil, a berry eaten...).
    if (kw.from?.startsWith('item: ') && (of ?? id)) out.push({ t: 'item', side: (of ?? id)!.side, index: (of ?? id)!.index, item: Dex.items.get(kw.from.slice(6)).id, use: true });
    if ((cmd === '-item' || cmd === '-enditem') && id) {
      // Taken, swapped, burnt or seen by Frisk: no banner; eaten, used up or popping up (Air Balloon): banner.
      const by = kw.from ?? '';
      const use = !/Frisk|Knock Off|Trick|Switcheroo|Thief|Covet|Incinerate|Bug Bite|Pluck|Magician|Pickpocket|Bestow|Corrosive Gas|Fling|Symbiosis/.test(by) && !parts.includes('[silent]');
      out.push({ t: 'item', side: id.side, index: id.index, item: Dex.items.get(parts[2]).id, gone: cmd === '-enditem', use });
    }
    switch (cmd) {
      case 'turn':
        out.push({ t: 'turn', n: +parts[1] });
        break;
      case 'switch':
      case 'drag':
      case 'replace': {
        if (!id) break;
        const hp = parseHp(parts[3]);
        const spec = Dex.species.get(parts[2].split(',')[0]).id;
        // replace: an Illusion broke, the real Pokemon is shown where it stood (the line has no HP: it did not change).
        if (cmd === 'replace') { out.push({ t: 'switch', side: id.side, slot: id.slot, index: id.index, species: spec, hp: -1, maxhp: -1, replace: true }); break; }
        out.push({ t: 'switch', side: id.side, slot: id.slot, index: id.index, species: spec, hp: hp.hp, maxhp: hp.maxhp, ...(cmd === 'drag' ? { drag: true } : {}) });
        if (hp.status) out.push({ t: 'status', side: id.side, index: id.index, status: hp.status });
        if (cmd === 'drag') msg(`${eun(nm)} 끌려나왔다!`);
        break;
      }
      case 'swap': {
        // "|swap|p1a: m0|1|[from] move: Ally Switch"; the controller adds the partner as [of].
        if (!id || !/^\d$/.test(parts[2] ?? '')) break;
        out.push({ t: 'swap', side: id.side, slot: id.slot, to: +parts[2] });
        msg(of ? `${eun(nm)} ${gwa(name(of.side, of.index))} 자리를 바꿨다!` : `${eun(nm)} 자리를 바꿨다!`);
        break;
      }
      case 'detailschange':
      case '-formechange': {
        if (!id) break;
        const sp = Dex.species.get(parts[2].split(',')[0]);
        // Mega / Primal: the effect plays first, the new sprite appears inside it.
        if (parts[0] === 'detailschange' && /^Mega/.test(sp.forme)) out.push({ t: 'gimmick', kind: 'mega', side: id.side, slot: id.slot, index: id.index, species: sp.id });
        if (parts[0] === 'detailschange' && sp.forme === 'Primal') out.push({ t: 'gimmick', kind: 'primal', side: id.side, slot: id.slot, index: id.index, species: sp.id });
        if (parts[0] === 'detailschange' && sp.forme === 'Ultra') out.push({ t: 'gimmick', kind: 'ultra', side: id.side, slot: id.slot, index: id.index, species: sp.id });
        // Zen Mode changes form through an effect of its own, so the line names no ability: show its strip like the others.
        if (cmd === '-formechange' && !kw.from && sp.baseSpecies === 'Darmanitan') { ab(id, 'Zen Mode'); msg(`[${nm}의 ${koAbility('Zen Mode')}]`); }
        out.push({ t: 'forme', side: id.side, slot: id.slot, index: id.index, species: sp.id });
        break;
      }
      case 'move': {
        if (!id) break;
        const mv = Dex.moves.get(parts[2]);
        const tg = parseIdent(parts[3]);
        for (const k of Object.keys(hits)) delete hits[k];
        // The message first, then the animation (like the games). A move sent back by Magic Coat / Magic Bounce is "bounced back".
        if (/^(ability: Magic Bounce|Magic Coat|move: Magic Coat)$/.test(kw.from ?? '')) {
          if (kw.from === 'ability: Magic Bounce') msg(`[${nm}의 ${koAbility('Magic Bounce')}]`);
          msg(`${eun(nm)} ${eul(koMove(mv.id))} 되받아쳤다!`);
        } else msg(`${nm}의 ${koMove(mv.id)}!`);
        out.push({ t: 'move', side: id.side, slot: id.slot, index: id.index, move: mv.id, target: tg ? { side: tg.side, slot: tg.slot } : undefined, still: parts.includes('[still]') });
        // [miss]: the |-miss| line that follows names who dodged ("X에게는 맞지 않았다!"), so nothing here.
        break;
      }
      case 'cant': {
        const r = parts[2];
        if (r === 'slp') msg(`${eun(nm)} 쿨쿨 잠들어 있다.`);
        else if (r === 'par') msg(`${eun(nm)} 몸이 저려서 움직일 수 없다!`);
        else if (r === 'frz') msg(`${eun(nm)} 얼어버려서 움직일 수 없다!`);
        else if (r === 'flinch') msg(`${eun(nm)} 풀이 죽어 기술을 쓸 수 없다!`);
        else if (r === 'recharge') msg(`${eun(nm)} 공격의 반동으로 움직일 수 없다!`);
        else if (r === 'Truant' || r === 'ability: Truant') msg(`${eun(nm)} 게으름을 피우고 있다.`);
        else if (r === 'Focus Punch' || r === 'Dempsey Roll' || r === 'Polar Spear') msg(`${eun(nm)} 집중이 흐트러져서 기술을 쓸 수 없다!`);
        else msg(`${eun(nm)} 움직일 수 없다!`);
        break;
      }
      case '-damage':
      case '-heal':
      case '-sethp': {
        if (!id) break;
        const hp = parseHp(parts[2]);
        const direct = cmd === '-damage' && !kw.from;
        if (direct && hitKey in shakes) { out.push({ t: 'shake', strong: shakes[hitKey] }); delete shakes[hitKey]; }
        // Revival Blessing heals a Pokemon on the bench ("p2: m1", no slot letter): slot -1, not the one on the field.
        if (!/^p\d[a-c]:/.test(parts[1] ?? '')) {
          out.push({ t: 'hp', side: id.side, slot: -1, index: id.index, hp: hp.hp, maxhp: hp.maxhp });
          if (kw.from?.includes('Revival Blessing')) msg(`${eun(nm)} 기운을 되찾았다!`);
          break;
        }
        out.push({ t: 'hp', side: id.side, slot: id.slot, index: id.index, hp: hp.hp, maxhp: hp.maxhp, ...(direct ? { hit: hits[hitKey] ?? {} } : {}) });
        if (direct) { delete hits[hitKey]; release(hitKey); }
        if (cmd === '-damage' && kw.from) {
          const f = kw.from;
          if (f === 'psn' || f === 'tox') msg(`${eun(nm)} 독에 의한 데미지를 입었다!`);
          else if (f === 'brn') msg(`${eun(nm)} 화상 데미지를 입었다!`);
          else if (f === 'Recoil' || f === 'recoil') msg(`${eun(nm)} 공격의 반동으로 데미지를 입었다!`);
          else if (f === 'Sandstorm') msg(`모래바람이 ${nm}에게 몰아쳤다!`);
          else if (f === 'confusion') msg(`영문도 모른 채 자신을 공격했다!`);
          else if (f.includes('Leech Seed')) msg(`씨뿌리기가 ${nm}의 체력을 빼앗는다!`);
          else if (f === 'Parasitism') msg(`몸에 기생한 버섯이 ${nm}의 체력을 빼앗는다!`);
          else if (f.includes('Stealth Rock')) msg(`뾰족한 바위가 ${nm}에게 박혔다!`);
          else if (f.includes('Steelsurge')) msg(`날카로운 강철 조각이 ${nm}에게 박혔다!`);
          else if (['High Jump Kick', 'Jump Kick', 'Storm Dive', 'highjumpkick', 'jumpkick', 'stormdive'].includes(f)) msg(`${eun(nm)} 기세 좋게 땅에 부딪혔다!`);
          else if (f.includes('Toxic Spikes')) msg(`${eun(nm)} 독압정의 데미지를 입었다!`);
          else if (f.includes('Spikes')) msg(`${eun(nm)} 압정뿌리기의 데미지를 입었다!`);
          else if (f.includes('Salt Cure')) msg(`${eun(nm)} 소금절이의 데미지를 입었다!`);
          else if (f === 'partiallytrapped' || f.includes('Bind') || f.includes('Wrap')) msg(`${eun(nm)} 조여서 데미지를 입었다!`);
          else if (f.includes('Curse')) msg(`${eun(nm)} 저주의 데미지를 입었다!`);
          else if (f.includes('Nightmare')) msg(`${eun(nm)} 악몽에 시달리고 있다!`);
          else if (f === 'Hail' || f === 'Snow') msg(`싸라기눈이 ${nm}에게 쏟아졌다!`);
          else if (f.startsWith('item: ')) msg(`${eun(nm)} ${ro(fromName)} 체력이 깎였다!`);
          else if (f.startsWith('ability: ')) msg(`[${of ? name(of.side, of.index) : nm}의 ${fromName}]`);
          // Disguise: the busted form takes 1/8 of its HP ("[from] pokemon: Mimikyu-Busted").
          else if (f.startsWith('pokemon: ')) msg(`${nm}의 탈이 벗겨졌다!`);
          // Damage from an augment: the simulator names the format ("[Gen 9] Custom Game") as its source.
          else if (/^\[Gen \d/.test(f) || /Custom Game/.test(f)) msg(`${eun(nm)} ${lastAug ? `증강 「${lastAug}」의` : '증강의'} 효과로 데미지를 입었다!`);
          else msg(`${eun(nm)} ${fromName}의 데미지를 입었다!`);
        }
        if (cmd === '-sethp' && kw.from?.includes('Pain Split') && !parts.includes('[silent]')) msg('서로의 체력을 나눠 가졌다!');
        if (cmd === '-heal') {
          if (kw.from?.startsWith('item: ')) msg(`${eun(nm)} ${ro(fromName)} 체력을 회복했다!`);
          else if (kw.from?.startsWith('ability: ')) msg(`[${nm}의 ${fromName}] 체력을 회복했다!`);
          else if (kw.from === 'move: Wish' && kw.wisher) msg(`${kw.wisher.replace(/^m(\d+)$/, (_, n) => name(id.side, +n))}의 희망사항이 이루어졌다!`);
          else if (!parts.includes('[silent]')) msg(`${nm}의 체력이 회복되었다!`);
        }
        break;
      }
      case 'faint':
        if (!id) break;
        out.push({ t: 'faint', side: id.side, slot: id.slot, index: id.index });
        msg(`${eun(nm)} 쓰러졌다!`);
        break;
      case '-supereffective':
        if (!id) { out.push({ t: 'shake', strong: false }); msg('효과가 굉장했다!'); break; }
        hits[hitKey] = { ...hits[hitKey], eff: 'super' };
        shakes[hitKey] = !!shakes[hitKey];
        (held[hitKey] ??= []).push({ t: 'msg', text: '효과가 굉장했다!' });
        break;
      case '-resisted':
        if (!id) { msg('효과가 별로인 듯하다...'); break; }
        hits[hitKey] = { ...hits[hitKey], eff: 'weak' };
        (held[hitKey] ??= []).push({ t: 'msg', text: '효과가 별로인 듯하다...' });
        break;
      case '-immune':
        msg(`${nm}에게는 효과가 없는 것 같다...`);
        break;
      case '-crit':
        if (!id) { out.push({ t: 'shake', strong: true }); msg('급소에 맞았다!'); break; }
        hits[hitKey] = { ...hits[hitKey], crit: true };
        shakes[hitKey] = true;
        (held[hitKey] ??= []).push({ t: 'msg', text: '급소에 맞았다!' });
        break;
      case '-miss': {
        // |-miss|USER|TARGET: name the one that dodged, like the games.
        const tg = parseIdent(parts[2]);
        msg(tg ? `${name(tg.side, tg.index)}에게는 맞지 않았다!` : `${nm}의 공격은 빗나갔다!`);
        break;
      }
      case '-fail':
        msg('하지만 실패했다!');
        break;
      case '-notarget':
        msg('하지만 상대가 없었다!');
        break;
      case '-ohko':
        msg('일격필살!');
        break;
      case '-hitcount':
        msg(`${parts[2]}번 맞았다!`);
        break;
      case '-status': {
        if (!id) break;
        const st = parts[2];
        out.push({ t: 'status', side: id.side, index: id.index, status: st });
        const text: Record<string, string> = {
          brn: `${eun(nm)} 화상을 입었다!`, par: `${eun(nm)} 마비되어 기술이 나오기 어려워졌다!`, slp: `${eun(nm)} 잠들어 버렸다!`,
          frz: `${eun(nm)} 얼어붙었다!`, psn: `${eun(nm)} 독에 걸렸다!`, tox: `${eun(nm)} 맹독을 입었다!`,
        };
        msg(text[st] ?? `${eun(nm)} 상태이상이 되었다!`);
        break;
      }
      case '-curestatus':
        if (!id) break;
        out.push({ t: 'status', side: id.side, index: id.index, status: null });
        if (!parts.includes('[silent]')) {
          if (parts[2] === 'slp') msg(`${eun(nm)} 잠에서 깨어났다!`);
          else if (parts[2] === 'frz') msg(`${nm}의 얼음이 녹았다!`);
          else msg(`${nm}의 ${STATUS_KO[parts[2]] ?? '상태이상'} 상태가 나았다!`);
        }
        break;
      case '-cureteam':
        msg('파티의 상태이상이 모두 나았다!');
        break;
      case '-boost':
      case '-unboost': {
        if (!id) break;
        const amt = +parts[3];
        out.push({ t: 'boost', side: id.side, index: id.index, stat: parts[2], amount: cmd === '-boost' ? amt : -amt });
        const stat = STAT_KO[parts[2]] ?? parts[2];
        const deg = amt >= 3 ? '매우 크게 ' : amt === 2 ? '크게 ' : '';
        if (amt === 0) msg(`${nm}의 ${eun(stat)} 더 이상 ${cmd === '-boost' ? '오르지' : '떨어지지'} 않는다!`);
        else msg(`${nm}의 ${iga(stat)} ${deg}${cmd === '-boost' ? '올라갔다' : '떨어졌다'}!`);
        break;
      }
      case '-clearallboost':
        out.push({ t: 'boost', side: '*', index: -1, stat: '', amount: 0, clear: true });
        msg('모든 능력 변화가 원래대로 돌아왔다!');
        break;
      case '-clearpositiveboost': {
        // Spectral Thief: "|-clearpositiveboost|TARGET|THIEF|move: Spectral Thief" (the thief's -boost lines follow).
        if (!id) break;
        out.push({ t: 'boost', side: id.side, index: id.index, stat: 'positive', amount: 0, clear: true });
        const by = parseIdent(parts[2]);
        msg(by ? `${eun(name(by.side, by.index))} ${nm}의 능력 변화를 빼앗았다!` : `${nm}의 올라간 능력이 원래대로 돌아왔다!`);
        break;
      }
      case '-anim': {
        // The animation of a move whose |move| line was [still]: Spectral Thief after stealing, Dragon Darts' second target...
        const tg = parseIdent(parts[3]);
        if (id && parts[2]) out.push({ t: 'move', side: id.side, slot: id.slot, index: id.index, move: Dex.moves.get(parts[2]).id, target: tg ? { side: tg.side, slot: tg.slot } : undefined });
        break;
      }
      case '-clearboost':
      case '-clearnegativeboost':
        if (id) out.push({ t: 'boost', side: id.side, index: id.index, stat: cmd === '-clearnegativeboost' ? 'negative' : '', amount: 0, clear: true });
        if (id) msg(`${nm}의 능력 변화가 원래대로 돌아왔다!`);
        break;
      case '-weather': {
        const w = parts[1];
        if (parts.includes('[upkeep]')) break;
        out.push({ t: 'env', weather: w === 'none' ? null : w });
        if (w === 'none') {
          msg('날씨가 원래대로 돌아왔다.');
          break;
        }
        if (kw.from?.startsWith('ability: ') && of) msg(`[${name(of.side, of.index)}의 ${fromName}]`);
        msg(WEATHER_KO[w]?.[0] ?? '날씨가 바뀌었다!');
        break;
      }
      case '-fieldstart':
        out.push({ t: 'env', field: parts[1].replace('move: ', ''), on: true });
        msg(`${FIELD_KO[parts[1].replace('move: ', '')] ?? effectName(parts[1])}${'의 효과가 시작되었다!'}`);
        break;
      case '-fieldend':
        out.push({ t: 'env', field: parts[1].replace('move: ', ''), on: false });
        msg(`${FIELD_KO[parts[1].replace('move: ', '')] ?? effectName(parts[1])}${'의 효과가 끝났다!'}`);
        break;
      case '-sidestart': {
        const e = parts[2].replace('move: ', '');
        out.push({ t: 'env', side: parts[1].slice(0, 2), field: e, on: true });
        msg(`${parts[1].startsWith(perspective) ? '자신의 진영' : '상대 진영'}에 ${SIDE_KO[e] ?? effectName(parts[2])}의 효과가 생겼다!`);
        break;
      }
      case '-sideend': {
        const e = parts[2].replace('move: ', '');
        out.push({ t: 'env', side: parts[1].slice(0, 2), field: e, on: false });
        msg(`${parts[1].startsWith(perspective) ? '자신의 진영' : '상대 진영'}에 걸린 ${SIDE_KO[e] ?? effectName(parts[2])}의 효과가 사라졌다!`);
        break;
      }
      case '-mega':
        if (!id) break;
        msg(`${eun(nm)} 메가진화했다!`);
        break;
      case '-terastallize':
        if (!id) break;
        out.push({ t: 'gimmick', kind: 'tera', side: id.side, slot: id.slot, index: id.index, type: parts[2] });
        out.push({ t: 'forme', side: id.side, slot: id.slot, index: id.index, species: '', tera: parts[2] });
        msg(`${eun(nm)} ${koType(parts[2])} 타입으로 테라스탈했다!`);
        break;
      case '-zpower':
        if (!id) break;
        out.push({ t: 'gimmick', kind: 'zpower', side: id.side, slot: id.slot, index: id.index });
        msg(`${eun(nm)} Z파워를 몸에 둘렀다!`);
        break;
      case '-start': {
        if (!id) break;
        const e = parts[2].replace(/^(move|ability|item): /, '');
        if (e !== 'Dynamax') out.push({ t: 'vol', side: id.side, index: id.index, name: e, on: true });
        if (e === 'Dynamax') {
          out.push({ t: 'gimmick', kind: 'dmax', side: id.side, slot: id.slot, index: id.index });
          const gmax = parts[3] === 'Gmax';
          out.push({ t: 'forme', side: id.side, slot: id.slot, index: id.index, species: '', dynamax: true, ...(gmax ? { gmax } : {}) });
          msg(`${eun(nm)} ${gmax ? '거다이맥스' : '다이맥스'}했다!`);
        } else if (e === 'confusion') msg(`${eun(nm)} 혼란에 빠졌다!`);
        else if (e === 'Substitute') msg(`${nm}의 대타가 나타났다!`);
        else if (e === 'Leech Seed') msg(`${nm}에게 씨앗을 심었다!`);
        else if (e === 'Taunt') msg(`${eun(nm)} 도발에 넘어갔다!`);
        else if (e === 'Encore') msg(`${eun(nm)} 앵콜을 받았다!`);
        else if (e === 'typechange') {
          // "Rock/Poison" for two types; Reflect Type names no type, only whose it copied ([of]). At the end of a turn the
          // simulator quietly states a Pokemon's real types ([silent]): the types change, no line.
          const types = parts[3] && !parts[3].startsWith('[') ? parts[3].split('/') : null;
          if (types) out.push({ t: 'forme', side: id.side, slot: id.slot, index: id.index, species: '', types });
          else if (of) out.push({ t: 'forme', side: id.side, slot: id.slot, index: id.index, species: '', copy: { side: of.side, slot: of.slot, types: true } });
          if (parts.includes('[silent]')) { /* no line */ }
          else if (kw.from === 'move: Burn Up') msg(`${nm}의 불꽃은 다 타 버렸다!`);
          else if (kw.from === 'move: Double Shock') msg(`${nm}의 전기는 다 떨어져 버렸다!`);
          else if (!parts[3] || parts[3].startsWith('[from]')) msg(of ? `${eun(nm)} ${gwa(name(of.side, of.index))} 같은 타입이 되었다!` : `${nm}의 타입이 바뀌었다!`);
          else msg(`${eun(nm)} ${parts[3].split('/').map(koType).join('·')} 타입이 되었다!`);
        }
        else if (e.startsWith('perish') && !parts.includes('[silent]')) msg(`${nm}의 멸망 카운트가 ${iga(e.slice(6))} 되었다!`);
        else if (e === 'Yawn') msg(`${eun(nm)} 졸음이 오기 시작했다!`);
        else if (e === 'Disable') msg(`${nm}의 ${eul(koMove(parts[3] ?? ''))} 쓸 수 없게 되었다!`);
        else if (e === 'Attract') msg(`${eun(nm)} 헤롱헤롱해졌다!`);
        else if (e === 'Focus Energy') msg(`${eun(nm)} 의욕이 넘치고 있다!`);
        else if (e === 'Torment') msg(`${eun(nm)} 트집을 잡혔다!`);
        else if (e === 'Heal Block') msg(`${eun(nm)} 회복할 수 없게 되었다!`);
        else if (e === 'Charge') msg(`${eun(nm)} 충전했다!`);
        else if (e === 'Magnet Rise') msg(`${eun(nm)} 전자력으로 떠올랐다!`);
        else if (e === 'Ingrain') msg(`${eun(nm)} 뿌리를 내렸다!`);
        else if (e === 'Aqua Ring') msg(`${eun(nm)} 물의 베일을 둘렀다!`);
        else if (e === 'Curse') msg(of ? `${eun(name(of.side, of.index))} 자신의 체력을 깎아서 ${nm}에게 저주를 걸었다!` : `${nm}에게 저주가 걸렸다!`);
        else if (e === 'Bide') msg(`${eun(nm)} 참기 시작했다!`);
        else if (e === 'Embargo') msg(`${eun(nm)} 도구를 쓸 수 없게 되었다!`);
        else if (e === 'Salt Cure') msg(`${eun(nm)} 소금절이 상태가 되었다!`);
        else if (e === 'Syrup Bomb') msg(`${eun(nm)} 끈적끈적한 물엿을 뒤집어썼다!`);
        else if (e === 'Stockpile' || /^stockpile\d$/.test(e)) msg(`${eun(nm)} ${parts[3] && /^\d$/.test(parts[3]) ? parts[3] : e.slice(9) || '1'}개 비축했다!`);
        else if (e === 'Future Sight') msg(`${eun(nm)} 미래에 공격을 보냈다!`);
        else if (e === 'Doom Desire') msg(`${eun(nm)} 파멸의소원을 미래에 맡겼다!`);
        else if (e === 'Uproar') msg(parts.includes('[upkeep]') ? `${eun(nm)} 소란을 피우고 있다!` : `${eun(nm)} 소란을 피우기 시작했다!`);
        else if (e === 'Parasitism') msg(`${nm}의 몸에 버섯이 기생했다!`);
        else if (e === 'Tar Shot') msg(`${eun(nm)} 불꽃에 약해졌다!`);
        else if (e === 'Power Trick') msg(`${eun(nm)} 공격과 방어를 맞바꿨다!`);
        else if (e === 'Power Shift') msg(`${eun(nm)} 공격과 방어를 맞바꿨다!`);
        else if (e === 'Mimic') msg(`${eun(nm)} ${eul(koMove(parts[3] ?? ''))} 배웠다!`);
        else if (e === 'Imprison') msg(`${eun(nm)} 상대가 가진 기술을 봉인했다!`);
        else if (e === 'No Retreat') msg(`${eun(nm)} 배수의 진을 쳤다!`);
        else if (e === 'Octolock') msg(`${eun(nm)} 문어굳히기에 걸렸다!`);
        else if (e === 'Laser Focus') msg(`${eun(nm)} 정신을 집중했다!`);
        else if (e === 'Smack Down') msg(`${eun(nm)} 땅으로 떨어졌다!`);
        else if (e === 'Telekinesis') msg(`${eun(nm)} 공중으로 떠올랐다!`);
        else if (e === 'Nightmare') msg(`${eun(nm)} 악몽을 꾸기 시작했다!`);
        else if (e === 'Autotomize') msg(`${eun(nm)} 몸이 가벼워졌다!`);
        else if (e === 'typeadd') {
          out.push({ t: 'forme', side: id.side, slot: id.slot, index: id.index, species: '', addType: parts[3] ?? '' });
          if (!parts.includes('[silent]')) msg(`${nm}에게 ${koType(parts[3] ?? '')} 타입이 추가되었다!`);
        }
        else if (e === 'Flash Fire') msg(`${nm}의 불꽃의 위력이 올라갔다!`);
        else if (e === 'Slow Start') msg(`${eun(nm)} 힘을 제대로 낼 수 없다!`);
        else if (/^(protosynthesis|quarkdrive)/i.test(e.replace(/\s/g, ''))) msg(`[${nm}의 ${koAbility(e.replace(/(atk|def|spa|spd|spe)$/i, ''))}] 능력이 올랐다!`);
        break;
      }
      case '-end': {
        if (!id) break;
        const e = parts[2].replace(/^(move|ability|item): /, '');
        if (e !== 'Dynamax') out.push({ t: 'vol', side: id.side, index: id.index, name: e, on: false });
        if (e === 'Dynamax') {
          out.push({ t: 'gimmick', kind: 'dmaxEnd', side: id.side, slot: id.slot, index: id.index });
          out.push({ t: 'forme', side: id.side, slot: id.slot, index: id.index, species: '', dynamax: false });
          msg(`${nm}의 다이맥스가 끝났다!`);
        } else if (e === 'typechange') out.push({ t: 'forme', side: id.side, slot: id.slot, index: id.index, species: '', types: null }); // Mimicry: back to its own types
        else if (e === 'confusion') msg(`${eun(nm)} 혼란이 풀렸다!`);
        else if (e === 'Substitute') msg(`${nm}의 대타는 사라져 버렸다...`);
        else if (parts.includes('[silent]')) break;
        else if (e === 'Taunt') msg(`${eun(nm)} 도발의 효과가 풀렸다!`);
        else if (e === 'Power Shift' || e === 'Power Trick') msg(`${nm}의 공격과 방어가 원래대로 돌아왔다!`);
        else if (e === 'Attract') msg(`${eun(nm)} 헤롱헤롱 상태에서 풀려났다!`);
        else if (e === 'Encore') msg(`${nm}의 앵콜 상태가 풀렸다!`);
        else if (e === 'Disable') msg(`${nm}의 사슬묶기가 풀렸다!`);
        else if (e === 'Heal Block') msg(`${nm}의 회복봉인이 풀렸다!`);
        else if (e === 'Embargo') msg(`${eun(nm)} 다시 도구를 쓸 수 있게 되었다!`);
        else if (e === 'Uproar') msg(`${eun(nm)} 소란을 멈췄다!`);
        else if (e === 'Slow Start') msg(`${eun(nm)} 드디어 힘을 되찾았다!`);
        else if (e === 'Future Sight' || e === 'Doom Desire') msg(`${nm}에게 ${koMove(e)} 공격이 들어갔다!`);
        else if (e === 'Bide') {
          msg(`${eun(nm)} 참았던 힘을 풀어놓았다!`);
          // The stored energy strikes the one that hit it last (the next -damage line), with Bide's animation; nothing was stored: it fails.
          const next = lines.slice(i + 1).find(l => !l.startsWith('|split|') && l !== '|' && !l.startsWith('|t:'));
          const hit = /^\|-damage\|(p\d[a-c]: m\d+)/.exec(next ?? '');
          if (hit) { const tg = parseIdent(hit[1])!; out.push({ t: 'move', side: id.side, slot: id.slot, index: id.index, move: 'bide', target: { side: tg.side, slot: tg.slot } }); }
        }
        else if (e === 'Illusion') { ab(id, 'Illusion', false, true); msg(`${nm}의 일루전이 풀렸다!`); }
        else if (e === 'Neutralizing Gas') msg('화학변화가스의 효과가 사라졌다!');
        else if (e === 'Magnet Rise') msg(`${nm}의 전자부유 효과가 끝났다!`);
        else if (e === 'Telekinesis') msg(`${eun(nm)} 염동력에서 풀려났다!`);
        else if (e === 'Leech Seed') msg(`${eun(nm)} 씨뿌리기에서 벗어났다!`);
        else if (e === 'Salt Cure') msg(`${nm}의 소금절이 상태가 풀렸다!`);
        else if (/^(protosynthesis|quarkdrive)/i.test(e.replace(/\s/g, ''))) msg(`[${nm}의 ${koAbility(e.replace(/\s/g, '').replace(/(atk|def|spa|spd|spe)$/i, ''))}] 효과가 사라졌다!`);
        else if (kw.partiallytrapped !== undefined || parts.includes('[partiallytrapped]')) msg(`${eun(nm)} ${koMove(e)}에서 풀려났다!`);
        break;
      }
      case '-ability':
        if (!id) break;
        if (copied) {
          const src = of ? `${name(of.side, of.index)}의 ` : '';
          msg(`[${nm}의 ${koAbility(kw.from!.slice(9))}]`);
          msg(kw.from === 'ability: Trace' ? `${eun(nm)} ${src}${eul(koAbility(parts[2]))} 트레이스했다!` : `${eun(nm)} ${src}${eul(koAbility(parts[2]))} 이어받았다!`);
        } else if (kw.from === 'move: Role Play') msg(`${eun(nm)} ${of ? `${name(of.side, of.index)}의 ` : ''}${eul(koAbility(parts[2]))} 따라 했다!`);
        else if (kw.from?.startsWith('move: ')) msg(`${nm}의 특성이 ${iga(koAbility(parts[2]))} 되었다!`);
        else msg(`[${nm}의 ${koAbility(parts[2])}]`);
        break;
      case '-item':
        if (!id) break;
        if (kw.from?.includes('Frisk')) msg(`${eun(nm)} ${eul(koItem(parts[2]))} 가지고 있다!`);
        else msg(`${eun(nm)} ${eul(koItem(parts[2]))} 얻었다!`);
        break;
      case '-enditem':
        if (!id) break;
        if (kw.eat !== undefined || parts.includes('[eat]')) msg(`${eun(nm)} ${eul(koItem(parts[2]))} 먹었다!`);
        else if (kw.from === 'move: Rip Off') msg(`${nm}의 ${eun(koItem(parts[2]))} 잡아뜯겨 쓸 수 없게 되었다!`);
        else if (kw.from?.includes('Knock Off')) msg(`${eun(nm)} ${eul(koItem(parts[2]))} 떨어뜨렸다!`);
        else if (kw.from === 'move: Fling') msg(`${eun(nm)} ${eul(koItem(parts[2]))} 내던졌다!`);
        else if (!kw.from && (parts[2] === 'Eject Button' || parts[2] === 'Eject Pack')) msg(`${eun(nm)} ${ro(koItem(parts[2]))} 교체된다!`);
        else if (!kw.from && parts[2] === 'Red Card' && of) msg(`${eun(nm)} ${name(of.side, of.index)}에게 ${eul(koItem(parts[2]))} 내밀었다!`);
        else msg(`${nm}의 ${eun(koItem(parts[2]))} 사라졌다!`);
        break;
      case '-activate': {
        if (!id) break;
        // An augment may add what happened ("앞면!", "공격과 방어를 맞바꿨다!").
        if ((parts[2] ?? '').startsWith('augment: ')) { lastAug = parts[2].slice(9); msg(`[${nm}의 증강: ${lastAug}]` + (parts[3] && !parts[3].startsWith('[') ? ' ' + parts[3] : '')); break; }
        const e = (parts[2] ?? '').replace(/^(move|ability|item): /, '');
        // 완전 운빨 대전's own ability versions say what they did (battle/luckFormat.ts `tell`): banner, then the effect.
        if (kw.luck !== undefined) {
          msg(`[${nm}의 ${(parts[2] ?? '').startsWith('item: ') ? koItem(e) : koAbility(e)}]`);
          msg(`${eun(nm)} ${kw.luck}`);
          // States the damage preview needs (calc.ts luckStat).
          const st = e === 'Hunger Switch' ? ['luck:hangry', kw.luck.startsWith('배고픈')] : e === 'Stance Change' ? ['luck:blade', kw.luck.startsWith('블레이드')] : e === 'Zero to Hero' ? ['luck:hero', true] : null;
          if (st) out.push({ t: 'vol', side: id.side, index: id.index, name: st[0] as string, on: st[1] as boolean });
          break;
        }
        if (e === 'Protect' || e === 'Detect') msg(`${eun(nm)} 공격으로부터 몸을 지켰다!`);
        else if (e === 'confusion') msg(`${eun(nm)} 혼란에 빠져 있다!`);
        else if (e === 'Focus Sash' || e === 'Sturdy') msg(`${eun(nm)} 공격을 버텼다!`);
        else if (e === 'Substitute') msg(`대타가 ${nm} 대신 공격을 받았다!`);
        // Feint, Hyperspace Hole / Fury, Shadow Force...: "|-activate|TARGET|move: Feint|[broken]" (its protection is gone).
        else if (parts.includes('[broken]')) msg(`${nm}의 방어가 풀렸다!`);
        else if (e === 'Disguise') msg(`탈이 대타가 되었다!`);
        // Ice Face: taking a hit, or (with the change back to Eiscue right after) the face coming back in snow.
        else if (e === 'Ice Face') msg(parts.includes('[restored]') || /^\|detailschange\|[^|]*\|Eiscue,/.test(lines[i + 1] ?? '') ? `${nm}의 얼음 머리가 다시 생겼다!` : `${nm}의 얼음 머리가 대신 맞았다!`);
        else if (e === 'Endure') msg(`${eun(nm)} 공격을 버텼다!`);
        else if (e === 'Mist') msg(`${eun(nm)} 흰안개에 둘러싸여 있다!`);
        else if (e === 'Sketch') msg(`${eun(nm)} ${eul(koMove(parts[3] ?? ''))} 스케치했다!`);
        else if (e === 'Skill Swap') {
          // "|-activate|USER|Skill Swap|its new ability|the target's new ability|[of] TARGET" (blank between partners).
          if (of && parts[3] && parts[4] && !parts[3].startsWith('[')) { ab(id, parts[3], true); ab(of, parts[4], true); }
          msg(`${eun(nm)} ${of ? gwa(name(of.side, of.index)) : '상대와'} 특성을 맞바꿨다!`);
        }
        // Commander: Tatsugiri hides inside Dondozo's mouth (until Dondozo faints; the simulator logs no line for that).
        else if (e === 'Commander' && of) {
          out.push({ t: 'vol', side: id.side, index: id.index, name: 'Commander', on: true });
          msg(`[${nm}의 ${koAbility(e)}]`);
          msg(`${eun(nm)} ${name(of.side, of.index)}의 입속으로 들어갔다!`);
        }
        // Mummy / Lingering Aroma: "|-activate|HOLDER|ability: Mummy|ATTACKER|[ability] its old ability".
        else if ((e === 'Mummy' || e === 'Lingering Aroma') && parseIdent(parts[3])) {
          const tg = parseIdent(parts[3])!;
          ab(tg, e, true);
          msg(`[${nm}의 ${koAbility(e)}]`);
          msg(`${name(tg.side, tg.index)}의 특성이 ${iga(koAbility(e))} 되었다!`);
        }
        // 무아: "|-activate|HOLDER|ability: Selflessness|the Pokemon whose stats stay".
        else if (e === 'Selflessness') {
          const tg = parseIdent(parts[3]);
          msg(`[${nm}의 ${koAbility(e)}]`);
          msg(`${tg ? name(tg.side, tg.index) : nm}의 능력은 변하지 않는다!`);
        }
        else if (e === 'Poltergeist') msg(`${eun(nm)} ${eul(koItem(parts[3] ?? ''))} 지니고 있다!`);
        else if (e === 'Eerie Spell' || e === 'Spite') msg(`${nm}의 ${koMove(parts[3] ?? '')}의 PP가 ${parts[4] ?? ''} 줄었다!`);
        else if (e === 'Trick') msg(`${eun(nm)} 도구를 서로 맞바꿨다!`);
        else if (e === 'Tidy Up') msg(`${eun(nm)} 깨끗하게 정리정돈했다!`);
        else if (e === 'Snatch') msg(`${eun(nm)} ${of ? name(of.side, of.index) + '의' : '상대의'} 기술을 가로챘다!`);
        else if (e === 'Grudge') msg(`${nm}의 ${eun(koMove(parts[3] ?? ''))} 원념으로 PP가 0이 되었다!`);
        else if (e === 'Bide') msg(`${eun(nm)} 공격을 참고 있다!`);
        else if (e === 'Magnitude' && parts[3]) msg(`매그니튜드 ${parts[3]}!`);
        else if (e === 'Speed Swap') msg(`${eun(nm)} 상대와 스피드를 맞바꿨다!`);
        else if (e === 'Power Split') msg(`${eun(nm)} 상대와 힘을 나눠 가졌다!`);
        else if (e === 'Guard Split') msg(`${eun(nm)} 상대와 방어를 나눠 가졌다!`);
        else if (e === 'Court Change') msg(`${eun(nm)} 서로의 진영 효과를 맞바꿨다!`);
        else if (e === 'Attract') msg(`${eun(nm)} 헤롱헤롱해 있다!`);
        else if (e === 'Heal Bell' || e === 'Aromatherapy') msg(`${e === 'Heal Bell' ? '방울 소리가' : '향기가'} 울려 퍼졌다!`);
        else if (e === 'Lock-On' || e === 'Mind Reader') msg(`${eun(nm)} 상대를 노렸다!`);
        else if (e === 'Celebrate') msg(`${eun(nm)} 축하하고 있다!`);
        else if (e === 'Max Guard' || e === 'Quick Guard' || e === 'Wide Guard' || e === 'Mat Block' || e === 'Crafty Shield') msg(`${eun(nm)} 공격으로부터 몸을 지켰다!`);
        else if (/Terrain$/.test(e)) msg(`${eun(nm)} ${FIELD_KO[e] ?? effectName(e)}의 보호를 받고 있다!`);
        else if (e === 'Sticky Web') msg(`${eun(nm)} 끈적끈적네트에 걸렸다!`);
        else if (e === 'Fickle Beam') msg(`${nm}의 변덕레이저가 강하게 빛났다!`);
        else if (e === 'Struggle') msg(`${eun(nm)} 쓸 수 있는 기술이 없다!`);
        else if (e === 'trapped') msg(`${eun(nm)} 도망칠 수 없다!`);
        else if (e === 'Destiny Bond') msg(`${eun(nm)} 상대를 길동무로 삼았다!`);
        else if (['Bind', 'Wrap', 'Fire Spin', 'Whirlpool', 'Sand Tomb', 'Magma Storm', 'Infestation', 'Clamp', 'Thunder Cage', 'Snap Trap', 'Forestrap'].includes(e)) msg(`${eun(nm)} ${koMove(e)}에 갇혔다!`);
        else if (e === 'Time Recall') msg(`${nm}의 몸의 시간이 되돌아갔다!`);
        else if ((parts[2] ?? '').startsWith('ability: ') || Dex.abilities.get(e).exists) msg(`[${nm}의 ${koAbility(e)}]`);
        else if ((parts[2] ?? '').startsWith('item: ')) msg(`${nm}의 ${eun(koItem(e))} 효과를 발휘했다!`);
        break;
      }
      case '-fieldactivate': {
        const e = (parts[1] ?? '').replace('move: ', '');
        if (e === 'Perish Song') msg('멸망의노래를 들은 포켓몬은 3턴 후에 쓰러진다!');
        else if (e === 'Fairy Lock') msg('다음 턴에는 도망칠 수 없게 되었다!');
        else if (e === 'Teatime') msg('모두 지닌 나무열매를 먹었다!');
        else if (e === 'Delta Stream') msg('수수께끼의 난기류가 공격을 약하게 만들었다!');
        break;
      }
      case '-invertboost':
        if (id) msg(`${nm}의 능력 변화가 뒤집혔다!`);
        break;
      case '-copyboost': {
        const tg = parseIdent(parts[2]);
        if (id) msg(`${eun(nm)} ${tg ? name(tg.side, tg.index) + '의' : '상대의'} 능력 변화를 따라 했다!`);
        break;
      }
      case '-swapboost':
        if (id) msg(`${eun(nm)} 상대와 능력 변화를 맞바꿨다!`);
        break;
      case '-setboost':
        if (id && kw.from?.includes('Belly Drum')) msg(`${eun(nm)} 체력을 깎아서 공격을 최대로 올렸다!`);
        else if (id) msg(`${nm}의 능력이 바뀌었다!`);
        break;
      case '-nothing':
        msg('하지만 아무 일도 일어나지 않았다!');
        break;
      case '-swapsideconditions':
        msg('서로의 진영 효과가 맞바뀌었다!');
        break;
      case '-zbroken':
        if (id) msg(`${eun(nm)} 공격을 완전히 막지 못했다!`);
        break;
      case '-block':
        if (id && parts[2] === 'Dynamax') msg(`${eun(nm)} 다이맥스 중이라 통하지 않는다!`);
        else if (id && parts[2] === 'item: Ability Shield') msg(`${nm}의 특성은 특성가드로 지켜지고 있다!`);
        // Sweet Veil / Flower Veil / Aroma Veil...: "|-block|TARGET|ability: X|[of] HOLDER" (the holder's veil protects it).
        else if (id && (parts[2] ?? '').startsWith('ability: ')) {
          const holder = of ?? id;
          msg(`[${name(holder.side, holder.index)}의 ${koAbility(parts[2].slice(9))}]`);
          msg(`${eun(nm)} ${koAbility(parts[2].slice(9))}에 지켜지고 있다!`);
        }
        break;
      case '-endability':
        if (id) msg(`${nm}의 특성이 효과를 잃었다!`);
        break;
      case '-singleturn':
      case '-singlemove': {
        const e = (parts[2] ?? '').replace('move: ', '');
        if (!id || parts.includes('[silent]')) break;
        if (e === 'Protect' || e === 'Detect' || e === 'Max Guard' || e === "King's Shield" || e === 'Spiky Shield' || e === 'Baneful Bunker' || e === 'Silk Trap' || e === 'Burning Bulwark' || e === 'Obstruct') msg(`${eun(nm)} 방어 태세에 들어갔다!`);
        else if (e === 'Endure') msg(`${eun(nm)} 버티기 태세에 들어갔다!`);
        else if (e === 'Focus Punch') msg(`${eun(nm)} 집중력을 높이고 있다!`);
        else if (e === 'Dempsey Roll') msg(`${eun(nm)} 몸을 좌우로 흔들며 파고들 틈을 노린다!`);
        else if (e === 'Polar Spear') msg(`${eun(nm)} 혹한의 냉기를 모아 창을 만들고 있다!`);
        else if (e === 'Beak Blast') msg(`${eun(nm)} 부리를 달구기 시작했다!`);
        else if (e === 'Shell Trap') msg(`${eun(nm)} 트랩셸을 설치했다!`);
        else if (e === 'Quick Guard' || e === 'Wide Guard') msg(`${eun(nm)} ${eul(koMove(e))} 펼쳤다!`);
        else if (e === 'Instruct') msg(`${eun(nm)} 지시를 받아 기술을 다시 쓴다!`);
        else if (e === 'Destiny Bond') msg(`${eun(nm)} 상대를 길동무로 삼으려 하고 있다!`);
        else if (e === 'Grudge') msg(`${eun(nm)} 상대에게 원한을 품으려 하고 있다!`);
        else if (e === 'Snatch') msg(`${eun(nm)} 상대의 기술을 가로챌 준비를 했다!`);
        else if (e === 'Magic Coat') msg(`${eun(nm)} 매직코트로 몸을 감쌌다!`);
        else if (e === 'Electrify') msg(`${nm}의 기술이 전기 타입이 되었다!`);
        break;
      }
      case '-transform': {
        // The look, types and ability of the target for as long as it stays on the field.
        const tg = parseIdent(parts[2]);
        if (id && tg) {
          out.push({ t: 'forme', side: id.side, slot: id.slot, index: id.index, species: '', copy: { side: tg.side, slot: tg.slot } });
          swapped.add(`${id.side}:${id.index}`);
        }
        if (id) msg(`${eun(nm)} ${ro(name(parseIdent(parts[2])?.side ?? '', parseIdent(parts[2])?.index ?? 0))} 변신했다!`);
        break;
      }
      case '-primal':
        if (id) msg(`${nm}의 원시회귀! 원시의 모습을 되찾았다!`);
        break;
      case '-burst':
        if (id) msg(`${eun(nm)} 울트라버스트로 새로운 모습이 되었다!`);
        break;
      case '-prepare': {
        // The charging turn of a two-turn move, worded like the games.
        if (!id) break;
        const tg = parseIdent(parts[3]);
        const said: Record<string, string> = {
          'Fly': `${eun(nm)} 하늘 높이 날아올랐다!`, 'Dig': `${eun(nm)} 땅으로 파고들었다!`, 'Dive': `${eun(nm)} 물속으로 숨었다!`,
          'Bounce': `${eun(nm)} 높이 뛰어올랐다!`, 'Phantom Force': `${nm}의 모습이 사라졌다!`, 'Shadow Force': `${nm}의 모습이 사라졌다!`,
          'Solar Beam': `${eun(nm)} 빛을 흡수했다!`, 'Solar Blade': `${eun(nm)} 빛을 흡수했다!`, 'Skull Bash': `${eun(nm)} 목을 움츠렸다!`,
          'Sky Attack': `${eun(nm)} 격렬한 빛에 휩싸였다!`, 'Razor Wind': `${nm}의 주위에서 공기가 소용돌이친다!`,
          'Meteor Beam': `${nm}에게 우주의 힘이 넘쳐흐른다!`, 'Electro Shot': `${eun(nm)} 전기를 모았다!`,
          'Freeze Shock': `${eun(nm)} 차가운 빛에 휩싸였다!`, 'Ice Burn': `${eun(nm)} 얼어붙는 공기에 휩싸였다!`,
          'Chilly Reception': `${eun(nm)} 썰렁한 개그를 하려 한다!`,
          'Sky Drop': tg ? `${eun(nm)} ${eul(name(tg.side, tg.index))} 하늘 높이 데려갔다!` : `${eun(nm)} 하늘 높이 날아올랐다!`,
        };
        msg(said[parts[2]] ?? `${eun(nm)} 힘을 모으고 있다!`);
        break;
      }
      case '-escape':
        // Wild battles: Roar / Whirlwind / Dragon Tail / Circle Throw blow the target away; Teleport gets the user away.
        if (!id) break;
        out.push({ t: 'escape', side: id.side, slot: id.slot, index: id.index, how: parts[2] === 'teleport' ? 'teleport' : 'blown' });
        if (parts[2] === 'teleport') msg(id.side === perspective ? '무사히 도망쳤다!' : `${eun(nm)} 도망쳤다!`);
        else msg(`${eun(nm)} 날려버려졌다!`);
        break;
      case '-mustrecharge':
        break;
      case '-message':
        break;
    }
  }
  release();
  return out;
}
export { STATUS_KO };
