import type { Run, Mon, RegionId } from './types';
import type { Rng } from './rng';
import { rollRewards, TM_POOL, HELD, STONES, MEGA_STONES, Z_CRYSTALS, itemName } from './items';
import { setLevel, healMon, maxHp, isFainted, createMon, type GrowthEvent } from './mon';
import { makeTrainer, makeRegionNpc, wildLevel, rollWildSpecies, makeWild } from './trainers';
import { koSpecies, eggMoves, evolveForLevel, species, isLegendary, ALL_SPECIES, Dex, koType } from './dex';
import { eun, eul, iga } from './battle/josa';
import type { BattleContent } from './run';
import { ascensionDef } from './meta';
import { eventLuck } from './augments/run';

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
  regions?: RegionId[]; // only appears in these regions
  choices: EventChoice[];
}

const give = (run: Run, items: string[]) => {
  for (const k of items) run.bag[k] = (run.bag[k] ?? 0) + 1;
  return items;
};
/** Chance of a good outcome, lowered at high ascension. */
const luck = (r: Run, p: number) => {
  const q = p * ascensionDef(r.options.ascension).badLuck;
  return q + (1 - q) * eventLuck(r);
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
          return { text: `${eul(koSpecies(m.species))} 잡았다!${win ? ` 1등이다! ${itemName(it[0])}와(과) 이상한사탕을 받았다!` : ' 아쉽게 입상은 못 했다.'}`, gotMon: m, items: it };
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
          return { text: `${it.map(itemName).join(', ')}을(를) 파냈다!`, items: it };
        },
      },
      {
        label: '세게 내리친다 (벽이 무너질 수도 있다)',
        run: (r, rng) => {
          if (rng.chance(luck(r, 0.5))) { const it = give(r, [rng.pick(HELD), rng.pick(STONES), 'rarecandy']); return { text: `대성공! ${it.map(itemName).join(', ')}을(를) 얻었다!`, items: it }; }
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
    text: () => '"배틀서브웨이에 오신 것을 환영합니다! 연승하면 BP 대신 좋은 도구를 드려요!"',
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
        run: (_r, _rng, mon) => ({ text: `${eun(koSpecies(mon!.species))} 신나게 놀았다!`, growth: setLevel(mon!, Math.min(100, mon!.level + 2)) }),
      },
      {
        label: '콩을 수확한다',
        run: (r, rng) => { const it = give(r, ['rarecandy', rng.pick(['sitrusberry', 'lumberry'])]); return { text: `${it.map(itemName).join(', ')}을(를) 얻었다!`, items: it }; },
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

export function pickEvent(rng: Rng, run: Run): string {
  const pool = EVENTS.filter(e => (e.minStage ?? 1) <= run.stage && (!e.regions || e.regions.includes(run.region)));
  // Regional events are a little more likely so each region feels different.
  return rng.weighted(pool.map(e => [e.id, (e.weight ?? 1) * (e.regions ? 1.5 : 1)] as [string, number]));
}
export const eventDef = (id: string) => EVENTS.find(e => e.id === id)!;
