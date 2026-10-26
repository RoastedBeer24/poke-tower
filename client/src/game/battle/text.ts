import { koMove, koAbility, koItem, koType, Dex } from '../dex';
import { eul, eun, iga, ro } from './josa';

export type BEvent =
  | { t: 'msg'; text: string }
  | { t: 'switch'; side: string; slot: number; index: number; species: string; hp: number; maxhp: number }
  | { t: 'hp'; side: string; slot: number; index: number; hp: number; maxhp: number }
  | { t: 'faint'; side: string; slot: number; index: number }
  | { t: 'move'; side: string; slot: number; index: number; move: string; target?: { side: string; slot: number }; still?: boolean }
  | { t: 'status'; side: string; index: number; status: string | null }
  | { t: 'forme'; side: string; slot: number; index: number; species: string; dynamax?: boolean; tera?: string }
  | { t: 'boost'; side: string; index: number; stat: string; amount: number; clear?: boolean }
  | { t: 'ability'; side: string; index: number; ability: string }
  | { t: 'env'; weather?: string | null; field?: string; side?: string; on?: boolean }
  | { t: 'vol'; side: string; index: number; name: string; on: boolean }
  | { t: 'gimmick'; kind: 'mega' | 'primal' | 'tera' | 'dmax' | 'dmaxEnd' | 'zpower'; side: string; slot: number; index: number; type?: string; species?: string }
  | { t: 'turn'; n: number }
  | { t: 'shake'; strong: boolean } // a critical or super-effective hit
  | { t: 'item'; side: string; index: number; item: string; gone?: boolean; use?: boolean }; // use: it went off (banner) // a held item seen in battle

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
  Reflect: '리플렉터', 'Light Screen': '빛의장막', 'Aurora Veil': '오로라베일', Tailwind: '순풍', 'Stealth Rock': '스텔스록',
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
    const fromName = effectName(kw.from);
    const of = parseIdent(kw.of);
    // Any ability that shows up in the log is now known to both players.
    if (kw.from?.startsWith('ability: ') && (of ?? id)) out.push({ t: 'ability', side: (of ?? id)!.side, index: (of ?? id)!.index, ability: Dex.abilities.get(kw.from.slice(9)).id });
    if (cmd === '-ability' && id) out.push({ t: 'ability', side: id.side, index: id.index, ability: Dex.abilities.get(parts[2]).id });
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
        out.push({ t: 'switch', side: id.side, slot: id.slot, index: id.index, species: spec, hp: hp.hp, maxhp: hp.maxhp });
        if (hp.status) out.push({ t: 'status', side: id.side, index: id.index, status: hp.status });
        if (cmd === 'drag') msg(`${eun(nm)} 끌려나왔다!`);
        break;
      }
      case 'detailschange':
      case '-formechange': {
        if (!id) break;
        const sp = Dex.species.get(parts[2].split(',')[0]);
        // Mega / Primal: the effect plays first, the new sprite appears inside it.
        if (parts[0] === 'detailschange' && /^Mega/.test(sp.forme)) out.push({ t: 'gimmick', kind: 'mega', side: id.side, slot: id.slot, index: id.index, species: sp.id });
        if (parts[0] === 'detailschange' && sp.forme === 'Primal') out.push({ t: 'gimmick', kind: 'primal', side: id.side, slot: id.slot, index: id.index, species: sp.id });
        out.push({ t: 'forme', side: id.side, slot: id.slot, index: id.index, species: sp.id });
        break;
      }
      case 'move': {
        if (!id) break;
        const mv = Dex.moves.get(parts[2]);
        const tg = parseIdent(parts[3]);
        // The message first, then the animation (like the games).
        msg(`${nm}의 ${koMove(mv.id)}!`);
        out.push({ t: 'move', side: id.side, slot: id.slot, index: id.index, move: mv.id, target: tg ? { side: tg.side, slot: tg.slot } : undefined, still: parts.includes('[still]') });
        if (parts.includes('[miss]')) msg(`하지만 맞지 않았다!`);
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
        else msg(`${eun(nm)} 움직일 수 없다!`);
        break;
      }
      case '-damage':
      case '-heal':
      case '-sethp': {
        if (!id) break;
        const hp = parseHp(parts[2]);
        out.push({ t: 'hp', side: id.side, slot: id.slot, index: id.index, hp: hp.hp, maxhp: hp.maxhp });
        if (cmd === '-damage' && kw.from) {
          const f = kw.from;
          if (f === 'psn' || f === 'tox') msg(`${eun(nm)} 독에 의한 데미지를 입었다!`);
          else if (f === 'brn') msg(`${eun(nm)} 화상 데미지를 입었다!`);
          else if (f === 'Recoil' || f === 'recoil') msg(`${eun(nm)} 공격의 반동으로 데미지를 입었다!`);
          else if (f === 'Sandstorm') msg(`모래바람이 ${nm}에게 몰아쳤다!`);
          else if (f === 'confusion') msg(`영문도 모른 채 자신을 공격했다!`);
          else if (f.includes('Leech Seed')) msg(`씨뿌리기가 ${nm}의 체력을 빼앗는다!`);
          else if (f.includes('Stealth Rock')) msg(`뾰족한 바위가 ${nm}에게 박혔다!`);
          else if (f.includes('Toxic Spikes')) msg(`${eun(nm)} 독압정의 데미지를 입었다!`);
          else if (f.includes('Spikes')) msg(`${eun(nm)} 압정뿌리기의 데미지를 입었다!`);
          else if (f.includes('Salt Cure')) msg(`${eun(nm)} 소금절이의 데미지를 입었다!`);
          else if (f === 'partiallytrapped' || f.includes('Bind') || f.includes('Wrap')) msg(`${eun(nm)} 조여서 데미지를 입었다!`);
          else if (f.includes('Curse')) msg(`${eun(nm)} 저주의 데미지를 입었다!`);
          else if (f.includes('Nightmare')) msg(`${eun(nm)} 악몽에 시달리고 있다!`);
          else if (f === 'Hail' || f === 'Snow') msg(`싸라기눈이 ${nm}에게 쏟아졌다!`);
          else if (f.startsWith('item: ')) msg(`${eun(nm)} ${ro(fromName)} 체력이 깎였다!`);
          else if (f.startsWith('ability: ')) msg(`[${of ? name(of.side, of.index) : nm}의 ${fromName}]`);
          else msg(`${eun(nm)} ${fromName}의 데미지를 입었다!`);
        }
        if (cmd === '-heal') {
          if (kw.from?.startsWith('item: ')) msg(`${eun(nm)} ${ro(fromName)} 체력을 회복했다!`);
          else if (kw.from?.startsWith('ability: ')) msg(`[${nm}의 ${fromName}] 체력을 회복했다!`);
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
        out.push({ t: 'shake', strong: false });
        msg('효과가 굉장했다!');
        break;
      case '-resisted':
        msg('효과가 별로인 듯하다...');
        break;
      case '-immune':
        msg(`${nm}에게는 효과가 없는 것 같다...`);
        break;
      case '-crit':
        out.push({ t: 'shake', strong: true });
        msg('급소에 맞았다!');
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
        msg(`${parts[1].startsWith(perspective) ? '자신의 진영' : '상대 진영'}의 ${SIDE_KO[e] ?? effectName(parts[2])} 효과가 사라졌다!`);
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
          out.push({ t: 'forme', side: id.side, slot: id.slot, index: id.index, species: '', dynamax: true });
          msg(`${eun(nm)} 다이맥스했다!`);
        } else if (e === 'confusion') msg(`${eun(nm)} 혼란에 빠졌다!`);
        else if (e === 'Substitute') msg(`${nm}의 대타가 나타났다!`);
        else if (e === 'Leech Seed') msg(`${nm}에게 씨앗을 심었다!`);
        else if (e === 'Taunt') msg(`${eun(nm)} 도발에 넘어갔다!`);
        else if (e === 'Encore') msg(`${eun(nm)} 앵콜을 받았다!`);
        else if (e === 'typechange') msg(`${eun(nm)} ${koType(parts[3])} 타입이 되었다!`);
        else if (e.startsWith('perish')) msg(`${nm}의 멸망 카운트가 ${iga(e.slice(6))} 되었다!`);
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
        else if (e === 'Curse') msg(`${nm}에게 저주가 걸렸다!`);
        else if (e === 'Embargo') msg(`${eun(nm)} 도구를 쓸 수 없게 되었다!`);
        else if (e === 'Salt Cure') msg(`${eun(nm)} 소금절이 상태가 되었다!`);
        else if (e === 'Syrup Bomb') msg(`${eun(nm)} 끈적끈적한 물엿을 뒤집어썼다!`);
        else if (e === 'Stockpile') msg(`${eun(nm)} ${parts[3] ?? ''}개 비축했다!`);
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
        } else if (e === 'confusion') msg(`${eun(nm)} 혼란이 풀렸다!`);
        else if (e === 'Substitute') msg(`${nm}의 대타는 사라져 버렸다...`);
        break;
      }
      case '-ability':
        if (!id) break;
        msg(`[${nm}의 ${koAbility(parts[2])}]`);
        break;
      case '-item':
        if (!id) break;
        if (kw.from?.includes('Frisk')) msg(`${eun(nm)} ${eul(koItem(parts[2]))} 가지고 있다!`);
        else msg(`${eun(nm)} ${eul(koItem(parts[2]))} 얻었다!`);
        break;
      case '-enditem':
        if (!id) break;
        if (kw.eat !== undefined || parts.includes('[eat]')) msg(`${eun(nm)} ${eul(koItem(parts[2]))} 먹었다!`);
        else if (kw.from?.includes('Knock Off')) msg(`${eun(nm)} ${eul(koItem(parts[2]))} 떨어뜨렸다!`);
        else msg(`${nm}의 ${eun(koItem(parts[2]))} 사라졌다!`);
        break;
      case '-activate': {
        if (!id) break;
        if ((parts[2] ?? '').startsWith('augment: ')) { msg(`[${nm}의 증강: ${parts[2].slice(9)}]`); break; }
        const e = (parts[2] ?? '').replace(/^(move|ability|item): /, '');
        if (e === 'Protect' || e === 'Detect') msg(`${eun(nm)} 공격으로부터 몸을 지켰다!`);
        else if (e === 'confusion') msg(`${eun(nm)} 혼란에 빠져 있다!`);
        else if (e === 'Focus Sash' || e === 'Sturdy') msg(`${eun(nm)} 공격을 버텼다!`);
        else if (e === 'Substitute') msg(`대타가 ${nm} 대신 공격을 받았다!`);
        else if (e === 'Disguise') msg(`탈이 대타가 되었다!`);
        else if (e === 'Ice Face') msg(`${nm}의 얼음 머리가 대신 맞았다!`);
        else if (e === 'Endure') msg(`${eun(nm)} 공격을 버텼다!`);
        else if ((parts[2] ?? '').startsWith('ability: ')) msg(`[${nm}의 ${koAbility(e)}]`);
        else if ((parts[2] ?? '').startsWith('item: ')) msg(`${nm}의 ${eun(koItem(e))} 효과를 발휘했다!`);
        break;
      }
      case '-singleturn':
      case '-singlemove': {
        const e = (parts[2] ?? '').replace('move: ', '');
        if (id && (e === 'Protect' || e === 'Detect')) msg(`${eun(nm)} 방어 태세에 들어갔다!`);
        break;
      }
      case '-transform':
        if (id) msg(`${eun(nm)} ${ro(name(parseIdent(parts[2])?.side ?? '', parseIdent(parts[2])?.index ?? 0))} 변신했다!`);
        break;
      case '-prepare':
        if (id) msg(`${eun(nm)} 힘을 모으고 있다!`);
        break;
      case '-mustrecharge':
        break;
      case '-message':
        break;
    }
  }
  return out;
}
export { STATUS_KO };
