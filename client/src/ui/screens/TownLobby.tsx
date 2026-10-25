// Who stands where in the lobby town and its buildings, what they say, and which lobby screen
// they open. Coordinates are map tiles as in the original maps (Town adds the padding).
import { useEffect, useMemo, useRef, useState } from 'react';
import type { SaveSlot } from '../../game/types';
import { go } from '../store';
import { updateSlot } from '../save';
import { setSetupAug } from './Setup';
import { Town, type Spot, type Talk, type Visitor, type TownPos } from './Town';
import { species, koSpecies } from '../../game/dex';
import { regularRaid, STAR_LEVEL } from '../../game/raid';
import { getRoom } from '../../net/room';

// Gen 8 party icons go up to #898; newer Pokemon use their normal front sprite.
const ICON = (sp: string) => {
  const n = species(sp).num;
  return n <= 898 ? `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-viii/icons/${n}.png` : `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${n}.png`;
};

/** Temporary portraits: the closest trainer class sprite for each overworld sprite. */
const PORTRAIT: Record<string, string> = {
  nurse: 'doctor_f', mart_employee: 'clerk_m', wattson: 'wattson', prof_birch: 'scientist_m', scientist_1: 'scientist_m', expert_m: 'veteran_m',
  twin: 'twins', woman_4: 'pokefan_f', boy_3: 'youngster_m', maniac: 'ruin_maniac', school_kid_m: 'school_kid_m', hiker: 'hiker', lass: 'youngster_f',
  old_man: 'veteran_m', beauty: 'beauty', woman_2: 'rich_f', woman_1: 'aroma_lady', woman_5: 'pokefan_f', youngster: 'youngster_m', man_3: 'worker_m',
  man_2: 'clerk_m_2', man_5: 'black_belt_m', girl_3: 'school_kid_f', gentleman: 'rich_m', cook: 'baker', girl_2: 'preschooler_f', pokefan_m: 'pokefan_m',
  steven: 'steven', woman_3: 'scientist_f',
};
const talk = (gfx: string | undefined, name: string, text: string, choices: Talk['choices'] = []): Talk => ({ name, text, choices, portrait: gfx ? PORTRAIT[gfx] : undefined, gfx: gfx && !PORTRAIT[gfx] ? gfx : undefined });

// Little things the townspeople say.
const TIPS = [
  '지도의 칸을 한 번 누르면 무엇이 있는지 미리 볼 수 있어. 한 번 더 누르면 이동하고.',
  '엘리트 트레이너를 이기면 상금을 더 많이 주고, 지닐 수 있는 도구를 잘 줘.',
  '11층에는 어느 길로 가도 악의 조직 간부가 기다리고 있대.',
  '포켓몬센터에서는 회복 말고도 레벨을 올려 주거나 알기술을 가르쳐 준다더라.',
  '기술 버튼에 확정 몇 타인지 나와. 설정에서 끌 수도 있어.',
  '테라 레이드 보스는 몇 시간마다 바뀌어. 오늘은 누가 나왔을까?',
  '증강 등반에서는 선택지마다 한 번씩 다시 뽑을 수 있어.',
  '외부 박스의 포켓몬은 BP 사탕으로 레벨을 올릴 수 있어.',
  '스테이지를 클리어하면 다음 스테이지 준비 화면에서 파티를 정리할 수 있어.',
  '전투 중에 앱을 꺼도 그 턴부터 다시 이어진대.',
  '도감을 지방별로 채우면 BP와 칭호를 받을 수 있어.',
  '포켓몬마다 쓰러뜨린 수와 함께 정복한 기록이 남는다더라.',
];

export function TownLobby({ slot, admin, notices, onAvatar }: { slot: SaveSlot; admin: boolean; notices: { id: number; title: string; body: string }[]; onAvatar: () => void }) {
  const run = slot.run?.status === 'active' ? slot.run : undefined;
  const meta = slot.meta;
  const lead = run?.party[0]?.species ?? meta.storage?.mons[0]?.species;
  const raid = regularRaid();
  const look = meta.townLook === 'may' ? 'may_normal' : 'brendan_normal';

  const world = useMemo((): Record<string, Spot[]> => {
    const npc = (id: string, x: number, y: number, gfx: string, name: string, text: string | (() => string), choices: () => Talk['choices'] = () => [], extra: Partial<Spot> = {}): Spot =>
      ({ id, kind: 'npc', x, y, gfx, talk: () => talk(gfx, name, typeof text === 'string' ? text : text(), choices()), ...extra });
    const tip = (i: number) => TIPS[i % TIPS.length];
    const climb = (): Talk['choices'] => (run
      ? [{ label: '이어서 오르기', run: () => go('map') }, { label: '이번 등반 포기', run: () => { updateSlot(s => { if (s.run) s.run.status = 'lost'; }); go('end'); } }]
      : [{ label: '기본 등반', run: () => { setSetupAug(false); go('setup'); } }, { label: '증강 등반', run: () => { setSetupAug(true); go('setup'); } }, { label: '증강 도감', run: () => go('augdex') }]);
    const outside: Spot[] = [
      npc('tower', 16, 1, 'expert_m', '탑 안내원', () => (run ? `${run.options.augments ? '증강 등반' : '등반'} 중이구나. 스테이지 ${run.stage}에서 기다리고 있을게.` : '이 길 끝이 포켓몬 타워야. 10스테이지, 200층! 어떻게 오를래?'), climb, { label: '탑 안내원' }),
      { id: 'board', kind: 'sign', x: 11, y: 6, label: '게시판', talk: () => ({ name: '게시판', text: notices.length ? notices.map(n => `📢 ${n.title}\n${n.body}`).join('\n\n') : '새로운 공지는 없다.', choices: [
        { label: `등반 기록 (${meta.history?.length ?? 0})`, run: () => go('history') },
        { label: `업적 · 칭호 (${meta.achievements.length})`, run: () => go('achievements') },
      ] }) },
      npc('friends', 27, 7, 'twin', '통신 친구', '친구랑 같이 하면 더 재밌어! 친구 목록 볼래? 같은 방에 있는 친구는 마을에서도 보여.', () => [{ label: '친구', run: () => go('friends') }, { label: '협동 · 대전 방', run: () => go('multi') }], { face: 'left', label: '친구', wander: 1 }),
      npc('w1', 24, 9, 'woman_4', '아주머니', tip(0), undefined, { wander: 2 }),
      npc('w2', 30, 16, 'boy_3', '소년', tip(1), undefined, { wander: 2 }),
      npc('w3', 14, 10, 'maniac', '마니아', tip(2), undefined, { wander: 2 }),
      npc('w5', 3, 8, 'school_kid_m', '학생', tip(4), undefined, { wander: 2 }),
      npc('w7', 18, 3, 'lass', '짧은치마', tip(6), undefined, { wander: 1 }),
      npc('w8', 37, 8, 'old_man', '할아버지', tip(7), undefined, { face: 'left' }),
      // The raid boss of the moment wanders near the raid cave.
      { id: 'raidmon', kind: 'mon', x: 4, y: 15, gfx: ICON(raid.species), wander: 2, talk: () => ({ name: koSpecies(raid.species), text: `${koSpecies(raid.species)}이(가) 레이드 굴 쪽을 바라보고 있다...`, choices: [{ label: '테라 레이드', run: () => go('raid') }] }) },
    ];
    if (admin) outside.push(npc('admin', 38, 10, 'scientist_1', '관리자', '오류 신고, 이벤트 레이드, 공지를 관리합니다.', () => [{ label: '관리자 페이지', run: () => go('admin') }], { face: 'left', label: '관리자' }));
    return {
      mauville: outside,
      // Pokemon Center: the nurse looks after the external box, passives and egg moves.
      center: [
        npc('nurse', 7, 2, 'nurse', '간호순', '포켓몬센터에 어서 오세요! 맡겨 둔 포켓몬을 돌봐 드릴게요.', () => [
          { label: `외부 박스 (${meta.storage?.mons.length ?? 0}마리)`, run: () => go('storage') },
          { label: '패시브 해금', run: () => go('passives') },
          { label: '알기술 해금', run: () => go('eggshop') },
        ]),
        npc('c1', 8, 6, 'woman_1', '아가씨', tip(3), undefined, { wander: 1 }),
        npc('c2', 11, 4, 'woman_5', '포켓몬 팬', tip(10)),
        npc('c3', 2, 7, 'youngster', '반바지 꼬마', tip(11), undefined, { face: 'up' }),
      ],
      mart: [
        npc('clerk', 1, 3, 'mart_employee', '점원', () => `어서 오세요! BP ${meta.bp}을(를) 가지고 계시네요.`, () => [{ label: '물건 보기', run: () => go('bpshop') }], { face: 'right' }),
        npc('m1', 5, 4, 'expert_m', '베테랑', tip(8), undefined, { face: 'left' }),
        npc('m2', 8, 5, 'man_3', '아저씨', tip(9), undefined, { wander: 1 }),
      ],
      // The gym is the Battle Tower: Wattson takes PvP and room battles.
      gym: [
        npc('wattson', 5, 12, 'wattson', '관장 테츠', () => `우하하! 배틀 타워에 잘 왔네! 외부 박스 포켓몬으로 붙어 보겠나? 지금까지 ${meta.pvp?.wins ?? 0}승 ${meta.pvp?.losses ?? 0}패로군.`, () => [
          { label: 'PvP 배틀', run: () => go('pvp') },
          { label: '협동 · 대전 방', run: () => go('multi') },
        ], { label: '관장 테츠' }),
        npc('g1', 7, 18, 'man_5', '가이드', '안쪽의 테츠 관장에게 말을 걸면 대전을 할 수 있어. 전기 바리케이드는 신경 쓰지 마!', undefined, { face: 'left' }),
      ],
      // The Game Corner is the raid cave.
      corner: [
        npc('raid', 11, 2, 'beauty', '레이드 안내원', () => `지금 굴에서 ★${raid.stars} ${koSpecies(raid.species)}(Lv.${STAR_LEVEL[raid.stars]})의 기운이 느껴져요!`, () => [{ label: '테라 레이드', run: () => go('raid') }], { label: '레이드' }),
        npc('r1', 16, 5, 'gentleman', '신사', tip(5), undefined, { face: 'left' }),
        npc('r2', 6, 8, 'cook', '요리사', '레이드 보스를 잡으면 경험 사탕도 준다고!'),
        npc('r3', 19, 4, 'pokefan_m', '포켓몬 팬', '★7 레이드는 종마다 딱 한 번만 잡을 수 있대.', undefined, { face: 'left' }),
      ],
      // House 1 is your home.
      house1: [
        npc('mom', 4, 4, 'woman_2', '엄마', `${slot.character.name}, 어서 와! 오늘은 뭘 할 거니?`, () => [
          { label: '트레이너 카드', run: () => go('card') },
          { label: '아바타 변경', run: onAvatar },
          { label: `마을 모습: ${meta.townLook === 'may' ? '봄이' : '한솔'} → ${meta.townLook === 'may' ? '한솔' : '봄이'}`, run: () => updateSlot(s => { s.meta.townLook = s.meta.townLook === 'may' ? 'brendan' : 'may'; }) },
          { label: '설정', run: () => go('settings') },
        ]),
      ],
      // House 2 is the lab.
      house2: [
        npc('lab', 4, 5, 'prof_birch', '오박사', () => `도감은 ${meta.caught.length}종 포획, ${meta.seen.length}종 발견이구나. 무엇을 볼래?`, () => [
          { label: '도감 · 도감 보상', run: () => go('dex') },
          { label: '증강 도감', run: () => go('augdex') },
          { label: '컬렉션', run: () => go('collection') },
        ]),
      ],
      // The bike shop is the trade office.
      bikeshop: [
        npc('trade', 2, 5, 'man_2', '교환소 직원', '외부 박스의 포켓몬을 친구와 1:1로 바꿀 수 있어요.', () => [{ label: '포켓몬 교환', run: () => go('trade') }], { face: 'right' }),
        npc('b1', 7, 6, 'man_5', '손님', '교환으로 받은 포켓몬도 기록에 어디서 왔는지 남는대.', undefined, { wander: 1 }),
      ],
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slot, admin, notices]);

  // Players in the same room show up in town.
  const [visitors, setVisitors] = useState<Visitor[]>([]);
  const me = useRef<TownPos | null>(null);
  const room = getRoom();
  useEffect(() => {
    if (!room) return;
    const seen = new Map<string, Visitor & { at: number }>();
    const off = room.on(m => {
      const d = m.data as { t?: string } & Partial<Visitor>;
      if (d.t !== 'town' || m.from === room.me) return;
      const fresh = !seen.has(m.from);
      seen.set(m.from, { id: m.from, name: d.name ?? m.from, map: d.map!, x: d.x!, y: d.y!, dir: d.dir!, look: d.look!, at: Date.now() });
      setVisitors([...seen.values()]);
      // Tell a newcomer where we are.
      if (fresh && me.current) room.send({ t: 'town', ...me.current, look, name: slot.character.name });
    });
    const sweep = setInterval(() => {
      for (const [k, v] of seen) if (Date.now() - v.at > 20000) seen.delete(k);
      setVisitors([...seen.values()]);
      if (me.current) room.send({ t: 'town', ...me.current, look, name: slot.character.name });
    }, 8000);
    return () => { off(); clearInterval(sweep); };
  }, [room, look, slot.character.name]);
  const onMove = (p: TownPos) => {
    me.current = p;
    room?.send({ t: 'town', ...p, look, name: slot.character.name });
  };

  return (
    <div className="col" style={{ gap: 6 }}>
      <Town world={world} player={look} follower={lead ? ICON(lead) : undefined} visitors={visitors} onMove={onMove} />
      <span className="muted" style={{ fontSize: 11 }}>
        {matchMedia('(pointer: fine)').matches ? '방향키(WASD)로 걷고 스페이스로 말을 걸어요. 클릭으로도 이동할 수 있어요. 건물 문으로 들어가 보세요.' : '화면을 누르면 그곳으로 걸어가요. 사람을 누르면 말을 걸고, 문으로 걸어가면 건물에 들어가요.'}
        {room ? ` · 방 ${room.code}에 있는 친구가 마을에 보여요.` : ''}
      </span>
    </div>
  );
}
