// 레이드: what each boss does. 전설급 = the boss fights' own (legend/bosses), the five stars everybody knows = made one by one (bosses/five*.ts), the others = put together from what they are and learn (common.ts).
import { BOSSES } from '../legend';
import type { BossDef } from '../legend/engine';
import { boss, type A } from '../legend/kit';
import { act, common } from './common';
import { five600 } from './bosses/five600';
import { fiveLiked } from './bosses/fiveLiked';
import { fivePomona } from './bosses/fivePomona';
import { fiveStarters } from './bosses/fiveStarters';
import { giantBoss } from './bosses/gmax';
import { megaBoss } from './bosses/megas';
import { baseOf, modeOf } from './second';
import { RAID_KINDS } from './stars';
export { RAID_KINDS };
const MADE = new Map<string, BossDef>([...five600, ...fiveStarters, ...fiveLiked, ...fivePomona].map(b => [b.sp, b]));
export const HAND_MADE = [...MADE.keys()];
/** The three that hardly know a move of their own: 메타몽 turns into others, 안농 is an alphabet, 루브도 paints other Pokemon's moves. */
const ODD: Record<string, () => BossDef> = {
  shedinja: () => ({ ...common('shedinja'), hpk: 1500 }),   // (its real HP is 1: any blow would be the whole of it many times over)
  ditto: () => { const d = common('ditto', [act('ditto', 'transform', 'transform', '012', 10, 0.8, {}, 'mirage:orb'), act('gengar', 'a', 'shadowball', '0', 10, 0.8), act('gyarados', 'b', 'aquatail', '0', 10, 0.8), act('machamp', 'c', 'closecombat', '01', 10, 0.8), act('dragonite', 'd', 'dragonclaw', '12', 10, 0.8), act('dragonite', 'e', 'hurricane', '1', 10, 0.8), act('charizard', 'f', 'flareblitz', '2', 10, 0.8), act('charizard', 'h', 'airslash', '2', 10, 0.8), act('charizard', 'i', 'flamethrower', '2', 10, 0.8)], { say: ['표정이 어딘가 어설프다…', '메타몽이 망나뇽으로 변신했다!', '메타몽이 리자몽으로 변신했다!'] }); d.forms = ['ditto', 'dragonite', 'charizard']; return d; },
  unown: () => common('unown', (['psy', 'fire', 'ice', 'volt', 'rainbow'] as const).map((el, i) => act('unown', `w${i}`, 'hiddenpower', i > 3 ? '12' : '012', 10, 0.8, { el, q: i / 5 }, ['lattice', 'spiral:dorb', 'pillars', 'seekers:star', 'mirage:star'][i]!)), { say: ['벽의 글자들이 눈을 뜬다…', '글자들이 모여 무언가를 적기 시작한다…', '알 수 없는 문장이 완성되어 간다!'] }),
  smeargle: () => common('smeargle', [act('smeargle', 'paint', 'sketch', '012', 13, 0.8, { el: 'rainbow' }, 'lob:pool'), act('smeargle', 'b', 'spore', '012', 10, 0.8), act('smeargle', 'c', 'flamethrower', '012', 10, 0.8), act('smeargle', 'd', 'surf', '12', 10, 0.8), act('smeargle', 'e', 'thunder', '12', 10, 0.8), act('smeargle', 'f', 'extremespeed', '012', 10, 0.8)], { say: ['꼬리의 붓에서 물감이 뚝뚝 떨어진다!', '전투장 바닥에 그림을 그리기 시작한다!', '그림이 살아 움직이기 시작한다!'] }),
};
/** What some 전설급 do in a raid only: against four, strength alone changed nothing for them: with nothing but Electric attacks, a Ground type stood through it all. `less` = acts of their own that come half as often there. */
const MORE: Record<string, { acts: A[]; less?: string[] }> = {
  raikou: { less: ['bounds', 'cloud'], acts: [act('raikou', 'crunch', 'crunch', '012', 13, 0.7, { d: 21, n: 1 }), act('raikou', 'mind', 'extrasensory', '012', 13, 0.7, { d: 20, n: 1 }), act('raikou', 'orbs', 'shadowball', '12', 11, 0.7, { d: 20, n: 1 })] },
  zapdos: { less: [], acts: [act('zapdos', 'gale', 'hurricane', '012', 12, 0.7, { d: 20, n: 1 }), act('zapdos', 'drill', 'drillpeck', '012', 12, 0.7, { d: 21, n: 1 })] },
  thundurus: { less: [], acts: [act('thundurus', 'fist', 'brickbreak', '012', 12, 0.7, { d: 20, n: 1 }), act('thundurus', 'sludge', 'sludgebomb', '012', 12, 0.7, { d: 20, n: 1 })] },
  regieleki: { less: [], acts: [act('regieleki', 'blink', 'extremespeed', '012', 13, 0.7, { d: 20, n: 1 }), act('regieleki', 'stones', 'ancientpower', '012', 11, 0.7, { d: 20, n: 1 })] },
  zekrom: { less: [], acts: [act('zekrom', 'claw', 'dragonclaw', '012', 13, 0.7, { d: 21, n: 1 }), act('zekrom', 'edge', 'stoneedge', '12', 11, 0.7, { d: 21, n: 1 })] },
  necrozma: { less: [], acts: [act('necrozma', 'glow', 'flashcannon', '012', 12, 0.7, { d: 20, n: 1 }), act('necrozma', 'gem', 'powergem', '012', 12, 0.7, { d: 20, n: 1 })] },
  giratina: { less: [], acts: [act('giratina', 'dclaw', 'dragonclaw', '012', 12, 0.7, { d: 20, n: 1 }), act('giratina', 'ground', 'earthpower', '12', 11, 0.7, { d: 20, n: 1 })] },
  arceus: { less: [], acts: [act('arceus', 'quake', 'earthquake', '012', 12, 0.7, { d: 20, n: 1 }), act('arceus', 'blaze', 'flamethrower', '012', 11, 0.7, { d: 20, n: 1 })] },
  spectrier: { less: [], acts: [act('spectrier', 'dark', 'darkpulse', '012', 13, 0.7, { d: 20, n: 1 }), act('spectrier', 'stomp', 'bodyslam', '012', 12, 0.7, { d: 20, n: 1 })] },
  meloetta: { less: [], acts: [act('meloetta', 'mind', 'psychic', '012', 12, 0.7, { d: 20, n: 1 }), act('meloetta', 'fight', 'closecombat', '12', 12, 0.7, { d: 21, n: 1 })] },
};
const memo = new Map<string, BossDef>();
/** What a boss does in a raid; every kind of `RAID_KINDS` has it. */
export function raidBoss(sp: string): BossDef {
  const got = memo.get(sp), own = MORE[sp], mode = modeOf(sp); if (got) return got;
  if (mode) { const d = mode === 'mega' ? megaBoss(sp, raidBoss(baseOf(sp))) : giantBoss(sp); memo.set(sp, d); return d; }
  if (own && BOSSES[sp]) { const b = BOSSES[sp]!, d = { ...b, acts: [...b.acts.map(a => (own.less?.includes(a.id) ? { ...a, w: a.w / 2 } : a)), ...boss(sp, '', '', { look: b.look ?? 'normal', intro: '', two: '', three: '' }, own.acts).acts] }; memo.set(sp, d); return d; }
  const d = BOSSES[sp] ?? MADE.get(sp) ?? (ODD[sp] ?? (() => common(sp)))(); if (!BOSSES[sp] && !MADE.has(sp)) memo.set(sp, d); return d;
}
