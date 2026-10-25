// Who stands where in the lobby town, what they say, and which lobby screen they open.
import { useMemo } from 'react';
import type { SaveSlot } from '../../game/types';
import { go, toast } from '../store';
import { updateSlot } from '../save';
import { setSetupAug } from './Setup';
import { Town, type Spot, type Talk } from './Town';
import { species } from '../../game/dex';
import { regularRaid, STAR_LEVEL } from '../../game/raid';
import { koSpecies } from '../../game/dex';

// Gen 8 party icons go up to #898; newer Pokemon use their normal front sprite.
const ICON = (sp: string) => {
  const n = species(sp).num;
  return n <= 898 ? `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-viii/icons/${n}.png` : `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${n}.png`;
};
const say = (name: string, text: string, choices: Talk['choices'] = []): Talk => ({ name, text, choices });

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
];

export function TownLobby({ slot, admin, notices, onAvatar }: { slot: SaveSlot; admin: boolean; notices: { id: number; title: string; body: string }[]; onAvatar: () => void }) {
  const run = slot.run?.status === 'active' ? slot.run : undefined;
  const meta = slot.meta;
  const lead = run?.party[0]?.species ?? meta.storage?.mons[0]?.species;
  const raid = regularRaid();
  const look = meta.townLook === 'may' ? 'may_normal' : 'brendan_normal';

  const spots = useMemo((): Spot[] => {
    const list: Spot[] = [
      // ---- doors ----
      { id: 'tower', kind: 'npc', x: 22, y: 7, gfx: 'expert_m', label: '탑 안내원', talk: () => say('탑 안내원', run
        ? `${run.options.augments ? '증강 등반' : '등반'} 중이구나. 스테이지 ${run.stage}에서 기다리고 있을게.`
        : '이 길로 올라가면 포켓몬 타워야. 10스테이지, 200층! 어떻게 오를래?', run
        ? [{ label: '이어서 오르기', run: () => go('map') }, { label: '이번 등반 포기', run: () => { updateSlot(s => { if (s.run) s.run.status = 'lost'; }); go('end'); } }]
        : [{ label: '기본 등반', run: () => { setSetupAug(false); go('setup'); } }, { label: '증강 등반', run: () => { setSetupAug(true); go('setup'); } }, { label: '증강 도감', run: () => go('augdex') }]) },
      { id: 'center', kind: 'door', x: 28, y: 11, label: '포켓몬센터', talk: () => say('간호순', '포켓몬센터에 어서 오세요! 맡겨 둔 포켓몬을 돌봐 드릴게요.', [
        { label: `외부 박스 (${meta.storage?.mons.length ?? 0}마리)`, run: () => go('storage') },
        { label: '패시브 해금', run: () => go('passives') },
        { label: '알기술 해금', run: () => go('eggshop') },
      ]) },
      { id: 'mart', kind: 'door', x: 29, y: 20, label: 'BP 상점', talk: () => say('점원', `어서 오세요! BP ${meta.bp}을(를) 가지고 계시네요.`, [{ label: '물건 보기', run: () => go('bpshop') }]) },
      { id: 'gym', kind: 'door', x: 14, y: 11, label: '배틀 타워', talk: () => say('접수원', '배틀 타워입니다. 외부 박스의 포켓몬으로 대전하거나, 친구와 함께 등반할 수 있어요.', [
        { label: `PvP 배틀 (${meta.pvp?.wins ?? 0}승 ${meta.pvp?.losses ?? 0}패)`, run: () => go('pvp') },
        { label: '협동 · 대전 방', run: () => go('multi') },
      ]) },
      { id: 'corner', kind: 'door', x: 14, y: 19, label: '레이드 굴', talk: () => say('레이드 안내원', `지금 굴에서 ★${raid.stars} ${koSpecies(raid.species)}(Lv.${STAR_LEVEL[raid.stars]})의 기운이 느껴져!`, [{ label: '테라 레이드', run: () => go('raid') }]) },
      { id: 'lab', kind: 'door', x: 25, y: 20, label: '연구소', talk: () => say('연구원', `도감은 ${meta.caught.length}종 포획, ${meta.seen.length}종 발견이야. 무엇을 볼래?`, [
        { label: '도감 · 도감 보상', run: () => go('dex') },
        { label: '증강 도감', run: () => go('augdex') },
        { label: '컬렉션', run: () => go('collection') },
      ]) },
      { id: 'trade', kind: 'door', x: 41, y: 11, label: '교환소', talk: () => say('교환소 직원', '외부 박스의 포켓몬을 친구와 1:1로 바꿀 수 있어요.', [{ label: '포켓몬 교환', run: () => go('trade') }]) },
      { id: 'home', kind: 'door', x: 38, y: 20, label: '나의 집', talk: () => say(slot.character.name, '내 방이다. 무엇을 할까?', [
        { label: '트레이너 카드', run: () => go('card') },
        { label: '아바타 변경', run: onAvatar },
        { label: `마을 모습: ${meta.townLook === 'may' ? '봄이' : '한솔'} → ${meta.townLook === 'may' ? '한솔' : '봄이'}`, run: () => updateSlot(s => { s.meta.townLook = s.meta.townLook === 'may' ? 'brendan' : 'may'; }) },
        { label: '설정', run: () => go('settings') },
      ]) },
      // ---- signs and people ----
      { id: 'board', kind: 'sign', x: 17, y: 12, talk: () => say('게시판', notices.length ? notices.map(n => `📢 ${n.title}\n${n.body}`).join('\n\n') : '새로운 공지는 없다.', [
        { label: `등반 기록 (${meta.history?.length ?? 0})`, run: () => go('history') },
        { label: `업적 · 칭호 (${meta.achievements.length})`, run: () => go('achievements') },
      ]) },
      { id: 'friends', kind: 'npc', x: 33, y: 13, gfx: 'twin', face: 'left', label: '친구', wander: 1, talk: () => say('통신 친구', '친구랑 같이 하면 더 재밌어! 친구 목록 볼래?', [{ label: '친구', run: () => go('friends') }]) },
      { id: 'w1', kind: 'npc', x: 30, y: 15, gfx: 'woman_4', wander: 2, talk: () => say('아주머니', TIPS[0]) },
      { id: 'w2', kind: 'npc', x: 36, y: 22, gfx: 'boy_3', wander: 2, talk: () => say('소년', TIPS[1]) },
      { id: 'w3', kind: 'npc', x: 20, y: 16, gfx: 'maniac', wander: 2, talk: () => say('마니아', TIPS[2]) },
      { id: 'w4', kind: 'npc', x: 35, y: 15, gfx: 'wattson', face: 'down', talk: () => say('관장 테츠', `우하하! ${TIPS[3]}`) },
      { id: 'w5', kind: 'npc', x: 9, y: 14, gfx: 'school_kid_m', wander: 2, talk: () => say('학생', TIPS[4]) },
      { id: 'w6', kind: 'npc', x: 15, y: 22, gfx: 'hiker', face: 'up', talk: () => say('등산가', TIPS[5]) },
      { id: 'w7', kind: 'npc', x: 24, y: 9, gfx: 'lass', wander: 1, talk: () => say('짧은치마', TIPS[6]) },
      { id: 'w8', kind: 'npc', x: 43, y: 14, gfx: 'old_man', face: 'left', talk: () => say('할아버지', TIPS[7]) },
      // The raid boss of the moment wanders near the raid cave.
      { id: 'raidmon', kind: 'mon', x: 10, y: 21, gfx: ICON(raid.species), wander: 2, talk: () => say(koSpecies(raid.species), `${koSpecies(raid.species)}이(가) 레이드 굴 쪽을 바라보고 있다...`, [{ label: '테라 레이드', run: () => go('raid') }]) },
    ];
    if (admin) list.push({ id: 'admin', kind: 'npc', x: 44, y: 16, gfx: 'scientist_1', face: 'left', label: '관리자', talk: () => say('관리자', '오류 신고, 이벤트 레이드, 공지를 관리합니다.', [{ label: '관리자 페이지', run: () => go('admin') }]) });
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slot, admin, notices]);

  return (
    <div className="col" style={{ gap: 6 }}>
      <Town spots={spots} player={look} follower={lead ? ICON(lead) : undefined} />
      <span className="muted" style={{ fontSize: 11 }}>
        {matchMedia('(pointer: fine)').matches ? '방향키(WASD)로 걷고 스페이스로 말을 걸어요. 클릭으로도 이동할 수 있어요.' : '화면을 누르면 그곳으로 걸어가요. 사람이나 건물 문을 누르면 말을 걸어요.'}
      </span>
      {notices.length > 0 && <button className="btn small" style={{ alignSelf: 'flex-start' }} onClick={() => toast(notices[0].title)}>📢 새 공지 {notices.length}개 · 게시판에서 확인</button>}
    </div>
  );
}
