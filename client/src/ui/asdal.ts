// 아스달 chapter 1: who stands where in the region maps and what they do, from the region index
// (tools/region/maps/*.py) and the story flags in meta.asdal. TownLobby merges the result into its world.
import type { Meta } from '../game/types';
import type { Spot, Talk, TownPos } from './screens/Town';
import { updateSlot } from './save';
import { toast } from './store';
import { sfx } from './audio';
import { healMon } from '../game/mon';
import { bagOf, addMoney, won, BERRIES, itemName, today } from '../game/asdalBag';
import { eul } from '../game/battle/josa';
import { asdalDex, caughtIn, DEX_REWARDS } from '../game/asdalDex';
import { mine, forgeOf, ORES, type Ore } from '../game/forge';
import { startEncounter, adventureParty, LEVEL_CAPS } from './screens/Wild';
import { playScene } from './screens/Town';

export interface RegionNpc {
  id: string; x: number; y: number; gfx: string; name: string; text: string; wander?: number; face?: Spot['face'];
  when?: string; unless?: string; story?: boolean;
  /** An item ball lying on the map: picked up once (flag `item:<id>`). id 'won' = money. */
  item?: { id: string; n: number };
  /** A berry tree: a few berries once a day. */
  berry?: string;
  /** A mining spot: these ores, once a day, with the 곡괭이. */
  ore?: string[];
  /** A rock / boulder cleared with a badge's field move (then gone: flag `cleared:<id>`). */
  obstacle?: { need: string; move: string; kind: 'rock' | 'boulder' };
  trainer?: { title: string; team: [string, number][]; sprite: string; intro: string; lose: string; sight: number; reward: number; skill: number; boss?: boolean };
}
export interface WildRow { species: string; min: number; max: number; weight: number; time?: 'day' | 'night'; rod?: 'good' }
export interface RegionMap { fish?: WildRow[]; name: string; outdoor: boolean; dark?: { base: number; step: number; trainers: string[] }; npcs: RegionNpc[]; signs: { x: number; y: number; text: string }[]; wild?: WildRow[]; grass?: [number, number][] }
export type RegionIndex = Record<string, RegionMap>;

/** Story people whose dialogue portrait isn't their overworld class: the gym leaders and 기원단원. */
const STORY_PORTRAIT: Record<string, string> = { dodam: 'npc:roark', naru: 'npc:marlon', cd_grunt: 'npc:grunt', fo_grunt1: 'npc:grunt', fo_grunt2: 'npc:grunt' };
export const STARTERS: [string, string][] = [['rowlet', '나몰빼미'], ['oshawott', '수댕이'], ['cyndaquil', '브케인']];
/** 하늬 takes the starter strong against yours, and evolves it by 3번 도로. */
const RIVAL: Record<string, [string, string]> = { rowlet: ['cyndaquil', 'quilava'], oshawott: ['rowlet', 'dartrix'], cyndaquil: ['oshawott', 'dewott'] };

export const flags = (meta: Meta) => new Set([...(meta.asdal?.flags ?? []), ...(meta.asdal?.starter ? ['starter'] : []), ...(meta.asdal?.badges ?? []).map(b => `badge:${b}`)]);
/** How far you can see in a dark map (tiles), or null when it is lit: brighter with each listed trainer beaten. */
export function lightIn(index: RegionIndex | null, key: string, meta: Meta): number | null {
  const d = index?.[key]?.dark;
  if (!d) return null;
  const f = flags(meta);
  const n = d.trainers.filter(t => f.has(`t:${t}`)).length;
  return n >= d.trainers.length ? null : d.base + d.step * n;
}
export function setFlag(...fs: string[]) {
  updateSlot(s => { const a = (s.meta.asdal ??= {}); a.flags = [...new Set([...(a.flags ?? []), ...fs])]; });
}
function addBadge(b: string) {
  updateSlot(s => { const a = (s.meta.asdal ??= {}); a.badges = [...new Set([...(a.badges ?? []), b])]; });
}

export interface StoryCtx {
  meta: Meta;
  name: string; // the player's name
  talk: (gfx: string | undefined, name: string, text: string, choices?: Talk['choices']) => Talk;
  notice: (t: Talk) => void;
  quiz: () => void;
  shop: () => void;
  forge: () => void;
  takeStarter: (id: string, ko: string) => void;
  dexVerdict: () => string;
}

/** People kept on the map while their exit scene plays, though their story flag is already set (so closing
 * the game mid-scene can't leave the story stuck). */
const sceneHold = new Set<string>();
function exitScene(id: string, steps: Parameters<typeof playScene>[0], ...fs: string[]) {
  sceneHold.add(id);
  setFlag(...fs);
  void playScene(steps).then(() => { sceneHold.delete(id); setFlag(`scene:${id}`); });
}

/** What happens after a story trainer battle (won or not). */
function afterStory(id: string, won: boolean, ctx: StoryCtx) {
  // Story scenes after a battle: the person says their piece and walks off (the flag that removes them is set after).
  if (id === 'hanui1') {
    exitScene('hanui1', [
      { say: ctx.talk('lass', '하늬', won ? '…할아버지가 왜 너를 골랐는지, 조금은 알 것 같아.\n\n그래도 탑의 비밀은 내가 먼저 찾을 거야.' : '…생각보다 별거 아니네. 다음엔 실망시키지 마.') },
      { who: 'hanui1', walk: ['down', 'down'] }, { hide: 'hanui1' },
    ], 'rival1');
    return;
  }
  if (!won) return;
  if (id === 'dodam') {
    addBadge('rock');
    setFlag('theft');
    sfx('level');
    ctx.notice({ name: '', text: `고인돌 배지를 받았다!\n\n(배지 1개: 포켓몬이 레벨 ${LEVEL_CAPS[1]}까지 자란다.)\n\n…그때, 체육관 밖에서 비명 소리가 들려왔다.\n「박물관이다! 하늘 거울이 사라졌어!」` });
  }
  if (id === 'anu') {
    exitScene('anu', [
      { say: ctx.talk('scientist_1', '아누', '…좋다, 반쪽은 가져가라. 어차피 거울은 스스로 짝을 찾아간다.\n\n탑이 깨어나는 걸 막을 수 있다고 생각하나? 그 꿈을 꾸는 건 너만이 아니다.') },
      { who: 'anu', walk: ['right', 'right', 'right', 'right', 'right', 'right'] }, { hide: 'anu' },
      { say: { name: '', text: '하늘 거울의 반쪽을 되찾았다.\n\n반쪽짜리 거울에 탑의 모습이 비친다. 꼭대기에서, 무언가가 이쪽을 보고 있다…' } },
    ], 'anu', 'mirror1');
  }
  if (id === 'hanui2') {
    exitScene('hanui2', [
      { say: ctx.talk('lass', '하늬', '…곰나루에 기원단이 있대. 난 먼저 가 볼게.\n\n따라오든 말든, 네 마음대로 해.') },
      { who: 'hanui2', walk: ['right', 'right', 'right', 'right', 'right'] }, { hide: 'hanui2' },
    ], 'rival2');
  }
  if (id === 'naru') {
    addBadge('water');
    sfx('level');
    ctx.notice({ name: '', text: `나루 배지를 받았다!\n\n(배지 2개: 포켓몬이 레벨 ${LEVEL_CAPS[2]}까지 자란다.)` });
  }
}

function battle(n: RegionNpc, ctx: StoryCtx) {
  const t = n.trainer!;
  const party = adventureParty(ctx.meta.storage?.mons ?? []);
  if (!party.some(p => p.hp > 0)) { ctx.notice({ name: '', text: '싸울 수 있는 포켓몬이 없다…\n\n집이나 포켓몬센터에서 쉬게 해 주자.' }); return; }
  const mine = ctx.meta.asdal?.starter ?? 'rowlet';
  const team = t.team.map(([sp, lv]) => [sp === 'RIVAL' ? (lv >= 16 ? RIVAL[mine][1] : RIVAL[mine][0]) : sp, lv] as [string, number]);
  startEncounter({ kind: 'trainer', id: n.id, name: n.name, title: t.title, sprite: t.sprite, team, skill: t.skill, intro: t.intro, lose: t.lose, reward: t.reward, boss: t.boss }, (_e, won) => {
    if (won || n.id === 'hanui1') setFlag(`t:${n.id}`);
    if (n.story) afterStory(n.id, won, ctx);
  });
}

/** The talk spots and trainers of every region map, for the story so far. */
export function regionWorld(index: RegionIndex, ctx: StoryCtx): Record<string, Spot[]> {
  const { meta, talk } = ctx;
  const f = flags(meta);
  const story = meta.asdal ?? {};
  const heal = () => updateSlot(s => { for (const m of s.meta.storage?.mons ?? []) healMon(m); });
  const special: Record<string, (n: RegionNpc, key: string) => Talk> = {
    mom: () => talk('woman_2', '엄마', story.starter
      ? (heal(), `${ctx.name}, 어서 와. 많이 지쳤구나.\n\n…포켓몬들도 푹 쉬게 해 줬단다. 무리하지는 말렴.`)
      : '잘 잤니? 또 탑 꿈을 꿨구나.\n\n단목 박사님이 너를 찾으시던데, 연구소에 가 보렴.'),
    prof: (n, key) => {
      // 아스달 도감 milestones first: everything newly earned at once.
      const caught = caughtIn(asdalDex(index), ctx.meta);
      const due = story.starter ? DEX_REWARDS.filter(r => caught >= r.n && !f.has(`dexr:${r.n}`)) : [];
      if (due.length) {
        const got: string[] = [];
        updateSlot(s => {
          const bag = bagOf(s.meta);
          for (const r of due) {
            if (r.won) { addMoney(s.meta, r.won); got.push(won(r.won)); }
            for (const [id, k] of r.items ?? []) { bag[id] = (bag[id] ?? 0) + k; got.push(`${itemName(id)} ${k}개`); }
          }
        });
        setFlag(...due.map(r => `dexr:${r.n}`));
        sfx('buy');
        return talk('prof_birch', '단목 박사', `오, 아스달 도감에 ${caught}종이나 모였구나! 이 땅의 포켓몬을 이만큼 만난 트레이너는 드물지.\n\n연구에 큰 도움이 됐네. 이건 내 고마움일세.\n\n(받은 것: ${got.join(', ')})`);
      }
      return special.prof_base(n, key);
    },
    prof_base: () => (story.starter
      ? talk('prof_birch', '단목 박사', f.has('mirror1')
        ? `거울의 반쪽을 되찾았다고? …그래, 결국 이렇게 되는구나.\n\n나머지 반쪽의 행방을 쫓아 주게. 곰나루시 쪽이라고 들었네.\n\n${ctx.dexVerdict()}`
        : ctx.dexVerdict())
      : talk('prof_birch', '단목 박사', `오, ${ctx.name}. 기다리고 있었다. 나는 아스달의 옛이야기를 연구하는 단목이다.\n\n…탑의 꿈을 꾼다고? 옛 기록에는 탑이 깨어날 때, 그 꿈을 꾸는 아이가 나타난다고 적혀 있지.\n\n우연이 아닐지도 모르겠구나. 자, 이 아이들 중 하나를 데려가거라. 앞으로 너와 함께 걸을 동료다.`,
        STARTERS.map(([id, ko]) => ({ label: ko, run: () => ctx.takeStarter(id, ko) })))),
    aide: () => talk('scientist_1', '연구소 조수', '포켓몬 퀴즈 한 판 어때요? 실루엣, 울음소리, 타입 문제가 나와요.\n\n맞히면 하루 10 BP까지 드려요.', [{ label: '퀴즈 풀기', run: ctx.quiz }, { label: '다음에', run: () => undefined }]),
    nurse: (_n, key) => {
      heal();
      const pos: TownPos = { map: key, x: 7, y: 5, dir: 'up' };
      updateSlot(s => { (s.meta.asdal ??= {}).center = pos as NonNullable<Meta['asdal']>['center']; });
      sfx('heal');
      return talk('nurse', '간호순', '맡기신 포켓몬은 모두 건강해졌어요.\n\n쓰러지면 이곳으로 모셔 올게요. 또 오세요.');
    },
    // 쇠돌 장인 (청동 대장간): the first visit gives the 곡괭이 and a little ore; then the smithy (ui/components/Forge.tsx).
    smith: n => {
      if (!f.has('pickaxe')) {
        setFlag('pickaxe');
        updateSlot(s => { const fo = forgeOf(s.meta); fo.ore.iron = (fo.ore.iron ?? 0) + 2; fo.ore.coal = (fo.ore.coal ?? 0) + 2; });
        sfx('buy');
        return talk(n.gfx, n.name, '대장간은 처음인가? 쇠는 두드릴수록 단단해지지. 사람도, 포켓몬도 마찬가지야.\n\n자, 이 곡괭이를 가져가게. 길가의 광석 바위에서 하루 한 번 광석을 캘 수 있어.\n\n(곡괭이를 받았다! 철광석 2개, 석탄 2개도 받았다.)\n\n재료가 모이면 언제든 와서 모루 앞에 서게.',
          [{ label: '대장일 하기', run: ctx.forge }, { label: '나중에', run: () => undefined }]);
      }
      return talk(n.gfx, n.name, '불은 꺼지지 않았네. 무엇을 하겠나?', [{ label: '대장일 하기', run: ctx.forge }, { label: '그만두기', run: () => undefined }]);
    },
    clerk_ball: n => talk('mart_employee', n.name, '어서 오세요. 모험에 필요한 물건이라면 여기 다 있어요.', [{ label: '물건 사기', run: ctx.shop }, { label: '괜찮아요', run: () => undefined }]),
    // Beaten on 3번 도로, the fisherman hands over his old rod (fishing in any water you face).
    r3_fisher: n => (f.has('rod')
      ? talk(n.gfx, n.name, '물가에 서서 A로 낚싯대를 드리워 봐. 곰나루 강에는 더 큰 녀석들이 있지.')
      : (setFlag('rod'), sfx('buy'), talk(n.gfx, n.name, '자네, 물을 대하는 자세가 좋더군. 이걸 받게.\n\n(낡은낚싯대를 받았다!)\n\n물가에서 물을 바라보고 A를 누르면 낚시를 할 수 있네. 곰나루 강에는 더 큰 녀석들이 있지.'))),
    curator: () => talk('scientist_1', '박물관 관장', f.has('mirror1')
      ? '하늘 거울의 반쪽이 돌아왔군요…! 고맙습니다.\n\n그런데 이상합니다. 돌아온 반쪽이, 처음 들여왔을 때보다 따뜻해요. 마치 살아 있는 것처럼.'
      : f.has('theft')
        ? '하늘 거울을… 도둑맞았습니다. 흰 옷을 입은 자들이었어요. 북쪽, 쑥마늘 숲으로 달아났습니다.\n\n그들은 거울을 「열쇠」라고 불렀어요.'
        : '청동 박물관에 오신 걸 환영합니다. 가장 안쪽의 「하늘 거울」은 신단수 아래에서 나왔다는 청동거울입니다.\n\n뒷면의 문양은 탑의 단면도라는 설이 있지요. 반쪽만 남아 있는 것이 아쉽습니다.'),
    prof_dock: () => {
      const done = () => { setFlag('ch1'); updateSlot(s => { addMoney(s.meta, 5000); const bag = bagOf(s.meta); bag.greatball = (bag.greatball ?? 0) + 5; }); toast('단목 박사에게서 연구 지원금 5,000원과 슈퍼볼 5개를 받았다.'); };
      return talk('prof_birch', '단목 박사', `${ctx.name}, 여기 있었구나.\n\n…저 배를 보거라. 기원단이 나머지 반쪽을 가지고 바다를 건너고 있다.\n\n이제 숨길 수 없겠지. 하늘 거울은 탑의 문을 여는 열쇠다. 두 쪽이 모두 모이면, 탑 꼭대기의 문이 열린다.\n\n그 너머에 무엇이 있는지는 아무도 모른다. 아스달을 세운 이들조차 그 문을 다시 닫았지.\n\n…하늬가 그들과 함께 있다는 소문도 있다. 부탁한다. 그 아이를, 그리고 이 땅을.`,
        [{ label: '(고개를 끄덕인다)', run: () => { done(); ctx.notice({ name: '', text: '— 아스달 1장 「하늘 거울」 끝 —\n\n멀어지는 배 위에서, 거울 반쪽이 탑을 향해 희미하게 빛났다.\n\n(2장은 준비 중입니다.)' }); } }]);
    },
  };
  const out: Record<string, Spot[]> = {};
  for (const [key, m] of Object.entries(index)) {
    const spots: Spot[] = [];
    for (const n of m.npcs) {
      if (n.when && !f.has(n.when)) continue;
      if (n.unless && f.has(n.unless) && !sceneHold.has(n.id)) continue;
      const base: Spot = { id: n.id, kind: 'npc', x: n.x, y: n.y, gfx: n.gfx, wander: n.wander, face: n.face, talk: () => talk(n.gfx, n.name, n.text) };
      if (n.ore) {
        const kinds = n.ore as Ore[];
        base.talk = () => {
          if (!f.has('pickaxe')) return { name: '', text: '광석이 박힌 바위다. 반짝이는 줄무늬가 보인다.\n\n곡괭이가 있으면 캘 수 있을 것 같다. (청동시 대장간)' };
          let got: ReturnType<typeof mine> = null;
          updateSlot(s => { got = mine(s.meta, n.id, kinds); });
          if (!got) return { name: '', text: '오늘은 더 캘 만한 광석이 없다.\n\n내일 다시 와 보자.' };
          sfx('hit');
          return { name: '', text: `곡괭이로 바위를 내리쳤다!\n\n${(got as { ore: Ore; n: number }[]).map(g => `${ORES[g.ore].name} ${g.n}개`).join(', ')}를 캤다.` };
        };
      } else if (n.berry) {
        const b = BERRIES.find(x => x.kind === n.berry)!;
        const day = today();
        const picked = ctx.meta.asdal?.berryDay?.[n.id] === day;
        base.gfx = picked ? `berry_${n.berry}_bare` : `berry_${n.berry}`;
        base.talk = () => {
          if (picked) return { name: '', text: `${b.name} 나무다. 열매는 다 땄다.\n\n내일이면 다시 열릴 것 같다.` };
          const k = 2 + ([...n.id].reduce((h, c) => h + c.charCodeAt(0), day) % 3);
          updateSlot(s => { const a = (s.meta.asdal ??= {}); (a.berryDay ??= {})[n.id] = day; const bag = bagOf(s.meta); bag[b.id] = (bag[b.id] ?? 0) + k; });
          sfx('buy');
          return { name: '', text: `${b.name} 나무에 열매가 주렁주렁 열려 있다!\n\n${eul(b.name)} ${k}개 땄다.` };
        };
      } else if (n.obstacle) {
        const ob = n.obstacle;
        const what = ob.kind === 'rock' ? '금이 간 바위' : '커다란 바위';
        base.talk = () => f.has(ob.need)
          ? talk(undefined, '', `${what}다. 포켓몬의 ${eul(ob.move)} 쓸 수 있을 것 같다.`, [
            { label: `${eul(ob.move)} 쓴다`, run: () => { setFlag(`cleared:${n.id}`); sfx('hit'); ctx.notice({ name: '', text: ob.kind === 'rock' ? '포켓몬이 바위를 깨뜨렸다!' : '포켓몬이 바위를 밀어냈다!' }); } },
            { label: '그만둔다', run: () => undefined }])
          : { name: '', text: ob.kind === 'rock'
            ? `${what}다. 단단한 포켓몬이라면 깨뜨릴 수 있을 것 같은데…\n\n(고인돌 배지를 얻으면 바위깨기를 쓸 수 있다.)`
            : `${what}다. 꿈쩍도 하지 않는다.\n\n(나루 배지를 얻으면 괴력을 쓸 수 있다.)` };
      } else if (n.item) {
        const it = n.item;
        if (f.has(`item:${n.id}`)) continue;
        base.talk = () => {
          const what = it.id === 'won' ? won(it.n) : `${itemName(it.id)}${it.n > 1 ? ` ${it.n}개` : ''}`;
          updateSlot(s => { if (it.id === 'won') addMoney(s.meta, it.n); else { const bag = bagOf(s.meta); bag[it.id] = (bag[it.id] ?? 0) + it.n; } });
          setFlag(`item:${n.id}`);
          sfx('buy');
          return { name: '', text: `${eul(what)} 손에 넣었다!${n.text ? `\n\n${n.text}` : ''}` };
        };
      } else if (n.trainer) {
        const beaten = f.has(`t:${n.id}`);
        if (!beaten) {
          const go = () => battle(n, ctx);
          base.sight = n.trainer.sight || undefined;
          base.onSight = go;
          base.talk = () => talk(n.gfx, n.name, n.trainer!.boss ? '…준비가 되었다면, 시작하지.' : '눈이 마주쳤군. 승부다!', [{ label: '승부한다', run: go }, { label: '그만두기', run: () => undefined }]);
          if (n.trainer.boss) base.label = n.trainer.title.includes('관장') ? '관장' : undefined;
        }
        else if (special[n.id]) base.talk = () => special[n.id](n, key);
      } else if (n.story && special[n.id]) base.talk = () => special[n.id](n, key);
      else if (special[n.id]) base.talk = () => special[n.id](n, key);
      if (n.id === 'aide') base.label = '퀴즈';
      const own = STORY_PORTRAIT[n.id];
      if (own) { const t0 = base.talk; base.talk = () => ({ ...t0(), portrait: own, gfx: undefined }); }
      spots.push(base);
    }
    m.signs.forEach((g, i) => spots.push({ id: `sign${i}`, kind: 'sign', x: g.x, y: g.y, talk: () => ({ name: m.name, text: g.text }) }));
    out[key] = spots;
  }
  // No partner yet: the village children stop you at the edge of the grass.
  if (!story.starter && out['asdal/solmoe']) {
    const stop = '잠깐. 포켓몬 없이 풀숲에 들어가면 위험해.\n\n단목 박사님 연구소에 먼저 들러 봐.';
    out['asdal/solmoe'].push(
      { id: 'guard', kind: 'npc', x: 11, y: 1, gfx: 'boy_1', face: 'down', talk: () => talk('boy_1', '동네 아이', stop) },
      { id: 'guard2', kind: 'npc', x: 12, y: 1, gfx: 'twin', face: 'down', talk: () => talk('twin', '동네 아이', stop) },
      ...[10, 13].map(x => ({ id: `stop${x}`, kind: 'sign' as const, x, y: 1, talk: () => talk('boy_1', '동네 아이', stop) })),
    );
  }
  return out;
}
