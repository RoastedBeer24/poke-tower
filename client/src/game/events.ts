import type { Run, Mon } from './types';
import type { Rng } from './rng';
import { rollRewards, TM_POOL, HELD, itemName } from './items';
import { setLevel, healMon, maxHp, isFainted, createMon, type GrowthEvent } from './mon';
import { makeTrainer, makeRegionNpc, wildLevel, rollWildSpecies } from './trainers';
import { koSpecies, eggMoves, evolveForLevel } from './dex';
import { eun, eul, iga } from './battle/josa';
import type { BattleContent } from './run';

export interface EventResult {
  text: string;
  battle?: BattleContent;
  growth?: GrowthEvent[];
  items?: string[]; // bag items gained (already added)
  gotMon?: Mon; // a Pokemon to add (UI handles party/box)
}

export interface EventChoice {
  label: string;
  pickMon?: boolean; // ask the player to choose a party member first
  enabled?: (run: Run) => boolean;
  run: (run: Run, rng: Rng, mon?: Mon) => EventResult;
}

export interface EventDef {
  id: string;
  title: string;
  text: (run: Run) => string;
  minStage?: number;
  weight?: number;
  choices: EventChoice[];
}

const give = (run: Run, items: string[]) => {
  for (const k of items) run.bag[k] = (run.bag[k] ?? 0) + 1;
  return items;
};
const leave: EventChoice = { label: '그냥 지나간다', run: () => ({ text: '아무 일도 일어나지 않았다.' }) };
const floorOf = (run: Run) => (run.pos ? run.map.nodes[run.pos].row + 1 : 1);
const biomeOf = (run: Run) => (run.pos ? run.map.nodes[run.pos].biome : 'plains');

export const EVENTS: EventDef[] = [
  {
    id: 'merchant',
    title: '수상한 상인',
    text: () => '커다란 가방을 멘 상인이 말을 걸어왔다. "좋은 물건이 있는데, 한번 볼래?"',
    choices: [
      {
        label: '1,500원을 내고 물건을 산다',
        enabled: r => r.money >= 1500,
        run: (r, rng) => {
          r.money -= 1500;
          const it = give(r, rollRewards(rng, r.stage + 2, r.options, 1, true, r.party.map(m => m.species)));
          return { text: `${eul(itemName(it[0]))} 받았다!`, items: it };
        },
      },
      leave,
    ],
  },
  {
    id: 'egg',
    title: '버려진 알',
    text: () => '풀숲 사이에 따뜻한 포켓몬의 알이 놓여 있다.',
    choices: [
      {
        label: '알을 품어 부화시킨다',
        run: (r, rng) => {
          const sp = rollWildSpecies(rng, biomeOf(r), r.stage + 2, r.region);
          const lvl = Math.max(5, wildLevel(r.stage, floorOf(r), 0) - 5);
          const s = evolveForLevel(sp, 1, a => a[0]);
          const egg = eggMoves(s);
          const mon = createMon(s, { level: lvl, rng, shinyChance: 1 / 128 });
          if (egg.length) mon.moves[mon.moves.length < 4 ? mon.moves.length : 3] = { id: rng.pick(egg), pp: 15 };
          return { text: `알에서 ${iga(koSpecies(s))} 태어났다!`, gotMon: mon };
        },
      },
      leave,
    ],
  },
  {
    id: 'challenger',
    title: '도전자',
    text: () => '"너 강해 보이는데? 나랑 한판 붙자!" 길을 막아선 트레이너가 승부를 걸어왔다.',
    choices: [
      {
        label: '승부를 받아들인다 (보상이 크다)',
        run: (r, rng) => ({ text: '승부 시작!', battle: { kind: 'elite', trainer: makeTrainer(rng, biomeOf(r), r.stage, floorOf(r) + 3, r.options, r.region, true) } }),
      },
      { label: '거절한다', run: () => ({ text: '"쳇, 겁쟁이!" 트레이너는 떠났다.' }) },
    ],
  },
  {
    id: 'berrytree',
    title: '나무열매 나무',
    text: () => '탐스러운 나무열매가 주렁주렁 열려 있다.',
    choices: [
      {
        label: '열매를 딴다',
        run: (r, rng) => {
          const it = give(r, [rng.pick(['sitrusberry', 'lumberry']), 'potion']);
          return { text: `${itemName(it[0])}와(과) 상처약을 얻었다!`, items: it };
        },
      },
      {
        label: '열매를 먹여 파티를 쉬게 한다 (HP 30% 회복)',
        run: r => {
          for (const m of r.party) if (!isFainted(m)) m.hp = Math.min(maxHp(m), m.hp + Math.ceil(maxHp(m) * 0.3));
          return { text: '파티가 기운을 조금 되찾았다.' };
        },
      },
    ],
  },
  {
    id: 'daycare',
    title: '키우미집',
    text: () => '"포켓몬을 맡겨 주면 단련시켜 줄게. 2,000원이면 돼."',
    choices: [
      {
        label: '포켓몬을 맡긴다 (2,000원, 레벨 +3)',
        pickMon: true,
        enabled: r => r.money >= 2000,
        run: (r, _rng, mon) => {
          r.money -= 2000;
          const g = setLevel(mon!, Math.min(100, mon!.level + 3));
          return { text: `${eun(koSpecies(mon!.species))} 한층 강해졌다!`, growth: g };
        },
      },
      leave,
    ],
  },
  {
    id: 'researcher',
    title: '포켓몬 연구원',
    text: () => '"탑의 생태를 조사하고 있어요. 협조해 주시면 사례할게요!"',
    choices: [
      {
        label: '조사에 협조한다',
        run: r => {
          const it = give(r, ['rarecandy']);
          return { text: '이상한사탕을 받았다!', items: it };
        },
      },
    ],
  },
  {
    id: 'cave',
    title: '수상한 동굴',
    text: () => '어두운 동굴 안쪽에서 무언가 반짝인다. 위험해 보인다.',
    choices: [
      {
        label: '안으로 들어간다',
        run: (r, rng) => {
          if (rng.chance(0.55)) {
            const it = give(r, rollRewards(rng, r.stage + 3, r.options, 1, true, r.party.map(m => m.species)));
            return { text: `동굴 깊은 곳에서 ${eul(itemName(it[0]))} 발견했다!`, items: it };
          }
          for (const m of r.party) if (!isFainted(m)) m.hp = Math.max(1, m.hp - Math.ceil(maxHp(m) * 0.25));
          return { text: '낙석이다! 파티가 데미지를 입었다...' };
        },
      },
      leave,
    ],
  },
  {
    id: 'tutor',
    title: '기술 교습소',
    text: () => '"기술머신을 하나 골라 가게."',
    choices: [
      {
        label: '기술머신을 받는다',
        run: (r, rng) => {
          const it = give(r, ['tm:' + rng.pick(TM_POOL)]);
          return { text: `${eul(itemName(it[0]))} 받았다!`, items: it };
        },
      },
    ],
  },
  {
    id: 'horde',
    title: '강한 기척',
    text: () => '수풀 너머에서 범상치 않은 포켓몬의 기척이 느껴진다.',
    choices: [
      {
        label: '다가간다 (강한 야생 포켓몬)',
        run: (r, rng) => {
          const lvl = wildLevel(r.stage, floorOf(r), r.options.ascension) + 4;
          const sp = rollWildSpecies(rng, biomeOf(r), r.stage + 4, r.region);
          const mon = createMon(evolveForLevel(sp, lvl, a => rng.pick(a)), { level: lvl, rng, shinyChance: 1 / 64 });
          return { text: '야생 포켓몬이 덤벼들었다!', battle: { kind: 'wild', wild: mon } };
        },
      },
      leave,
    ],
  },
  {
    id: 'coin',
    title: '행운의 동전',
    text: () => '길가의 노인이 동전을 들어 보인다. "앞면이면 두 배, 뒷면이면 몽땅 내 거야."',
    choices: [
      {
        label: '1,000원을 건다',
        enabled: r => r.money >= 1000,
        run: (r, rng) => {
          if (rng.chance(0.5)) {
            r.money += 1000;
            return { text: '앞면! 1,000원을 벌었다!' };
          }
          r.money -= 1000;
          return { text: '뒷면... 1,000원을 잃었다.' };
        },
      },
      leave,
    ],
  },
  {
    id: 'spring',
    title: '맑은 샘',
    text: () => '맑은 물이 솟는 샘이 있다. 마시면 기운이 날 것 같다.',
    choices: [
      {
        label: '파티를 쉬게 한다 (HP 50% 회복, 상태이상 회복)',
        run: r => {
          for (const m of r.party) if (!isFainted(m)) {
            m.hp = Math.min(maxHp(m), m.hp + Math.ceil(maxHp(m) * 0.5));
            m.status = undefined;
          }
          return { text: '파티가 기운을 되찾았다!' };
        },
      },
    ],
  },
  {
    id: 'villain',
    title: '수상한 무리',
    minStage: 2,
    text: () => '수상한 옷을 입은 무리가 무언가를 꾸미고 있다.',
    choices: [
      {
        label: '막아선다',
        run: (r, rng) => ({ text: '"방해하지 마라!"', battle: { kind: 'npc', trainer: makeRegionNpc(rng, r.region, r.stage, floorOf(r), r.options) } }),
      },
      leave,
    ],
  },
  {
    id: 'nurse',
    title: '떠돌이 간호사',
    text: () => '"다친 포켓몬이 있나요? 한 마리라면 치료해 드릴게요."',
    choices: [
      {
        label: '포켓몬을 치료받는다 (기절도 회복)',
        pickMon: true,
        run: (_r, _rng, mon) => {
          healMon(mon!);
          return { text: `${eun(koSpecies(mon!.species))} 완전히 회복되었다!` };
        },
      },
    ],
  },
  {
    id: 'lostitem',
    title: '떨어진 물건',
    text: () => '누군가 떨어뜨린 도구가 있다.',
    choices: [
      {
        label: '줍는다',
        run: (r, rng) => {
          const it = give(r, [rng.pick(HELD)]);
          return { text: `${eul(itemName(it[0]))} 주웠다!`, items: it };
        },
      },
      leave,
    ],
  },
];

export function pickEvent(rng: Rng, run: Run): string {
  const pool = EVENTS.filter(e => (e.minStage ?? 1) <= run.stage);
  return rng.weighted(pool.map(e => [e.id, e.weight ?? 1] as [string, number]));
}
export const eventDef = (id: string) => EVENTS.find(e => e.id === id)!;
