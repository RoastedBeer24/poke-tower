// 레이드: what each boss does. 전설급 = the boss fights' own (legend/bosses), the five stars everybody knows = made one by one (bosses/five*.ts), the others = put together from what they are and learn (common.ts).
import { BOSSES } from '../legend';
import type { BossDef } from '../legend/engine';
import { act, common } from './common';
import { five600 } from './bosses/five600';
import { fiveLiked } from './bosses/fiveLiked';
import { fiveStarters } from './bosses/fiveStarters';
import { RAID_KINDS } from './stars';
export { RAID_KINDS };
const MADE = new Map<string, BossDef>([...five600, ...fiveStarters, ...fiveLiked].map(b => [b.sp, b]));
export const HAND_MADE = [...MADE.keys()];
/** The three that hardly know a move of their own: 메타몽 turns into others, 안농 is an alphabet, 루브도 paints other Pokemon's moves. */
const ODD: Record<string, () => BossDef> = {
  shedinja: () => ({ ...common('shedinja'), hpk: 1500 }),   // (its real HP is 1: any blow would be the whole of it many times over)
  ditto: () => { const d = common('ditto', [act('ditto', 'transform', 'transform', '012', 10, 0.8, {}, 'mirage:orb'), act('gengar', 'a', 'shadowball', '0', 10, 0.8), act('gyarados', 'b', 'aquatail', '0', 10, 0.8), act('machamp', 'c', 'closecombat', '01', 10, 0.8), act('dragonite', 'd', 'dragonclaw', '12', 10, 0.8), act('dragonite', 'e', 'hurricane', '1', 10, 0.8), act('charizard', 'f', 'flareblitz', '2', 10, 0.8), act('charizard', 'h', 'airslash', '2', 10, 0.8), act('charizard', 'i', 'flamethrower', '2', 10, 0.8)], { say: ['표정이 어딘가 어설프다…', '메타몽이 망나뇽으로 변신했다!', '메타몽이 리자몽으로 변신했다!'] }); d.forms = ['ditto', 'dragonite', 'charizard']; return d; },
  unown: () => common('unown', (['psy', 'fire', 'ice', 'volt', 'rainbow'] as const).map((el, i) => act('unown', `w${i}`, 'hiddenpower', i > 3 ? '12' : '012', 10, 0.8, { el, q: i / 5 }, ['lattice', 'spiral:dorb', 'pillars', 'seekers:star', 'mirage:star'][i]!)), { say: ['벽의 글자들이 눈을 뜬다…', '글자들이 모여 무언가를 적기 시작한다…', '알 수 없는 문장이 완성되어 간다!'] }),
  smeargle: () => common('smeargle', [act('smeargle', 'paint', 'sketch', '012', 13, 0.8, { el: 'rainbow' }, 'lob:pool'), act('smeargle', 'b', 'spore', '012', 10, 0.8), act('smeargle', 'c', 'flamethrower', '012', 10, 0.8), act('smeargle', 'd', 'surf', '12', 10, 0.8), act('smeargle', 'e', 'thunder', '12', 10, 0.8), act('smeargle', 'f', 'extremespeed', '012', 10, 0.8)], { say: ['꼬리의 붓에서 물감이 뚝뚝 떨어진다!', '전투장 바닥에 그림을 그리기 시작한다!', '그림이 살아 움직이기 시작한다!'] }),
};
const memo = new Map<string, BossDef>();
/** What a boss does in a raid; every kind of `RAID_KINDS` has it. */
export function raidBoss(sp: string): BossDef { const d = BOSSES[sp] ?? MADE.get(sp) ?? memo.get(sp) ?? (ODD[sp] ?? (() => common(sp)))(); if (!BOSSES[sp] && !MADE.has(sp)) memo.set(sp, d); return d; }
