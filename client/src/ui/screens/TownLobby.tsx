import { AsdalDex } from '../components/AsdalDex';
import { weatherOf, type Weather } from '../../game/weather';
import { AsdalMap } from '../components/AsdalMap';
import { AsdalParty } from '../components/AsdalParty';
import { Museum } from '../components/Museum';
import { Stars } from '../components/Stars';
import { Trade } from '../components/Trade';
import { Sandwich } from '../components/Sandwich';
import { Ranch } from '../components/Ranch';
import { Radio } from '../components/Radio';
import { density, outbreak, OUTBREAK_WEIGHT, CHANNELS } from '../../game/radio';
import { meal } from '../../game/sandwich';
import { Dex } from '../../game/dex';
import { Race } from '../components/Race';
import type { CourseId } from '../../game/race';
import { FLOOD_MAPS, seasonal } from '../../game/flood';
import { Safari } from '../components/Safari';
import { bindTogether, invite as tgInvite, accept as tgAccept, leave as tgLeave, partner as tgPartner, useTogether, tgTeam, callPartner } from '../multi/together';
import { isSafari } from '../../game/safari';
import { shinyOdds } from '../../game/asdalLuck';
import { Forge } from '../components/Forge';
import { Dig } from '../components/Dig';
import { DayCare } from '../components/DayCare';
import { Blender } from '../components/Blender';
import { Contest } from '../components/Contest';
import { Trader, BaseEditor } from '../components/Base';
import { decor } from '../../game/base';
import { buildCard } from './Card';
import { walk as dayCareWalk } from '../../game/daycare';
import { heroOf } from '../avatars';
import { eul, eun, iga, gwa, ida } from '../../game/battle/josa';
// The lobby town's contents: people and what they say, the X menu (your things) and the Y menu
// (online play). Places that are features in themselves keep their person: the Battle Tower
// reception starts a climb, the raid cave desk opens raids. Everyone else just talks.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { SaveSlot } from '../../game/types';
import { go, useApp, toast } from '../store';
import { updateSlot } from '../save';
import { calcStats, healMon, createMon } from '../../game/mon';
import { deposit } from '../../game/storage';
import { bagOf, addMoney, itemName } from '../../game/asdalBag';
import { petLine, petTalk, idleEmotion, placeKind, emotionIndex, foundText, type PetCtx } from '../../game/followerTalk';
import { CenterHeal } from '../components/CenterHeal';
import { startPractice, type PracticeFoe } from './Practice';
import { startWild } from './Wild';
import { regionWorld, setFlag, lightIn, type RegionIndex, type WildRow } from '../asdal';
import { SlotMachine, StockBoard } from '../components/Corner';
import { Quiz } from '../components/Quiz';
import { AsdalShop, AsdalBag } from '../components/AsdalShop';
import { setSetupAug } from './Setup';
import { Town, dialogueLog, useDayPhase, phaseNow, seasonNow, fastTravel, touchPad, editPad, type Spot, type Talk, type Visitor, type TownPos, type MenuItem, type Follower } from './Town';
import { species, koSpecies } from '../../game/dex';
import { regularRaid, STAR_LEVEL } from '../../game/raid';   // board helpers for 오늘 할 일 below
import { getRoom, getPresence } from '../../net/room';
import { api } from '../../net/api';
import { enterPvp } from '../multi/pvp';
import { enterTrade } from '../multi/trade';
import { FriendCard } from './Card';
import { Modal } from '../components/bits';
import { music, sfx } from '../audio';
import { openFacility } from './Facility';
import { symbolCount } from '../../game/cardThemes';
import type { FacilityId } from '../../game/facility/facility';
import { followerSprite, loadFollowers } from '../follow';
import { keyFor, keyName } from '../keymap';
import { measure, addRecord } from '../../game/fishRecord';
import { roamersNow, indexWeather, ROAM_LEVEL } from '../../game/roamers';
import { trailFor, today } from '../../game/trail';
import { nextGoal } from '../../game/asdalGoal';
import { dailyTodo, todoBadge } from '../../game/todo';
import { asdalDex, caughtIn, DEX_REWARDS } from '../../game/asdalDex';
import { dexRewards } from '../../game/dexRewards';
import { activeRaids, raidCleared } from '../../game/raid';

// Gen 7 party icons go up to #809 (PokeAPI dropped its gen 8 icon folder); newer Pokemon use their normal front sprite. Party icons have no shiny
// colours, so a shiny without a walking sprite uses its shiny front sprite (shinies look shiny everywhere).
const ICON = (sp: string, shiny?: boolean) => {
  const n = species(sp).num;
  const PK = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/';
  return shiny ? `${PK}shiny/${n}.png` : n <= 809 ? `${PK}versions/generation-vii/icons/${n}.png` : `${PK}${n}.png`;
};

/** Temporary portraits: the closest trainer class sprite for each overworld sprite. */
// Dialogue portraits: 'npc:<name>' = a real bust (Pokémon Masters EX icons, tools/town/portraits.py), otherwise a
// crop of a trainer battle sprite for classes it has no bust for.
// Dialogue busts: only where the bust is the same person as the overworld sprite (a real PMEX bust, or the
// same trainer class's battle sprite). Anyone else shows their own overworld sprite, enlarged.
const PORTRAIT: Record<string, string> = {
  office_f: 'npc:office_f', lass: 'npc:lass', hiker: 'npc:hiker', youngster: 'npc:youngster', scientist_1: 'npc:scientist', beauty: 'npc:beauty', black_belt: 'npc:black_belt',
  camper: 'npc:camper', swimmer_m: 'npc:swimmer_m', swimmer_f: 'npc:swimmer_f', jasmine: 'npc:jasmine', morty: 'npc:morty', clair: 'npc:clair',
  chuck: 'npc:chuck', lyra: 'npc:lyra', archer: 'npc:archer', ariana: 'npc:ariana', oak: 'npc:oak', blaine: 'npc:blaine', pryce: 'npc:pryce', giovanni: 'npc:giovanni', wattson: 'wattson', steven: 'steven', bug_catcher: 'bug_catcher', fisherman: 'fisherman',
  sailor: 'sailor', mystic_f: 'hex_maniac', psychic_m: 'psychic_m', artist: 'artist', pokefan_m: 'pokefan_m', pokefan_f: 'pokefan_f',
  rich_boy: 'rich_kid_m', school_kid_m: 'school_kid_m', gentleman: 'rich_m', scientist_2: 'scientist_m',
  giwon_m: 'npc:giwon_m', giwon_f: 'npc:giwon_f',
  sabrina: 'npc:sabrina', erika: 'npc:erika', proton: 'npc:proton', petrel: 'npc:petrel', will: 'npc:will', koga: 'npc:koga', karen: 'npc:karen',
  lance: 'npc:lance', bruno: 'npc:bruno', misty: 'npc:misty', surge: 'npc:surge', brock: 'npc:brock', blue: 'npc:blue', red: 'npc:red',
};
const TRAVEL: [string, string, string][] = [
  ['mauville', '첨탑시티 광장', '게시판, 안내원'], ['towerlobby', '포켓몬 타워 로비', '등반, 배틀 시설'], ['corner', '레이드 굴 · 게임코너', '레이드, 슬롯, 주식'],
  ['center', '포켓몬센터', '회복'], ['center2', '센터 2층 통신 클럽', '대전, 친구, 교환'], ['mart', '프렌들리숍', ''], ['gym', '체육관', 'PvP 이야기'], ['bikeshop', '교환소', ''],
  ['house1', '첨탑시티 민가', ''], ['house2', '첨탑시티 학자의 집', ''],
];

interface Ask { kind: 'pvp' | 'trade'; code: string; name: string }

const talk = (gfx: string | undefined, name: string, text: string, choices?: Talk['choices']): Talk => ({ name, text, choices, portrait: gfx ? PORTRAIT[gfx] : undefined, gfx: gfx && !PORTRAIT[gfx] ? gfx : undefined });

/** Scott (Battle Frontier) sums up your facility records. */
function facilityTalk(rec: Record<string, { best: number; gold?: boolean; silver?: boolean }> | undefined): string {
  const names: Record<string, string> = { tower: '배틀타워', house: '배틀하우스', factory: '배틀팩토리', roulette: '배틀룰렛', luck: '완전 운빨 대전', adversity: '하나의 난관', pwt: '월드 토너먼트' };
  const rows = Object.entries(rec ?? {}).filter(([, r]) => r.best > 0).sort((a, b) => b[1].best - a[1].best).slice(0, 3)
    .map(([k, r]) => { const [id, lv] = k.split(':'); return `${names[id] ?? id} Lv.${lv}: ${r.best}연승${r.gold ? ' (금상징)' : r.silver ? ' (은상징)' : ''}`; });
  return rows.length ? `오오, 자네의 기록을 보았네!\n\n${rows.join('\n')}\n\n프런티어 브레인들도 자네를 기다리고 있다네.` : '나는 스콧. 배틀 시설에 숨은 강자를 찾고 있다네.\n\n접수처에서 배틀타워나 배틀팩토리에 도전해 보게나!';
}

/** What people say about you once you have made a name for yourself (null = nothing yet). */
function fame(meta: import('../../game/types').Meta, who: 'gentleman' | 'fan' | 'guide'): string | null {
  const rec = meta.facilities ?? {};
  const sum = (id: string, k: 'titles' | 'best' | 'floor') => Math.max(0, ...[50, 100].map(l => (rec[`${id}:${l}`]?.[k] as number | undefined) ?? 0));
  const symbols = symbolCount(meta);
  const pwt = [50, 100].reduce((n, l) => n + (rec[`pwt:${l}`]?.titles ?? 0), 0);
  const lines: string[] = [];
  if (who === 'fan') {
    if (pwt >= 1) lines.push(`앗, 월드 토너먼트 우승자${meta.clears >= 1 ? " 겸 탑 정복자" : ""}님이다! 사인해 주세요! ${pwt}번이나 우승하셨잖아요!`);
    if (sum('luck', 'titles') >= 1) lines.push('운빨 대전 우승자시죠? 운도 실력이라더니 진짜였어요!');
    if (meta.clears >= 1) lines.push('탑을 정복한 트레이너를 직접 보다니! 오늘은 운이 좋은 날이에요!');
  }
  if (who === 'gentleman') {
    if (symbols >= 8) lines.push(`상징을 ${symbols}개나 모으다니… 자네는 프런티어의 전설이 될 걸세.`);
    else if (symbols >= 1) lines.push(`오, 그 상징! 프런티어 브레인을 이겼다는 증거로군. ${symbols}개째인가?`);
    if (sum('adversity', 'floor') >= 20) lines.push(`하나의 난관에서 ${sum('adversity', 'floor')}층까지 갔다고? 대단한 끈기일세.`);
    if (sum('tower', 'best') >= 20) lines.push(`배틀타워 ${sum('tower', 'best')}연승이라… 타워 타이쿤도 자네 이름을 알고 있을 걸세.`);
  }
  if (who === 'guide') {
    if (meta.clears >= 5) lines.push('자네는 이미 탑의 전설이야. 다음 승천에도 도전해 보겠나?');
    else if (meta.clears >= 1) lines.push('탑을 정복했다며? 이 마을에서 자네 이야기를 모르는 사람이 없어!');
    else if (meta.bestStage >= 5) lines.push(`벌써 ${meta.bestStage}스테이지까지 갔다며? 정상이 머지않았군!`);
  }
  return lines.length ? lines[Math.floor(Date.now() / 60000) % lines.length] : null;
}

/** The reporter interviews you about your best records. */
function interview(meta: import('../../game/types').Meta, me: string): string {
  const rec = meta.facilities ?? {};
  const best = (id: string) => Math.max(0, ...[50, 100].map(l => rec[`${id}:${l}`]?.best ?? 0));
  const qa: string[] = [];
  if (meta.clears) qa.push(`Q. 탑을 ${meta.clears}번이나 정복하셨는데, 비결이 뭔가요?\nA. (포켓몬들을 믿었을 뿐이라고 답했다.)`);
  else if (meta.bestStage) qa.push(`Q. 최고 ${meta.bestStage}스테이지까지 오르셨죠. 정상이 보이나요?\nA. (다음엔 꼭 정복하겠다고 답했다.)`);
  if (best('tower') >= 7) qa.push(`Q. 배틀타워 ${best('tower')}연승! 그 순간 기분은요?\nA. (손이 떨렸다고 답했다.)`);
  if (best('factory') >= 7) qa.push(`Q. 대여 포켓몬으로 ${best('factory')}연승이라니, 어떻게 가능했죠?\nA. (상대 팀에서 좋은 포켓몬을 골랐다고 답했다.)`);
  if (meta.pvp?.wins) qa.push(`Q. 대전 전적이 ${meta.pvp.wins}승 ${meta.pvp.losses}패네요. 라이벌이 있나요?\nA. (전부 라이벌이라고 답했다.)`);
  if ((meta.raids ?? []).length) qa.push(`Q. 테라 레이드를 ${(meta.raids ?? []).length}번 이기셨어요. 가장 힘들었던 보스는요?\nA. (테라스탈한 보스는 다 힘들었다고 답했다.)`);
  if (meta.caught.length >= 50) qa.push(`Q. 도감에 ${meta.caught.length}종이나! 가장 아끼는 포켓몬은요?\nA. (고를 수 없다고 답했다.)`);
  if (!qa.length) return `탑 정복자를 취재하고 있어요! ${me} 씨는 아직 이야깃거리가… 아니, 앞으로가 기대되는 신인이네요!\n\n기록을 세우면 꼭 인터뷰하러 올게요!`;
  const pick = qa.slice(0, 3);
  return `${me} 씨, 인터뷰 괜찮으신가요? 감사합니다!\n\n${pick.join('\n\n')}\n\n오늘 인터뷰는 다음 호 「주간 포켓몬 타워」에 실려요!`;
}

/** 오박사's verdict on the Pokedex, like the games' professors. */
function dexVerdict(caught: number, seen: number): string {
  const head = `전체 도감은 ${caught}종 포획, ${seen}종 발견이로구나.\n\n`;
  const v = caught >= 1000 ? '…거의 다 채운 도감이다. 평생 기록만 들여다본 늙은이가 이런 걸 살아서 보는구나. 고맙다.'
    : caught >= 600 ? '대단하구나. 어느 지방 박사에게 내밀어도 부끄럽지 않은 도감이다.'
    : caught >= 300 ? '훌륭하다. 여러 지방의 포켓몬을 고루 만나고 있구나. 그 조사, 계속 부탁한다.'
    : caught >= 150 ? '꽤 모였구나. 관동 도감 하나쯤은 거뜬히 채울 수다.'
    : caught >= 50 ? '순조롭다. 탑을 오르며 만나는 포켓몬도 놓치지 말거라.'
    : caught >= 10 ? '이제 막 시작이로구나. 만나는 포켓몬이 늘면 도감은 금방 찬다.'
    : '도감이 아직 거의 비어 있구나. 풀숲이든 탑이든, 일단 만나 보는 게 먼저다.';
  return head + v + '\n\n도감은 X 메뉴에서 볼 수 있다.';
}

/** Music inside buildings (the plaza uses the town / night track). */
/** Map name pop-ups: Emerald's frame theme for each map section (tools/town/popup.py), loaded once. */
let popupThemes: Record<string, string> = {};
fetch(import.meta.env.BASE_URL + 'town/popup/popup.json').then(r => r.json()).then(t => { popupThemes = t; }, () => undefined);
/** Indoor maps that are places of their own (caves, ruins, hideouts), so they get a pop-up too. */
/** 야생 포켓몬의 성격 (N11): fast and frail ones are shy, strong-armed or fierce types are bold, and day creatures sleep at
 * night (sneak up and the battle starts with them asleep). The strong ones (강한 기운) and the sea ones keep their own ways. */
function temperOf(id: string, night: boolean): 'shy' | 'bold' | 'sleep' | undefined {
  const sp = species(id), b = sp.baseStats, t = sp.types;
  if (night && !t.some(x => ['Ghost', 'Dark', 'Psychic', 'Poison'].includes(x)) && (t.includes('Normal') || t.includes('Grass') || t.includes('Bug') || t.includes('Fairy'))) return 'sleep';
  if (b.spe >= 85 && b.atk < 75) return 'shy';
  if (b.atk >= 100 || t.some(x => ['Dragon', 'Dark', 'Fighting'].includes(x))) return 'bold';
  return undefined;
}

/** Names of the items that can be registered (I1). */
const REG_NAME: Record<'bike' | 'rod' | 'kit', string> = { bike: '자전거', rod: '낚싯대', kit: '탐사 키트' };
const DUNGEON = /^asdal\/(hideout1|icecave|rockruins|tomb|slab|underground|sp_entrance|sp_top|ujet|vr_1f|towertop|lg_hall|st_1f|bd_entrance|bd_bottom)$/;
function placeOf(asdal: RegionIndex | null, key: string): { name: string; theme: string } | null {
  if (key === 'mauville') return { name: '첨탑시티', theme: 'marble' };
  const r = asdal?.[key];
  if (!r || !(r.outdoor || DUNGEON.test(key))) return null;
  return { name: r.name, theme: popupThemes[r.sec ?? ''] ?? (r.outdoor ? 'wood' : 'stone') };
}

const PLACE_BGM: Record<string, string> = {
  // 5장 「문 너머」
  'asdal/bd_harbor': 'end', 'asdal/bd_shore': 'island', 'asdal/bd_village': 'seabed', 'asdal/bd_house': 'seabed', 'asdal/bd_entrance': 'abyss',
  'asdal/bd_b1f': 'abyss', 'asdal/bd_fork': 'abyss', 'asdal/bd_down1': 'abyss', 'asdal/bd_down2': 'abyss', 'asdal/bd_bottom': 'abyss',
  // 4장 and the league
  'asdal/route8': 'sea', 'asdal/route9': 'sea', 'asdal/eridu': 'island', 'asdal/gym_psy': 'space', 'asdal/er_obs': 'space', 'asdal/sp_entrance': 'cave',
  'asdal/sp_outside': 'mountain', 'asdal/sp_1f': 'temple', 'asdal/sp_2f': 'temple', 'asdal/sp_3f': 'temple', 'asdal/sp_4f': 'temple', 'asdal/sp_5f': 'temple', 'asdal/sp_top': 'end',
  'asdal/nineveh': 'forest', 'asdal/gym_garden': 'meadow', 'asdal/abydos': 'desert', 'asdal/ujet': 'temple', 'asdal/towertop': 'end',
  'asdal/ur': 'mountain', 'asdal/vr_1f': 'cave', 'asdal/vr_b1f': 'cave', 'asdal/vr_b2f': 'cave', 'asdal/lg_hall': 'mystery_encounter_gen_5_gts',
  'asdal/lg_1': 'dojo', 'asdal/lg_2': 'seabed', 'asdal/lg_3': 'power_plant', 'asdal/lg_4': 'badlands', 'asdal/lg_champ': 'end', 'asdal/lg_fame': 'end',
  // 3장 and the 사파리존
  'asdal/route6': 'desert', 'asdal/rockruins': 'ruins', 'asdal/river': 'grass', 'asdal/rv_house': 'town', 'asdal/st_1f': 'ruins', 'asdal/st_2f': 'ruins', 'asdal/st_3f': 'ruins', 'asdal/st_4f': 'ruins', 'asdal/gamagol': 'mountain', 'asdal/gym_fire': 'volcano', 'asdal/gym_fire2': 'volcano',
  'asdal/michuhol': 'rocky_coast', 'asdal/gym_ice': 'ice_cave', 'asdal/mc_harbor': 'sea', 'asdal/mc_museum': 'ruins', 'asdal/route7': 'sea',
  'asdal/icecave': 'ice_cave', 'asdal/sf_south': 'jungle', 'asdal/sf_sw': 'jungle', 'asdal/sf_north': 'jungle', 'asdal/sf_nw': 'jungle',
  'asdal/solmoe': 'meadow', 'asdal/route1': 'grass', 'asdal/route2': 'grass', 'asdal/route3': 'lake', 'asdal/forest': 'forest',
  'asdal/cheongdong': 'metropolis', 'asdal/gomnaru': 'beach', 'asdal/museum': 'ruins', 'asdal/gym_rock': 'cave', 'asdal/gym_water': 'sea',
  'asdal/route4': 'sea', 'asdal/haesong': 'island', 'asdal/route5': 'tall_grass', 'asdal/musan': 'dojo', 'asdal/ruins': 'ruins', 'asdal/tomb': 'abyss',
  'asdal/gym_wind': 'mountain', 'asdal/gym_fist': 'dojo', 'asdal/hideout1': 'factory', 'asdal/hideout2': 'factory', 'asdal/contest': 'metropolis', 'asdal/slab': 'volcano',
  'asdal/hs_center': 'mystery_encounter_gen_5_gts', 'asdal/ms_yosa': 'temple', 'asdal/hs_daycare': 'town', 'asdal/hs_lab': 'laboratory', 'asdal/underground': 'cave', 'asdal/smithy': 'town',
  'asdal/cd_center': 'mystery_encounter_gen_5_gts', 'asdal/gn_center': 'mystery_encounter_gen_5_gts', 'asdal/cd_mart': 'town', 'asdal/cd_house': 'town', 'asdal/gn_house': 'town', 'asdal/home': 'town', 'asdal/home2f': 'town', 'asdal/house2': 'town', 'asdal/lab': 'laboratory', 'asdal/museum2': 'ruins', 'asdal/hs_harbor': 'beach', 'asdal/gn_hall': 'town', 'asdal/base': 'cave',
  center: 'mystery_encounter_gen_5_gts', center2: 'mystery_encounter_gen_6_gts', mart: 'meadow', gym: 'power_plant', corner: 'mystery_encounter_fun_and_games', house1: 'meadow', house2: 'laboratory', bikeshop: 'construction_site', towerlobby: 'metropolis',
};

/** At night the outdoor maps play a quieter track of the same kind (towns, roads, desert, sea). */
const NIGHT_BGM: Record<string, string> = {
  town: 'lake', metropolis: 'lake', beach: 'lake', island: 'lake', rocky_coast: 'lake', mountain: 'lake', meadow: 'lake',
  grass: 'swamp', tall_grass: 'swamp', plains: 'swamp', jungle: 'swamp', desert: 'wasteland', sea: 'seabed',
};
/** A map's music: its own track; a room without one plays the town's (a 포켓몬센터 its own theme). */
function placeTrack(key: string, night: boolean, outdoor: boolean): string {
  const own = PLACE_BGM[key] ?? (key.startsWith('asdal/') && !outdoor ? (/center/.test(key) ? 'mystery_encounter_gen_5_gts' : 'town') : null);
  if (!own) return night ? 'lake' : 'town';
  return night && outdoor ? NIGHT_BGM[own] ?? own : own;
}

const NEW_START: TownPos = { map: 'asdal/home2f', x: 4, y: 4, dir: 'down' };
const UNDERGROUND = 'asdal/underground', UG_SPAWN = { x: 14, y: 14 };

let regionCache: RegionIndex | null = null;

/** Wild Pokemon wandering the grass: a few per map, reshuffled every 10 minutes; beaten or caught ones stay gone. */
interface WildState { id: string; species: string; level: number; shiny: boolean; x: number; y: number; sea?: boolean; alpha?: boolean }
const wildCache: Record<string, { window: number; weather?: Weather | null; boost?: string; dens?: number; mons: WildState[] }> = {};
function wildsFor(key: string, m: RegionIndex[string], odds: (species: string) => number = () => 1 / 512, flags: string[] = [], boost?: string, dens = 1, swarm?: string): WildState[] {
  const window = Math.floor(Date.now() / 600_000);
  const hit = wildCache[key];
  if (hit && hit.window === window && hit.weather === weatherOf(m.weather, key) && hit.boost === boost && hit.dens === dens) return hit.mons;
  const night = new Date().getHours() >= 19 || new Date().getHours() < 6;
  const wx = weatherOf(m.weather, key);
  const mons: WildState[] = [];
  const spawn = (table: WildRow[] | undefined, where: [number, number][] | undefined, n: number, sea: boolean) => {
    const rows0 = (table ?? []).filter(w => (!w.time || (w.time === 'night') === night) && (!w.weather || w.weather === wx) && (!w.when || flags.includes(w.when)));
    // 샌드위치 파워: one type comes out four times as often.
    const rows = rows0.map(w => (boost && Dex.species.get(w.species).types.includes(boost) ? { ...w, weight: w.weight * 4 } : w)).map(w => (w.species === swarm ? { ...w, weight: w.weight * OUTBREAK_WEIGHT } : w));   // 라디오: 대량발생
    if (!rows.length || !where?.length) return;
    const total = rows.reduce((t, w) => t + w.weight, 0);
    const cells = [...where].sort(() => Math.random() - 0.5);
    for (let i = 0; i < Math.min(n, cells.length); i++) {
      let x = Math.random() * total, row = rows[0];
      for (const w of rows) { x -= w.weight; if (x < 0) { row = w; break; } }
      mons.push({ id: `wild${window}-${sea ? 's' : ''}${i}`, species: row.species, level: row.min + Math.floor(Math.random() * (row.max - row.min + 1)), shiny: Math.random() < odds(row.species), x: cells[i][0], y: cells[i][1], ...(sea ? { sea } : {}) });
    }
  };
  spawn(m.wild, m.grass, Math.max(1, Math.round(Math.min(5, Math.ceil((m.grass?.length ?? 0) / 20)) * dens)), false);   // 라디오 행진곡 / 자장가
  spawn(m.surfwild, m.sea, Math.min(4, Math.ceil((m.sea?.length ?? 0) / 40)), true);
  // Now and then one of them is a strong one (강한 기운): bigger, stronger, its hidden ability, and it drops loot.
  if (mons.length && Math.random() < 0.3) {
    const a = mons[0], rows = (a.sea ? m.surfwild : m.wild) ?? [];
    const top = Math.max(...rows.map(r => r.max));
    Object.assign(a, { alpha: true, level: top + 5 + Math.floor(Math.random() * 3), shiny: Math.random() < odds(a.species) * 4 });
  }
  wildCache[key] = { window, weather: wx, boost, dens, mons };
  return mons;
}

// Things the townspeople say.
const TIPS = [
  '탑 지도에서 칸을 한 번 누르면 뭐가 있는지 미리 볼 수 있어. 한 번 더 누르면 그리로 가고.\n\n우리 애는 그걸 몰라서 매번 엉뚱한 데로 가더라니까.',
  '엘리트 트레이너는 이기면 상금을 많이 주고, 지닐 도구도 잘 줘. 대신 진짜 세!',
  '탑 11층에는 어느 길로 가도 악의 조직 간부가 기다리고 있대… 후후, 피할 수 없는 운명이지.',
  '탑 안의 포켓몬센터에서는 회복 말고도 레벨을 올려 주거나 알기술을 가르쳐 준대.',
  '기술 버튼에 확정 몇 타인지 나와. 학원에서 배운 계산보다 정확해. 설정에서 끌 수도 있어.',
  '테라 레이드 보스는 몇 시간마다 바뀐다네. 오늘은 누가 나왔을지 보러 오는 게 이 늙은이의 낙이지.',
  '증강 등반에서는 선택지마다 한 번씩 다시 뽑을 수 있어. 좋은 게 나왔으면 욕심내지 말고!',
  '외부 박스 포켓몬은 레이드에서 받은 경험사탕으로 레벨을 올릴 수 있다네. 나 때는 그런 것도 없었지.',
  '스테이지를 깨면 다음 스테이지 준비 화면에서 파티를 정리할 수 있지. 준비가 승부의 반일세.',
  '전투 중에 앱을 꺼도 그 턴부터 다시 이어진대. 배터리가 나가도 걱정 없지.',
  '도감을 지방별로 채우면 BP랑 칭호를 받을 수 있어요! 저는 관동부터 채우는 중이에요.',
  '포켓몬마다 쓰러뜨린 수랑 같이 탑을 정복한 기록이 남는대. 내 포켓몬은 아직 0이야…',
  'X 버튼은 메뉴, Y 버튼은 통신 메뉴래! 우리 둘처럼 헷갈리면 안 돼!',
  'B 버튼을 누르고 있으면 달릴 수 있어. 설정에서 누를 때마다 걷기·달리기가 바뀌게 할 수도 있고!',
];

export function TownLobby({ slot, admin, notices, onAvatar }: { slot: SaveSlot; admin: boolean; notices: { id: number; title: string; body: string }[]; onAvatar: () => void }) {
  const run = slot.run?.status === 'active' ? slot.run : undefined;
  const meta = slot.meta;
  // The follower: the first Pokemon that can still walk (a fainted one can't follow, like HGSS).
  const leadMon = run ? run.party.find(m => m.hp > 0) : (meta.storage?.mons ?? []).slice(0, 6).find(m => m.hp > 0);
  const lead = leadMon?.species;
  const raid = regularRaid();
  const look = `hero_${heroOf(meta)}`;
  const invites = useApp(s => s.invites?.length ?? 0);

  // Follower: a walking overworld sprite when we have one, otherwise the party icon.
  const petName = leadMon ? leadMon.nickname ?? koSpecies(leadMon.species) : '';
  // Talking to it (HGSS walks, game/followerTalk.ts): a line for the place, weather, hour and how it is doing, a mood
  // balloon, a little friendship (capped a day) and now and then something it picked up in 아스달 (once a day).
  const petCtx = (at: { map: string; surfing: boolean }): PetCtx | null => {
    if (!leadMon) return null;
    const r = asdal?.[at.map];
    const outdoor = at.map === 'mauville' || !!r?.outdoor;
    return {
      name: petName, types: species(leadMon.species).types.map(t => t.toLowerCase()), friendship: leadMon.friendship ?? 70,
      hp: leadMon.hp / Math.max(1, calcStats(leadMon).hp), status: leadMon.status, map: at.map,
      place: placeKind(at.map, { name: r?.name, outdoor, sea: !!r?.sea?.length }, at.surfing), outdoor,
      weather: r?.outdoor ? weatherOf(r.weather, at.map) : null, phase: phaseNow(), season: seasonNow(),
    };
  };
  const petTalkRef = useRef<(at: { map: string; surfing: boolean }) => { text: string; emotion: number }>(() => ({ text: '', emotion: 1 }));
  petTalkRef.current = at => {
    const c = petCtx(at);
    if (!c || !leadMon) return { text: '', emotion: 1 };
    const line = petLine(c);
    let res: ReturnType<typeof petTalk> | null = null;
    updateSlot(s => {
      res = petTalk(s.meta.pet, today(), leadMon.uid, leadMon.friendship ?? 70, at.map.startsWith('asdal/'));
      s.meta.pet = res.save;
      const m = s.run?.party.find(x => x.uid === leadMon.uid) ?? s.meta.storage?.mons.find(x => x.uid === leadMon.uid);
      if (m && res.gain) m.friendship = Math.min(255, (m.friendship ?? 70) + res.gain);
      if (res.item) { const bag = bagOf(s.meta); bag[res.item] = (bag[res.item] ?? 0) + 1; }
    });
    const item = (res as ReturnType<typeof petTalk> | null)?.item;
    if (item) { sfx('level'); return { text: `${line.text}\n\n${foundText(petName, itemName(item), slot.character.name)}`, emotion: emotionIndex('happy') }; }
    return { text: line.text, emotion: emotionIndex(line.emotion) };
  };
  const petIdleRef = useRef<(at: { map: string; surfing: boolean }) => number | null>(() => null);
  petIdleRef.current = at => { const c = petCtx(at); return c ? emotionIndex(idleEmotion(c)) : null; };
  const mood = leadMon ? {
    talk: (at: { map: string; surfing: boolean }) => petTalkRef.current(at),
    idle: (at: { map: string; surfing: boolean }) => petIdleRef.current(at),
  } : {};
  const [healing, setHealing] = useState(false);
  const [notice, setNotice] = useState<Talk | null>(null);
  const starsDone = useRef<(() => void) | null>(null);
  useEffect(() => { void loadFollowers(); }, []);   // Pokemon standing on the maps (mon:<species>) draw with these too
  const [corner, setCorner] = useState<'slots' | 'stocks' | 'quiz' | 'shop' | 'bag' | 'dex' | 'forge' | 'daycare' | 'blender' | 'contest' | 'trader' | 'base' | 'map' | 'log' | 'party' | 'museum' | 'stars' | 'trade' | 'race' | 'sandwich' | 'ranch' | 'radio' | 'todo' | null>(null);
  const [market, setMarket] = useState(false);
  const [raceId, setRaceId] = useState<CourseId>('grass');
  const raceDone = useRef<((place: number, time: number) => void) | null>(null);
  const [tradeAt, setTradeAt] = useState<{ town: string; caravan: boolean }>({ town: '', caravan: false });
  const [mapMarks, setMapMarks] = useState<{ keys: string[]; label: string } | null>(null);
  // Someone else's 비밀기지 you are visiting (their decorations replace yours while you are inside).
  const [visitBase, setVisitBase] = useState<{ name: string; items: { id: string; x: number; y: number }[] } | null>(null);
  const [digSpot, setDigSpot] = useState<{ spot: string; first: boolean; helpers: string[] } | null>(null);
  const [follower, setFollower] = useState<Follower | undefined>(lead ? { icon: ICON(lead, leadMon?.shiny), shiny: leadMon?.shiny, species: lead, name: petName, ...mood } : undefined);
  useEffect(() => {
    let live = true;
    if (!lead) { setFollower(undefined); return; }
    setFollower({ icon: ICON(lead, leadMon?.shiny), shiny: leadMon?.shiny, species: lead, name: petName, ...mood });
    loadFollowers().then(() => { const s = followerSprite(lead); if (live && s) setFollower({ sheet: s, icon: ICON(lead, leadMon?.shiny), shiny: leadMon?.shiny, species: lead, name: petName, ...mood }); }, () => undefined);
    return () => { live = false; };
  }, [lead, leadMon?.shiny, leadMon?.friendship, leadMon?.hp, leadMon?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  // 아스달: the region index (maps' people and signs) and the story so far.
  const [asdal, setAsdal] = useState<RegionIndex | null>(regionCache);
  useEffect(() => { if (!regionCache) fetch(import.meta.env.BASE_URL + 'region/asdal/index.json').then(r => r.json()).then((j: RegionIndex) => { for (const [k, v] of Object.entries(FLOOD_MAPS)) if (seasonal(k) === v && j[v]) j[k] = j[v]; regionCache = j; setAsdal(j); }, () => undefined); }, []);
  /** The 탐사 키트: dig a hole down into 지하대동굴 from any outdoor 아스달 map, and climb back out where you went in. */
  const underground = (down: boolean) => {
    if (down) {
      const p = me.current;
      if (p) updateSlot(s => { (s.meta.asdal ??= {}).ugReturn = p; });
      sfx('hit');
      fastTravel(UNDERGROUND, { ...UG_SPAWN, dir: 'down' });
    } else {
      const r = meta.asdal?.ugReturn ?? { map: 'asdal/cheongdong', x: 16, y: 40, dir: 'down' as const };
      fastTravel(r.map, { x: r.x, y: r.y, dir: r.dir });
    }
  };
  const takeStarter = (id: string, ko: string) => {
    const mon = createMon(id, { level: 5 });
    let ok = false;
    updateSlot(s => {
      ok = deposit(s.meta, [mon]) > 0;
      if (!ok) return;
      s.meta.asdal = { ...s.meta.asdal, starter: id }; const bag = bagOf(s.meta); bag.pokeball = (bag.pokeball ?? 0) + 5; bag.potion = (bag.potion ?? 0) + 2; addMoney(s.meta, 3000);
      for (const sp of [id]) { if (!s.meta.seen.includes(sp)) s.meta.seen.push(sp); if (!s.meta.caught.includes(sp)) s.meta.caught.push(sp); }
    });
    if (!ok) { toast('외부 박스가 가득 찼어요. 박스를 정리하고 다시 와 주세요.'); return; }
    sfx('level');
    setNotice({ name: '시더 박사', text: `${eul(ko)} 골랐구나. 좋은 눈이다.\n\n${eun(ko)} 외부 박스에 넣어 두었다. 박스 맨 앞의 여섯 마리가 너와 함께 다니는 모험 파티지.\n\n몬스터볼 5개와 상처약 2개, 여비 3,000원도 챙겨 가거라. 풀숲의 포켓몬에게 다가가면 싸울 수 있고, 약해진 녀석은 잡을 수 있다.\n\n첨탑시티는 북쪽 1번 도로 너머에 있다. 그곳의 포켓몬 타워가… 네 꿈에 나온 바로 그 탑이다.`, portrait: PORTRAIT.oak });
  };
  const dayPhase = useDayPhase();
  const night = dayPhase === 'night';
  // Each building has its own tune; the plaza gets a quieter one at night.
  const [here, setHere] = useState<string>(() => meta.townPos?.map ?? 'mauville');
  useEffect(() => { music(placeTrack(here, night, !!asdal?.[here]?.outdoor)); }, [night, here, asdal]);
  const world = useMemo((): Record<string, Spot[]> => {
    const npc = (id: string, x: number, y: number, gfx: string, name: string, text: string | (() => string), choices?: () => Talk['choices'], extra: Partial<Spot> = {}): Spot =>
      ({ id, kind: 'npc', x, y, gfx, talk: () => talk(gfx, name, typeof text === 'string' ? text : text(), choices?.()), ...extra });
    const tip = (i: number) => TIPS[i % TIPS.length];
    // Some townspeople take on a practice battle (box Pokemon, no rewards).
    const spar = (f: PracticeFoe): (() => Talk['choices']) => () => [{ label: '연습 대전 하기', run: () => startPractice(f) }, { label: '다음에', run: () => undefined }];
    const climb = (): Talk['choices'] => (run
      ? [{ label: '이어서 오르기', run: () => go('map') }, { label: '이번 등반 포기', run: () => { updateSlot(s => { if (s.run) s.run.status = 'lost'; }); go('end'); } }]
      : [{ label: '기본 등반', run: () => { setSetupAug(false); go('setup'); } }, { label: '증강 등반', run: () => { setSetupAug(true); go('setup'); } }]);
    const reception = () => (run
      ? `${run.options.augments ? '증강 등반' : '등반'} 도전 중이시군요! 스테이지 ${run.stage}에서 이어서 오르시겠어요?`
      : '포켓몬 타워에 오신 것을 환영합니다!\n\n10스테이지, 200층의 탑입니다. 어떤 방식으로 도전하시겠어요?');
    const fst = slot.facility;
    const FNAME: Record<string, string> = { tower: '배틀타워', house: '배틀하우스', factory: '배틀팩토리', roulette: '배틀룰렛', luck: '완전 운빨 대전', adversity: '하나의 난관' };
    const facText = (_n: string, intro: string) => (fst ? `${FNAME[fst.id]} ${fst.adv ? `${fst.adv.floor + 1}층` : `${fst.wins}연승`} 도전 중이시군요! 이어서 도전하시겠어요?` : intro);
    const fac = (opts: [FacilityId, string][]): Talk['choices'] => (fst
      ? [{ label: '이어서 도전', run: () => openFacility(fst.id) }]
      : opts.map(([id, label]) => ({ label, run: () => openFacility(id) })));
    const base: Record<string, Spot[]> = {
      mauville: ([
        npc('guide', 13, -1, 'expert_m', '탑 안내원', () => fame(meta, 'guide') ?? '저기 보이는 게 포켓몬 타워라네. 안에 들어가 접수원에게 말을 걸면 도전할 수 있지.\n\n로비에는 배틀타워, 배틀팩토리 같은 배틀 시설 창구도 있다네.', undefined, { face: 'down' }),
        { id: 'board', kind: 'sign', x: 11, y: 6, label: '게시판', talk: () => ({ name: '게시판', text: notices.length ? notices.map(n => `📢 ${n.title}\n${n.body}`).join('\n\n') : '첨탑시티 게시판\n\n새로운 공지는 없다.' }) },
        // Who is out depends on the hour: kids go home at night, night owls come out.
        ...(night ? [] : [
          npc('w0', 27, 7, 'twin', '쌍둥이', tip(12), undefined, { wander: 1 }),
          npc('w2', 30, 16, 'boy_3', '소년', tip(1), undefined, { wander: 2 }),
          npc('w7', 18, 3, 'lass', '짧은치마', tip(13), undefined, { wander: 1 }),
        ]),
        dayPhase === 'evening' ? npc('w1', 26, 6, 'woman_4', '아주머니', '어머, 벌써 저녁이네! 얼른 들어가서 밥해야지.\n\n너도 너무 늦게까지 돌아다니지 말렴.', undefined, { face: 'down' })
          : night ? null : npc('w1', 24, 9, 'woman_4', '아주머니', tip(0), undefined, { wander: 2 }),
        npc('w3', 14, 10, 'maniac', '마니아', night ? '밤에만 나타나는 포켓몬이 있다는 소문, 들어 봤어? 그래서 이 시간에 나와 있지. 후후후…' : tip(2), spar({ name: '도현', title: '오컬트 마니아', sprite: 'hex_maniac', tier: 2, win: '후후후… 내 포켓몬들의 저주가 통했군.', lose: '저주가… 풀려 버렸어…' }), { wander: night ? 1 : 2 }),
        night ? npc('w5', 3, 8, 'school_kid_m', '학생', '학원 끝나고 이제 집에 가는 길이야… 내일은 꼭 탑에 도전할 거야!', undefined, { face: 'right' }) : npc('w5', 3, 8, 'school_kid_m', '학생', tip(4), spar({ name: '태윤', title: '학생', sprite: 'school_kid_m', tier: 0, win: '내가 이겼다! 학원에서 배운 대로 했어!', lose: '으, 졌다… 공부 더 해야겠어.' }), { wander: 2 }),
        npc('w8', 37, 8, 'old_man', '할아버지', meta.asdal?.flags?.includes('ch4') ? '탑 꼭대기에서 빛이 쏟아지던 밤 말이야. 문 너머에서 바닷바람이 불어왔지. 이 늙은이도 평생 처음 맡는 냄새였어.\n\n…자네가 거기 있었다는 소문이 돌더군.' : dayPhase === 'dawn' ? '허허, 아침 산책만 한 게 없지. 일찍 일어난 트레이너가 강해지는 법이라네.' : night ? '밤바람이 시원하구먼. 이런 밤엔 옛날 생각이 나지…' : tip(7), undefined, { face: 'left' }),
        ...(night ? [npc('n1', 24, 16, 'scientist_1', '천체 관측가', '오늘 밤은 별이 잘 보이는군. 탑 꼭대기에서 보면 더 멋지겠지만… 거긴 강한 트레이너만 갈 수 있다더라고.', undefined, { wander: 1 })] : []),
        // The raid boss of the moment wanders near the raid cave.
        { id: 'raidmon', kind: 'mon', x: 4, y: 15, gfx: ICON(raid.species), wander: 2, talk: () => ({ name: koSpecies(raid.species), text: `${iga(koSpecies(raid.species))} 레이드 굴 쪽을 바라보고 있다...` }) },
      ] as (Spot | null)[]).filter((x): x is Spot => !!x),
      towerlobby: [
        npc('desk1', 6, 5, 'teala', '접수원', reception, climb, { label: '탑 등반' }),
        npc('desk2', 10, 5, 'teala', '접수원', () => facText('배틀타워 · 배틀하우스', '가지고 계신 포켓몬으로 연승에 도전하는 창구입니다.\n배틀타워는 싱글 3마리, 배틀하우스는 파트너와 함께하는 멀티배틀이에요.'), () => fac([['tower', '배틀타워'], ['house', '배틀하우스']]), { label: '타워 · 하우스' }),
        npc('desk3', 14, 5, 'teala', '접수원', () => facText('배틀팩토리 · 배틀룰렛', '대여 포켓몬으로 도전하는 창구입니다.\n배틀룰렛은 전투마다 룰렛으로 효과가 정해져요.'), () => fac([['factory', '배틀팩토리'], ['roulette', '배틀룰렛']]), { label: '팩토리 · 룰렛' }),
        npc('desk4', 18, 5, 'teala', '접수원', () => facText('', '하나의 난관 · 월드 토너먼트 · 완전 운빨 대전 창구입니다!\n\n하나의 난관은 가진 포켓몬으로 층을 오르는 로그라이크예요.\n월드 토너먼트는 시리즈의 강자들과 겨루는 8명 토너먼트예요.\n완전 운빨 대전은 모든 것이 무작위인 대여 포켓몬 토너먼트예요.'), () => (slot.luckRoom ? [{ label: '토너먼트 방으로 돌아가기', run: () => go(slot.luckRoom?.kind === 'pwt' ? 'pwtroom' : 'luckroom') }] : fst ? fac([]) : [
          { label: '하나의 난관', run: () => openFacility('adversity') },
          { label: '포켓몬 월드 토너먼트 (혼자)', run: () => openFacility('pwt') },
          { label: '포켓몬 월드 토너먼트 (친구와 방)', run: () => go('pwtroom') },
          { label: '완전 운빨 대전 (혼자)', run: () => openFacility('luck') },
          { label: '완전 운빨 대전 (친구와 방)', run: () => go('luckroom') },
        ]), { label: '난관 · 토너먼트' }),
        npc('t1', 23, 5, 'man_4', '신사', () => fame(meta, 'gentleman') ?? '배틀팩토리는 대여 포켓몬으로 싸운다지? 키운 정이 없으니, 순수한 실력 승부일세.'),
        npc('t2', 17, 8, 'woman_5', '포켓몬 팬', () => fame(meta, 'fan') ?? '포켓몬 월드 토너먼트에는 각 지방의 관장과 챔피언이 나온대요! 꼭 보러 갈 거예요!'),
        npc('t3', 15, 9, 'boy_1', '소년', tip(6), undefined, { face: 'up' }),
        npc('scott', 21, 7, 'scott', '스콧', () => facilityTalk(meta.facilities), undefined, { face: 'left' }),
        npc('t5', 3, 7, 'school_kid_m', '공부벌레', '엘리트 트레이너는 날씨, 필드, 순풍, 벽, 설치기... 테마가 열여덟 가지래.\n\n테마는 팀의 절반 정도만 따르니까, 한 타입만 믿으면 위험해!', undefined, { face: 'right' }),
        { id: 'elevator', kind: 'sign', x: 6, y: 1, talk: () => (meta.asdal?.flags?.includes('ujet')
          ? { name: '엘리베이터', text: '배틀 시설로 올라가는 엘리베이터다.\n\n…맨 위에 처음 보는 버튼이 하나 생겼다. 「꼭대기」.', choices: [{ label: '꼭대기로 올라간다', run: () => fastTravel('asdal/towertop') }, { label: '그만둔다', run: () => undefined }] }
          : { name: '엘리베이터', text: '배틀 시설로 올라가는 엘리베이터다.\n\n도전은 아래 접수처에서 신청할 수 있다.' }) },
        npc('t4', 11, 9, 'reporter_f', '리포터', () => interview(meta, slot.character.name), undefined, { face: 'up' }),
      ],
      center: [
        npc('nurse', 7, 2, 'nurse', '간호순', '포켓몬센터에 어서 오세요!\n\n포켓몬을 쉬게 해 드릴까요?', () => [{ label: '맡긴다', run: () => setHealing(true) }, { label: '괜찮아요', run: () => undefined }]),
        npc('c1', 8, 6, 'woman_1', '아가씨', tip(3), undefined, { wander: 1 }),
        npc('c2', 11, 4, 'woman_5', '포켓몬 팬', tip(10)),
        npc('c3', 2, 7, 'youngster', '반바지 꼬마', tip(11), undefined, { face: 'up' }),
        npc('c4', 12, 5, 'lass', '아가씨', () => (leadMon ? `${eun(petName)} ${eul(slot.character.name)} 정말 좋아하는 것 같아!\n\n함께 다니는 포켓몬은 파티의 첫 번째 포켓몬이야.` : '포켓몬과 함께 다니면 즐거울 텐데!'), undefined, { face: 'left' }),
      ],
      // 2F: the cable club. Desks: battles (left), friends and rooms (middle), trades (right).
      center2: [
        npc('club1', 2, 2, 'teala', '대전 접수원', () => `콜로세움입니다! 다른 트레이너와 PvP 배틀을 할 수 있어요.\n\n지금까지 ${meta.pvp?.wins ?? 0}승 ${meta.pvp?.losses ?? 0}패시네요.`, () => [{ label: 'PvP 배틀', run: () => go('pvp') }, { label: '협동 · 대전 방', run: () => go('multi') }, { label: '괜찮아요', run: () => undefined }], { label: '대전' }),
        npc('club2', 6, 2, 'teala', '유니언룸 접수원', '유니언룸입니다! 친구를 만들고 함께 놀 수 있어요.', () => [{ label: '친구', run: () => go('friends') }, { label: '괜찮아요', run: () => undefined }], { label: '친구' }),
        npc('club3', 10, 2, 'teala', '교환 접수원', '트레이드 센터입니다! 포켓몬을 교환할 수 있어요.', () => [{ label: '포켓몬 교환', run: () => go('trade') }, { label: '괜찮아요', run: () => undefined }], { label: '교환' }),
        npc('club4', 8, 7, 'youngster', '반바지 꼬마', '여기 접수원한테 말을 걸어도 되고, Y 버튼 통신 메뉴를 써도 돼!', undefined, { wander: 1 }),
      ],
      mart: [
        npc('clerk', 1, 3, 'mart_employee', '점원', '어서 오세요. 모험에 필요한 물건은 이쪽에서 원으로, 배틀 시설용 물건은 X 메뉴의 "가방"에서 BP로 살 수 있어요.', () => [{ label: '모험 물품 사기', run: () => setCorner('shop') }, { label: '괜찮아요', run: () => undefined }], { face: 'right' }),
        npc('m1', 5, 4, 'expert_m', '베테랑', tip(8), spar({ name: '건우', title: '베테랑', sprite: 'veteran_m', tier: 3, win: '허허, 아직 젊은이에게 질 수는 없지.', lose: '훌륭하구먼! 자네라면 탑 꼭대기도 문제없겠어.' }), { face: 'left' }),
        npc('m2', 8, 5, 'man_3', '아저씨', tip(9), undefined, { wander: 1 }),
        npc('m3', 9, 6, 'twin', '쌍둥이', '외부 박스 포켓몬은 노력치를 BP로 살 수 있대! 산 만큼은 마음대로 다시 나눌 수 있다나.', undefined, { face: 'left' }),
      ],
      gym: [
        npc('wattson', 5, 12, 'wattson', '관장 테츠', () => `우하하! 대전은 Y 버튼 통신 메뉴에서 할 수 있다네.\n\n지금까지 ${meta.pvp?.wins ?? 0}승 ${meta.pvp?.losses ?? 0}패로군!`),
        npc('g1', 7, 18, 'man_5', '가이드', '전기 바리케이드 너머는 아직 들어갈 수 없어.', undefined, { face: 'left' }),
        npc('g2', 2, 15, 'girl_3', '대전 팬', () => `PvP 기록은 ${meta.pvp?.wins ?? 0}승 ${meta.pvp?.losses ?? 0}패구나!\n\n심심하면 나랑 연습 대전 할래?`, spar({ name: '하은', title: '대전 팬', sprite: 'pokefan_f', tier: 1, win: '앗싸! 체육관에서 매일 연습한 보람이 있네!', lose: '역시 강하구나! 또 붙어 줘!' }), { face: 'right' }),
      ],
      // The Game Corner is the raid cave: the desk opens raids.
      corner: [
        npc('raid', 11, 2, 'beauty', '레이드 접수원', () => `지금 굴에서 ★${raid.stars} ${koSpecies(raid.species)}(Lv.${STAR_LEVEL[raid.stars]})의 기운이 느껴져요!`, () => [{ label: '테라 레이드', run: () => go('raid') }, { label: '피라미드 탐사', run: () => go('pyramid') }], { label: '레이드' }),
        npc('r1', 16, 5, 'gentleman', '신사', tip(5), undefined, { face: 'left' }),
        npc('r2', 6, 8, 'cook', '요리사', '레이드 보스를 잡으면 경험사탕도 준다고! 사탕이라고 먹으면 안 돼.'),
        npc('stockclerk', 5, 9, 'office_f', '포켓 증권 직원', '포켓 증권 출장 창구입니다. 단말기에서 포켓몬 회사들의 주식을 원으로 사고팔 수 있어요.\n\n시세는 계속 바뀌니까, 싸게 사서 비싸게 파는 게 기본이죠. …저도 아직 잘은 못 하지만요.', () => [{ label: '시세 보기', run: () => setCorner('stocks') }, { label: '괜찮아요', run: () => undefined }], { face: 'up' }),
        npc('r3', 19, 4, 'pokefan_m', '포켓몬 팬', '★7 레이드는 종마다 딱 한 번만 잡을 수 있대.', undefined, { face: 'left' }),
        // The machines: slots on the right, the old roulette tables are now 포켓 증권 terminals.
        ...[14, 15, 18, 19].flatMap(x => [6, 7, 8].map(y => ({ id: `slot${x}-${y}`, kind: 'sign' as const, x, y, talk: () => ({ name: '슬롯머신', text: 'BP를 걸 수 있는 슬롯머신이다.', choices: [{ label: '돌린다', run: () => setCorner('slots') }, { label: '그만둔다', run: () => undefined }] }) }))),
        ...[[2, 6], [2, 8], [2, 9], [3, 7], [3, 8], [3, 9], [7, 6], [7, 7], [7, 9], [8, 6], [8, 7], [8, 9]].map(([x, y]) => ({ id: `stock${x}-${y}`, kind: 'sign' as const, x, y, talk: () => ({ name: '포켓 증권 단말기', text: '포켓몬 회사들의 주식 시세가 나오는 단말기다.\n\n돈(원)으로 주식을 사고팔 수 있다.', choices: [{ label: '시세 보기', run: () => setCorner('stocks') }, { label: '그만둔다', run: () => undefined }] }) })),
        npc('r4', 3, 10, 'hiker', '등산가', () => `지금까지 레이드를 ${(meta.raids ?? []).filter(r => !r.startsWith('7star:')).length}번 이겼다고? 대단해!\n\n일반 레이드는 쓰러뜨리면 1분 안에 새로 생기고, 고난이도는 10분 뒤 다시 나타나.`, undefined, { face: 'right' }),
      ],
      house1: [
        npc('h0', 4, 4, 'woman_2', '아주머니', '첨탑시티에 온 걸 환영해! 저 탑이 바로 아스달의 자랑, 포켓몬 타워란다.\n\n밤마다 꼭대기가 반짝이는 건… 글쎄, 다들 조명이라고는 하더라.'),
        npc('h1', 8, 3, 'little_girl', '꼬마', () => (meta.clears ? `우와, 탑을 ${meta.clears}번이나 정복했다며? 나도 커서 꼭 트레이너가 될 거야!` : '트레이너다! 탑 꼭대기까지 가 봤어? 나도 커서 트레이너가 될 거야!'), undefined, { face: 'left' }),
      ],
      house2: [
        npc('scholar', 4, 5, 'expert_m', '학자', '첨탑시티라는 이름은 저 탑에서 왔다네. 옛사람들은 저것을 하늘로 오르는 계단이라 믿었지.\n\n누가 처음 쌓았는지는 아무도 몰라. 시더 박사라면 짐작이라도 할 텐데. 남쪽 1번 도로 끝, 여명마을에 산다네.'),
      ],
      bikeshop: [
        npc('trade', 2, 5, 'man_2', '교환소 직원', '포켓몬 교환은 Y 버튼 통신 메뉴에서 할 수 있어요.', undefined, { face: 'right' }),
        npc('b1', 7, 6, 'man_5', '손님', '교환으로 받은 포켓몬도 기록에 어디서 왔는지 남는대.', undefined, { wander: 1 }),
        // 자전거 (N13): the old bike shop's owner still has one bike to give to a trainer on the road.
        npc('bike', 9, 4, 'man_3', '자전거 가게 주인', () => (meta.asdal?.flags?.includes('bike')
          ? '자전거는 잘 타고 있나? 밖에서는 X 메뉴로 타고 내릴 수 있네. 도구 등록을 해 두면 한 번에 탈 수 있지.\n\n건물 안이나 물 위에서는 못 탄다네.'
          : meta.asdal?.starter
            ? (updateSlot(s => { const a = (s.meta.asdal ??= {}); a.flags = [...new Set([...(a.flags ?? []), 'bike'])]; a.registered ??= 'bike'; }), sfx('buy'), '교환소가 되기 전에는 여기가 자전거 가게였지. 마지막 한 대가 남아 있는데… 자네가 타 주게. 길 위의 트레이너에게 주라는 게 옛 주인의 뜻이었거든.\n\n(자전거를 받았다! 밖에서 X 메뉴나 등록한 도구 키로 탈 수 있다.)')
            : '자전거라면 언젠가 필요해질 걸세. 모험을 떠나게 되면 다시 오게나.'), undefined, { face: 'down' }),
      ],
    };
    // 아스달 maps: people, signs, trainers and story roles (ui/asdal.ts).
    const region = asdal ? regionWorld(asdal, {
      meta, name: slot.character.name, talk, notice: setNotice, quiz: () => setCorner('quiz'), shop: () => setCorner('shop'), forge: () => setCorner('forge'), takeStarter,
      dig: (spot, first) => {
        // Players online nearby in the cave dig along (같이 파기); they hear about it too.
        const p = me.current;
        const near = p ? visitorsRef.current.filter(v => v.map === p.map && Math.abs(v.x - p.x) + Math.abs(v.y - p.y) <= 8).map(v => v.name) : [];
        if (near.length) room?.send({ t: 'digging', name: slot.character.name, map: p!.map });
        setDigSpot({ spot, first, helpers: near });
      }, underground, daycare: () => setCorner('daycare'), museum: () => setCorner('museum'), stars: done => { starsDone.current = done; setCorner('stars'); }, trade: (town, caravan) => { setTradeAt({ town, caravan }); setCorner('trade'); }, race: (id, done) => { raceDone.current = done; setRaceId(id); setCorner('race'); }, sandwich: m => { setMarket(m); setCorner('sandwich'); }, ranch: () => setCorner('ranch'), dex: () => setCorner('dex'), blender: () => setCorner('blender'), contest: () => setCorner('contest'), trader: () => setCorner('trader'),
      together: (n, team, arena, weather) => {
        const p = tgPartner();
        if (!p || !account || account.offline || !visitorsRef.current.some(v => v.id === p.id && v.map === hereRef.current)) return Promise.resolve(false);
        const mine = tgTeam(metaRef.current, account.username);
        if (!mine.length) return Promise.resolve(false);
        toast(`${gwa(p.name)} 함께 싸운다!`);
        return callPartner(account.username, myName, mine, { id: n.id, name: n.name, title: n.trainer!.title, sprite: n.trainer!.sprite, team, skill: n.trainer!.skill }, arena, weather)
          .then(ok => { if (ok) go('together'); else toast(`${iga(p.name)} 지금은 함께 싸울 수 없다. 혼자 싸운다!`); return ok; });
      },
      baseEdit: () => (visitBase ? setNotice({ name: '', text: `${visitBase.name}의 비밀기지 PC다. 주인만 꾸밀 수 있다.` }) : setCorner('base')),
      dexVerdict: () => dexVerdict(meta.caught.length, meta.seen.length),
    }) : {};
    // Wild Pokemon in the grass: touch one to battle (your first six box Pokemon fight).
    const nightNow = new Date().getHours() >= 19 || new Date().getHours() < 6;
    for (const [key, m] of Object.entries(asdal ?? {})) {
      for (const w of wildsFor(key, m, sp => shinyOdds(meta, sp), meta.asdal?.flags ?? [], meal(meta)?.type, density(meta), asdal && outbreak(asdal)?.map === key ? outbreak(asdal)!.species : undefined)) {
        (region[key] ??= []).push({
          id: w.id, kind: 'mon', x: w.x, y: w.y, species: w.species, shiny: w.shiny, gfx: ICON(w.species, w.shiny), wander: 1,
          habitat: w.sea ? 'sea' : 'grass', big: w.alpha, temper: w.sea ? undefined : w.alpha ? 'bold' : temperOf(w.species, nightNow),
          talk: () => ({ name: koSpecies(w.species), text: w.alpha ? `강한 기운을 내뿜는 ${koSpecies(w.species)}다…! 보통 녀석이 아니다.` : temperOf(w.species, nightNow) === 'sleep' ? `야생 ${iga(koSpecies(w.species))} 쿨쿨 자고 있다. 살금살금 다가가면 먼저 공격할 수 있을 것 같다.` : `야생 ${iga(koSpecies(w.species))} 이쪽을 경계하고 있다.` }),
          onTouch: () => {
            // 사파리존: no battle, the safari window (ball, bait, mud).
            if (isSafari(key)) { setSafariMon({ key, id: w.id, species: w.species, level: w.level, shiny: w.shiny }); return; }
            const party = (meta.storage?.mons ?? []).slice(0, 6);
            if (!party.some(p => p.hp > 0)) { setNotice({ name: '', text: '싸울 수 있는 포켓몬이 없다…\n\n집이나 포켓몬센터에서 쉬게 해 주자.' }); return; }
            startWild({ species: w.species, level: w.level, shiny: w.shiny, map: key, id: w.id, alpha: w.alpha, asleep: temperOf(w.species, nightNow) === 'sleep', arena: w.sea ? 'sea' : m.arena, weather: weatherOf(m.weather, key) }, (e, won) => {
              if (!won || e.kind !== 'wild') return;
              const c = wildCache[e.map];
              if (c) c.mons = c.mons.filter(x => x.id !== e.id);
            });
          },
        });
      }
    }
    // 떠도는 세 마리: this hour's roamers stand somewhere in their map's grass (or on its water); they run after a few turns.
    for (const r of roamersNow(meta.asdal?.flags ?? [], indexWeather(asdal))) {
      const m = asdal?.[r.map];
      const cells = m?.grass?.length ? m.grass : m?.sea ?? [];
      if (!m || !cells.length) continue;
      const hour = Math.floor(Date.now() / 3_600_000);
      const [x, y] = cells[(hour * 7919 + r.species.length * 31) % cells.length];
      const shiny = (hour * 2654435761 >>> 0) % 4096 === 0;
      (region[r.map] ??= []).push({
        id: `roam:${r.species}`, kind: 'mon', x, y, species: r.species, gfx: ICON(r.species), wander: 2, big: true, habitat: m.grass?.length ? 'grass' : 'sea',
        talk: () => ({ name: r.name, text: `${ida(r.name)}! 바람처럼 빠른 기운이 느껴진다…` }),
        onTouch: () => {
          const party = (meta.storage?.mons ?? []).slice(0, 6);
          if (!party.some(p => p.hp > 0)) { setNotice({ name: '', text: '싸울 수 있는 포켓몬이 없다…' }); return; }
          startWild({ species: r.species, level: ROAM_LEVEL, shiny, map: r.map, id: `roam:${r.species}`, roamer: true, arena: m.arena, weather: weatherOf(m.weather, r.map) }, (_e, _won, caught) => {
            if (caught) updateSlot(s => { const a = (s.meta.asdal ??= {}); a.flags = [...new Set([...(a.flags ?? []), `roam:${r.species}`])]; });
          });
        },
      });
    }
    // 발자국 추적: today's rare one hides at the end of its footprints.
    const trail = trailFor(today(), meta.asdal?.flags ?? [], k => asdal?.[k]?.grass);
    if (trail) {
      const m = asdal?.[trail.map];
      const lv = 15 + 5 * (meta.asdal?.badges?.length ?? 0);
      (region[trail.map] ??= []).push({
        id: `trail:${today()}`, kind: 'mon', x: trail.den.x, y: trail.den.y, species: trail.species, gfx: ICON(trail.species), habitat: 'grass',
        talk: () => ({ name: '', text: '발자국이 여기서 끊겼다. 풀숲 속에서 무언가 숨을 죽이고 있다…' }),
        onTouch: () => {
          const party = (meta.storage?.mons ?? []).slice(0, 6);
          if (!party.some(p => p.hp > 0)) { setNotice({ name: '', text: '싸울 수 있는 포켓몬이 없다…' }); return; }
          startWild({ species: trail.species, level: lv, shiny: Math.random() < shinyOdds(meta, trail.species) * 2, map: trail.map, id: `trail:${today()}`, arena: m?.arena, weather: weatherOf(m?.weather, trail.map) }, (_e, won, caught) => {
            if (won || caught) updateSlot(s => { const a = (s.meta.asdal ??= {}); a.flags = [...new Set([...(a.flags ?? []), `trail:${today()}`])]; });
          });
        },
      });
    }
    // 비밀기지: the decorations (yours, or those of the player you are visiting).
    const deco = visitBase?.items ?? meta.asdal?.base?.items ?? [];
    region['asdal/base'] = [...(region['asdal/base'] ?? []), ...deco.map((d, i) => ({
      id: `decor${i}`, kind: 'npc' as const, x: d.x, y: d.y, gfx: d.id,
      talk: () => ({ name: '', text: `${decor(d.id)?.name ?? '장식'}이다.${visitBase ? `\n\n${visitBase.name}의 기지에 놓여 있다.` : ''}` }),
    }))];
    return { ...base, ...region };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slot, notices, dayPhase, asdal, visitBase]);

  // 자전거 (N13) and the registered item (I1).
  const canBike = (k: string) => k === 'mauville' || (!!asdal?.[k]?.outdoor && !isSafari(k));
  const toggleBike = () => updateSlot(s => { const a = (s.meta.asdal ??= {}); a.riding = !a.riding; });
  const registrable = () => (['bike', 'rod', 'kit'] as const).filter(r => (meta.asdal?.flags ?? []).includes(r));
  const cycleRegistered = () => updateSlot(s => {
    const a = (s.meta.asdal ??= {}), list = registrable(), i = list.indexOf(a.registered ?? list[0]);
    a.registered = list[(i + 1) % list.length];
    toast(`${eul(REG_NAME[a.registered])} 등록했다.`);
  });
  const onItem = (k: string): 'fish' | void => {
    const reg = meta.asdal?.registered ?? registrable()[0];
    if (!reg || !(meta.asdal?.flags ?? []).includes(reg)) { toast('등록한 도구가 없다. X 메뉴에서 도구를 등록하자.'); return; }
    if (reg === 'rod') return 'fish';
    if (reg === 'kit') { if (k === UNDERGROUND || asdal?.[k]?.outdoor) underground(k !== UNDERGROUND); else toast('탐사 키트는 밖에서만 쓸 수 있다.'); return; }
    if (!canBike(k)) { toast('여기서는 자전거를 탈 수 없다.'); return; }
    toggleBike();
  };
  // 오늘 할 일 and the menu badges (설정 → 메뉴 알림 배지 turns them all off). Refreshed each minute (tonight's stars...).
  const settings = useApp(s => s.settings);
  const badgesOn = settings.badges !== false;
  const [minute, setMinute] = useState(0);
  useEffect(() => { const t = setInterval(() => setMinute(n => n + 1), 60_000); return () => clearInterval(t); }, []);
  const todo = useMemo(() => {
    const hard = activeRaids(Date.now(), meta).filter(r => r.stars >= 6);
    return dailyTodo(meta, asdal, { raids: hard.length ? { left: hard.filter(r => !raidCleared(meta, r)).length, total: hard.length } : undefined });
  }, [slot, asdal, minute]); // eslint-disable-line react-hooks/exhaustive-deps
  const dexReady = useMemo(() => { const d = dexRewards(meta); return [...d.regions.flatMap(r => r.steps), ...d.shiny.steps].filter(x => x.reached && !x.claimed).length; }, [slot]); // eslint-disable-line react-hooks/exhaustive-deps
  const asdalDexDue = useMemo(() => {
    if (!meta.asdal?.starter || !asdal) return 0;
    const n = caughtIn(asdalDex(asdal), meta), fl = meta.asdal.flags ?? [];
    return DEX_REWARDS.filter(r => n >= r.n && !fl.includes(`dexr:${r.n}`)).length;
  }, [slot, asdal]); // eslint-disable-line react-hooks/exhaustive-deps
  // Friend requests waiting for an answer (online only), looked up now and then.
  const [requests, setRequests] = useState(0);
  const onlineUser = useApp(s => (s.account && !s.account.offline ? s.account.username : null));
  useEffect(() => {
    if (!onlineUser) { setRequests(0); return; }
    const look = () => void api.friends().then(r => setRequests(r.friends.filter(f => f.status === 'received').length), () => undefined);
    look();
    const t = setInterval(look, 120_000);
    return () => clearInterval(t);
  }, [onlineUser]);
  const goal = settings.showGoal !== false ? nextGoal(meta) : null;
  const menus = useMemo(() => {
    const todoLeft = todo.filter(t => t.done === false).length, todoDone = todo.filter(t => t.done).length;
    const x: MenuItem[] = [
      { id: 'settings', icon: '⚙', label: '설정', run: () => go('settings') },
      { id: 'travel', icon: '🗺', label: '빠른 이동', note: '건물 안으로 바로', run: () => setTravelOpen(true) },
      ...(todo.length ? [{ id: 'todo', icon: '✅', label: '오늘 할 일', note: todoLeft ? `남은 일 ${todoLeft} · 한 일 ${todoDone}` : '오늘 할 일을 모두 마쳤다', badge: badgesOn ? todoBadge(todo) : undefined, run: () => setCorner('todo') }] : []),
      ...(touchPad() ? [{ id: 'pad', icon: '✥', label: '조작 버튼 위치 조정', run: () => editPad(true) }] : []),
      { id: 'dex', icon: '📕', label: '도감', note: dexReady ? `${meta.caught.length}종 · 받을 보상 ${dexReady}개` : `${meta.caught.length}종`, badge: badgesOn ? dexReady : undefined, run: () => go('dex') },
      { id: 'mons', icon: '◓', label: '포켓몬', note: `외부 박스 ${meta.storage?.mons.length ?? 0}마리`, run: () => go('storage') },
      { id: 'bag', icon: '🎒', label: '가방 · BP 상점', note: `BP ${meta.bp}`, run: () => go('bpshop') },
      { id: 'passive', icon: '✦', label: '패시브 해금', run: () => go('passives') },
      { id: 'augdex', icon: '◆', label: '증강 도감', run: () => go('augdex') },
      { id: 'card', icon: '🪪', label: slot.character.name, note: '트레이너 카드', run: () => go('card') },
      { id: 'avatar', icon: '👤', label: '아바타 · 모습', run: () => onAvatar() },
      { id: 'look', icon: '↔', label: `주인공: ${heroOf(meta) === 'f' ? '여자' : '남자'}`, run: () => updateSlot(s => { s.meta.townLook = heroOf(s.meta) === 'f' ? 'm' : 'f'; if (/^hero_[mf]$/.test(s.character.avatar)) s.character.avatar = `hero_${s.meta.townLook}`; }) },
      ...(meta.asdal?.flags?.includes('bike') && canBike(here) ? [{ id: 'bikeride', icon: '🚲', label: meta.asdal?.riding ? '자전거에서 내리기' : '자전거 타기', run: () => toggleBike() }] : []),
      ...(registrable().length > 1 ? [{ id: 'register', icon: '★', label: '도구 등록', note: `${REG_NAME[meta.asdal?.registered ?? registrable()[0]]} (${keyName(keyFor('item'))})`, run: () => cycleRegistered() }] : []),
      ...(meta.asdal?.flags?.includes('kit') && (here === UNDERGROUND || asdal?.[here]?.outdoor) ? [{ id: 'kit', icon: '⛏', label: '탐사 키트', note: here === UNDERGROUND ? '지상으로 돌아가기' : '지하대동굴로', run: () => underground(here !== UNDERGROUND) }] : []),
      ...(meta.asdal?.starter ? [{ id: 'abag', icon: '👜', label: '모험 가방', note: `${(meta.asdal.money ?? 0).toLocaleString()}원`, run: () => setCorner('bag') }, { id: 'amap', icon: '🧭', label: '아스달 지도', note: (meta.asdal.badges ?? []).includes('wind') ? '공중날기' : undefined, run: () => { setMapMarks(null); setCorner('map'); } }, { id: 'adex', icon: '📖', label: '아스달 도감', note: asdalDexDue ? '시더 박사에게 보상을 받을 수 있다' : undefined, badge: badgesOn ? asdalDexDue : undefined, run: () => setCorner('dex') }, { id: 'aparty', icon: '◓', label: '모험 파티', note: `${Math.min(6, meta.storage?.mons.length ?? 0)}마리`, run: () => setCorner('party') }, { id: 'radio', icon: '📻', label: '라디오', note: meta.asdal.radio ? CHANNELS.find(c => c.id === meta.asdal!.radio)?.name : undefined, run: () => setCorner('radio') }, ...(meta.asdal.bag?.bread ? [{ id: 'sandwich', icon: '🥪', label: '샌드위치', note: meal(meta) ? `${Math.ceil((meal(meta)!.until - Date.now()) / 60000)}분 남음` : undefined, run: () => { setMarket(false); setCorner('sandwich'); } }] : [])] : []),
      { id: 'talklog', icon: '💬', label: '대화 다시 보기', run: () => setCorner('log') },
      { id: 'stocks', icon: '📈', label: '포켓 증권', note: '주식 시세', run: () => setCorner('stocks') },
      { id: 'collection', icon: '✨', label: '컬렉션 · 업적', run: () => go('collection') },
      { id: 'history', icon: '📜', label: '등반 기록', run: () => go('history') },
      { id: 'records', icon: '🏅', label: '배틀 시설 기록', note: '상징 · 연승', run: () => go('records') },
      ...(admin ? [{ id: 'admin', icon: '🛠', label: '관리자', run: () => go('admin') }] : []),
    ];
    const y: MenuItem[] = [
      { id: 'friends', icon: '👥', label: '친구', note: [invites && `초대 ${invites}개`, requests && `친구 신청 ${requests}개`].filter(Boolean).join(' · ') || undefined, badge: badgesOn ? invites + requests : undefined, run: () => go('friends') },
      { id: 'multi', icon: '🔗', label: '협동 · 대전 방', run: () => go('multi') },
      { id: 'pvp', icon: '⚔', label: 'PvP 배틀', note: `${meta.pvp?.wins ?? 0}승 ${meta.pvp?.losses ?? 0}패`, run: () => go('pvp') },
      { id: 'trade', icon: '⇄', label: '포켓몬 교환', run: () => go('trade') },
      { id: 'raid', icon: '★', label: '테라 레이드', note: `★${raid.stars} ${koSpecies(raid.species)}`, run: () => go('raid') },
    ];
    const lit = (l: MenuItem[]) => badgesOn && l.some(i => (typeof i.badge === 'number' ? i.badge > 0 : !!i.badge));
    return { x, y, yBadge: lit(y), xBadge: lit(x) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slot, admin, invites, here, asdal, todo, badgesOn, dexReady, asdalDexDue, requests]);

  // Players in the same room show up in town. Talking to one offers card / friend / battle / trade;
  // battle and trade requests go through the shared room, so you don't need to be friends.
  const [visitors, setVisitors] = useState<Visitor[]>([]);
  const visitorsRef = useRef<Visitor[]>([]);
  visitorsRef.current = visitors;
  const [cardOf, setCardOf] = useState<string | null>(null);
  const [travelOpen, setTravelOpen] = useState(false);
  const [safariMon, setSafariMon] = useState<{ key: string; id: string; species: string; level: number; shiny: boolean } | null>(null);
  
  const account = useApp(s => s.account);
  const myName = slot.character.name;
  const ask = (v: Visitor, kind: Ask['kind']) => {
    const r = room;
    if (!r || !account) return;
    // Get a room code first and send the request over the town room, then move into the new room.
    void api.createRoom('versus').then(({ room: code }) => {
      r.send({ t: 'ask', to: v.id, kind, code, name: myName } satisfies Ask & { t: string; to: string });
      if (kind === 'pvp') enterPvp(code, account.username, myName, 'singles'); else enterTrade(code, account.username, myName);
      go(kind === 'pvp' ? 'pvp' : 'trade');
    }, () => toast('방을 만들 수 없어요.'));
  };
  const visitorChoices = (v: Visitor): Talk['choices'] => [
    { label: '트레이너 카드 보기', run: () => setCardOf(v.id) },
    { label: '비밀기지 구경', run: () => void api.profile(v.id).then(r => {
      const items = (JSON.parse(r.data) as { base?: { id: string; x: number; y: number }[] }).base;
      if (!items?.length) { toast(`${v.name}의 비밀기지는 아직 비어 있어요.`); return; }
      setVisitBase({ name: v.name, items });
      fastTravel('asdal/base', { x: 1, y: 6, dir: 'up' });
    }, () => toast('기지를 찾을 수 없어요. 상대가 트레이너 카드를 공개해야 해요.')), disabled: !account || account.offline },
    tgPartner()?.id === v.id
      ? { label: '함께 걷기 그만두기', run: () => { tgLeave(); toast(`${gwa(v.name)} 따로 걷기로 했다.`); } }
      : { label: '함께 걷기 신청', run: () => { tgInvite(v.id, myName); toast(`${v.name}에게 함께 걷자고 했다.`); }, disabled: !account || account.offline },
    { label: '대전 신청', run: () => ask(v, 'pvp'), disabled: !account || account.offline },
    { label: '교환 신청', run: () => ask(v, 'trade'), disabled: !account || account.offline },
    { label: '친구 신청', run: () => void api.addFriend(v.id).then(() => toast(`${v.name}에게 친구 신청을 보냈어요.`), e => toast((e as Error).message)), disabled: !account || account.offline },
  ];
  const onAsk = (_from: string, a: Ask) => {
    const what = a.kind === 'pvp' ? '대전' : '교환';
    setNotice({ name: a.name, text: `${a.name}에게서 ${what} 신청이 왔다!\n\n받을까?`, choices: [
      { label: '받는다', run: () => { if (!account) return; if (a.kind === 'pvp') enterPvp(a.code, account.username, myName); else enterTrade(a.code, account.username, myName); go(a.kind === 'pvp' ? 'pvp' : 'trade'); } },
      { label: '거절한다', run: () => undefined },
    ] });
  };
  const me = useRef<TownPos | null>(null);
  const eggSteps = useRef(0);
  // Your room if you are in one; otherwise, online, everyone in town on this build of the game.
  const room = getRoom() ?? (account && !account.offline ? getPresence(account.username) : null);
  useEffect(() => {
    if (!room) return;
    const seen = new Map<string, Visitor & { at: number }>();
    const off = room.on(m => {
      const d = m.data as { t?: string } & Partial<Visitor>;
      if (d.t === 'ask' && (m.data as { to?: string }).to === room.me) { onAsk(m.from, m.data as unknown as Ask); return; }
      if (d.t === 'digging' && d.map === me.current?.map) { toast(`${iga(d.name ?? m.from)} 근처에서 벽을 파고 있다! 함께 파면 더 잘 파진다.`); return; }
      if (d.t !== 'town' || m.from === room.me) return;
      const fresh = !seen.has(m.from);
      seen.set(m.from, { id: m.from, name: d.name ?? m.from, map: d.map!, x: d.x!, y: d.y!, dir: d.dir!, look: d.look!, at: Date.now() });
      setVisitors([...seen.values()]);
      if (fresh && me.current) room.send({ t: 'town', ...me.current, look, name: slot.character.name });
    });
    const sweep = setInterval(() => {
      for (const [k, v] of seen) if (Date.now() - v.at > 20000) seen.delete(k);
      setVisitors([...seen.values()]);
      if (me.current) room.send({ t: 'town', ...me.current, look, name: slot.character.name });
    }, 8000);
    return () => { off(); clearInterval(sweep); };
  }, [room, look, slot.character.name]);

  // 함께 걷기: invitations, and the partner's trainer battles we are called into.
  const hereRef = useRef(here); hereRef.current = here;
  const metaRef = useRef(meta); metaRef.current = meta;
  useEffect(() => bindTogether(room, {
    invited: (from, name) => setNotice({ name, text: `${iga(name)} 함께 걷자고 한다.\n\n같은 맵에서 트레이너를 만나면 둘이 한 팀이 되어 더블 배틀을 한다. (진행은 각자 저장된다)`, choices: [
      { label: '함께 걷는다', run: () => { tgAccept(from, name, myName); toast(`${gwa(name)} 함께 걷게 되었다!`); } },
      { label: '거절한다', run: () => undefined },
    ] }),
    // Called in only when I am in town on the partner's map with someone fit to fight.
    called: ({ from }) => (hereRef.current.startsWith('asdal/') && visitorsRef.current.some(v => v.id === from && v.map === hereRef.current) ? tgTeam(metaRef.current, room!.me) : null),
    started: () => go('together'),
  }), [room]); // eslint-disable-line react-hooks/exhaustive-deps
  const partnerNow = useTogether(st => st.partner);

  // Remember where we were (saved now and then, and when leaving the town).
  const saveAt = useRef(0);
  const steps = useRef(0);
  const savePos = () => { const p = me.current; if (p) updateSlot(s => { s.meta.townPos = p; }); };
  useEffect(() => () => savePos(), []); // eslint-disable-line react-hooks/exhaustive-deps
  // 얼음의 왕의 동굴: once its inscription is read, keeping still for a minute opens the inner chamber.
  const stillSince = useRef(Date.now());
  useEffect(() => {
    if (here !== 'asdal/icecave') return;
    stillSince.current = Date.now();   // the minute counts from reading the inscription (a flag change)
    const t = setInterval(() => {
      const f = meta.asdal?.flags ?? [];
      if (!f.includes('ic_read') || f.includes('ic_open') || Date.now() - stillSince.current < 60_000) return;
      setFlag('ic_open');
      sfx('level');
      setNotice({ name: '', text: '…고요하다. 숨소리마저 얼어붙은 것 같다.\n\n…쩌저적. 동굴 안쪽에서 얼음벽이 갈라지는 소리가 울렸다!' });
    }, 1000);
    return () => clearInterval(t);
  }, [here, meta.asdal?.flags]);
  const endSafari = (why: string) => {
    updateSlot(s => { if (s.meta.asdal) delete s.meta.asdal.safari; });
    setNotice({ name: '', text: why });
    fastTravel('asdal/sf_gate', { x: 12, y: 5, dir: 'up' });
  };
  const onMove = (p: TownPos) => {
    const mapChanged = me.current?.map !== p.map;
    if (mapChanged || me.current?.x !== p.x || me.current?.y !== p.y) stillSince.current = Date.now();
    // 사파리존: you get in by paying at the gate; inside, every step counts down; out of steps, you are walked back.
    const sf = meta.asdal?.safari;
    if (isSafari(p.map) && !sf) { setNotice({ name: '사파리존 안내원', text: '잠깐만요! 사파리존에 들어가려면 입구에서 접수를 해 주세요.' }); fastTravel('asdal/sf_gate', { x: 12, y: 5, dir: 'up' }); return; }
    if (sf && !isSafari(p.map)) { updateSlot(s => { if (s.meta.asdal) delete s.meta.asdal.safari; }); toast('사파리 게임을 마쳤다. 또 오세요!'); }
    else if (sf && !mapChanged && (me.current?.x !== p.x || me.current?.y !== p.y)) {
      if (sf.steps <= 1) { endSafari('삐삐삐! 안내 방송입니다. 사파리 게임 시간이 끝났습니다. 입구로 돌아와 주세요.'); return; }
      updateSlot(s => { const a = s.meta.asdal?.safari; if (a) a.steps -= 1; });
    }
    if (mapChanged && p.map !== 'asdal/base' && visitBase) setVisitBase(null);
    // Steps for the 키우미집 and the eggs you carry, saved every 16 steps.
    if (!mapChanged && (me.current?.x !== p.x || me.current?.y !== p.y) && (meta.asdal?.daycare?.mons.length || meta.asdal?.eggs?.length) && ++eggSteps.current >= 16) {
      const n = eggSteps.current;
      eggSteps.current = 0;
      let res: ReturnType<typeof dayCareWalk> = { hatched: [], newEgg: false };
      updateSlot(s => { res = dayCareWalk(s.meta, n); });
      for (const m of res.hatched) { sfx('level'); setNotice({ name: '', text: `…어라?\n\n알에서 ${iga(koSpecies(m.species))} 태어났다!\n\n(외부 박스로 보냈다.)` }); }
      if (res.newEgg) toast('키우미집에서 무슨 일이 있었던 것 같다…');
    }
    if (mapChanged) setHere(p.map);
    // Places you have been show on the 아스달 지도; the towns among them are 공중날기 destinations.
    if (mapChanged && asdal?.[p.map]?.outdoor && !(meta.asdal?.flags ?? []).includes(`visit:${p.map}`)) setFlag(`visit:${p.map}`);
    // Walking the plaza with your follower: every 150 steps it grows a little fonder of you (up to +5 a day).
    if (!mapChanged && p.map === 'mauville' && leadMon && (me.current?.x !== p.x || me.current?.y !== p.y) && ++steps.current >= 150) {
      steps.current = 0;
      const day = new Date().toDateString();
      const done = meta.walk?.day === day ? meta.walk.gained : 0;
      if (done < 5) {
        updateSlot(s => {
          s.meta.walk = { day, gained: done + 1 };
          const m = s.run?.party.find(x => x.uid === leadMon.uid) ?? s.meta.storage?.mons.find(x => x.uid === leadMon.uid);
          if (m) m.friendship = Math.min(255, (m.friendship ?? 70) + 1);
        });
        toast(`${iga(petName)} 산책을 즐거워하는 것 같다!`);
      }
    }
    me.current = p;
    room?.send({ t: 'town', ...p, look, name: slot.character.name });
    if (mapChanged || Date.now() - saveAt.current > 15000) { saveAt.current = Date.now(); savePos(); }
  };
  const [start] = useState(() => meta.townPos ?? NEW_START);
  // A new adventure: wake up in your room in 여명마을 after the dream of the tower.
  useEffect(() => {
    if (meta.asdal?.woke) return;
    updateSlot(s => { s.meta.asdal = { ...s.meta.asdal, woke: true }; });
    if (!meta.townPos) setNotice({ name: '', text: '…하늘 끝까지 닿은 거대한 탑.\n꼭대기에서 누군가 이쪽을 부르고 있다…\n\n…꿈이었다. 아래층에서 엄마가 부르는 소리가 들린다.' });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Fishing (낡은낚싯대 from 수철 on 3번 도로): a bite about two times in three, then a wild battle.
  // The PC in a Pokémon Center: your box (the first six are the adventure party) and the bag.
  const pcAt = (): Talk => ({ name: '', text: `${slot.character.name}의 PC를 켰다.\n\n무엇을 할까?`, choices: [
    { label: '포켓몬 박스', run: () => go('storage') },
    { label: '가방 · BP 상점', run: () => go('bpshop') },
    ...(meta.asdal?.starter ? [{ label: '모험 가방', run: () => setCorner('bag') }] : []),
    { label: 'PC를 끈다', run: () => undefined },
  ] });
  const fishAt = (key: string): Talk => {
    const good = (meta.asdal?.flags ?? []).includes('goodrod');
    const rows = asdal?.[key]?.fish?.filter(w => !w.rod || good);
    if (!rows?.length) return { name: '', text: '물이 맑다. 포켓몬은 보이지 않는다.' };
    if (!good && !(meta.asdal?.flags ?? []).includes('rod')) return { name: '', text: '물속에 포켓몬의 그림자가 어른거린다.\n\n낚싯대가 있으면 낚을 수 있을 것 같다.' };
    const party = (meta.storage?.mons ?? []).slice(0, 6);
    if (!party.some(p => p.hp > 0)) return { name: '', text: '싸울 수 있는 포켓몬이 없다…\n\n집이나 포켓몬센터에서 쉬게 해 주자.' };
    const rod = good ? '좋은낚싯대' : '낡은낚싯대';
    if (Math.random() > (good ? 0.9 : 0.65)) return { name: '', text: `${rod}를 드리웠다…\n\n…아무것도 걸리지 않았다.` };
    const total = rows.reduce((n, w) => n + w.weight, 0);
    let x = Math.random() * total, row = rows[0];
    for (const w of rows) { x -= w.weight; if (x < 0) { row = w; break; } }
    const level = row.min + Math.floor(Math.random() * (row.max - row.min + 1));
    return { name: '', text: `${rod}를 드리웠다…\n\n앗! 입질이 왔다!`, choices: [
      { label: '끌어올린다', run: () => startWild({ species: row.species, level, shiny: Math.random() < shinyOdds(meta, row.species), map: key, id: `fish${Date.now()}`, arena: asdal?.[key]?.surfwild ? 'sea' : 'lake', weather: weatherOf(asdal?.[key]?.weather, key) }, (_e, _won, caught) => {
        // 최대어 기록: measure what was landed.
        if (!caught) return;
        const size = measure(row.species);
        let best = false;
        updateSlot(s => { best = addRecord(s.meta, row.species, size); });
        toast(`${koSpecies(row.species)}: 몸길이 ${size.cm}cm, 무게 ${size.kg}kg${best ? ' — 최대어 기록!' : ''}`);
      }) },
      { label: '놓아준다', run: () => undefined },
    ] };
  };

  return (
    <div className="col" style={{ gap: 6 }}>
      <Town world={world} player={look} follower={follower} visitors={partnerNow ? visitors.map(v => (v.id === partnerNow.id ? { ...v, name: `${v.name} · 동행` } : v)) : visitors} onMove={onMove} menus={menus} start={start} visitorChoices={visitorChoices} notice={notice} light={k => lightIn(asdal, k, meta)} weather={k => (asdal?.[k]?.outdoor ? weatherOf(asdal[k].weather, k) : null)} fish={fishAt} pc={pcAt} place={k => placeOf(asdal, k)} bike={k => !!meta.asdal?.riding && canBike(k)} onItem={onItem} prints={k => { const t = trailFor(today(), meta.asdal?.flags ?? [], m => asdal?.[m]?.grass); return t && t.map === k ? t.prints : []; }}
        hud={goal && <button type="button" className="town-goal" title={goal.hint ?? goal.text} onClick={() => { if (meta.asdal?.starter && goal.map && asdal?.[goal.map]) { setMapMarks({ keys: [goal.map], label: goal.text }); setCorner('map'); } else if (goal.hint) toast(goal.hint); }}><b>다음 목표</b><span>{goal.text}</span></button>} canSurf={(meta.asdal?.flags ?? []).includes('surf') && (meta.asdal?.badges ?? []).includes('water')} />
      {corner === 'slots' && <SlotMachine onClose={() => setCorner(null)} />}
      {corner === 'stocks' && <StockBoard onClose={() => setCorner(null)} />}
      {corner === 'quiz' && <Quiz onClose={() => setCorner(null)} />}
      {corner === 'shop' && <AsdalShop onClose={() => setCorner(null)} />}
      {corner === 'bag' && <AsdalBag onClose={() => setCorner(null)} />}
      {corner === 'party' && <AsdalParty onClose={() => setCorner(null)} />}
      {corner === 'museum' && <Museum onClose={() => setCorner(null)} />}
      {corner === 'race' && <Race id={raceId} onClose={() => setCorner(null)} onDone={(p, t) => { setCorner(null); raceDone.current?.(p, t); }} />}
      {corner === 'radio' && asdal && <Radio index={asdal} onClose={() => setCorner(null)} />}
      {corner === 'ranch' && <Ranch onClose={() => setCorner(null)} />}
      {corner === 'sandwich' && <Sandwich market={market} onClose={() => setCorner(null)} />}
      {corner === 'trade' && <Trade town={tradeAt.town} caravan={tradeAt.caravan} onClose={() => setCorner(null)} />}
      {corner === 'stars' && <Stars onClose={() => setCorner(null)} onDone={() => { setCorner(null); starsDone.current?.(); }} />}
      {corner === 'log' && (
        <Modal title="대화 다시 보기" onClose={() => setCorner(null)}>
          <div className="talk-log">
            {dialogueLog().length ? [...dialogueLog()].reverse().map((l, i) => (
              <div key={i} className="talk-log-item">
                <div className="spread"><b>{l.name || '　'}</b><span className="muted" style={{ fontSize: 11 }}>{new Date(l.at).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}</span></div>
                <p>{l.text.replace(/\n\n+/g, '\n')}</p>
              </div>
            )) : <p className="muted">아직 나눈 대화가 없다.</p>}
          </div>
        </Modal>
      )}
      {corner === 'todo' && (
        <Modal title="오늘 할 일" onClose={() => setCorner(null)}>
          <div className="todo-list" data-numkeys>
            {todo.map(t => {
              const go2 = t.map && meta.asdal?.starter && asdal?.[t.map] ? () => { setMapMarks({ keys: [t.map!], label: t.label }); setCorner('map'); } : undefined;
              return (
                <button key={t.id} type="button" className={'todo-row' + (t.done ? ' done' : t.done === false ? ' open' : ' news')} disabled={!go2} onClick={go2}>
                  <span className="todo-tick" aria-label={t.done ? '함' : t.done === false ? '안 함' : '소식'}>{t.done ? '✓' : t.done === false ? '' : '•'}</span>
                  <span className="todo-ico">{t.icon}</span>
                  <span className="todo-lab"><span>{t.label}</span>{t.note && <small>{t.note}</small>}</span>
                  {go2 && <span className="todo-go">지도 ›</span>}
                </button>
              );
            })}
          </div>
          <p className="muted" style={{ fontSize: 11, marginTop: 8 }}>하루가 지나면 새로 바뀐다. 줄을 누르면 아스달 지도에서 그곳을 보여 준다.</p>
        </Modal>
      )}
      {corner === 'dex' && <AsdalDex index={asdal} onClose={() => setCorner(null)} onMap={(keys, label) => { setMapMarks({ keys, label }); setCorner('map'); }} />}
      {safariMon && <Safari species={safariMon.species} level={safariMon.level} shiny={safariMon.shiny} onEnd={() => {
        const c = wildCache[safariMon.key];
        if (c) c.mons = c.mons.filter(x => x.id !== safariMon.id);
        setSafariMon(null);
        if ((meta.asdal?.safari?.balls ?? 0) <= 0) endSafari('삐삐삐! 안내 방송입니다. 사파리볼을 모두 쓰셨습니다. 입구로 돌아와 주세요.');
      }} />}
      {corner === 'map' && <AsdalMap index={asdal} here={here} pos={me.current} marks={mapMarks} players={visitors.map(v => ({ name: v.name, map: v.map }))} onClose={() => { setCorner(null); setMapMarks(null); }} onFly={map => { setCorner(null); fastTravel(map); }} />}
      {corner === 'forge' && <Forge onClose={() => setCorner(null)} />}
      {corner === 'daycare' && <DayCare onClose={() => setCorner(null)} />}
      {corner === 'blender' && <Blender onClose={() => setCorner(null)} />}
      {corner === 'contest' && <Contest onClose={() => setCorner(null)} />}
      {corner === 'trader' && <Trader onClose={() => setCorner(null)} />}
      {corner === 'base' && <BaseEditor onClose={() => setCorner(null)} onSaved={() => { if (account && !account.offline) void api.putProfile(JSON.stringify(buildCard(slot))).catch(() => undefined); }} />}
      {digSpot && <Dig spot={digSpot.spot} first={digSpot.first} helpers={digSpot.helpers} onClose={() => setDigSpot(null)} />}
      {healing && <CenterHeal balls={(run?.party ?? meta.storage?.mons ?? []).slice(0, 6).map(m => m.ball ?? 'pokeball')} onDone={() => {
        setHealing(false);
        // The external box rests here; a climb's party only heals inside the tower.
        updateSlot(s => { for (const m of s.meta.storage?.mons ?? []) healMon(m); });
        toast('기다리셨습니다! 맡기신 포켓몬은 모두 건강해졌어요. 또 오세요!');
      }} />}
      {cardOf && <FriendCard username={cardOf} onClose={() => setCardOf(null)} />}
      {travelOpen && (
        <Modal title="빠른 이동" onClose={() => setTravelOpen(false)}>
          <div className="col" data-numkeys style={{ gap: 6 }}>
            {TRAVEL.map(([map, label, note]) => (
              <button key={map} className="btn" style={{ display: 'flex', justifyContent: 'space-between' }} onClick={() => { setTravelOpen(false); fastTravel(map); }}>
                <span>{label}</span><span className="muted" style={{ fontSize: 12 }}>{note}</span>
              </button>
            ))}
          </div>
        </Modal>
      )}
      {meta.asdal?.safari && isSafari(here) && <span style={{ fontSize: 13 }}>사파리볼 <b>{meta.asdal.safari.balls}</b>개 · 남은 걸음 <b>{meta.asdal.safari.steps}</b></span>}
      {room && <span className="muted" style={{ fontSize: 11 }}>{getRoom() ? `방 ${room.code}에 있는 사람들이 마을에 보여요.` : '지금 접속한 사람들이 마을과 아스달에 보여요.'}</span>}
    </div>
  );
}
