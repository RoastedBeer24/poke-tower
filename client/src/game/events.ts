import type { Run, Mon, RegionId } from './types';
import { Rng } from './rng';
import { rollRewards, TM_POOL, HELD, STONES, MEGA_STONES, Z_CRYSTALS, itemName, itemDef } from './items';
import { setLevel, healMon, maxHp, isFainted, createMon, maxPP, type GrowthEvent } from './mon';
import { augMode, offerPool } from './augments/run';
import { augment } from './augments/defs';
import { makeTrainer, makeRegionNpc, wildLevel, rollWildSpecies, makeWild } from './trainers';
import { koSpecies, koMove as koMoveName, koNature, eggMoves, evolveForLevel, species, isLegendary, ALL_SPECIES, Dex, koType, relearnable, expForLevel } from './dex';
import { eul, eun, gwa, iga, ro } from './battle/josa';
import type { BattleContent } from './run';
import { ascensionDef } from './meta';

export interface EventResult {
  text: string;
  battle?: BattleContent;
  growth?: GrowthEvent[];
  items?: string[]; // bag items gained (already added)
  gotMon?: Mon; // a Pokemon to add (UI handles party/box)
  next?: string; // follow-up event id: the story goes on with another choice (this text is shown above it)
}

export interface EventChoice {
  label: string | ((run: Run) => string); // a function = worked out from the run (the riddle's answers)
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
  regions?: RegionId[]; // only appears in these regions
  followUp?: boolean; // only reached through another event's `next`
  when?: (run: Run) => boolean; // appears only then (the augment ones: Augment Climb)
  choices: EventChoice[];
}
export const choiceLabel = (c: EventChoice, run: Run) => (typeof c.label === 'function' ? c.label(run) : c.label);

const give = (run: Run, items: string[]) => {
  for (const k of items) run.bag[k] = (run.bag[k] ?? 0) + 1;
  return items;
};
/** Chance of a good outcome, lowered at high ascension. */
const luck = (r: Run, p: number) => {
  return p * ascensionDef(r.options.ascension).badLuck;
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
          const mon = createMon(s, { level: lvl, rng });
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
          return { text: `${gwa(itemName(it[0]))} 상처약을 얻었다!`, items: it };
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
          if (isFainted(mon!)) return { text: `"기절한 포켓몬은 단련할 수 없어. 기운을 차리면 데려와."` };
          if (mon!.level >= 100) return { text: `"${eun(koSpecies(mon!.species))} 더 단련할 게 없을 만큼 강하구나!"` };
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
          if (rng.chance(luck(r, 0.55))) {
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
          if (rng.chance(luck(r, 0.5))) {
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


// ---------------- regional events ----------------
/** A strong wild Pokemon from the current biome (raids, totems, safari). */
function bigWild(r: Run, rng: Rng, plus: number, shiny = 0): Mon {
  const m = makeWild(rng, biomeOf(r), r.stage, floorOf(r), r.options, r.region);
  setLevel(m, Math.min(100, m.level + plus));
  m.hp = maxHp(m);
  if (!m.shiny && rng.chance(shiny)) m.shiny = true;
  return m;
}
/** A random non-legendary base-form species of a type. */
function speciesOfType(rng: Rng, type: string, lvl: number): string {
  const pool = ALL_SPECIES.filter(id => {
    const s = species(id);
    return s.types.includes(type) && !s.prevo && !isLegendary(id) && !s.forme;
  });
  return evolveForLevel(rng.pick(pool), lvl, a => rng.pick(a));
}
const gimmickOn = (r: Run, g: 'mega' | 'z' | 'dmax' | 'tera') => r.options.gimmicks[g];

const REGIONAL: EventDef[] = [
  // Kanto
  {
    id: 'safari', title: '사파리존', regions: ['kanto', 'johto', 'sinnoh'],
    text: () => '"사파리존에 어서 오세요! 1,000원이면 귀한 포켓몬을 만날 수 있어요."',
    choices: [
      {
        label: '입장한다 (1,000원)', enabled: r => r.money >= 1000,
        run: (r, rng) => {
          r.money -= 1000;
          if (rng.chance(1 - luck(r, 0.75))) return { text: '사파리볼을 다 던졌지만 포켓몬은 도망쳐 버렸다...' };
          const m = bigWild(r, rng, 3, 0.01);
          m.hp = maxHp(m);
          return { text: `사파리볼이 흔들리다 멈췄다! ${eul(koSpecies(m.species))} 잡았다!`, gotMon: m };
        },
      },
      leave,
    ],
  },
  {
    id: 'gamecorner', title: '게임코너', regions: ['kanto'],
    text: () => '반짝이는 슬롯머신이 줄지어 있다. 안쪽에서 로켓단 냄새가 난다...',
    choices: [
      {
        label: '슬롯을 돌린다 (1,000원, 40% 확률로 3,000원)', enabled: r => r.money >= 1000,
        run: (r, rng) => {
          r.money -= 1000;
          if (rng.chance(luck(r, 0.4))) { r.money += 3000; return { text: '777! 대박이다! 3,000원을 받았다!' }; }
          return { text: '꽝... 코인이 전부 사라졌다.' };
        },
      },
      {
        label: '포스터 뒤를 살펴본다',
        run: (r, rng) => ({ text: '"들켰다! 로켓단의 비밀 기지를 본 이상 그냥 보낼 수 없지!"', battle: { kind: 'npc', trainer: makeRegionNpc(rng, r.region, r.stage, floorOf(r), r.options) } }),
      },
      leave,
    ],
  },
  // Johto
  {
    id: 'bugcontest', title: '벌레잡기 대회', regions: ['johto'],
    text: () => '"벌레잡기 대회가 열리고 있어요! 가장 멋진 벌레 포켓몬을 잡아 오세요!"',
    choices: [
      {
        label: '참가한다',
        run: (r, rng) => {
          const lvl = wildLevel(r.stage, floorOf(r), r.options.ascension) + 2;
          const m = createMon(speciesOfType(rng, 'Bug', lvl), { level: lvl, rng });
          const win = rng.chance(luck(r, 0.35));
          const it = win ? give(r, [rng.pick(['sunstone', 'shedshell', 'silverpowder']), 'rarecandy']) : [];
          return { text: `${eul(koSpecies(m.species))} 잡았다!${win ? ` 1등이다! ${gwa(itemName(it[0]))} 이상한사탕을 받았다!` : ' 아쉽게 입상은 못 했다.'}`, gotMon: m, items: it };
        },
      },
      leave,
    ],
  },
  {
    id: 'kimono', title: '기모노 아가씨', regions: ['johto'],
    text: () => '인주시의 무대에서 기모노 아가씨가 이브이 진화형들과 함께 춤을 추고 있다.',
    choices: [
      {
        label: '진화의 돌을 하나 받는다',
        run: (r, rng) => { const it = give(r, [rng.pick(STONES)]); return { text: `"춤을 봐 줘서 고마워요." ${eul(itemName(it[0]))} 받았다!`, items: it }; },
      },
      {
        label: '배틀을 신청한다',
        run: (r, rng) => ({ text: '"우리의 춤, 받아 줄 수 있겠어요?"', battle: { kind: 'elite', trainer: makeTrainer(rng, biomeOf(r), r.stage, floorOf(r) + 3, r.options, r.region, true) } }),
      },
    ],
  },
  // Hoenn
  {
    id: 'secretbase', title: '비밀기지', regions: ['hoenn'],
    text: () => '나무 위에 아늑한 비밀기지를 만들 수 있을 것 같다.',
    choices: [
      {
        label: '기지를 만들고 쉰다 (파티 HP 50% 회복)',
        run: r => {
          for (const m of r.party) if (!isFainted(m)) m.hp = Math.min(maxHp(m), m.hp + Math.ceil(maxHp(m) * 0.5));
          return { text: '파티가 푹 쉬었다.' };
        },
      },
      {
        label: '기지 구석을 뒤진다',
        run: (r, rng) => { const it = give(r, rollRewards(rng, r.stage + 1, r.options, 1, false, r.party.map(m => m.species))); return { text: `${eul(itemName(it[0]))} 찾았다!`, items: it }; },
      },
    ],
  },
  {
    id: 'contest', title: '포켓몬 콘테스트', regions: ['hoenn', 'sinnoh'],
    text: () => '"콘테스트 참가자를 모집합니다! 멋짐, 아름다움, 귀여움, 슬기로움, 강인함!"',
    choices: [
      {
        label: '포켓몬을 내보낸다 (레벨이 높을수록 유리)', pickMon: true,
        run: (r, rng, mon) => {
          const lvl = wildLevel(r.stage, floorOf(r), r.options.ascension);
          const win = rng.chance(luck(r, Math.min(0.85, 0.35 + (mon!.level - lvl) * 0.05)));
          if (!win) {
            r.money += 500;
            return { text: `${eun(koSpecies(mon!.species))} 열심히 했지만 우승은 놓쳤다. 참가상으로 500원을 받았다.` };
          }
          r.money += 2500;
          const it = give(r, [rng.pick(HELD)]);
          return { text: `${koSpecies(mon!.species)} 우승! 상금 2,500원과 ${eul(itemName(it[0]))} 받았다!`, items: it };
        },
      },
      leave,
    ],
  },
  // Sinnoh
  {
    id: 'underground', title: '지하통로', regions: ['sinnoh'],
    text: () => '벽 속에서 무언가 반짝인다. 곡괭이로 파 볼 수 있을 것 같다.',
    choices: [
      {
        label: '조심조심 파낸다',
        run: (r, rng) => {
          const it = give(r, [rng.pick(STONES), ...(rng.chance(0.4) ? [rng.pick(STONES)] : [])]);
          return { text: `${eul(it.map(itemName).join(', '))} 파냈다!`, items: it };
        },
      },
      {
        label: '세게 내리친다 (벽이 무너질 수도 있다)',
        run: (r, rng) => {
          if (rng.chance(luck(r, 0.5))) { const it = give(r, [rng.pick(HELD), rng.pick(STONES), 'rarecandy']); return { text: `대성공! ${eul(it.map(itemName).join(', '))} 얻었다!`, items: it }; }
          for (const m of r.party) if (!isFainted(m)) m.hp = Math.max(1, m.hp - Math.ceil(maxHp(m) * 0.2));
          return { text: '벽이 무너졌다! 파티가 HP를 20% 잃었다.' };
        },
      },
    ],
  },
  {
    id: 'spearpillar', title: '창기둥의 흔적', regions: ['sinnoh'], minStage: 4,
    text: () => '시공이 일그러진 듯한 기운이 감돈다. 강력한 포켓몬의 기척이 느껴진다.',
    choices: [
      {
        label: '기척을 쫓는다',
        run: (r, rng) => ({ text: '강한 야생 포켓몬이 나타났다!', battle: { kind: 'wild', wild: bigWild(r, rng, 6, 1 / 64) } }),
      },
      leave,
    ],
  },
  // Unova
  {
    id: 'subway', title: '배틀서브웨이', regions: ['unova'],
    text: () => '"배틀서브웨이에 오신 것을 환영합니다! 연승하면 TP 대신 좋은 도구를 드려요!"',
    choices: [
      {
        label: '승차한다 (강한 트레이너와 승부)',
        run: (r, rng) => ({ text: '"출발 진행!"', battle: { kind: 'elite', trainer: makeTrainer(rng, biomeOf(r), r.stage, floorOf(r) + 5, r.options, r.region, true) } }),
      },
      leave,
    ],
  },
  {
    id: 'musical', title: '포켓몬 뮤지컬', regions: ['unova'],
    text: () => '"뮤지컬 무대에 서 볼래요? 꾸미기 도구는 무료예요!"',
    choices: [
      {
        label: '무대에 선다 (파티 상태이상 회복 + 도구)',
        run: (r, rng) => {
          for (const m of r.party) if (!isFainted(m)) m.status = undefined;
          const it = give(r, [rng.pick(['lumberry', 'sitrusberry', 'leppaberry'])]);
          return { text: `박수갈채! 파티의 상태이상이 나았고 ${eul(itemName(it[0]))} 받았다.`, items: it };
        },
      },
      leave,
    ],
  },
  // Kalos
  {
    id: 'megaguru', title: '메가진화의 계승자', regions: ['kalos'],
    text: r => (gimmickOn(r, 'mega') ? '"키스톤의 힘을 원한다면, 그 자격을 보여 주세요!"' : '"강함을 원한다면 수련을 받아 보세요!"'),
    choices: [
      {
        label: '시험에 도전한다',
        run: (r, rng) => ({ text: '"그럼, 시작하죠!"', battle: { kind: 'elite', trainer: makeTrainer(rng, biomeOf(r), r.stage, floorOf(r) + 4, r.options, r.region, true) } }),
      },
      {
        label: '선물만 받는다',
        run: (r, rng) => {
          const usable = MEGA_STONES.filter(k => Object.keys(Dex.items.get(k).megaStone ?? {}).some(sp => r.party.some(p => species(p.species).baseSpecies === sp)));
          const it = give(r, [gimmickOn(r, 'mega') && usable.length ? rng.pick(usable) : rng.pick(HELD)]);
          return { text: `${eul(itemName(it[0]))} 받았다!`, items: it };
        },
      },
    ],
  },
  {
    id: 'cafe', title: '미르시티 카페', regions: ['kalos'],
    text: () => '향긋한 냄새가 나는 카페다. "포켓몬과 함께 쉬어 가세요."',
    choices: [
      {
        label: '마카롱 세트를 주문한다 (1,500원, 파티 전원 HP 100% 회복)', enabled: r => r.money >= 1500,
        run: r => {
          r.money -= 1500;
          for (const m of r.party) if (!isFainted(m)) m.hp = maxHp(m);
          return { text: '파티가 완전히 기운을 되찾았다!' };
        },
      },
      leave,
    ],
  },
  // Alola
  {
    id: 'trial', title: '섬 순례 시련', regions: ['alola'],
    text: () => '"시련에 도전하는 거야? 이 앞에 주인 포켓몬이 기다리고 있어!"',
    choices: [
      {
        label: '주인 포켓몬에게 도전한다',
        run: (r, rng) => {
          const totem = bigWild(r, rng, 5);
          if (gimmickOn(r, 'z')) give(r, [rng.pick(Z_CRYSTALS.filter(z => Dex.items.get(z).zMoveType))]);
          return { text: `주인 포켓몬 ${iga(koSpecies(totem.species))} 오라를 두르고 나타났다!${gimmickOn(r, 'z') ? ' (시련 참가 기념으로 Z크리스탈을 받았다)' : ''}`, battle: { kind: 'wild', wild: totem } };
        },
      },
      leave,
    ],
  },
  {
    id: 'pokeresort', title: '포케리조트', regions: ['alola'],
    text: () => '바다 위 리조트에서 콩이 자라고 있다. 포켓몬들이 즐겁게 놀고 있다.',
    choices: [
      {
        label: '포켓몬을 놀게 한다 (레벨 +2)', pickMon: true,
        run: (_r, _rng, mon) => (isFainted(mon!) ? { text: `기절한 ${eun(koSpecies(mon!.species))} 놀 수 없다...` }
          : { text: `${eun(koSpecies(mon!.species))} 신나게 놀았다!`, growth: setLevel(mon!, Math.min(100, mon!.level + 2)) }),
      },
      {
        label: '콩을 수확한다',
        run: (r, rng) => { const it = give(r, ['rarecandy', rng.pick(['sitrusberry', 'lumberry'])]); return { text: `${eul(it.map(itemName).join(', '))} 얻었다!`, items: it }; },
      },
    ],
  },
  // Galar
  {
    id: 'maxraid', title: '맥스 레이드 배틀', regions: ['galar'], minStage: 2,
    text: () => '파워스폿에서 붉은 빛기둥이 솟아오르고 있다! 거대한 포켓몬의 그림자가 보인다.',
    choices: [
      {
        label: '레이드에 도전한다 (이기면 잡을 기회)',
        run: (r, rng) => {
          const boss = bigWild(r, rng, 7, 0.01);
          const it = give(r, [rng.pick(['rarecandy', 'maxrevive'])]);
          return { text: `다이맥스한 ${iga(koSpecies(boss.species))} 나타났다! (참가 보상: ${itemName(it[0])})`, battle: { kind: 'wild', wild: boss }, items: it };
        },
      },
      leave,
    ],
  },
  {
    id: 'curry', title: '캠프 카레', regions: ['galar'],
    text: () => '와일드에리어에서 캠프를 칠 수 있을 것 같다. 카레를 만들어 볼까?',
    choices: [
      {
        label: '카레를 만든다 (1,000원, 파티 전원 HP·PP 회복)', enabled: r => r.money >= 1000,
        run: r => {
          r.money -= 1000;
          for (const m of r.party) if (!isFainted(m)) healMon(m);
          return { text: '리자몽급 맛이다! 파티가 완전히 회복되었다.' };
        },
      },
      leave,
    ],
  },
  // Paldea
  {
    id: 'teraraid', title: '테라 레이드 배틀', regions: ['paldea'], minStage: 2,
    text: () => '반짝이는 테라 결정이 땅에 박혀 있다. 안에서 포켓몬의 기척이 느껴진다.',
    choices: [
      {
        label: '결정에 손을 댄다',
        run: (r, rng) => {
          const boss = bigWild(r, rng, 6, 0.01);
          boss.teraType = rng.pick(['Normal', 'Fire', 'Water', 'Electric', 'Grass', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon', 'Dark', 'Steel', 'Fairy']);
          const it = gimmickOn(r, 'tera') ? give(r, ['terashard']) : [];
          return { text: `테라스탈 타입이 ${koType(boss.teraType)}인 ${iga(koSpecies(boss.species))} 나타났다!${it.length ? ' (테라피스를 받았다)' : ''}`, battle: { kind: 'wild', wild: boss }, items: it };
        },
      },
      leave,
    ],
  },
  {
    id: 'picnic', title: '피크닉', regions: ['paldea'],
    text: () => '탁 트인 들판이다. 피크닉을 하기 딱 좋다.',
    choices: [
      {
        label: '샌드위치를 만든다 (파티 HP 40% 회복)',
        run: r => {
          for (const m of r.party) if (!isFainted(m)) m.hp = Math.min(maxHp(m), m.hp + Math.ceil(maxHp(m) * 0.4));
          return { text: '맛있는 샌드위치였다! 파티가 기운을 되찾았다.' };
        },
      },
      {
        label: '바구니를 살펴본다 (알이 있을지도)',
        run: (r, rng) => {
          if (rng.chance(1 - luck(r, 0.5))) return { text: '바구니는 비어 있었다.' };
          const lvl = Math.max(5, wildLevel(r.stage, floorOf(r), 0) - 5);
          const s = evolveForLevel(rollWildSpecies(rng, biomeOf(r), r.stage + 2, r.region), 1, a => a[0]);
          const mon = createMon(s, { level: lvl, rng, shinyChance: 1 / 64 });
          return { text: `알이 있었다! ${iga(koSpecies(s))} 태어났다!`, gotMon: mon };
        },
      },
    ],
  },
];
EVENTS.push(...REGIONAL);

// ---------------- story and companion events ----------------
/** Average level of the living party (for companions that keep up). */
const partyLevel = (r: Run) => {
  const alive = r.party.filter(m => !isFainted(m));
  return Math.max(5, Math.round(alive.reduce((a, m) => a + m.level, 0) / Math.max(1, alive.length)));
};
const healAll = (r: Run, part: number) => {
  for (const m of r.party) if (!isFainted(m)) m.hp = Math.min(maxHp(m), m.hp + Math.ceil(maxHp(m) * part));
};

const STORY: EventDef[] = [
  // Two steps: a lost Pokemon
  {
    id: 'lostmon', title: '길 잃은 포켓몬',
    text: () => '작은 포켓몬 한 마리가 울먹이며 일행 주위를 맴돈다. 무언가를 찾고 있는 것 같다.',
    choices: [
      { label: '따라가 본다', run: () => ({ text: '포켓몬은 기뻐하며 숲 안쪽으로 앞장섰다.', next: 'lostmon2' }) },
      leave,
    ],
  },
  {
    id: 'lostmon2', title: '길 잃은 포켓몬', followUp: true,
    text: () => '숲 끝에서 트레이너가 애타게 이름을 부르고 있었다. 포켓몬은 잠시 머뭇거리더니 일행 쪽을 돌아본다.',
    choices: [
      {
        label: '주인에게 돌려보낸다',
        run: (r, rng) => {
          const money = 800 + r.stage * 300;
          r.money += money;
          const it = give(r, [rng.pick(HELD)]);
          return { text: `"정말 고마워요!" 사례로 ${money.toLocaleString()}원과 ${eul(itemName(it[0]))} 받았다.`, items: it };
        },
      },
      {
        label: '주인의 허락을 받고 데려간다',
        run: (r, rng) => {
          const lvl = Math.max(5, partyLevel(r) - 2);
          const sp = evolveForLevel(rollWildSpecies(rng, biomeOf(r), r.stage + 1, r.region), lvl, a => rng.pick(a));
          const mon = createMon(sp, { level: lvl, rng });
          mon.friendship = 200;
          return { text: `"이 아이가 그렇게 원한다면..." ${iga(koSpecies(sp))} 동료가 되었다!`, gotMon: mon };
        },
      },
    ],
  },
  // Three steps: a strange cave
  {
    id: 'deepcave', title: '수상한 동굴',
    text: () => '절벽 아래 처음 보는 동굴 입구가 있다. 안쪽에서 차가운 바람이 불어온다.',
    choices: [
      { label: '들어가 본다', run: () => ({ text: '어둠 속을 조심조심 걸어 들어갔다. 길이 둘로 갈라진다.', next: 'deepcave2' }) },
      leave,
    ],
  },
  {
    id: 'deepcave2', title: '수상한 동굴 · 갈림길', followUp: true,
    text: () => '왼쪽 길에서는 무언가 반짝이고, 오른쪽 길에서는 낮은 울음소리가 들린다.',
    choices: [
      {
        label: '반짝이는 왼쪽 길',
        run: (r, rng) => {
          if (rng.chance(1 - luck(r, 0.6))) return { text: '반짝이던 것은 그냥 돌멩이였다. 대신 더 깊은 곳으로 이어지는 길을 찾았다.', next: 'deepcave3' };
          const it = give(r, [rng.pick(STONES), rng.pick(HELD)]);
          return { text: `${gwa(itemName(it[0]))} ${eul(itemName(it[1]))} 주웠다! 더 깊은 곳으로 이어지는 길도 보인다.`, items: it, next: 'deepcave3' };
        },
      },
      { label: '울음소리가 나는 오른쪽 길', run: (r, rng) => ({ text: '동굴의 주인이 잠에서 깨어났다!', battle: { kind: 'wild', wild: bigWild(r, rng, 4, 1 / 64) } }) },
      { label: '돌아 나간다', run: () => ({ text: '무리하지 않기로 했다.' }) },
    ],
  },
  {
    id: 'deepcave3', title: '수상한 동굴 · 깊은 곳', followUp: true,
    text: () => '동굴 가장 깊은 곳에 오래된 제단이 있다. 제단 위에서 무언가 희미하게 빛난다.',
    choices: [
      {
        label: '제단에 손을 뻗는다',
        run: (r, rng) => {
          if (rng.chance(luck(r, 0.5))) {
            const it = give(r, ['rarecandy', 'rarecandy', rng.pick(HELD)]);
            return { text: `이상한사탕 2개와 ${eul(itemName(it[2]))} 손에 넣었다!`, items: it };
          }
          return { text: '제단을 지키던 포켓몬이 나타났다!', battle: { kind: 'wild', wild: bigWild(r, rng, 8, 1 / 32) } };
        },
      },
      { label: '그대로 둔다', run: () => ({ text: '왠지 손대면 안 될 것 같았다. 조용히 동굴을 빠져나왔다.' }) },
    ],
  },
  // Two steps: an old man's request
  {
    id: 'oldman', title: '노인의 부탁',
    text: () => '"젊은이, 미안하지만 부탁 하나만 들어주겠나? 산 위 오두막에 두고 온 지팡이를 찾아 줬으면 하네."',
    choices: [
      { label: '부탁을 들어준다', run: () => ({ text: '산길을 올라 오두막에 도착했다. 그런데 문 앞을 사나운 포켓몬이 지키고 있다.', next: 'oldman2' }) },
      { label: '바쁘다며 거절한다', run: () => ({ text: '"그렇구먼..." 노인은 쓸쓸히 돌아섰다.' }) },
    ],
  },
  {
    id: 'oldman2', title: '노인의 부탁 · 오두막', followUp: true,
    text: () => '사나운 포켓몬이 이를 드러내고 있다. 먹을 것을 주면 비켜 줄지도 모른다.',
    choices: [
      {
        label: '상처약을 내밀어 달래 본다 (상처약 1개)', enabled: r => (r.bag.potion ?? 0) > 0,
        run: (r, rng) => {
          r.bag.potion--;
          if (!r.bag.potion) delete r.bag.potion;
          const it = give(r, [rng.pick(HELD)]);
          return { text: `포켓몬은 얌전해졌다. 지팡이를 돌려받은 노인이 고맙다며 ${eul(itemName(it[0]))} 주었다.`, items: it };
        },
      },
      { label: '실력으로 비키게 한다', run: (r, rng) => ({ text: '사나운 포켓몬이 덤벼들었다!', battle: { kind: 'wild', wild: bigWild(r, rng, 3) } }) },
    ],
  },
  // Companions
  {
    id: 'follower', title: '따라오는 포켓몬',
    text: () => '아까부터 포켓몬 한 마리가 일정한 거리를 두고 일행을 따라오고 있다.',
    choices: [
      {
        label: '나무열매를 내밀어 본다',
        run: (r, rng) => {
          if (rng.chance(1 - luck(r, 0.7))) return { text: '포켓몬은 열매만 받아먹고 수풀 속으로 사라졌다.' };
          const lvl = Math.max(5, partyLevel(r) - 3);
          const sp = evolveForLevel(rollWildSpecies(rng, biomeOf(r), r.stage + 2, r.region), lvl, a => rng.pick(a));
          const mon = createMon(sp, { level: lvl, rng, shinyChance: 1 / 128 });
          mon.friendship = 180;
          return { text: `${eun(koSpecies(sp))} 열매를 맛있게 먹더니 일행에 합류했다!`, gotMon: mon };
        },
      },
      leave,
    ],
  },
  {
    id: 'retired', title: '은퇴한 트레이너', minStage: 3,
    text: () => '"나는 이제 은퇴하려 하네. 이 녀석은 아직 싸우고 싶어 하는데... 자네가 데려가 주겠나?"',
    choices: [
      {
        label: '데려간다',
        run: (r, rng) => {
          const lvl = partyLevel(r);
          const pool = ALL_SPECIES.filter(id => { const sp = species(id); return !sp.prevo && !sp.forme && !isLegendary(id) && !sp.isNonstandard; });
          const sp = evolveForLevel(rng.pick(pool), lvl, a => rng.pick(a));
          const mon = createMon(sp, { level: lvl, rng });
          mon.friendship = 220;
          return { text: `노련한 ${iga(koSpecies(sp))} 동료가 되었다! (Lv.${lvl})`, gotMon: mon };
        },
      },
      { label: '"이 아이는 할아버지 곁에 있어야 해요"', run: r => { r.money += 500; return { text: '노인은 눈시울을 붉히며 여비로 500원을 쥐여 주었다.' }; } },
    ],
  },
];
EVENTS.push(...STORY);

// ---------------- more regional events (one per region) ----------------
const REGIONAL2: EventDef[] = [
  {
    id: 'pokemontower', title: '포켓몬 타워', regions: ['kanto'],
    text: () => '라벤더타운의 포켓몬 타워. 위층에서 서늘한 기운이 내려온다.',
    choices: [
      { label: '꼭대기에서 기도한다 (파티 HP 25% 회복)', run: r => { healAll(r, 0.25); return { text: '마음이 차분해졌다. 파티가 기운을 조금 되찾았다.' }; } },
      {
        label: '기운의 정체를 확인한다',
        run: (r, rng) => {
          const lv = wildLevel(r.stage, floorOf(r), 0) + 3;
          return { text: '고스트 포켓몬이 모습을 드러냈다!', battle: { kind: 'wild', wild: createMon(speciesOfType(rng, 'Ghost', lv), { level: lv, rng }) } };
        },
      },
    ],
  },
  {
    id: 'radioquiz', title: '라디오탑 퀴즈', regions: ['johto'],
    text: () => '"금빛시티 라디오 퀴즈! 정답을 맞히면 상품을 드려요!"',
    choices: [
      {
        label: '퀴즈에 도전한다',
        run: (r, rng) => {
          if (rng.chance(1 - luck(r, 0.55))) return { text: '"아쉽네요, 오답입니다!" 참가상으로 상처약을 받았다.', items: give(r, ['potion']) };
          const it = give(r, [rng.pick(HELD), 'ultraball']);
          return { text: `"정답!" ${gwa(itemName(it[0]))} 하이퍼볼을 받았다!`, items: it };
        },
      },
      leave,
    ],
  },
  {
    id: 'weatherlab', title: '날씨 연구소', regions: ['hoenn'],
    text: () => '날씨 연구소 연구원이 손을 흔든다. "날씨 실험을 도와주면 연구 장비를 나눠 줄게요!"',
    choices: [
      {
        label: '실험을 돕는다',
        run: (r, rng) => {
          const it = give(r, [rng.pick(['damprock', 'heatrock', 'smoothrock', 'icyrock'])]);
          return { text: `실험은 성공적이었다! 연구원이 ${eul(itemName(it[0]))} 주었다.`, items: it };
        },
      },
      leave,
    ],
  },
  {
    id: 'oldchateau', title: '숲의 양옥', regions: ['sinnoh'],
    text: () => '영원의 숲 깊은 곳, 아무도 살지 않는 낡은 양옥이 서 있다. 창문 너머로 TV 불빛이 깜빡인다.',
    choices: [
      {
        label: '안으로 들어간다',
        run: (r, rng) => {
          if (rng.chance(luck(r, 0.5))) {
            const it = give(r, [rng.pick(HELD), 'revive']);
            return { text: `먼지 쌓인 방에서 ${gwa(itemName(it[0]))} 기력의조각을 찾았다.`, items: it };
          }
          const lv = wildLevel(r.stage, floorOf(r), 0) + 4;
          return { text: 'TV 속에서 무언가 튀어나왔다!', battle: { kind: 'wild', wild: createMon(r.stage >= 3 ? 'rotom' : speciesOfType(rng, 'Ghost', lv), { level: lv, rng }) } };
        },
      },
      leave,
    ],
  },
  {
    id: 'dreamyard', title: '꿈의 잔해', regions: ['unova'],
    text: () => '무너진 연구소 터에 분홍빛 연기가 피어오른다. 꿈을 먹는 포켓몬이 근처에 있는 것 같다.',
    choices: [
      {
        label: '연기를 따라간다',
        run: (r, rng) => {
          const lv = wildLevel(r.stage, floorOf(r), 0) + 2;
          return { text: '꿈속 같은 빛 속에서 포켓몬이 나타났다!', battle: { kind: 'wild', wild: createMon(evolveForLevel('munna', lv, a => rng.pick(a)), { level: lv, rng, shinyChance: 1 / 64 }) } };
        },
      },
      { label: '파티를 쉬게 한다 (상태이상 회복)', run: r => { for (const m of r.party) if (!isFainted(m)) m.status = undefined; return { text: '달콤한 꿈을 꾸고 나니 파티의 상태이상이 모두 나았다.' }; } },
    ],
  },
  {
    id: 'battlechateau', title: '배틀샤토', regions: ['kalos'],
    text: () => '"배틀샤토에 어서 오세요. 기사 작위를 건 우아한 승부를 즐기시겠어요?"',
    choices: [
      {
        label: '작위를 걸고 싸운다 (상금이 많다)',
        run: (r, rng) => {
          const t = makeTrainer(rng, biomeOf(r), r.stage, floorOf(r) + 4, r.options, r.region, true);
          t.title = `배틀샤토 ${t.title.split(' · ')[0]}`;
          t.money = Math.round(t.money * 1.5);
          return { text: '"정정당당하게, 시작하죠."', battle: { kind: 'elite', trainer: t } };
        },
      },
      leave,
    ],
  },
  {
    id: 'malasada', title: '말라사다 가게', regions: ['alola'],
    text: () => '갓 튀긴 말라사다 냄새가 솔솔 풍긴다. "하나에 600원!"',
    choices: [
      {
        label: '파티 모두에게 사 준다 (600원, HP 50% 회복)', enabled: r => r.money >= 600,
        run: r => {
          r.money -= 600;
          healAll(r, 0.5);
          for (const m of r.party) m.friendship = Math.min(255, (m.friendship ?? 70) + 5);
          return { text: '맛있는 말라사다였다! 파티가 기운을 되찾고 더 친해졌다.' };
        },
      },
      leave,
    ],
  },
  {
    id: 'wildnest', title: '와일드에리어 둥지', regions: ['galar'],
    text: () => '와일드에리어의 둥지 하나에서 붉은 빛이 새어 나온다. 강한 포켓몬이 둥지를 틀고 있다.',
    choices: [
      { label: '둥지에 다가간다', run: (r, rng) => ({ text: '둥지의 주인이 튀어나왔다!', battle: { kind: 'wild', wild: bigWild(r, rng, 5, 1 / 64) } }) },
      {
        label: '주변을 살핀다',
        run: (r, rng) => {
          const it = give(r, [rng.pick(['greatball', 'ultraball']), rng.pick(['superpotion', 'ether'])]);
          return { text: `둥지 주변에서 ${gwa(itemName(it[0]))} ${eul(itemName(it[1]))} 주웠다.`, items: it };
        },
      },
    ],
  },
  {
    id: 'academy', title: '아카데미 특별 수업', regions: ['paldea'],
    text: () => '"오늘은 특별 수업이 있어요! 포켓몬 한 마리를 데려와 함께 공부해요."',
    choices: [
      {
        label: '포켓몬과 수업을 듣는다 (레벨 +2)', pickMon: true,
        run: (_r, _rng, mon) => {
          if (!mon || isFainted(mon)) return { text: '기절한 포켓몬은 수업을 들을 수 없었다.' };
          const growth = setLevel(mon, Math.min(100, mon.level + 2));
          return { text: `${eun(koSpecies(mon.species))} 열심히 공부했다!`, growth };
        },
      },
      leave,
    ],
  },
];
EVENTS.push(...REGIONAL2);
// Risk and reward: every choice costs something.
const RISKY: EventDef[] = [
  {
    id: 'bloodaltar', title: '붉은 제단', minStage: 2,
    text: () => '이끼 낀 제단에 붉은 문양이 빛나고 있다. "힘을 원한다면 대가를 치러라."',
    choices: [
      {
        label: '파티 전체의 체력을 바친다 (HP -40%, 모두 레벨 +2)',
        run: r => {
          const growth: GrowthEvent[] = [];
          for (const m of r.party) if (!isFainted(m)) { m.hp = Math.max(1, Math.floor(m.hp - maxHp(m) * 0.4)); growth.push(...setLevel(m, Math.min(100, m.level + 2))); }
          return { text: '몸이 무거워졌지만, 파티 전체에 힘이 넘친다!', growth };
        },
      },
      {
        label: '포켓몬 한 마리를 바친다 (그 포켓몬 HP 1, 지닌 도구 하나 받기)', pickMon: true,
        run: (r, rng, mon) => {
          if (!mon || isFainted(mon)) return { text: '제단은 아무 반응도 없었다.' };
          mon.hp = 1;
          const it = give(r, [rng.pick(HELD)]);
          return { text: `${eun(koSpecies(mon.species))} 쓰러질 듯 지쳤다... 제단에서 ${iga(itemName(it[0]))} 떨어졌다!`, items: it };
        },
      },
      leave,
    ],
  },
  {
    id: 'coinflip', title: '도박사의 동전',
    text: r => `"앞면이면 두 배, 뒷면이면 몽땅 내 거야." 도박사가 동전을 튕긴다. (가진 돈 ${r.money.toLocaleString()}원)`,
    choices: [
      {
        label: '가진 돈의 절반을 건다', enabled: r => r.money >= 200,
        run: (r, rng) => {
          const bet = Math.floor(r.money / 2);
          if (rng.chance(luck(r, 0.5))) { r.money += bet; return { text: `앞면! ${bet.toLocaleString()}원을 땄다!` }; }
          r.money -= bet;
          return { text: `뒷면... ${bet.toLocaleString()}원을 잃었다.` };
        },
      },
      {
        label: '전부 건다', enabled: r => r.money >= 200,
        run: (r, rng) => {
          const bet = r.money;
          if (rng.chance(luck(r, 0.45))) { r.money += bet; return { text: `앞면! 돈이 두 배가 되었다! (${r.money.toLocaleString()}원)` }; }
          r.money = 0;
          return { text: '뒷면... 빈털터리가 되었다.' };
        },
      },
      leave,
    ],
  },
  {
    id: 'trialcave', title: '수련의 동굴', minStage: 2,
    text: () => '험한 동굴 입구에 "들어간 자는 강해지지만, 무사히 나오지는 못한다"라고 적혀 있다.',
    choices: [
      {
        label: '포켓몬 한 마리를 들여보낸다 (레벨 +4, HP 1)', pickMon: true,
        run: (_r, _rng, mon) => {
          if (!mon || isFainted(mon)) return { text: '기절한 포켓몬은 들어갈 수 없었다.' };
          const growth = setLevel(mon, Math.min(100, mon.level + 4));
          mon.hp = 1;
          return { text: `${eun(koSpecies(mon.species))} 너덜너덜해져 돌아왔지만, 확실히 강해졌다!`, growth };
        },
      },
      leave,
    ],
  },
  {
    id: 'heavychest', title: '지키는 자가 있는 상자', minStage: 3,
    text: () => '반짝이는 상자 앞을 엘리트 트레이너가 막아섰다. "이걸 원하면 나를 이겨 봐!"',
    choices: [
      {
        label: '도전한다 (강한 엘리트, 이기면 보상)',
        run: (r, rng) => ({ text: '"좋아, 덤벼!"', battle: { kind: 'elite', trainer: makeTrainer(rng, biomeOf(r), r.stage, floorOf(r) + 6, r.options, r.region, true) } }),
      },
      {
        label: '몰래 상자를 연다 (반반 확률)',
        run: (r, rng) => {
          if (rng.chance(luck(r, 0.5))) { const it = give(r, [rng.pick(HELD), 'rarecandy']); return { text: `들키지 않았다! ${eul(it.map(itemName).join(', '))} 챙겼다.`, items: it }; }
          const lost = Math.min(r.money, 1500);
          r.money -= lost;
          return { text: `들켰다! 벌금으로 ${lost.toLocaleString()}원을 냈다.` };
        },
      },
      leave,
    ],
  },
  {
    id: 'oddspring', title: '이상한 샘',
    text: () => '무지갯빛 물이 솟는 샘이다. 마시면 성격이 바뀐다는 소문이 있다.',
    choices: [
      {
        label: '포켓몬에게 마시게 한다 (완전 회복, 성격이 무작위로 바뀜)', pickMon: true,
        run: (_r, rng, mon) => {
          if (!mon) return { text: '아무 일도 없었다.' };
          healMon(mon);
          const natures = Dex.natures.all().map(n => n.id);
          mon.nature = rng.pick(natures);
          return { text: `${eun(koSpecies(mon.species))} 완전히 회복되었다. 성격이 ${ro(koNature(mon.nature))} 바뀐 것 같다...` };
        },
      },
      leave,
    ],
  },
  {
    id: 'mysteryegg', title: '수상한 알 장수', minStage: 2,
    text: () => '"무엇이 태어날지는 나도 몰라. 2,500원에 어때?"',
    choices: [
      {
        label: '2,500원에 알을 산다', enabled: r => r.money >= 2500,
        run: (r, rng) => {
          r.money -= 2500;
          const lvl = Math.max(5, wildLevel(r.stage, floorOf(r), r.options.ascension) - 3);
          const pool = ALL_SPECIES.filter(id => !species(id).prevo && !species(id).forme && !species(id).isNonstandard && !isLegendary(id));
          const m = createMon(evolveForLevel(rng.pick(pool), lvl, a => rng.pick(a)), { level: lvl, rng });
          if (rng.chance(0.08)) m.shiny = true;
          return { text: `알이 부화했다! ${iga(koSpecies(m.species))} 태어났다!${m.shiny ? ' 색이 다르다!' : ''}`, gotMon: m };
        },
      },
      leave,
    ],
  },
  {
    id: 'storm', title: '갑작스러운 폭풍',
    text: () => '하늘이 어두워지더니 폭풍이 몰아친다!',
    choices: [
      {
        label: '동굴에 숨는다 (가방의 도구 하나를 잃음)',
        run: (r, rng) => {
          const keys = Object.keys(r.bag).filter(k => (r.bag[k] ?? 0) > 0);
          if (!keys.length) return { text: '무사히 폭풍을 피했다.' };
          const k = rng.pick(keys);
          r.bag[k]! -= 1;
          return { text: `폭풍을 피하는 사이 ${eul(itemName(k))} 잃어버렸다...` };
        },
      },
      {
        label: '폭풍을 뚫고 간다 (파티 HP -25%, 이상한사탕)',
        run: r => {
          for (const m of r.party) if (!isFainted(m)) m.hp = Math.max(1, Math.floor(m.hp - maxHp(m) * 0.25));
          const it = give(r, ['rarecandy']);
          return { text: `흠뻑 젖었지만, 길가에서 ${eul(itemName(it[0]))} 주웠다!`, items: it };
        },
      },
    ],
  },
  {
    id: 'luckycat', title: '행운의 나옹',
    text: () => '금화를 든 나옹이 다가와 가방을 기웃거린다.',
    choices: [
      {
        label: '도구 하나를 준다 (돈 3,000원)', enabled: r => Object.values(r.bag).some(n => (n ?? 0) > 0),
        run: (r, rng) => {
          const keys = Object.keys(r.bag).filter(k => (r.bag[k] ?? 0) > 0);
          const k = rng.pick(keys);
          r.bag[k]! -= 1;
          r.money += 3000;
          return { text: `나옹은 ${eul(itemName(k))} 물고 가더니 금화를 잔뜩 떨어뜨렸다! (+3,000원)` };
        },
      },
      leave,
    ],
  },
  {
    id: 'wandertutor', title: '떠돌이 기술 강사', minStage: 2,
    text: () => '"특별한 기술을 알려 주지. 단, 원래 알던 기술 하나는 잊어야 해. 1,500원이다."',
    choices: [
      {
        label: '1,500원을 내고 배운다 (무작위 알기술)', pickMon: true, enabled: r => r.money >= 1500,
        run: (r, rng, mon) => {
          if (!mon) return { text: '아무 일도 없었다.' };
          const egg = eggMoves(mon.species).filter(id => !mon.moves.some(m => m.id === id));
          if (!egg.length) return { text: `"${eun(koSpecies(mon.species))} 가르칠 게 없구먼." 돈은 받지 않았다.` };
          r.money -= 1500;
          const id = rng.pick(egg);
          const slot = mon.moves.length < 4 ? mon.moves.length : rng.int(0, mon.moves.length - 1);
          const old = mon.moves[slot]?.id;
          mon.moves[slot] = { id, pp: Dex.moves.get(id).pp };
          return { text: `${eun(koSpecies(mon.species))} ${old ? `${eul(koMoveName(old))} 잊고 ` : ''}${eul(koMoveName(id))} 배웠다!` };
        },
      },
      leave,
    ],
  },
  {
    id: 'gauntlet', title: '연속 대결', minStage: 4,
    text: () => '"쉬지 않고 우리 둘을 연달아 이길 수 있겠어?" 엘리트 트레이너 둘이 기다리고 있다. 이기면 두 사람 몫의 상금과 보상을 받는다.',
    choices: [
      {
        label: '도전한다 (엘리트와 연속 대결)',
        run: (r, rng) => ({ text: '"먼저 나부터다!"', battle: { kind: 'elite', trainer: makeTrainer(rng, biomeOf(r), r.stage, floorOf(r) + 4, r.options, r.region, true), queue: [makeTrainer(rng, biomeOf(r), r.stage, floorOf(r) + 5, r.options, r.region, true)] } }),
      },
      leave,
    ],
  },
];
EVENTS.push(...RISKY);

// ---------------- 2026-12 event rooms ----------------
/** A level DOWN (setLevel only goes up): HP keeps its share. */
function lowerLevel(m: Mon, level: number) {
  const lv = Math.max(1, Math.min(m.level, level));
  if (lv === m.level) return;
  const share = maxHp(m) ? m.hp / maxHp(m) : 1;
  m.level = lv;
  m.exp = expForLevel(m.species, lv);
  if (m.hp > 0) m.hp = Math.max(1, Math.round(maxHp(m) * share));
}
const owners = (r: Run) => Object.keys(r.aug?.owned ?? {});
/** Offer a fresh pick of `tier` to every owner (shown on the map like a stage pick). */
function offerTier(r: Run, rng: Rng, tier: 1 | 2 | 3) {
  const aug = r.aug;
  if (!aug) return;
  for (const o of owners(r)) {
    aug.offers[o] = rng.shuffle(offerPool(r.options, tier, aug.owned[o] ?? [])).slice(0, 3);
    (aug.rerolled ??= {})[o] = aug.offers[o].map(() => false);
  }
}
const tierOf = (k: string) => Number(k.split(':')[1]) as 1 | 2 | 3;
const HEALS = ['potion', 'superpotion', 'hyperpotion', 'maxpotion', 'fullrestore', 'revive', 'maxrevive'];
const healIn = (r: Run) => HEALS.find(k => (r.bag[k] ?? 0) > 0);

/** The riddle tablet: a question worked out from the run's rng state (the same on every screen until a choice is made). */
const RIDDLE_POOL = () => ALL_SPECIES.filter(id => { const s = species(id); return !s.forme && !s.isNonstandard && !s.battleOnly; });
const typesText = (id: string) => species(id).types.map(t => koType(t)).join(' · ');
export function riddleOf(state: number): { sp: string; opts: string[]; ok: number } {
  const rng = new Rng(state ^ 0x5bd1e995), pool = RIDDLE_POOL();
  const sp = rng.pick(pool), right = typesText(sp), opts = [right];
  for (let i = 0; opts.length < 4 && i < 200; i++) { const t = typesText(rng.pick(pool)); if (!opts.includes(t)) opts.push(t); }
  const sh = rng.shuffle(opts);
  return { sp, opts: sh, ok: sh.indexOf(right) };
}
type RiddleState = { n: number; ok: number };
const riddleState = (r: Run): RiddleState => ((r as Run & { riddle?: RiddleState }).riddle ??= { n: 0, ok: 0 });
const riddleAnswer = (k: number): EventChoice => ({
  label: r => riddleOf(r.rng).opts[k] ?? '?',
  run: (r, rng) => {
    const q = riddleOf(r.rng), st = riddleState(r), right = q.ok === k;
    st.n++; if (right) st.ok++;
    const say = right ? `정답! ${eun(koSpecies(q.sp))} ${q.opts[q.ok]} 타입이다.` : `틀렸다... ${eun(koSpecies(q.sp))} ${q.opts[q.ok]} 타입이었다.`;
    if (st.n < 3) return { text: say, next: 'riddleq' };
    const ok = st.ok;
    delete (r as Run & { riddle?: RiddleState }).riddle;
    if (ok === 3) { const it = give(r, [...rollRewards(rng, r.stage + 3, r.options, 2, true, r.party.map(m => m.species)), 'rarecandy']); return { text: `${say} 석판이 환하게 빛나며 문이 열렸다! ${it.map(itemName).join(', ')}${eul(itemName(it[it.length - 1])).slice(-1)} 받았다!`, items: it }; }
    if (ok === 2) { const it = give(r, rollRewards(rng, r.stage + 2, r.options, 1, true, r.party.map(m => m.species))); return { text: `${say} 석판 틈에서 ${iga(itemName(it[0]))} 떨어졌다!`, items: it }; }
    if (ok === 1) { r.money += 800; return { text: `${say} 석판 아래에서 동전 몇 개를 주웠다. (+800원)` }; }
    return { text: `${say} 석판은 조용해졌다...` };
  },
});

const ROOMS: EventDef[] = [
  {
    id: 'augtrader', title: '떠돌이 증강 상인', minStage: 2, when: r => augMode(r) && owners(r).some(o => (r.aug!.owned[o] ?? []).length > 0),
    text: () => '반짝이는 문양이 잔뜩 새겨진 외투를 입은 상인이다. "그 힘, 나한테 넘기지 않을래? 같은 급의 다른 힘으로 바꿔 줄게."',
    choices: [
      {
        label: '가장 최근 증강을 내놓고, 같은 등급에서 새로 고른다',
        run: (r, rng) => {
          const aug = r.aug;
          if (!aug) return { text: '"뭐야, 넘길 힘이 하나도 없잖아." 상인은 어깨를 으쓱하고 떠났다.' };
          const gave: string[] = [];
          for (const o of owners(r)) {
            const own = aug.owned[o] ?? [];
            const last = own[own.length - 1];
            if (!last) continue;
            aug.owned[o] = own.slice(0, -1);
            aug.offers[o] = rng.shuffle(offerPool(r.options, tierOf(last), aug.owned[o]).filter(k => k.split(':')[0] !== last.split(':')[0])).slice(0, 3);
            (aug.rerolled ??= {})[o] = aug.offers[o].map(() => false);
            gave.push(augment(last)?.name ?? '증강');
          }
          if (!gave.length) return { text: '"뭐야, 넘길 힘이 하나도 없잖아." 상인은 어깨를 으쓱하고 떠났다.' };
          return { text: `「${gave.join('」, 「')}」의 힘이 빠져나갔다. "자, 이 중에서 골라 봐."` };
        },
      },
      leave,
    ],
  },
  {
    id: 'crossroad', title: '갈림길의 도박', minStage: 2, when: r => augMode(r),
    text: () => '두 갈래 길 앞에 낡은 표지판이 서 있다. 「험한 길: 대가를 치른 자에게 더 큰 힘을」',
    choices: [
      {
        label: '험한 길로 간다 (파티 HP -30%, 한 등급 높은 증강 고르기)',
        run: (r, rng) => {
          for (const m of r.party) if (!isFainted(m)) m.hp = Math.max(1, Math.floor(m.hp - maxHp(m) * 0.3));
          if (!r.aug) { r.money += 800; return { text: '가시덤불을 헤치느라 모두 지쳤다. 길 끝에서 누군가 떨어뜨린 800원을 주웠다.' }; }
          const tier = Math.min(3, (r.aug.tier ?? 1) + 1) as 1 | 2 | 3;
          offerTier(r, rng, tier);
          return { text: `가시덤불을 헤치느라 모두 지쳤지만, 길 끝에서 ${['', '실버', '골드', '프리즘'][tier]} 증강의 빛을 찾았다!` };
        },
      },
      { label: '평탄한 길로 간다', run: () => ({ text: '무사히 지나갔다.' }) },
    ],
  },
  {
    id: 'riddle', title: '수수께끼 석판',
    text: () => '돌문 앞에 석판이 서 있다. 「세 문제를 맞힌 자에게 문이 열리리라」 포켓몬의 타입을 묻는 문제 같다.',
    choices: [
      { label: '석판에 도전한다', run: r => { (r as Run & { riddle?: RiddleState }).riddle = { n: 0, ok: 0 }; return { text: '석판의 글씨가 빛나기 시작했다.', next: 'riddleq' }; } },
      leave,
    ],
  },
  {
    id: 'riddleq', title: '수수께끼 석판', followUp: true,
    text: r => `문제 ${riddleState(r).n + 1}/3: 「${eun(koSpecies(riddleOf(r.rng).sp))} 무슨 타입일까?」`,
    choices: [0, 1, 2, 3].map(riddleAnswer),
  },
  {
    id: 'fallentrainer', title: '쓰러진 트레이너',
    text: () => '길가에 지친 트레이너가 주저앉아 있다. 포켓몬도 모두 기절한 것 같다. "회복약... 하나만..."',
    choices: [
      {
        label: r => { const k = healIn(r); return k ? `${eul(itemName(k))} 건넨다` : '1,000원을 건넨다'; },
        enabled: r => !!healIn(r) || r.money >= 1000,
        run: r => {
          const k = healIn(r);
          if (k) r.bag[k]! -= 1; else r.money -= 1000;
          return { text: `"고마워... 정말 고마워!" 트레이너는 포켓몬을 돌보고 일어섰다.${k ? '' : ' (-1,000원)'}`, next: 'fallentrainer2' };
        },
      },
      leave,
    ],
  },
  {
    id: 'fallentrainer2', title: '쓰러진 트레이너 · 보답', followUp: true,
    text: () => '"은혜는 갚아야지. 내 가방에서 하나 골라 가!"',
    choices: [
      { label: '좋은 도구를 받는다', run: (r, rng) => { const it = give(r, rollRewards(rng, r.stage + 3, r.options, 1, true, r.party.map(m => m.species))); return { text: `${eul(itemName(it[0]))} 받았다!`, items: it }; } },
      { label: '기술머신을 받는다', run: (r, rng) => { const it = give(r, [rng.pick(TM_POOL)]); return { text: `${eul(itemName(it[0]))} 받았다!`, items: it }; } },
      { label: '파티를 돌봐 달라고 한다 (모두 회복)', run: r => { for (const m of r.party) healMon(m); return { text: '트레이너가 파티를 정성껏 돌봐 주었다. 모두 기운을 되찾았다!' }; } },
    ],
  },
  {
    id: 'dojo', title: '수련 도장', minStage: 2,
    text: () => '"한 녀석을 집중해서 단련해 주지. 대신 나머지 중 하나는 쉬면서 감이 좀 떨어질 거야." 도장 관장이 팔짱을 끼고 있다.',
    choices: [
      {
        label: '한 마리를 맡긴다 (그 포켓몬 레벨 +3, 다른 한 마리 레벨 -2)', pickMon: true, enabled: r => r.party.length >= 2,
        run: (r, rng, mon) => {
          if (!mon) return { text: '아무 일도 없었다.' };
          const others = r.party.filter(m => m.uid !== mon.uid);
          const down = rng.pick(others.filter(m => !isFainted(m)).length ? others.filter(m => !isFainted(m)) : others);
          const growth = setLevel(mon, Math.min(100, mon.level + 3));
          lowerLevel(down, down.level - 2);
          return { text: `${eun(koSpecies(mon.species))} 혹독한 수련을 마쳤다! 그동안 ${eun(koSpecies(down.species))} 늘어지게 쉬었다... (Lv.${down.level})`, growth };
        },
      },
      leave,
    ],
  },
  {
    id: 'sealedchest', title: '봉인된 상자', minStage: 2,
    text: () => '쇠사슬로 감긴 상자에서 희미한 기운이 새어 나온다. 좋은 것이 들었을까, 나쁜 것이 들었을까...',
    choices: [
      {
        label: r => `봉인을 푼다 (${Math.round(luck(r, 0.6) * 100)}%: 좋은 도구 2개 / 아니면 저주: 파티 HP -30%, 도구 하나 잃음)`,
        run: (r, rng) => {
          if (rng.chance(luck(r, 0.6))) { const it = give(r, rollRewards(rng, r.stage + 3, r.options, 2, true, r.party.map(m => m.species))); return { text: `상자 안에는 ${it.map(itemName).join(', ')}${iga(itemName(it[it.length - 1])).slice(-1)} 들어 있었다!`, items: it }; }
          for (const m of r.party) if (!isFainted(m)) m.hp = Math.max(1, Math.floor(m.hp - maxHp(m) * 0.3));
          const keys = Object.keys(r.bag).filter(k => (r.bag[k] ?? 0) > 0 && itemDef(k)?.kind !== 'key');
          if (keys.length) { const k = rng.pick(keys); r.bag[k]! -= 1; return { text: `검은 연기가 솟구쳤다! 파티가 지쳤고, ${iga(itemName(k))} 사라졌다...` }; }
          return { text: '검은 연기가 솟구쳤다! 파티가 지쳤다...' };
        },
      },
      leave,
    ],
  },
  {
    id: 'memoryspring', title: '기억의 샘',
    text: () => '맑은 샘물에 비친 포켓몬이 무언가를 떠올리려는 듯 눈을 감는다.',
    choices: [
      {
        label: '잊었던 기술을 떠올린다 (레벨업 기술 하나)', pickMon: true,
        run: (_r, rng, mon) => {
          if (!mon) return { text: '아무 일도 없었다.' };
          const can = relearnable(mon.species, mon.level).filter(id => !mon.moves.some(m => m.id === id) && Dex.moves.get(id).exists);
          if (!can.length) return { text: `${eun(koSpecies(mon.species))} 떠올릴 기술이 없는 것 같다.` };
          const id = rng.pick(can);
          const weakest = mon.moves.length < 4 ? mon.moves.length : mon.moves.map((m, i) => [Dex.moves.get(m.id).basePower || 0, i] as const).sort((a, b) => a[0] - b[0])[0][1];
          const old = mon.moves[weakest]?.id;
          mon.moves[weakest] = { id, pp: maxPP(id) };
          return { text: `${eun(koSpecies(mon.species))} ${old ? `${eul(koMoveName(old))} 잊고 ` : ''}${eul(koMoveName(id))} 떠올렸다!` };
        },
      },
      { label: '샘물을 마신다 (파티 PP 모두 회복)', run: r => { for (const m of r.party) for (const mv of m.moves) mv.pp = maxPP(mv.id); return { text: '시원한 샘물에 모두 기운이 났다. 기술의 PP가 모두 회복되었다!' }; } },
      leave,
    ],
  },
];
EVENTS.push(...ROOMS);


export function pickEvent(rng: Rng, run: Run): string {
  const pool = EVENTS.filter(e => !e.followUp && (e.minStage ?? 1) <= run.stage && (!e.regions || e.regions.includes(run.region)) && (!e.when || e.when(run)));
  // Regional events are a little more likely so each region feels different.
  return rng.weighted(pool.map(e => [e.id, (e.weight ?? 1) * (e.regions ? 1.5 : 1)] as [string, number]));
}
export const eventDef = (id: string) => EVENTS.find(e => e.id === id)!;
