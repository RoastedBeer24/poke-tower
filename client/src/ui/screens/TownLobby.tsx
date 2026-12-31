// The tower town (타워 광장): people and what they say, the X menu (your things) and the Y menu (online play).
// Places that are features in themselves keep their person: the tower reception starts a climb, the facility desks
// open the battle facilities, the smithy and the 지하 발굴장 (the mine: walk down the road south of the smithy) are the TP minigames.
import { LIFT_AT } from '../../game/shaft';
import { GuideChip, GuideWindow, guideGreets } from '../components/GuideWindow';
import { Updates } from '../components/Updates';
import { UPDATES } from '../../data/updates';
import { guideOver, guideReady } from '../../game/guide';
import { STALLS, hasTool, tentCells, vendorAt } from '../../game/bazaar';
import { setTownBusy } from '../pwa';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import type { SaveSlot } from '../../game/types';
import { go, useApp, toast, currentSlot, getState } from '../store';
import { updateSlot } from '../save';
import { DEN_AT, denGround, denShiny, densNow } from '../../game/raid/dens';
import { claimOf } from '../../game/raid/reward';
import { shinyCharm } from '../../game/charm';
import { startLegend, openRaid, setSetupAug, checkAchievementsNow, openFacility, takeAlphaCatch, alphaFriends } from '../handoff';
import { CARD_GAMES, GAMES, inPick, MACHINE_GAMES, PUZZLE_GAMES, QUIZ_GAMES, type GameId } from '../../game/games/common';
import { tackleOf, RODS, type Pool } from '../../game/games/fishing';
import { syncHistory } from '../social';
import { settleLeftover } from '../components/games/frame';
import { townNews } from '../../game/news';
import CRATER from '../../data/crater.json';
import { useCloseKey } from '../useCloseKey';
import { NEWMAUVILLE, BEAM_KO, BUTTONS, PLANT_START, buttonAt, litBeams, type Beam } from '../../game/newMauville';
import { SEAFLOOR, TRENCH, SUNKSHIP, TRENCH_LIGHT, isUnderwater } from '../../game/seaLife';
import { petTalk, petIdle, petWater, EMO, type PetAt } from '../../game/followerTalk';
import { findReady, takeFind, findText, type Find } from '../../game/followerFind';
import { mini } from '../miniFx';
import { skyTint, isNight, isFullMoon, moonIcon } from '../../game/daylight';
import { rideTaxi } from '../../game/taxi';
import { nodeOf, placeOfMap } from '../../game/worldMap';
import type { RotomApp } from '../components/SmartRotom';
import type { TodayGo } from '../../game/today';
import { Inbox } from '../components/Inbox';
import { FriendFeed } from '../components/FriendFeed';
import { unreadCount } from '../../game/inbox';
import { RANKED_OPEN } from '../../game/rank';
import { Town, townFx, townFxReady, useDayPhase, fastTravel, touchPad, editPad, type Spot, type Talk, type Visitor, type TownPos, type MenuItem, type Follower } from './Town';
import { species, koSpecies } from '../../game/dex';
import { getRoom, getPresence } from '../../net/room';
import { api, ApiError } from '../../net/api';
import { enterPvp } from '../multi/pvp';
import { enterTrade } from '../multi/trade';
import { Modal, Opening } from '../components/bits';
import { music, sfx, playCry } from '../audio';
import { symbolCount } from '../../game/cardThemes';
import type { FacilityId } from '../../game/facility/facility';
import { followerSprite, loadFollowers } from '../follow';
import { dexRewards } from '../../game/dexRewards';
import { heroOf } from '../avatars';
import { iga, eul, ro } from '../../game/battle/josa';
import { forgeOf, type Ore } from '../../game/forge';
import { pointsIn, unspentTotal, levelUpText } from '../../game/skills';
import { clearObstacle, OBSTACLE_NAME, type Obstacle } from '../../game/obstacles';
import { BIKES, riding, toggleBike } from '../../game/bike';
import { sellTreasures, treasureWorth as digWorth } from '../../game/dig';
import { isOpen, isRare, markTaken, readyAt, waitText, riftAt, nextRift, riftVeinOpen, RIFT_SPOTS, RIFT_ORES, type SharedSpot } from '../../game/mine';
import { tpText, today, settleCarry, payTp } from '../../game/tp';
import { useFarm } from '../farm/useFarm';
import type { Page as FarmPage } from '../farm/kit';
import { inSpot, spotAt, spotsAt } from '../../game/spots';
import { SPA_KEEPER, SPA_RIM, MOOD_KO, bathers, moodOf } from '../../game/spa';
import { petName as monName } from '../../game/mon';
import { useTownLife, type CatchTarget } from './useTownLife';
import { pendingForms, pickCatchForm } from '../../game/catch';
import { enterAlphaRoom, isCatchTarget } from '../multi/alphaMulti';
import { createVolleyRoom, enterVolleyRoom } from '../multi/volley';
import { createLeagueRoom, enterLeagueRoom } from '../multi/pleague';
import { partnerOf } from '../../game/games/pleague';
import { createCardRoom } from '../multi/cards';
import { createRaceRoom } from '../multi/raceRoom';
import { golfRoom } from '../multi/golf';
import { hideRoom } from '../multi/hide';
import { joinRoomOf } from '../multi/join';
import { hearCall, zoneOfCall } from '../raidCalls';
import { syncRaids } from '../raidSync';
import { noteCleared } from '../../game/raid/cleared';
import { RESIDENTS, placeWeather, lootText } from '../../game/townLife';
import { mealNow, mealLeftText, POWER } from '../../game/sandwich';
import { FARM, GREEN, HOME_MAPS, homeMusic, onHomeMap, sameHome, allGoods, homeOf, takeGood, weatherAt, type GoodId } from '../../game/home';

// The corners' windows (minigames, phone, scout...) are loaded the first time one opens, not with the town.
const lazyOf = <P,>(load: () => Promise<Record<string, unknown>>, key: string) => lazy(() => load().then(m => ({ default: m[key] as ComponentType<P> })));
type Close = { onClose: () => void };
const SlotMachine = lazyOf<Close>(() => import('../components/Corner'), 'SlotMachine');
const PrizeCounter = lazyOf<Close>(() => import('../components/games/PrizeCounter'), 'PrizeCounter');
const PoffinWindow = lazyOf<Close>(() => import('../components/Poffin'), 'PoffinWindow');
const StockBoard = lazyOf<Close>(() => import('../components/Corner'), 'StockBoard');
const Quiz = lazyOf<Close>(() => import('../components/Quiz'), 'Quiz');
const Scout = lazyOf<Close>(() => import('../components/Scout'), 'Scout');
const FriendCard = lazyOf<Close & { username: string }>(() => import('./Card'), 'FriendCard');
const GiftsWindow = lazyOf<Close>(() => import('../components/Gifts'), 'GiftsWindow');
const RefreshWindow = lazyOf<Close & { uid?: string }>(() => import('../components/Refresh'), 'RefreshWindow');
const TpBook = lazyOf<Close>(() => import('../components/TpBook'), 'TpBook');
const QuickSearch = lazyOf<Close & import('../components/QuickSearch').SearchDeps>(() => import('../components/QuickSearch'), 'QuickSearch');
const SmartRotom = lazyOf<Parameters<typeof import('../components/SmartRotom').SmartRotom>[0]>(() => import('../components/SmartRotom'), 'SmartRotom');
const VoltorbFlip = lazyOf<Close>(() => import('../components/games/Arcade'), 'VoltorbFlip');
const MemoryGame = lazyOf<Close>(() => import('../components/games/Arcade'), 'MemoryGame');
const RaceGame = lazyOf<Close>(() => import('../components/games/Race'), 'RaceGame');
const HighLow = lazyOf<Close>(() => import('../components/games/Arcade'), 'HighLow');
const Blackjack = lazyOf<Close>(() => import('../components/games/Cards'), 'Blackjack');
const Holdem = lazyOf<Close>(() => import('../components/games/Cards'), 'Holdem');
const Mahjong = lazyOf<Close>(() => import('../components/games/Mahjong'), 'Mahjong');
const GamePick = lazyOf<Close & { wide?: boolean; title: string; text: string; ids: readonly GameId[]; friends?: Partial<Record<GameId, () => void>>; onPick: (id: GameId) => void }>(() => import('../components/games/GamePick'), 'GamePick');
const Forge = lazyOf<Close & { place?: 'town' | 'home' }>(() => import('../components/Forge'), 'Forge');
const FishingGame = lazyOf<Close & { pool: Pool }>(() => import('../components/games/Fishing'), 'FishingGame');
const FishShop = lazyOf<Close>(() => import('../components/FishShop'), 'FishShop');
const BikeShop = lazyOf<Close>(() => import('../components/BikeShop'), 'BikeShop');
const Bazaar = lazyOf<{ stall: string; onClose: () => void }>(() => import('../components/Bazaar'), 'Bazaar');
const UnifiedDex = lazyOf<Close & { start?: 'place' | 'sight' | 'fish' | 'ship' }>(() => import('../components/UnifiedDex'), 'UnifiedDex');
const SkillWindow = lazyOf<Close>(() => import('../components/SkillWindow'), 'SkillWindow');
const PicrossGame = lazyOf<Close>(() => import('../components/games/Picross'), 'PicrossGame');
const PokepediaGame = lazyOf<Close>(() => import('../components/games/Pokepedia'), 'PokepediaGame');
const TypeSpeedGame = lazyOf<Close>(() => import('../components/games/TypeSpeed'), 'TypeSpeedGame');
const WordDictGame = lazyOf<Close>(() => import('../components/games/WordDict'), 'WordDictGame');
const ShisenGame = lazyOf<Close>(() => import('../components/games/Shisen'), 'ShisenGame');
const PokedokuGame = lazyOf<Close>(() => import('../components/games/Pokedoku'), 'PokedokuGame');
const PokepipsGame = lazyOf<Close>(() => import('../components/games/Pokepips'), 'PokepipsGame');
const SpaWindow = lazyOf<Close>(() => import('../components/Spa'), 'SpaWindow');
const SandwichWindow = lazyOf<Close>(() => import('../components/Sandwich'), 'SandwichWindow');
const ShuffleGame = lazyOf<Close>(() => import('../components/games/Shuffle'), 'ShuffleGame');
const SketchGame = lazyOf<Close>(() => import('../components/games/Sketch'), 'SketchGame');
const HideGame = lazyOf<Close & { onFriends?: () => void }>(() => import('../components/games/Hide'), 'HideGame');
const ShaftStart = lazyOf<Close & { onFriends?: () => void }>(() => import('../components/shaft/ShaftStart'), 'ShaftStart');
const TcgGame = lazyOf<Close & { onFriends?: () => void }>(() => import('../components/games/Tcg'), 'TcgGame');
const RhythmGame = lazyOf<Close & { onFriends?: () => void }>(() => import('../components/games/Rhythm'), 'RhythmGame');
const GolfGame = lazyOf<Close & { onFriends?: () => void }>(() => import('../components/games/Golf'), 'GolfGame');
const PuzzleLeagueGame = lazyOf<Close>(() => import('../components/games/PuzzleLeague'), 'PuzzleLeagueGame');
const DefenseGame = lazyOf<Close>(() => import('../components/games/Defense'), 'DefenseGame');
const AutoBattleGame = lazyOf<Close & { onFriends?: () => void }>(() => import('../components/games/AutoBattle'), 'AutoBattleGame');
const VolleyGame = lazyOf<Close>(() => import('../components/games/Volley'), 'VolleyGame');
const AthlonGame = lazyOf<Close>(() => import('../components/games/Athlon'), 'AthlonGame');
const BallRoulette = lazyOf<Close>(() => import('../components/games/Casino'), 'BallRoulette');
const DittoDice = lazyOf<Close>(() => import('../components/games/Casino'), 'DittoDice');
const GiratinaCrash = lazyOf<Close>(() => import('../components/games/Casino'), 'GiratinaCrash');
const TotoGame = lazyOf<Close>(() => import('../components/games/Toto'), 'TotoGame');
// 포켓몬 카페: opened from 마이 하우스's kitchen; the basket's crops come along as the pantry (ui/farm/useFarm.tsx)
const CafeGame = lazyOf<Close & { pantry?: () => Record<string, number>; onPantryUsed?: (used: Partial<Record<string, number>>) => void }>(() => import('../components/games/Cafe'), 'CafeGame');
const CatchGame = lazyOf<Close & CatchTarget>(() => import('../components/CatchGame'), 'CatchGame');
const RaidCatch = lazy(() => import('../components/raid/End').then(m => ({ default: m.RaidCatch })));
const ObstacleGame = lazyOf<Close & { o: Obstacle; onDone: () => void }>(() => import('../components/ObstacleGame'), 'ObstacleGame');
const Dig = lazyOf<Close & { spot: string; first: boolean; rare: boolean; helpers: string[]; onEnd: () => void }>(() => import('../components/Dig'), 'Dig');
const Vein = lazyOf<Close & { kinds: Ore[]; rare: boolean; onEnd: () => void }>(() => import('../components/Vein'), 'Vein');

// Gen 7 party icons go up to #809 (PokeAPI dropped its gen 8 icon folder); newer Pokemon use their normal front sprite. Party icons have no shiny
// colours, so a shiny without a walking sprite uses its shiny front sprite (shinies look shiny everywhere).
const ICON = (sp: string, shiny?: boolean) => {
  const n = species(sp).num;
  const PK = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/';
  return shiny ? `${PK}shiny/${n}.png` : n <= 809 ? `${PK}versions/generation-vii/icons/${n}.png` : `${PK}${n}.png`;
};

// Dialogue busts: only where the bust is the same person as the overworld sprite (a real PMEX bust, 'npc:<name>', or the
// same trainer class's battle sprite). Anyone else shows their own overworld sprite, enlarged.
const PORTRAIT: Record<string, string> = {
  lass: 'npc:lass', hiker: 'npc:hiker', youngster: 'npc:youngster', scientist_1: 'npc:scientist', beauty: 'npc:beauty', black_belt: 'npc:black_belt',
  camper: 'npc:camper', wattson: 'wattson', steven: 'steven', bug_catcher: 'bug_catcher', fisherman: 'fisherman',
  sailor: 'sailor', artist: 'artist', pokefan_m: 'pokefan_m', pokefan_f: 'pokefan_f',
  rich_boy: 'rich_kid_m', school_kid_m: 'school_kid_m', gentleman: 'rich_m', scientist_2: 'scientist_m',
};

/** Region-built maps of the town (tools/region/maps): the smithy and the dig. */
const SMITHY = 'asdal/smithy', UNDERGROUND = 'asdal/underground', BEACH = 'asdal/beach', FISHHOUSE = 'asdal/fishhouse';
const FOREST = 'asdal/forest', DESERT = 'asdal/desert', VOLCANO = 'asdal/volcano';
const SWAMP = 'asdal/swamp', RUINS = 'asdal/ruins', SKYPILLAR = 'asdal/skypillar', SNOWFIELD = 'asdal/snowfield', ICECAVE = 'asdal/icecave';
const ISLAND = 'asdal/island', MOONWOOD = 'asdal/moonwood', FLOWERHILL = 'asdal/flowerhill';
const CRATER_TOP = 'asdal/crater_top', CRATER_MID = 'asdal/crater_mid', CRATER_LOW = 'asdal/crater_low';
/** 라프라스 연락선 (beach ↔ 외딴 섬): the ferryman on each shore with his Lapras on the water below; the way out costs TP,
 *  the way back is free. Cells: the beach's jetty tip / the island's south shore (tools/region/maps/island.py FERRY). */
export const FERRY_TP = 300;
const ferryAt = (map: string) => { const [x, y] = spotAt(map, 'ferryBack'); return { man: spotAt(map, 'ferry'), lapras: spotAt(map, 'lapras'), back: { x, y, dir: 'up' as const } }; };
const FERRY = { [BEACH]: ferryAt(BEACH), [ISLAND]: ferryAt(ISLAND) };
/** 달빛 숲's way in (초록 숲길's north-east path): a fallen log lies across it by day (forest.py 'm' cells, row 1). */
const MOON_LOG = spotsAt(FOREST, 'moonLog');
/** Outdoor maps whose weather comes from game/townLife.ts placeWeather (the rest: the farm's own, or none). */
const OUTDOOR_WX = new Set(['mauville', 'asdal/beach', FOREST, DESERT, VOLCANO, SWAMP, SKYPILLAR, SNOWFIELD, ISLAND, MOONWOOD, FLOWERHILL, CRATER_TOP]);
/** Which water of the beach a cell is (tools/region/maps/beach.py: SEA_FROM, LAKE). */
const beachPool = (x: number, y: number): Pool => (y >= spotAt(BEACH, 'seaFrom')[0] ? 'sea' : inSpot(BEACH, 'lake', x, y) ? 'lake' : 'river');
const UG_SPAWN = { x: spotAt(UNDERGROUND, 'taxi')[0], y: spotAt(UNDERGROUND, 'taxi')[1], dir: 'up' as const };   // where the taxi sets you down: the entrance hall (tools/pixtown/places/underground.mjs)
/** Up from the dig site: in front of the mine's mouth in the quarry (padded mauville tiles; tools/pixtown/plan.mjs MINE). */
const MINE_ROAD = { x: 60 + 18, y: 40 + 18, dir: 'down' as const };

/** 빠른 이동 (off for now, owner's call 2026-12: kept so it can come back; set TRAVEL_ON and the X menu shows it again). */
const TRAVEL_ON = false;
const TRAVEL: [string, string, string][] = [
  ['mauville', '타워 광장', '게시판, 안내원'], ['towerlobby', '포켓몬 타워 로비', '등반, 배틀 시설'], ['corner', '게임코너', '슬롯, 게임기, 테이블 게임'],
  ['mart', '프렌들리숍', 'TP 상점'],
  ['house1', '도감 연구소', '퀴즈, 도감 평가'], [SMITHY, '타워 대장간', '대장일 → TP'], [UNDERGROUND, '지하 발굴장 (광산)', '대장간 앞 남쪽 길 아래 · 발굴, 광맥 채굴'],
];

interface Ask { kind: 'pvp' | 'trade' | 'alpha' | 'volley' | 'pleague'; code: string; name: string; foe?: CatchTarget }
interface RegionNpc { id: string; x: number; y: number; gfx: string; name: string; text: string; wander?: number; face?: Spot['face']; ore?: string[]; dig?: boolean }
type RegionIndex = Record<string, { name: string; outdoor: boolean; npcs: RegionNpc[]; signs: { x: number; y: number; text: string; door?: 1 }[] }>;
let regionCache: RegionIndex | null = null;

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
    if (pwt >= 1) lines.push(`앗, 월드 토너먼트 우승자${meta.clears >= 1 ? ' 겸 탑 정복자' : ''}님이다! 사인해 주세요! ${pwt}번이나 우승하셨잖아요!`);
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
    else if (meta.clears >= 1) lines.push('탑을 정복했다며? 이 광장에서 자네 이야기를 모르는 사람이 없어!');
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
  if (meta.caught.length >= 50) qa.push(`Q. 도감에 ${meta.caught.length}종이나! 가장 아끼는 포켓몬은요?\nA. (고를 수 없다고 답했다.)`);
  if (!qa.length) return `탑 정복자를 취재하고 있어요! ${me} 씨는 아직 이야깃거리가… 아니, 앞으로가 기대되는 신인이네요!\n\n기록을 세우면 꼭 인터뷰하러 올게요!`;
  return `${me} 씨, 인터뷰 괜찮으신가요? 감사합니다!\n\n${qa.slice(0, 3).join('\n\n')}\n\n오늘 인터뷰는 다음 호 「주간 포켓몬 타워」에 실려요!`;
}

/** The dex researcher's verdict on the Pokedex, like the games' professors. */
function dexVerdict(caught: number, seen: number): string {
  const head = `전체 도감은 ${caught}종 포획, ${seen}종 발견이로구나.\n\n`;
  const v = caught >= 1000 ? '…거의 다 채운 도감이다. 평생 기록만 들여다본 늙은이가 이런 걸 살아서 보는구나. 고맙다.'
    : caught >= 600 ? '대단하구나. 어느 지방 박사에게 내밀어도 부끄럽지 않은 도감이다.'
    : caught >= 300 ? '훌륭하다. 여러 지방의 포켓몬을 고루 만나고 있구나. 그 조사, 계속 부탁한다.'
    : caught >= 150 ? '꽤 모였구나. 관동 도감 하나쯤은 거뜬히 채울 수준이다.'
    : caught >= 50 ? '순조롭다. 탑을 오르며 만나는 포켓몬도 놓치지 말거라.'
    : caught >= 10 ? '이제 막 시작이로구나. 만나는 포켓몬이 늘면 도감은 금방 찬다.'
    : '도감이 아직 거의 비어 있구나. 탑이든 발굴장이든, 일단 만나 보는 게 먼저다.';
  return head + v + '\n\n도감은 X 메뉴에서 볼 수 있다.';
}

/** Map name pop-ups: Emerald's frame theme (tools/town/popup.py). */
function placeOf(key: string): { name: string; theme: string } | null {
  if (key === 'mauville') return { name: '타워 광장', theme: 'marble' };
  if (key === UNDERGROUND) return { name: '지하 발굴장', theme: 'stone' };
  if (key === FARM) return { name: '마이 하우스', theme: 'wood' };
  if (key === BEACH) return { name: '물빛 해변', theme: 'wood' };
  if (key === FOREST) return { name: '초록 숲길', theme: 'wood' };
  if (key === DESERT) return { name: '모래바람 사막', theme: 'stone' };
  if (key === VOLCANO) return { name: '불꽃산 기슭', theme: 'stone' };
  if (key === SWAMP) return { name: '안개 늪지', theme: 'wood' };
  if (key === RUINS) return { name: '고대 유적', theme: 'stone' };
  if (key === SKYPILLAR) return { name: '하늘기둥 정상', theme: 'stone' };
  if (key === SNOWFIELD) return { name: '은빛 설원', theme: 'wood' };
  if (key === ICECAVE) return { name: '얼음 동굴', theme: 'stone' };
  if (key === ISLAND) return { name: '외딴 섬', theme: 'wood' };
  if (key === MOONWOOD) return { name: '달빛 숲', theme: 'wood' };
  if (key === 'asdal/home_farm') return { name: '마이 하우스', theme: 'wood' };
  if (key === FLOWERHILL) return { name: '꽃밭 언덕', theme: 'wood' };
  if (key === SEAFLOOR) return { name: '해저', theme: 'stone' };
  if (key === NEWMAUVILLE) return { name: '뉴보라 발전소', theme: 'stone' };
  if (key === CRATER_TOP) return { name: '대공동 상층', theme: 'stone' };
  if (key === CRATER_MID) return { name: '대공동 중층', theme: 'stone' };
  if (key === CRATER_LOW) return { name: '대공동 하층', theme: 'stone' };
  if (key === TRENCH) return { name: '어두운 해구', theme: 'stone' };
  if (key === SUNKSHIP) return { name: '가라앉은 배', theme: 'wood' };
  return null;
}

const PLACE_BGM: Record<string, string> = {
  [CRATER_TOP]: 'jungle', [CRATER_MID]: 'badlands', [CRATER_LOW]: 'end',
  [NEWMAUVILLE]: 'power_plant', [SEAFLOOR]: 'seabed', [TRENCH]: 'abyss', [SUNKSHIP]: 'abyss',
  mart: 'meadow', corner: 'mystery_encounter_fun_and_games',
  house1: 'laboratory', towerlobby: 'metropolis', [SMITHY]: 'town', [UNDERGROUND]: 'cave', [BEACH]: 'beach', [FISHHOUSE]: 'beach', [FOREST]: 'forest', [DESERT]: 'desert', [VOLCANO]: 'volcano', [SWAMP]: 'swamp', [RUINS]: 'ruins', [SKYPILLAR]: 'space', [SNOWFIELD]: 'snowy_forest', [ICECAVE]: 'ice_cave', [ISLAND]: 'island', [MOONWOOD]: 'fairy_cave', [FLOWERHILL]: 'tall_grass',
};
/** A map's music: its own track; the plaza plays the town tune (a quieter one at night). 마이 하우스 (all PMD Explorers of
 *  Sky originals, PokeRogue's bgm-name.json): the farm by day = Apple Woods, by night = Sky Peak Forest; inside the house
 *  = "Welcome to the World of Pokémon!". */
const placeTrack = (key: string, night: boolean) => PLACE_BGM[key] ?? (key === FARM || key === GREEN ? (night ? 'meadow' : 'grass') : HOME_MAPS.has(key) ? 'menu' : night ? 'lake' : 'town');

// Things the townspeople say.
const TIPS = [
  '탑 지도에서 칸을 한 번 누르면 뭐가 있는지 미리 볼 수 있어. 한 번 더 누르면 그리로 가고.\n\n우리 애는 그걸 몰라서 매번 엉뚱한 데로 가더라니까.',
  '엘리트 트레이너는 이기면 상금을 많이 주고, 지닐 도구도 잘 줘. 대신 진짜 세!',
  '탑 11층에는 어느 길로 가도 악의 조직 간부가 기다리고 있대… 후후, 피할 수 없는 운명이지.',
  '탑 안의 포켓몬센터에서는 회복 말고도 레벨을 올려 주거나 알기술을 가르쳐 준대.',
  '기술 버튼에 확정 몇 타인지 나와. 학원에서 배운 계산보다 정확해. 설정에서 끌 수도 있어.',
  '타워 대장간 투발 장인이 만든 물건은 좋은 값에 팔려. 광석은 대장간 옆 비탈길로 내려가면 나오는 지하 발굴장에서 캐 오면 되고.',
  '증강 등반에서는 선택지마다 한 번씩 다시 뽑을 수 있어. 좋은 게 나왔으면 욕심내지 말고!',
  '등반을 마치면 오른 스테이지만큼 TP를 받는다네. 정상까지 가면 덤도 두둑하지.',
  '스테이지를 깨면 다음 스테이지 준비 화면에서 파티를 정리할 수 있지. 준비가 승부의 반일세.',
  '전투 중에 앱을 꺼도 그 턴부터 다시 이어진대. 배터리가 나가도 걱정 없지.',
  '도감을 지방별로 채우면 TP랑 칭호를 받을 수 있어요! 저는 관동부터 채우는 중이에요.',
  '포켓몬마다 쓰러뜨린 수랑 같이 탑을 정복한 기록이 남는대. 내 포켓몬은 아직 0이야…',
  'X 버튼은 메뉴, Y 버튼은 통신 메뉴래! 우리 둘처럼 헷갈리면 안 돼!',
  'B 버튼을 누르고 있으면 달릴 수 있어. 설정에서 누를 때마다 걷기·달리기가 바뀌게 할 수도 있고!',
];

/** Wide enough for the phone to stand beside the town (PC). */
function useDockable() {
  const q = '(pointer: fine) and (min-width: 1100px) and (min-height: 600px)';
  const [on, setOn] = useState(() => matchMedia(q).matches);
  useEffect(() => { const m = matchMedia(q), f = () => setOn(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return on;
}
/** The home in the town: the new farm's hook or the old one's (the switch never changes while the page is open). */
const Manage = lazy(() => import('../farm/Manage').then(x => ({ default: x.Manage })));

export function TownLobby({ slot, admin, notices, onAvatar }: { slot: SaveSlot; admin: boolean; notices: { id: number; title: string; body: string }[]; onAvatar: () => void }) {
  const run = slot.run?.status === 'active' ? slot.run : undefined;
  const meta = slot.meta;
  // The follower: the trainer card's 대표 포켓몬 (owner's call, 2026-12), also during a climb; none chosen = the first in the box.
  const boxMons = meta.storage?.mons ?? [];
  const leadMon = boxMons.find(m => m.uid === meta.card?.lead) ?? boxMons[0];
  const lead = leadMon?.species;
  const look = `hero_${heroOf(meta)}`;
  const invites = useApp(s => s.invites?.length ?? 0);
  const petName = leadMon ? leadMon.nickname ?? koSpecies(leadMon.species) : '';
  const [notice, setNotice] = useState<Talk | null>(null);
  // Scout trials go back at midnight: say so once late in the evening.
  useEffect(() => {
    const n = (meta.storage?.mons ?? []).filter(m => m.trialDay === today()).length;
    if (n && new Date().getHours() >= 22) toast(`체험 중인 포켓몬 ${n}마리는 자정이 지나면 돌아가요. 마음에 들면 박스에서 영입하세요.`);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // 알림함 news (game/news.ts: the farm, the 제련로, the mine's rift, storm days; each kind switched in 설정): checked on a
  // copy every minute, saved only when there is something new.
  useEffect(() => {
    const check = () => {
      const m = currentSlot().meta;
      const probe = structuredClone(m);
      const notes = getState().settings.notes;
      if (townNews(probe, notes)) updateSlot(s => { townNews(s.meta, notes); });
    };
    check();
    const t = setInterval(check, 60000);
    return () => clearInterval(t);
  }, []);
  // A Game Corner round left open by a reload or crash: settle it now (game/games/common.ts seat).
  useEffect(() => { if (meta.games?.seat) settleLeftover(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // TP the daily caps cut off is paid once they reset (game/tp.ts carry): on arrival and at midnight while here.
  useEffect(() => {
    const pay = () => { let n = 0; if (currentSlot().meta.tpCarry) updateSlot(s => { n = settleCarry(s.meta); }); if (n) toast(`예전 하루 상한으로 미뤄 둔 ${tpText(n)}가 들어왔어요.`); };
    pay();
    const t = setInterval(pay, 60000);
    return () => clearInterval(t);
  }, []);
  const [stall, setStall] = useState<string | null>(null); // 노점 거리 (game/bazaar.ts)
  const [corner, setCorner] = useState<'slots' | 'shaft' | 'prizes' | 'capsule' | 'cards' | 'puzzles' | 'machines' | 'stocks' | 'rotom' | 'search' | 'spa' | 'quiz' | 'forge' | 'homeforge' | 'scout' | 'tpbook' | 'fishdex' | 'sightdex' | 'skills' | 'fishshop' | 'bikeshop' | 'sandwich' | 'poffin' | GameId | null>(null);
  const [fishAt, setFishAt] = useState<Pool>('pond');
  /** Facing water: fishing there needs a rod (낚시의 집 on the beach). */
  const goFish = (pool: Pool, what: string): Talk => {
    const m = currentSlot().meta;
    if (!tackleOf(m).rod) return { name: '', text: `${what}\n\n낚싯대가 있으면 낚시를 할 수 있을 것 같다. (물빛 해변의 낚시의 집)` };
    return { name: '', text: what,
      choices: [{ label: `낚시한다 (${RODS[tackleOf(m).rod]!.name})`, run: () => { setFishAt(pool); setCorner('fishing'); } }, { label: '그만둔다', run: () => undefined }] };
  };
  const POOL_LOOK: Record<Pool, string> = { lake: '고요한 호수다. 물풀 사이로 무언가가 움직인다.', river: '맑은 강물이 바다로 흘러간다.', sea: '파도가 밀려온다. 깊은 곳에 무언가가 산다.', pond: '농장의 작은 연못이다. 포켓몬이 사는 것 같다.', ice: '곡괭이로 두꺼운 얼음을 깨 구멍을 뚫었다. 차가운 물속에 무언가가 산다.', reef: '산호초 너머로 알록달록한 포켓몬이 헤엄친다. 깊은 곳에 가라앉은 배의 그림자가 보인다.', lagoon: '섬 한가운데의 잔잔한 석호다. 바닷물과 민물이 섞여 있다.' };
  // 자전거 (game/bike.ts): ridden on the outdoor maps only (not the home maps, rooms, the ruins or the ice cave).
  const bikeOn = (key: string) => { const b = OUTDOOR_WX.has(key) ? riding(currentSlot().meta) : null; return b ? { ms: BIKES[b].ms, hop: BIKES[b].hop } : null; };
  const bikeKey = () => {
    if (!(currentSlot().meta.bike?.own ?? []).length) { toast('자전거가 없어요. 광장 남동쪽 자전거 가게에서 살 수 있어요.'); return; }
    if (!OUTDOOR_WX.has(here)) { toast('여기서는 자전거를 탈 수 없어요.'); return; }
    const box: { now: ReturnType<typeof toggleBike> } = { now: null };
    updateSlot(s => { box.now = toggleBike(s.meta, riding(s.meta) ?? undefined); });
    sfx('select');
    toast(box.now ? `${BIKES[box.now].name}에 올라탔다!` : '자전거에서 내렸다.');
  };
  const fishHere = (key: string, x: number, y: number): Talk => (key === BEACH ? goFish(beachPool(x, y), POOL_LOOK[beachPool(x, y)]) : key === 'mauville' ? { name: '', text: '광장의 연못이다. 낚시는 서쪽 길 끝의 물빛 해변에서 할 수 있다.' } : key === SNOWFIELD ? (hasTool(currentSlot().meta, 'pickaxe') ? goFish('ice', POOL_LOOK.ice) : { name: '', text: '두껍게 언 호수다. 곡괭이가 있으면 얼음에 구멍을 뚫어 낚시할 수 있을 것 같다.' }) : key === ISLAND ? (x >= 18 && x <= 24 && y >= 13 && y <= 18 ? goFish('lagoon', POOL_LOOK.lagoon) : goFish('reef', POOL_LOOK.reef)) : key === FARM ? (home.visiting ? { name: '', text: '친구네 농장 연못이다.' } : goFish('pond', POOL_LOOK.pond)) : { name: '', text: '물이 맑다.' });
  const gameMenu = (name: string, text: string, ids: GameId[]) => ({ name, text, choices: [...ids.map(id => ({ label: GAMES[id].name, run: () => setCorner(id) })), { label: '그만둔다', run: () => undefined }] });
  // 친구와 함께 (online only): a room of its own, this player hosting it (ui/multi/volley.ts, cards.ts)
  const openShaft = () => { const acc = getState().account; if (!acc || acc.offline) return; void import('../multi/shaft').then(m => m.shaftRoom.create(acc.username, slot.character.name)).then(() => go('shaftroom'), () => toast('방을 만들 수 없어요. 서버 연결을 확인해 주세요.')); };
  const openTcg = () => { const acc = getState().account; if (!acc || acc.offline) return; void import('../multi/tcg').then(m => m.tcgRoom.create(acc.username, slot.character.name)).then(() => go('tcgroom'), () => toast('방을 만들 수 없어요. 서버 연결을 확인하세요.')); };
  const openRhythm = () => { const acc = getState().account; if (!acc || acc.offline) return; void import('../multi/rhythm').then(m => m.rhythmRoom.create(acc.username, slot.character.name)).then(() => go('rhythmroom'), () => toast('방을 만들 수 없어요. 서버 연결을 확인하세요.')); };
  const openRoom = (kind: 'volley' | 'pleague' | 'race' | 'golf' | 'hide' | 'blackjack' | 'holdem') => {
    const acc = getState().account;
    if (!acc || acc.offline) return;
    const made = kind === 'volley' ? createVolleyRoom(acc.username, slot.character.name) : kind === 'pleague' ? createLeagueRoom(acc.username, slot.character.name, partnerOf(currentSlot().meta)) : kind === 'race' ? createRaceRoom(acc.username, slot.character.name) : kind === 'hide' ? hideRoom.create(acc.username, slot.character.name) : kind === 'golf' ? golfRoom.create(acc.username, slot.character.name) : createCardRoom(acc.username, slot.character.name, kind);
    void made.then(() => go(kind === 'volley' ? 'volleyroom' : kind === 'pleague' ? 'leagueroom' : kind === 'race' ? 'raceroom' : kind === 'hide' ? 'hideroom' : kind === 'golf' ? 'golfroom' : 'cardroom'), () => toast('방을 만들 수 없어요. 서버 연결을 확인하세요.'));
  };
  const withFriends = (t: ReturnType<typeof gameMenu>, extra: { label: string; run: () => void }[]) =>
    getState().account?.offline !== false ? t : { ...t, choices: [...t.choices.slice(0, -1), ...extra, t.choices[t.choices.length - 1]!] };
  const cardTalk = (name: string, text: string) => ({ name, text, choices: [{ label: '카드 게임 고르기', run: () => setCorner('cards') }, { label: '그만둔다', run: () => undefined }] });
  const homeOpen = useRef(false);
  const [digSpot, setDigSpot] = useState<{ spot: string; first: boolean; rare?: boolean; helpers: string[] } | null>(null);
  const [veinSpot, setVeinSpot] = useState<{ spot: string; kinds: Ore[]; rare: boolean } | null>(null);
  // A new version waits until no corner is open (ui/components/UpdateGate.tsx).
  const [catching, setCatching] = useState<CatchTarget | null>(null);
  useEffect(() => { setTownBusy(!!(corner || stall || digSpot || veinSpot || catching || homeOpen.current)); }, [corner, stall, digSpot, veinSpot, catching]);
  // 업적: checked when the town opens and whenever a corner window closes (its counters may have moved).
  useEffect(() => { if (!corner && !digSpot && !veinSpot && !catching) { checkAchievementsNow(500); const m = currentSlot()?.meta; if (m) syncHistory(m.history, m, true); } }, [corner, digSpot, veinSpot, catching]);
  useEffect(() => () => setTownBusy(false), []);
  // Browser tests (e2e/flows.cjs, ?e2e): open the corners NPCs open, without walking there.
  const decorNow = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (!new URLSearchParams(location.search).has('e2e')) return;
    (window as unknown as { __ptCorner?: unknown }).__ptCorner = { den: () => { const d = densNow().filter(q => q.to - Date.now() > 150_000 && q.zone !== 'asdal/moonwood')[0]; return d && { ...d, x: DEN_AT[d.zone][0], y: DEN_AT[d.zone][1], pad: d.zone === 'mauville' ? 18 : 0 }; }, corner: setCorner, join: (kind: string, code: string) => void import('../multi/join').then(m => m.joinRoomOf(kind, code)), legend: startLegend, raid: openRaid, dig: setDigSpot, vein: setVeinSpot, travel: fastTravel, building: home.place, manage: (page: FarmPage, at?: string) => setManage({ page, at }), decor: () => decorNow.current?.(), hidden: () => lifeRef.current?.hidden(), wild: () => lifeRef.current?.wild(), catch: (c: CatchTarget) => setCatching(c), obstacle: (kind: Obstacle["kind"]) => setObstacle({ o: { id: "e2e", kind, x: 0, y: 0 }, map: "mauville" }) };
  }, []);
  // The follower walks with you on the plaza only (owner's call, 2026-12: never on another map, never indoors).
  // 다우징: the day's hidden items nearby (useTownLife, set once it exists below): the follower's balloon on the plaza, elsewhere
  // the phone's Rotom over your own head.
  const lifeRef = useRef<{ hidden: () => unknown; wild: () => import('./useTownLife').WildSeen[] } | null>(null);
  const senseRef = useRef<((at: { map: string; x: number; y: number }) => number | null) | null>(null);
  const dowseSense = useCallback((at: { map: string; x: number; y: number }) => senseRef.current?.(at) ?? null, []);
  const trenchLight = useCallback((k: string) => (k === TRENCH ? TRENCH_LIGHT : null), []);
  // Its lines and moods by place, time and weather (game/followerTalk.ts).
  const petAt = (): PetAt => ({ phase: skyTint().phase, weather: weatherAt() });
  // 동행 포켓몬 줍기 (game/followerFind.ts): talking hands over what it found (by its ability); a find waiting = a ♪ now and then.
  const petAbility = leadMon?.ability ?? '';
  const petBase = (sp: string, name: string) => ({
    talk: (byWater?: boolean) => {
      if (findReady(currentSlot().meta, petAbility)) {
        const got: { f: Find | null } = { f: null };
        updateSlot(s => { got.f = takeFind(s.meta, petAbility); });
        if (got.f) { mini.sound('find'); return { text: `${iga(name)} 무언가를 물고 왔다!\n\n${eul(findText(got.f))} 받았다.`, emotion: EMO.happy }; }
      }
      return petTalk(sp, name, { ...petAt(), water: byWater });
    },
    idle: () => (findReady(currentSlot().meta, petAbility) && Math.random() < 0.5 ? EMO.music : petIdle(sp, name, petAt())),
    water: () => petWater(sp),
  });
  const [follower, setFollower] = useState<Follower | undefined>(lead ? { icon: ICON(lead, leadMon?.shiny), shiny: leadMon?.shiny, species: lead, name: petName, ...petBase(lead, petName) } : undefined);
  useEffect(() => {
    let live = true;
    if (!lead) { setFollower(undefined); return; }
    setFollower({ icon: ICON(lead, leadMon?.shiny), shiny: leadMon?.shiny, species: lead, name: petName, ...petBase(lead, petName) });
    loadFollowers().then(() => { const s = followerSprite(lead); if (live && s) setFollower({ sheet: s, icon: ICON(lead, leadMon?.shiny), shiny: leadMon?.shiny, species: lead, name: petName, ...petBase(lead, petName) }); }, () => undefined);
    return () => { live = false; };
  }, [lead, leadMon?.shiny, leadMon?.uid, petName]); // eslint-disable-line react-hooks/exhaustive-deps

  // The smithy and the dig: their people and signs come from the region index (tools/region/maps).
  const [region, setRegion] = useState<RegionIndex | null>(regionCache);
  useEffect(() => { if (!regionCache) fetch(import.meta.env.BASE_URL + 'region/asdal/index.json').then(r => r.json()).then((j: RegionIndex) => { regionCache = j; setRegion(j); }, () => undefined); }, []);
  const dayPhase = useDayPhase();
  const night = dayPhase === 'night';
  // The day's weather (game/home.ts weatherOfDay, the same on every device): rain sends the kids indoors, people talk about it.
  const wxToday = weatherAt(), rain = wxToday === 'rain', snow = wxToday === 'snow';
  const [here, setHere] = useState<string>(() => meta.townPos?.map ?? 'mauville');
  const hereRef = useRef(here);
  hereRef.current = here;
  // each player's own wild visitors (game/townLife.ts wildNow): a salt made once per save
  useEffect(() => { if (meta.wildSalt === undefined) updateSlot(s => { s.meta.wildSalt ??= Math.floor(Math.random() * 2 ** 31); }); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const account = useApp(s => s.account);
  const myName = slot.character.name;
  const [visitors, setVisitors] = useState<Visitor[]>([]);
  const visitorsRef = useRef<Visitor[]>([]); // the ones shown to me (not those in another player's home: below)
  const me = useRef<TownPos | null>(null);
  // Your room if you are in one; otherwise, online, everyone in town on this build of the game.
  const room = getRoom() ?? (account && !account.offline ? getPresence(account.username) : null);

  // 지하 발굴장 (game/mine.ts): online, its walls and veins are shared. While you are down there the server's view is read
  // every 15 s (and a tick lets spots reappear as they grow back); a spot someone starts on is gone for the others.
  const online = !!(account && !account.offline);
  const [mineShared, setMineShared] = useState<Record<string, SharedSpot>>({});
  const [mineTick, setMineTick] = useState(0);
  const skew = useRef(0);   // the server's clock minus ours
  const mineNow = () => Date.now() + skew.current;
  const refreshMine = () => {
    if (!online) return;
    void api.mine().then(r => { skew.current = r.now - Date.now(); setMineShared(r.spots); }, () => undefined);
  };
  useEffect(() => {
    if (here !== UNDERGROUND) return;
    refreshMine();
    const t = setInterval(() => { refreshMine(); setMineTick(n => n + 1); }, 15_000);
    return () => clearInterval(t);
  }, [here, online]); // eslint-disable-line react-hooks/exhaustive-deps
  // 레이드 존 somebody has already won (game/raid/cleared.ts): read as one comes into town and every 20 s; told at once by whoever wins while we are here.
  useEffect(() => {
    if (noteCleared(meta.raid?.gone ?? [])) setMineTick(n => n + 1);
    const f = () => { if (!document.hidden) void syncRaids().then(b => { if (b) setMineTick(n => n + 1); }); }; f();
    const t = setInterval(f, 20_000); return () => clearInterval(t);
  }, [online]); // eslint-disable-line react-hooks/exhaustive-deps
  /** Start working a spot: claim it on the server (online), mark it taken, then open its minigame. If the server can't
   *  be reached it goes ahead on this device's own record. */
  const workSpot = async (spot: string, open: () => void) => {
    if (online) {
      try {
        const r = await api.mineClaim(spot);
        skew.current = r.now - Date.now();
        room?.send({ t: 'mine', spot, map: UNDERGROUND });
      } catch (e) {
        if (e instanceof ApiError && e.status === 409) {
          const sp = (e.body as { spot?: SharedSpot | null }).spot;
          setMineShared(m => ({ ...m, [spot]: sp ?? { takenAt: m[spot]?.takenAt ?? 0, busy: true } }));
          setNotice({ name: '', text: sp && !sp.busy ? '한발 늦었다… 누군가 방금 캐 갔다.' : '한발 늦었다… 다른 사람이 먼저 캐고 있다.' });
          return;
        }
      }
    }
    updateSlot(s => markTaken(s.meta, spot, mineNow()));
    open();
  };
  // A spot being worked keeps its claim (the server lets one lapse after 6 minutes): renewed every 2 minutes while open.
  const working = digSpot?.spot ?? veinSpot?.spot;
  useEffect(() => {
    if (!working || !online) return;
    const t = setInterval(() => { void api.mineClaim(working).catch(() => undefined); }, 120_000);
    return () => clearInterval(t);
  }, [working, online]);
  const spotDone = (spot: string) => { if (online) void api.mineDone(spot).then(refreshMine, () => undefined); };

  // 마이 하우스 (ui/farm/useFarm.tsx): the Corviknight taxi, the farm, the house, a friend's home.
  // 관리 모드 (ui/farm/Manage.tsx): the new farm's one window; the old home's tabs lead to its pages
  const [manage, setManage] = useState<{ page: FarmPage; at?: string } | null>(null);
  useEffect(() => { homeOpen.current = !!manage; setTownBusy(!!(corner || digSpot || veinSpot || manage)); if (!manage) checkAchievementsNow(500); }, [manage]); // eslint-disable-line react-hooks/exhaustive-deps
  const [obstacle, setObstacle] = useState<{ o: Obstacle; map: string } | null>(null);
  // 뉴보라 발전소 (game/newMauville.ts): which colour's beams are out, for this visit only
  const [beamOff, setBeamOff] = useState<Beam>(PLANT_START);
  const beamRef = useRef(beamOff);
  beamRef.current = beamOff;
  // 대공동 하층: the crystals glint now and then (data/crater.json, written by tools/pixtown/places/crater_low.mjs)
  useEffect(() => {
    const st = getState().settings;
    if (here !== CRATER_LOW || st.lowFx || st.reduceMotion) return;
    townFxReady(['farm_frost', 'farm_aura']);
    const t = window.setInterval(() => {
      if (document.hidden || document.querySelector('.overlay')) return;
      const c = CRATER.glints[Math.floor(Math.random() * CRATER.glints.length)]!;
      // a crystal's foot lies under people, its tip over them: so do their glints
      const foot = CRATER.crystals.some(f => f[0] === c[0] && f[1] === c[1]);
      townFx(CRATER_LOW, c[0]!, c[1]!, Math.random() < 0.7 ? 'farm_frost' : 'farm_aura', 0, 0.22, foot ? {} : { place: 'over', dy: 4 });
    }, 420);
    return () => window.clearInterval(t);
  }, [here]);
  useEffect(() => { if (here === NEWMAUVILLE) townFxReady(['farm_spark']); else setBeamOff(PLANT_START); }, [here]);
  const pressBeam = (c: Beam) => {
    if (beamRef.current === c) return;
    beamRef.current = c;
    setBeamOff(c);
    mini.sound('snap');
    toast(`${BEAM_KO[c]} 전기 문이 꺼지고 ${BEAM_KO[c === 'green' ? 'blue' : 'green']} 전기 문이 켜졌다!`);
    for (const b of litBeams(c)) for (const d of [0, 1]) townFx(NEWMAUVILLE, b.x, b.y + d, 'farm_spark');
  };
  const life = useTownLife(t => setNotice(t), c => setCatching(c), here, (o, map) => setObstacle({ o, map }),
    (d, code) => { if (code) { joinRoomOf('raid', code); return; } const m = currentSlot().meta; openRaid({ den: d.id, sp: d.sp, hard: d.hard, ground: denGround(d.sp, d.zone), shiny: denShiny(d.id, m.wildSalt ?? 0, shinyCharm(m)) }); });
  // back from a won 우두머리 battle: its catch window opens at once
  useEffect(() => { const c = takeAlphaCatch(); if (c) setCatching(c); }, []);
  // 레이드: a catch chance won and not used up yet (a reload, or a full box)
  const [raidCatch, setRaidCatch] = useState(false);
  useEffect(() => { const c = claimOf(meta); if (c) setNotice({ name: '', text: `레이드에서 이긴 ${koSpecies(c.sp)}의 포획 찬스가 남아 있다. (프레미어볼 ${c.left}개)\n\n지금 포획할까?`, choices: [{ label: '포획하러 가기', run: () => setRaidCatch(true) }, { label: '나중에', run: () => undefined }] }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // 야생 포획: an unevolved shiny caught before a reload whose final form was never chosen (game/catch.ts pickCatchForm)
  useEffect(() => {
    const m = pendingForms(meta)[0];
    if (!m) return;
    setNotice({ name: '', text: `박스에 있는 ${koSpecies(m.species)}(야생 포획)의 진화할 모습을 아직 고르지 않았다.\n\n어느 쪽으로 진화시킬까?`, choices: m.evoPick!.map(f => ({ label: koSpecies(f), run: () => { updateSlot(s => { pickCatchForm(s.meta, m.uid, f); }); playCry(f); } })) });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  senseRef.current = life.sense;
  lifeRef.current = life;
  const home = useFarm({ here, me, night, online, openMenu: (page, at) => setManage({ page, at }), openCafe: () => setCorner('cafe'), openForge: () => setCorner('homeforge'), openSandwich: () => setCorner('sandwich'), openPoffin: () => setCorner('poffin'), openCatch: c => setCatching(c), lead: leadMon?.uid });
  decorNow.current = home.decorate;
  // The place's music; 마이 하우스's own places play what the 축음기 was set to (not at a friend's).
  const roll = useMemo(() => Math.random(), [here]); // eslint-disable-line react-hooks/exhaustive-deps
  const favs = useApp(s => s.settings.bgmFavs);
  const mine = HOME_MAPS.has(here) && !home.visiting ? homeMusic(meta.home, here === FARM ? (night ? 'night' : 'day') : 'room', favs ?? [], roll) : undefined;
  const track = mine ?? placeTrack(here, night);
  useEffect(() => {
    const play = () => music(track);
    play();
    window.addEventListener('pt:music', play); // the 축음기's track list was closed
    return () => window.removeEventListener('pt:music', play);
  }, [track]);
  // Every home shares the same map keys: a position on them is sent with whose home it is, and players in another home aren't
  // here (sameHome). The tag follows a visit starting or ending on the farm itself too (no map change then).
  const myHome = home.visitOwner ?? room?.me;
  const myHomeRef = useRef(myHome);
  myHomeRef.current = myHome;
  const homeTag = (map: string) => (onHomeMap(map) ? { home: myHomeRef.current } : {});
  const shownVisitors = useMemo(() => visitors.filter(v => sameHome(v.map, v.home, myHome)), [visitors, myHome]);
  visitorsRef.current = shownVisitors;
  useEffect(() => { if (room && me.current && onHomeMap(me.current.map)) room.send({ t: 'town', ...me.current, ...homeTag(me.current.map), look, name: myName }); }, [myHome]); // eslint-disable-line react-hooks/exhaustive-deps

  const world = useMemo((): Record<string, Spot[]> => {
    const npc = (id: string, x: number, y: number, gfx: string, name: string, text: string | (() => string), choices?: () => Talk['choices'], extra: Partial<Spot> = {}): Spot =>
      ({ id, kind: 'npc', x, y, gfx, talk: () => talk(gfx, name, typeof text === 'string' ? text : text(), choices?.()), ...extra });
    const tip = (i: number) => TIPS[i % TIPS.length];
    const no = { label: '괜찮아요', run: () => undefined };
    // 연습 대전 is gone (owner's call, 2026-12): the townspeople only talk.
    const climb = (): Talk['choices'] => (run
      ? [{ label: '이어서 오르기', run: () => go('map') }, { label: '이번 등반 포기', run: () => { updateSlot(s => { if (s.run) s.run.status = 'lost'; }); go('end'); } }]
      : [{ label: '기본 등반', run: () => { setSetupAug(false); go('setup'); } }, { label: '증강 등반', run: () => { setSetupAug(true); go('setup'); } }]);
    const reception = () => (run
      ? `${run.options.augments ? '증강 등반' : '등반'} 도전 중이시군요! 스테이지 ${run.stage}에서 이어서 오르시겠어요?`
      : '포켓몬 타워에 오신 것을 환영합니다!\n\n10스테이지, 200층의 탑입니다. 어떤 방식으로 도전하시겠어요?');
    const fst = slot.facility;
    const FNAME: Record<string, string> = { tower: '배틀타워', house: '배틀하우스', factory: '배틀팩토리', roulette: '배틀룰렛', luck: '완전 운빨 대전', adversity: '하나의 난관', pwt: '월드 토너먼트' };
    const facText = (intro: string) => (fst ? `${FNAME[fst.id]} ${fst.adv ? `${fst.adv.floor + 1}층` : `${fst.wins}연승`} 도전 중이시군요! 이어서 도전하시겠어요?` : intro);
    const fac = (opts: [FacilityId, string][]): Talk['choices'] => (fst
      ? [{ label: '이어서 도전', run: () => openFacility(fst.id) }]
      : opts.map(([id, label]) => ({ label, run: () => openFacility(id) })));
    const flags = new Set(meta.works?.flags ?? []);
    const setFlag = (f: string) => updateSlot(s => { const w = (s.meta.works ??= {}); w.flags = [...new Set([...(w.flags ?? []), f])]; });

    const base: Record<string, Spot[]> = {
      mauville: ([
        npc('guide', 40, 17, 'expert_m', '탑 안내원', () => fame(meta, 'guide') ?? '저기 보이는 게 포켓몬 타워라네. 안에 들어가 접수원에게 말을 걸면 도전할 수 있지.\n\n로비에는 배틀 시설 창구도 있다네. 광석을 캐고 싶으면 대장간 옆 비탈길로 내려가 보게. 채석장 안쪽에 지하 발굴장 입구가 있지.', undefined, { face: 'left' }),
        { id: 'minesign', kind: 'sign', x: 56, y: 37, talk: () => ({ name: '표지판', text: '← 타워 대장간\n광석으로 물건을 두드려 만들어 드립니다. 주문·수리 환영 — 투발\n\n↙ 비탈길 아래 채석장 · 지하 발굴장 (광산)\n곡괭이는 북동쪽 노점 거리의 도구 노점에서 팝니다.' }) },
        { id: 'parksign', kind: 'sign', x: 27, y: 37, talk: () => ({ name: '표지판', text: '← 도감 연구소\n포켓몬 퀴즈와 도감 평가를 받을 수 있습니다.\n\n↓ 연못 공원\n→ 대장간 · 자전거 가게 · 채석장' }) },
        { id: 'pondsign', kind: 'sign', x: 18, y: 39, talk: () => ({ name: '표지판', text: '연못 공원\n낚시는 서쪽 문 밖 물빛 해변에서!\n호수, 강, 바다에 저마다 다른 포켓몬이 삽니다.' }) },
        { id: 'taxisign', kind: 'sign', x: 52, y: 21, talk: () => ({ name: '표지판', text: '아머까오 택시 승강장\n마이 하우스까지 모셔다 드립니다.' }) },
        { id: 'beachsign', kind: 'sign', x: 3, y: 21, talk: () => ({ name: '표지판', text: '← 물빛 해변\n→ 타워 광장' }) },
        { id: 'forestsign', kind: 'sign', x: 69, y: 21, talk: () => ({ name: '표지판', text: '→ 초록 숲길\n← 타워 광장' }) },
        ...[29, 30].map(x => ({ id: `board${x}`, kind: 'sign' as const, x, y: 16, label: x === 29 ? '게시판' : undefined, talk: () => ({ name: '게시판', text: notices.length ? notices.map(n => `📢 ${n.title}\n${n.body}`).join('\n\n') : '타워 광장 게시판\n\n새로운 공지는 없다.' }) })),
        // The town's other doors: shops and homes nobody can walk into.
        ...([[14, 19, '우체국이다. 편지와 소포를 부지런히 나르고 있다.'], [55, 19, '갓 구운 케이크 냄새가 난다. 오늘 자리는 모두 찼다고 한다.'], [59, 19, '꽃집이다. 창가에 꽃다발이 가득하다.'], [13, 34, '책방이다. 「포켓몬 타워의 역사」가 진열되어 있다.'],
          ...[[10, 19], [63, 19], [9, 34], [17, 34], [54, 34], [58, 34]].map(([x, y]) => [x, y, '문이 잠겨 있다. 안에서 도란도란 이야기 소리가 들린다.'])] as [number, number, string][])
          .map(([x, y, text]) => ({ id: `shut${x}-${y}`, kind: 'sign' as const, x, y, talk: () => ({ name: '', text }) })),
        // 노점 거리: the stalls are part of the drawing (tools/pixtown/market.mjs); each vendor stands on the step behind the counter.
        ...STALLS.flatMap(st => {
          const [vx, vy] = vendorAt(st);
          const open = () => talk(st.vendor.gfx, st.vendor.name, st.greet, [{ label: '물건 보기', run: () => setStall(st.id) }, { label: '그만두기', run: () => undefined }]);
          return [
            npc(`vendor:${st.id}`, vx, vy, st.vendor.gfx, st.vendor.name, st.greet, () => [{ label: '물건 보기', run: () => setStall(st.id) }, { label: '그만두기', run: () => undefined }], { face: 'down', label: st.name, off: [8, 10] }),
            ...tentCells(st).filter(([, y]) => y === st.at[1] + st.h - 1).map(([x, y]) => ({ id: `tent:${st.id}:${x}-${y}`, kind: 'npc' as const, x, y, gfx: 'none', face: 'down' as const, hint: 'none' as const, talk: open })),
          ];
        }),
        { id: 'bazaarsign', kind: 'sign', x: 46, y: 20, talk: () => ({ name: '표지판', text: '↑ 노점 거리\n도구 · 씨앗과 비료 · 광석 · 오늘의 가구\n낚시 도구는 서쪽 물빛 해변의 낚시의 집에서.' }) },
        // Who is out depends on the hour and the weather: kids go home at night and on rain days, night owls come out.
        ...(night || rain ? [] : [
          npc('w0', 14, 8, 'twin', '쌍둥이', tip(12), undefined, { wander: 1 }),
          npc('w2', 19, 8, 'boy_3', '소년', tip(1), undefined, { wander: 2 }),
          npc('w7', 55, 8, 'lass', '짧은치마', tip(13), undefined, { wander: 1 }),
        ]),
        dayPhase === 'evening' ? npc('w1', 32, 25, 'woman_4', '아주머니', rain ? '비 오는 저녁엔 따끈한 국물이 최고지! 얼른 들어가야겠다.' : '어머, 벌써 저녁이네! 얼른 들어가서 밥해야지.\n\n너도 너무 늦게까지 돌아다니지 말렴.', undefined, { face: 'down' })
          : night ? null : npc('w1', 32, 26, 'woman_4', '아주머니', rain ? '어머, 비가 오네. 빨래 걷으러 가야 하는데…\n\n너도 감기 걸리지 않게 조심하렴.' : snow ? '눈이 오니까 동네가 다 하얘졌네. 길 미끄러우니 조심하렴!' : tip(0), undefined, { wander: rain ? 1 : 2 }),
        npc('w3', 27, 40, 'maniac', '마니아', rain ? '비 오는 날의 고스트 타입은 더 섬뜩하지… 후후후, 빗소리에 뭔가 섞여 있는 것 같지 않아?' : night ? '밤의 탑은 낮과 다르게 보여. 꼭대기에서 반짝이는 불빛… 후후후, 그냥 조명일까?' : tip(2), undefined, { wander: night ? 1 : 2 }),
        night ? npc('w5', 12, 21, 'school_kid_m', '학생', '학원 끝나고 이제 집에 가는 길이야… 내일은 꼭 탑에 도전할 거야!', undefined, { face: 'right' }) : npc('w5', 12, 21, 'school_kid_m', '학생', tip(4), undefined, { wander: 2 }),
        npc('w8', 25, 25, 'old_man', '할아버지', rain ? '허허, 비 오는 날엔 무릎이 쑤신다네. 그래도 빗소리 듣는 건 좋아하지.' : dayPhase === 'dawn' ? '허허, 아침 산책만 한 게 없지. 일찍 일어난 트레이너가 강해지는 법이라네.' : night ? '밤바람이 시원하구먼. 이런 밤엔 옛날 생각이 나지…' : tip(7), undefined, { face: 'left' }),
        ...(night ? [npc('n1', 36, 49, 'scientist_1', '천체 관측가', '오늘 밤은 별이 잘 보이는군. 탑 꼭대기에서 보면 더 멋지겠지만… 거긴 강한 트레이너만 갈 수 있다더라고.', undefined, { wander: 1 })] : []),
      ] as (Spot | null)[]).filter((x): x is Spot => !!x),
      towerlobby: [
        npc('desk1', 13, 3, 'teala', '접수원', reception, climb, { label: '탑 등반' }),
        npc('desk2', 3, 3, 'teala', '접수원', () => facText('가지고 계신 포켓몬으로 연승에 도전하는 창구입니다.\n배틀타워는 싱글 3마리, 배틀하우스는 파트너와 함께하는 멀티배틀이에요.'), () => fac([['tower', '배틀타워'], ['house', '배틀하우스']]), { label: '타워 · 하우스' }),
        npc('desk3', 7, 3, 'teala', '접수원', () => facText('대여 포켓몬으로 도전하는 창구입니다.\n배틀룰렛은 전투마다 룰렛으로 효과가 정해져요.'), () => fac([['factory', '배틀팩토리'], ['roulette', '배틀룰렛']]), { label: '팩토리 · 룰렛' }),
        npc('desk4', 19, 3, 'teala', '접수원', () => facText('완전 운빨 대전 · 하나의 난관 · 월드 토너먼트 창구입니다!\n\n완전 운빨 대전은 모든 것이 무작위인 대여 포켓몬 토너먼트예요.\n하나의 난관은 가진 포켓몬으로 층을 오르는 로그라이크예요.\n월드 토너먼트는 시리즈의 강자들과 겨루는 8명 토너먼트예요.'), () => (slot.luckRoom ? [{ label: '토너먼트 방으로 돌아가기', run: () => go(slot.luckRoom?.kind === 'pwt' ? 'pwtroom' : 'luckroom') }] : fst ? fac([]) : [
          { label: '완전 운빨 대전 (혼자)', run: () => openFacility('luck') }, // first: the most played (owner's call)
          { label: '완전 운빨 대전 (친구와 방)', run: () => go('luckroom') },
          { label: '하나의 난관', run: () => openFacility('adversity') },
          { label: '포켓몬 월드 토너먼트 (혼자)', run: () => openFacility('pwt') },
          { label: '포켓몬 월드 토너먼트 (친구와 방)', run: () => go('pwtroom') },
        ]), { label: '운빨 · 토너먼트' }),
        npc('t1', 8, 8, 'man_4', '신사', () => fame(meta, 'gentleman') ?? '배틀팩토리는 대여 포켓몬으로 싸운다지? 키운 정이 없으니, 순수한 실력 승부일세.'),
        npc('t2', 17, 7, 'woman_5', '포켓몬 팬', () => fame(meta, 'fan') ?? '포켓몬 월드 토너먼트에는 각 지방의 관장과 챔피언이 나온대요! 꼭 보러 갈 거예요!'),
        npc('scout', 23, 3, 'expert_f', '스카우트', '스카우트 창구예요! 매일 새로운 포켓몬들이 탑에 도전하고 싶어서 찾아와요.\n\n오늘 하루는 무료로 함께해 볼 수 있고, 마음에 들면 TP를 내고 정식으로 영입할 수 있어요.\n\n처음 10번의 영입은 무료예요!', () => [{ label: '오늘의 후보 보기', run: () => setCorner('scout') }, no], { label: '스카우트' }),
        npc('legend', 20, 9, 'scientist_1', '전설 연구가', '전설의 포켓몬과 실제로 맞섰을 때를 재현하는 장치를 만들었네. 환상의 포켓몬도, 다른 세계의 존재도 모두 들어 있지.\n\n진짜가 아니니 잡을 수는 없지만, 공격을 읽고 피하는 연습으로는 이만한 게 없지. 해 보겠나?', () => [{ label: '보스전 연습하기 (혼자)', run: () => startLegend('groudon') }, { label: '레이드 연습하기 (봇 셋과 함께)', run: () => openRaid() }, no], { label: '보스전 연습' }),
        npc('scott', 24, 11, 'scott', '스콧', () => facilityTalk(meta.facilities), undefined, { face: 'left' }),
        npc('t5', 6, 9, 'school_kid_m', '공부벌레', '엘리트 트레이너는 날씨, 필드, 순풍, 벽, 설치기... 테마가 열여덟 가지래.\n\n테마는 팀의 절반 정도만 따르니까, 한 타입만 믿으면 위험해!', undefined, { face: 'left' }),
        npc('t4', 10, 11, 'reporter_f', '리포터', () => interview(meta, myName), undefined, { face: 'right' }),
      ],
      mart: [
        npc('clerk', 11, 5, 'mart_employee', '점원', '어서 오세요! 배틀 시설에서 쓸 물건은 TP로 살 수 있어요.', () => [{ label: 'TP 상점 보기', run: () => go('bpshop') }, no], { face: 'down' }),
        npc('m1', 3, 5, 'expert_m', '베테랑', tip(8), undefined, { face: 'left' }),
        npc('m2', 8, 3, 'man_3', '아저씨', tip(9), undefined, { wander: 1 }),
        npc('m3', 2, 8, 'twin', '쌍둥이', '박스 포켓몬은 스탯 포인트를 TP로 살 수 있대! 산 만큼은 마음대로 다시 나눌 수 있다나.', undefined, { face: 'up' }),
      ],
      // The Game Corner, laid out for this game (owner's call, 2026-12 remake; tools/pixtown/rooms/corner.mjs): from the door (12-13, 14) the lobby rug runs up the
      // middle aisle. West: the slot hall (two rows of four, played from the south) and the mahjong machines. Back wall from the west: 게임기 / 퍼즐 게임기, the arcade
      // cabinets, then one long counter with three windows (배틀 토토 x10-12, cards x13-16, 경품 교환소 x17-19; the clerks inside it) and the capsule machine at its end.
      // East: the roulette and dice tables (the dealer behind each, players before it). South-east: the sofas.
      corner: [
        npc('r1', 18, 9, 'gentleman', '신사', '게임은 언제든 즐길 수 있지만, 판돈은 늘 감당할 만큼만 거는 게 오래 즐기는 비결이지.', undefined, { face: 'up' }),
        npc('r2', 6, 11, 'cook', '요리사', '스마트로토무로 시세를 보다 보면 밥 먹다가도 손이 간다니까.'),
        npc('r3', 9, 7, 'pokefan_m', '포켓몬 팬', '마작 기계는 슬롯 줄 바로 옆에 있어. 역이 없으면 못 나는 거 알지? 리치만 걸어도 역이 하나 생겨. …난 오늘 세 번 방총했지만.', undefined, { face: 'left' }),
        ...[6, 9].flatMap(y => [1, 2, 3, 4].map(x => ({ id: `slot${x}-${y}`, kind: 'sign' as const, x, y, talk: () => ({ name: '슬롯머신', text: 'TP를 걸 수 있는 슬롯머신이다.', choices: [{ label: '돌린다', run: () => setCorner('slots') }, { label: '그만둔다', run: () => undefined }] }) }))),
        ...[4, 5, 6, 7].map(x => ({ id: `arcade${x}`, kind: 'sign' as const, x, y: 2, talk: () => withFriends(gameMenu('오락기', 'TP를 벌 수 있는 오락기다. 무엇을 할까?', ['voltorb', 'memory', 'highlow', 'race', 'crash']), [{ label: '친구와 함께 · 레이스 방 열기', run: () => openRoom('race') }]) })),
        ...[7, 8].map(x => ({ id: `mahjong${x}`, kind: 'sign' as const, x, y: 6, talk: () => cardTalk('마작 기계', '컴퓨터 세 명과 한 판 치는 전자 마작 기계다. 카드 창구와 이어져 있다.') })),
        // The counter's three windows: the betting window (the tournament runs on the screens behind it), the card dealer, the prize exchange.
        ...[10, 11, 12].map(x => ({ id: `toto${x}`, kind: 'sign' as const, x, y: 3, talk: () => gameMenu('배틀 토토 창구', '카운터 뒤 화면에 AI 트레이너들의 토너먼트가 중계되고 있다. 누가 이길까?', ['toto']) })),
        ...[13, 14, 15, 16].map(x => ({ id: `cards${x}`, kind: 'sign' as const, x, y: 3, talk: () => cardTalk('카드 창구', '딜러가 카드를 섞으며 기다리고 있다.') })),
        // 경품 교환소 (game/games/gp.ts): GP -> prizes; the capsule machine stands at the counter's east end.
        ...[17, 18, 19].map(x => ({ id: `prize${x}`, kind: 'sign' as const, x, y: 3, talk: () => ({ name: '경품 교환소', text: `게임 포인트(GP)를 경품으로 바꿔 주는 창구다. 카운터 끝에 캡슐 머신이 놓여 있다.\n\n가진 GP: ${(meta.gp ?? 0).toLocaleString()}`, choices: [{ label: '경품 보기', run: () => setCorner('prizes') }, { label: '그만두기', run: () => undefined }] }) })),
        { id: 'capsule', kind: 'sign' as const, x: 21, y: 2, talk: () => ({ name: '캡슐 머신', text: `GP를 넣고 돌리는 캡슐 머신이다. 인형이나 쿠션이 나오기도 한다.\n\n가진 GP: ${(meta.gp ?? 0).toLocaleString()}`, choices: [{ label: '캡슐 돌리기', run: () => setCorner('capsule') }, { label: '그만두기', run: () => undefined }] }) },
        npc('d5', 18, 2, 'beauty', '경품 교환소 직원', () => `어서 오세요, 경품 교환소예요! 게임코너에서 놀 때마다 게임 포인트(GP)가 쌓여요. 여기서만 받을 수 있는 인형이랑 볼, 박스 배경도 있고, 캡슐 머신도 돌릴 수 있어요.\n\n지금 GP: ${(meta.gp ?? 0).toLocaleString()}`, () => [{ label: '경품 보기', run: () => setCorner('prizes') }, { label: '그만두기', run: () => undefined }], { face: 'down' }),
        npc('d1', 11, 2, 'beauty', '토토 창구 직원', '어서 오세요! 토너먼트 우승자와 대진마다 걸 수 있어요. 경기는 화면으로 볼 수 있답니다.', () => gameMenu('배틀 토토 창구', '', ['toto']).choices, { face: 'down' }),
        npc('d2', 14, 2, 'beauty', '카드 딜러', '블랙잭, 텍사스 홀덤, 마작. 카드와 패는 모두 여기서 고르실 수 있어요. 친구분들과 한 테이블에 앉으셔도 돼요.', () => cardTalk('', '').choices, { face: 'down' }),
        // The two tables: the roulette wheel (west) and Ditto's dice (east); the dealer stands behind each.
        ...[15, 16, 17].flatMap(x => [7, 8].map(y => ({ id: `wheel${x}-${y}`, kind: 'sign' as const, x, y, talk: () => gameMenu('룰렛 테이블', '몬스터볼이 그려진 룰렛 휠이 돌아가고 있다.', ['wheel']) }))),
        ...[20, 21, 22].flatMap(x => [7, 8].map(y => ({ id: `sicbo${x}-${y}`, kind: 'sign' as const, x, y, talk: () => gameMenu('주사위 테이블', '메타몽이 주사위로 변신할 준비를 하고 있다.', ['sicbo']) }))),
        npc('d3', 16, 6, 'beauty', '룰렛 딜러', '볼이 어디에 멈출지 맞혀 보세요!', () => gameMenu('룰렛 테이블', '몬스터볼이 그려진 룰렛 휠이 돌아가고 있다.', ['wheel']).choices, { face: 'down' }),
        npc('d4', 21, 6, 'beauty', '주사위 딜러', '메타몽이 주사위로 변신해 굴러가요. 대인지 소인지, 감이 오나요?', () => gameMenu('주사위 테이블', '메타몽이 주사위로 변신할 준비를 하고 있다.', ['sicbo']).choices, { face: 'down' }),
        ...[19, 20, 21, 22].map(x => ({ id: `sofa${x}`, kind: 'sign' as const, x, y: 12, talk: () => ({ name: '', text: '푹신한 소파다. 게임에 지친 사람들이 쉬어 가는 곳이다.' }) })),
        ...[23, 24].map(x => ({ id: `vend${x}`, kind: 'sign' as const, x, y: 2, talk: () => ({ name: '', text: '음료 자판기다. 게임 사이에 목을 축이는 손님이 많다.' }) })),
        // The two consoles at the back wall's west end = 게임기 (the games that were once the Smart Rotom's 게임 app).
        { id: 'machine0', kind: 'sign' as const, x: 1, y: 2, talk: () => ({ name: '게임기', text: '포켓몬 게임이 잔뜩 들어 있는 게임기다.' }), use: () => setCorner('machines'), hint: 'check' as const },
        // the right console = 퍼즐 게임기 (pokequiz.app / cwrush.com style quiz and puzzle games)
        { id: 'machine1', kind: 'sign' as const, x: 2, y: 2, talk: () => { const t = gameMenu('퍼즐 게임기', '포켓몬 퀴즈와 퍼즐이 들어 있는 게임기다. 무엇을 할까?', QUIZ_GAMES.filter(id => !inPick(id))); return { ...t, choices: [...t.choices.slice(0, -1), { label: '퍼즐 (피크로스 · 포케도쿠 · 포케핍스)', run: () => setCorner('puzzles') }, t.choices[t.choices.length - 1]!] }; } },
        ...(rain ? [npc('rain1', 9, 11, 'lass', '짧은치마', '밖에 비가 와서 잠깐 들어왔어. 비 그칠 때까지 볼토리 뒤집기나 해야지!', undefined, { face: 'up' })] : []),
        npc('r4', 6, 13, 'hiker', '등산가', '광석을 캐서 대장간에 넘기고, 번 TP로 주식을 사지. 탑 아래에서도 할 일은 많다네.', undefined, { face: 'right' }),
      ],
      // 자전거 가게 (Mauville's bike shop, back in the plaza's south-east corner): 마하자전거 / 더트자전거 (game/bike.ts).
      bikeshop: [
        npc('b0', 10, 2, 'man_2', '자전거 가게 주인', () => (riding(meta) ? `오, ${BIKES[riding(meta)!].name}를 잘 타고 다니는군! 바꿔 타고 싶으면 언제든 말하게.` : (meta.bike?.own ?? []).length ? '자전거는 잘 있나? 밖에서 B 키를 누르면 바로 올라탈 수 있다네.' : '어서 오게, 자전거 가게일세! 광장이 넓어졌으니 자전거 하나쯤은 있어야지. 마하자전거는 쌩쌩 빠르고, 더트자전거는 바위도 덤불도 폴짝 넘는다네.'), () => [{ label: '자전거 보기', run: () => setCorner('bikeshop') }, { label: '그만두기', run: () => undefined }], { label: '자전거' }),
        npc('b1', 2, 6, 'man_5', '손님', '마하자전거로 숲길을 한 바퀴 돌면 기분이 날아갈 것 같아. 더트자전거는 바위를 넘을 수 있대서 고민이야.', undefined, { face: 'up' }),
      ],
      // The first house is the dex lab: the quiz (TP, capped a day) and the researcher's verdict.
      house1: [
        npc('h0', 6, 3, 'scientist_1', '도감 연구원', () => dexVerdict(meta.caught.length, meta.seen.length)),
        npc('h1', 4, 7, 'little_girl', '꼬마', () => (meta.clears ? `우와, 탑을 ${meta.clears}번이나 정복했다며? 나도 커서 꼭 트레이너가 될 거야!` : '트레이너다! 탑 꼭대기까지 가 봤어? 나도 커서 트레이너가 될 거야!'), undefined, { face: 'up' }),
        npc('h2', 10, 4, 'scientist_2', '퀴즈 조수', '연구원님이 기록을 들여다보시는 동안, 저는 퀴즈를 내요. 한 판 어때요?\n\n실루엣, 울음소리, 타입 문제가 나와요. 맞히면 TP를 드려요. (하루 한도가 있어요)', () => [{ label: '퀴즈 풀기', run: () => setCorner('quiz') }, { label: '다음에', run: () => undefined }], { label: '퀴즈' }),
      ],
    };

    // The smithy and the dig (region maps): people by id, dig walls and ore rocks.
    const treasureWorth = () => digWorth(meta);
    const special: Record<string, (n: RegionNpc) => Talk> = {
      // 투발 장인: the first visit gives a little ore (the pickaxe is sold at 노점 거리 since 2026-12); then the forge.
      smith: n => {
        if (!flags.has('smithhi')) {
          setFlag('smithhi');
          updateSlot(s => { const fo = forgeOf(s.meta); fo.ore.iron = (fo.ore.iron ?? 0) + 2; fo.ore.coal = (fo.ore.coal ?? 0) + 2; });
          sfx('buy');
          return talk(n.gfx, n.name, `대장간은 처음인가? 쇠는 두드릴수록 단단해지지. 사람도, 포켓몬도 마찬가지고.\n\n자, 첫 손님에게 주는 걸세. (철광석 2개, 석탄 2개를 받았다.)\n\n${flags.has('tool:pickaxe') ? '곡괭이도 있군. 지하 발굴장의 광맥을 캐 오게.' : '광석을 직접 캐려면 곡괭이가 있어야 하네. 광장 북동쪽 노점 거리의 도구 노점에서 팔지.'} 발굴장은 우리 집 옆 비탈길로 내려가면 바로야.\n\n재료가 모이면 와서 모루 앞에 서게. 만든 물건은 TP를 받고 팔 수 있지.`,
            [{ label: '대장일 하기', run: () => setCorner('forge') }, { label: '나중에', run: () => undefined }]);
        }
        return talk(n.gfx, n.name, pointsIn(meta, 'smith') > 0 ? '솜씨가 늘었군. 레벨이 오를 때마다 요령을 하나씩 알려 주지. X 메뉴의 「직업 기술」에서 골라 보게.' : '왔나. 불은 꺼지지 않았네. 뭘 두드려 볼 텐가?', [{ label: '대장일 하기', run: () => setCorner('forge') }, { label: '그만두기', run: () => undefined }]);
      },
      // 낚시의 집 주인: rods, bait and tackle (ui/components/FishShop.tsx)
      fish_shop: n => {
        const t = tackleOf(meta);
        return talk(n.gfx, n.name, !t.rod
          ? '어서 오게, 낚시의 집일세. 낚싯대가 없구먼? 낡은 낚싯대부터 시작해 보게. 호수, 강, 바다마다 사는 포켓몬이 다르다네.\n\n물을 바라보고 말을 걸면 낚시를 할 수 있지. 낚은 포켓몬은 도감에 기록하고 놓아주는 게 이곳 규칙이야.'
          : `왔는가. ${RODS[t.rod]!.name}라… 좋지. 미끼를 달면 귀한 녀석들이 잘 물고, 좋은 낚싯대엔 도구도 달 수 있네.\n\n물마다 주인이 하나씩 있다는 얘기는 들었나? 실력이 늘면 녀석들이 모습을 드러낼 걸세. 폭풍우 치는 날 바다에선… 아니, 그건 직접 보게.`,
          [{ label: '물건 보기', run: () => setCorner('fishshop') }, { label: '그만두기', run: () => undefined }]);
      },
      ug_guide: n => {
        // How the mine is doing: spots open now, and the next one to grow back.
        const spots = region?.[UNDERGROUND]?.npcs.filter(x => x.dig || x.ore) ?? [];
        const now = mineNow(), open = spots.filter(x => isOpen(meta, x.id, now, mineShared[x.id]));
        const next = Math.min(...spots.filter(x => !open.includes(x)).map(x => readyAt(meta, x.id, mineShared[x.id]) - now).filter(t => t > 0));
        const rf = riftAt(now), nr = nextRift(now);
        const riftLine = rf ? `\n\n지금 가운데 깊은 방에 「깊은 균열」이 열렸어요! 은 · 금 · 보석이 섞인 광맥이 ${waitText(rf.end - now)} 뒤에 닫혀요. 서두르세요.` : nr ? `\n\n가끔 가운데 깊은 방에 「깊은 균열」이 열려요. 다음은 ${waitText(nr.start - now)} 뒤쯤일 거예요.` : '';
        const state = `지금 캘 수 있는 곳은 반짝이는 벽 ${open.filter(x => x.dig).length}곳, 광맥 ${open.filter(x => x.ore).length}곳이에요.${Number.isFinite(next) ? ` 다음 자리는 ${waitText(next)} 뒤에 다시 생겨요.` : ''}${riftLine}`;
        return talk(n.gfx, n.name, `지하 발굴장이에요. 누가 캐 간 자리는 잠시 뒤 다시 생겨요. 보통은 10분, 가장 안쪽의 깊은 방은 1시간쯤 걸리고요.\n\n${state}\n\n화석이나 돌, 플레이트 같은 발굴품은 제가 TP로 사 드려요. 구슬은 대장간에서 녹이면 광석이 되고요.`, [
          { label: '광장으로 올라가기', run: () => fastTravel('mauville', MINE_ROAD) },
          { label: '동쪽 사다리는 뭐예요?', run: () => setNotice(talk(n.gfx, n.name, '예전에 쓰던 「뉴보라 발전소」로 내려가는 사다리예요. 전기에 이끌린 포켓몬들이 모여 살지요.\n\n안쪽 복도는 초록색과 파란색 전기 문이 막고 있어요. 바닥의 버튼을 밟으면 같은 색 문이 꺼지고, 대신 다른 색 문이 켜진답니다.')) },
          ...(treasureWorth() > 0 ? [{ label: `발굴품 팔기 (${tpText(treasureWorth())})`, run: () => {
            let got = 0;
            updateSlot(s => { got = sellTreasures(s.meta); });
            sfx('buy');
            setNotice(talk(n.gfx, n.name, `좋은 물건들이네요! ${tpText(got)}에 살게요.`));
          } }] : []),
          { label: '그만두기', run: () => undefined },
        ]);
      },
    };
    const regionSpots: Record<string, Spot[]> = {};
    // 깊은 균열 (game/mine.ts): while one is open, its rich veins stand in the middle deep room.
    const rift = riftAt(mineNow());
    const riftNpcs: RegionNpc[] = rift ? RIFT_SPOTS.map(([x, y], i) => ({ id: `ore_x${i}`, x, y, gfx: 'breakable_rock', name: '', text: '', ore: RIFT_ORES })) : [];
    for (const [key, m] of Object.entries(region ?? {})) {
      const spots: Spot[] = [];
      for (const n of key === UNDERGROUND ? [...m.npcs, ...riftNpcs] : m.npcs) {
        const spot: Spot = { id: n.id, kind: 'npc', x: n.x, y: n.y, gfx: n.gfx, wander: n.wander, face: n.face, talk: () => (special[n.id] ?? (() => talk(n.gfx, n.name, n.text)))(n) };
        const riftVein = /_x\d+$/.test(n.id);
        if (riftVein ? !riftVeinOpen(meta, n.id, mineNow(), mineShared[n.id]) : (n.dig || n.ore) && !isOpen(meta, n.id, mineNow(), mineShared[n.id])) continue;   // worked: grows back later
        if (n.dig) {
          spot.hint = 'check';
          spot.talk = () => talk(undefined, '', isRare(n.id) ? '벽 속 깊은 곳에서 무언가가 눈부시게 반짝인다…' : '벽 속에서 무언가가 반짝인다…', [{ label: '파 본다', run: () => {
            // Players online nearby dig along (같이 파기); they hear about it too.
            const p = me.current;
            const near = p ? visitorsRef.current.filter(v => v.map === p.map && Math.abs(v.x - p.x) + Math.abs(v.y - p.y) <= 8).map(v => v.name) : [];
            void workSpot(n.id, () => {
              if (near.length) room?.send({ t: 'digging', name: myName, map: p!.map });
              setDigSpot({ spot: n.id, first: !meta.works?.dig?.count, rare: isRare(n.id), helpers: near });
            });
          } }, { label: '그만둔다', run: () => undefined }]);
        } else if (n.ore) {
          const kinds = n.ore as Ore[];
          spot.hint = 'check';
          spot.talk = () => {
            const look = riftVein ? '균열 틈으로 드러난 광맥이다. 은빛과 금빛, 보석 같은 빛이 뒤섞여 있다! 균열이 닫히기 전에 캐자.' : isRare(n.id) ? '금빛 줄무늬가 도는 광맥이다. 단단해 보인다.' : '광석이 박힌 바위다. 반짝이는 줄무늬가 보인다.';
            if (!flags.has('tool:pickaxe')) return { name: '', text: `${look}\n\n곡괭이가 있으면 캘 수 있을 것 같다. (곡괭이는 타워 광장 북동쪽 노점 거리의 도구 노점에서 판다.)` };
            return { name: '', text: look, choices: [
              { label: '곡괭이로 캔다', run: () => void workSpot(n.id, () => setVeinSpot({ spot: n.id, kinds, rare: isRare(n.id) })) },
              { label: '그만둔다', run: () => undefined },
            ] };
          };
        }
        spots.push(spot);
      }
      m.signs.forEach((g, i) => spots.push({ id: `sign${i}`, kind: 'sign', x: g.x, y: g.y, talk: () => ({ name: g.door ? '' : m.name, text: g.text }) }));
      regionSpots[key] = spots;
    }
    const all: Record<string, Spot[]> = { ...base, ...regionSpots };
    // 라프라스 연락선: a ferryman on the beach's jetty and on the island's shore, his Lapras on the water below him.
    for (const [map, f] of Object.entries(FERRY)) {
      const toIsland = map === BEACH, [fx, fy] = f.man, [lx, ly] = f.lapras;
      const ferry = (): Talk => {
        const m = currentSlot().meta;
        if (!toIsland) return { name: '연락선 뱃사공', text: '물빛 해변으로 돌아갈 텐가? 돌아가는 길은 공짜일세.', choices: [
          { label: '물빛 해변으로', run: () => { playCry('lapras'); fastTravel(BEACH, FERRY[BEACH].back); } }, { label: '그만둔다', run: () => undefined }] };
        return { name: '연락선 뱃사공', text: `라프라스 등에 타고 남쪽의 외딴 섬까지 건너 주지. 뱃삯은 ${tpText(FERRY_TP)}, 돌아오는 길은 공짜일세.${(m.tp ?? 0) < FERRY_TP ? '\n\n…TP가 모자라 보이는군.' : ''}`,
          choices: (m.tp ?? 0) < FERRY_TP ? undefined : [{ label: `외딴 섬으로 (${tpText(FERRY_TP)})`, run: () => {
            let ok = false;
            updateSlot(s => { ok = payTp(s.meta, FERRY_TP, 'ferry'); });
            if (!ok) { toast('TP가 모자라요.'); return; }
            playCry('lapras');
            fastTravel(ISLAND, FERRY[ISLAND].back);
          } }, { label: '그만둔다', run: () => undefined }] };
      };
      (all[map] ??= []).push(
        { id: 'ferryman', kind: 'npc', x: fx, y: fy, gfx: 'sailor', face: 'up', talk: ferry },
        { id: 'ferry_lapras', kind: 'mon', x: lx, y: ly, species: 'lapras', face: 'down', habitat: 'sea', talk: () => { playCry('lapras'); return ferry(); } },
      );
    }
    // 화산 온천 (game/spa.ts): its keeper, and the rock rim to talk to it from
    (all[VOLCANO] ??= []).push(
      { id: 'spa_keeper', kind: 'npc', x: SPA_KEEPER[0], y: SPA_KEEPER[1], gfx: 'expert_f', face: 'left', talk: () => {
        const bs = bathers(currentSlot().meta);
        return { name: '온천지기', gfx: 'expert_f', text: bs.length ? `자네 포켓몬들이 아주 편해 보이는구먼.\n\n${bs.map(b => `${monName(b.mon)}: ${MOOD_KO[moodOf(b.mon.species)]}`).join('\n')}` : '불꽃산이 데워 주는 온천이라네. 포켓몬을 담가 두면 피로가 싹 풀리지.\n\n물을 싫어하는 녀석도 발은 담그더구먼. 허허.',
          choices: [{ label: '온천에 포켓몬 담그기', run: () => setCorner('spa') }, { label: '그만둔다', run: () => undefined }] };
      } },
      ...SPA_RIM.map(([x, y]) => ({ id: `spa_rim:${x},${y}`, kind: 'npc' as const, x, y, gfx: 'none', hint: 'check' as const, talk: (): Talk => ({ name: '', text: '김이 모락모락 나는 온천이다. 따끈따끈하다.', choices: [{ label: '포켓몬 담그기', run: () => setCorner('spa') }, { label: '그만둔다', run: () => undefined }] }) })),
    );
    // 달빛 숲: by day a fallen log lies across the forest's north-east path; it opens at night (the moon's phase on the sign).
    if (!isNight()) for (const [x, y] of MOON_LOG) (all[FOREST] ??= []).push({ id: `moonlog-${x}`, kind: 'npc', x, y, gfx: 'fallen_log', face: 'down', hint: 'check',
      talk: () => ({ name: '', text: `쓰러진 통나무가 길을 막고 있다. 너머의 숲은 낮에도 어둑하다.\n\n밤이 되면 길이 열린다고 한다. (오늘 밤의 달: ${moonIcon()}${isFullMoon() ? ' 보름달' : ''})` }) });
    // 광장의 하루 · 다우징 · 야생 출몰 (useTownLife): kept off every fixed person, sign, stall and vein (all of them, open or
    // not, and every resident's stop at any hour), so the hidden spots are the same on every device all day.
    const fixed = (map: string) => {
      const set = new Set<string>();
      const put = (x: number, y: number) => { for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) set.add(`${x + dx},${y + dy}`); };
      if (map === 'mauville') { for (const sp of base.mauville) put(sp.x, sp.y); for (const [x, y] of [[14, 8], [20, 21], [55, 8], [32, 25], [32, 26], [36, 49], [12, 21]]) put(x, y); }
      for (const n of region?.[map]?.npcs ?? []) put(n.x, n.y);
      for (const g of region?.[map]?.signs ?? []) put(g.x, g.y);
      if (map === VOLCANO) put(...SPA_KEEPER);
      if (map === UNDERGROUND) { for (const [x, y] of RIFT_SPOTS) put(x, y); put(...LIFT_AT); }
      for (const r of RESIDENTS) for (const st of [...Object.values(r.at), ...Object.values(r.wet ?? {})]) if (st && st.map === map) put(st.x, st.y);
      return set;
    };
    all[UNDERGROUND] = [...(all[UNDERGROUND] ?? []), { id: 'shaftlift', kind: 'npc', x: LIFT_AT[0], y: LIFT_AT[1], gfx: 'none', prefab: 'sh_lift', label: '깊은 갱도', face: 'down', hint: 'check', talk: () => ({ name: '', text: '' }), use: () => { sfx('select'); setCorner('shaft'); } }];
    all[NEWMAUVILLE] = [...(all[NEWMAUVILLE] ?? []),
      ...litBeams(beamOff).flatMap(({ c, x, y }) => [0, 1].map((d): Spot => ({ id: `beam:${c}:${x}:${y + d}`, kind: 'npc', x, y: y + d, gfx: `nm_beam_${c}`, z: 0.01, off: [0, 12], face: 'down', hint: 'check', talk: () => ({ name: '', text: `${BEAM_KO[c]} 전기가 세차게 흐르고 있다. 닿으면 큰일이다!\n\n같은 색의 바닥 버튼을 밟으면 꺼질 것 같다.` }) }))),
      ...BUTTONS[beamOff].map(([x, y]): Spot => ({ id: `button:${x}:${y}`, kind: 'npc', x, y, gfx: 'nm_button', flat: true, hint: 'none', face: 'down', talk: () => ({ name: '', text: '' }) })),
      ...spotsAt(NEWMAUVILLE, 'dynamo').map(([x, y]): Spot => ({ id: `plantgen:${x}`, kind: 'npc', x, y, gfx: 'none', hint: 'check', talk: () => ({ name: '', text: '커다란 발전기가 낮게 웅웅거린다. 지금도 타워 광장에 전기를 보내고 있는 것 같다.\n\n새어 나오는 전기에 이끌려 포켓몬들이 모여드는 모양이다.' }) }))];
    for (const [k, list] of Object.entries(life.build(meta, fixed))) all[k] = [...(all[k] ?? []), ...list];
    for (const [k, list] of Object.entries(home.spots)) all[k] = [...(all[k] ?? []), ...list];
    return all;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slot, notices, dayPhase, region, mineShared, mineTick, home.spots, life.key, beamOff]);

  const settings = useApp(s => s.settings);
  const badgesOn = settings.badges !== false;
  const dexReady = useMemo(() => { const d = dexRewards(meta); return [...d.regions.flatMap(r => r.steps), ...d.shiny.steps].filter(x => x.reached && !x.claimed).length; }, [slot]); // eslint-disable-line react-hooks/exhaustive-deps
  // Friend requests waiting for an answer (online only), looked up now and then.
  const [requests, setRequests] = useState(0);
  const onlineUser = useApp(s => (s.account && !s.account.offline ? s.account.username : null));
  useEffect(() => {
    if (!onlineUser) { setRequests(0); return; }
    const lookUp = () => void api.friends().then(r => setRequests(r.friends.filter(f => f.status === 'received').length), () => undefined);
    lookUp();
    const t = setInterval(lookUp, 120_000);
    return () => clearInterval(t);
  }, [onlineUser]);
  const [travelOpen, setTravelOpen] = useState(false);
  // The phone, opened at one of its apps (menus, 빠른 검색, 오늘).
  const [phone, setPhone] = useState<{ start?: RotomApp; first?: string }>({});
  const openPhone = (start?: RotomApp, first?: string) => { setPhone({ start, first }); setCorner('rotom'); };
  useCloseKey('phone', corner === 'rotom', () => setCorner(null));
  // 옆에 고정 (owner's pick 19): one phone app standing beside the town while you walk (PC only; kept per device)
  const dockable = useDockable();
  const [dock, setDockTo] = useState<RotomApp | 'home' | null>(() => { try { return localStorage.getItem('pt:rotom:dock') as RotomApp | 'home' | null; } catch { return null; } });
  const setDock = (a: RotomApp | 'home' | null) => { setDockTo(a); try { if (a) localStorage.setItem('pt:rotom:dock', a); else localStorage.removeItem('pt:rotom:dock'); } catch { /* private mode */ } };
  const phoneGo = (g: TodayGo) => {
    if ('app' in g) return;
    if ('place' in g) { if (flyTo(g.place)) setCorner(null); return; }
    setCorner('corner' in g ? g.corner : null);
    if ('farm' in g) setManage({ page: g.farm }); else if ('panel' in g) setPanel(g.panel);
  };
  /** The Corviknight taxi to a place, and on to one of its rooms or counters (a room of the place you are in is just a walk: no fare). */
  const flyTo = (to: string, room?: string, at?: { x: number; y: number; dir: 'up' | 'down' | 'left' | 'right' }): boolean => {
    const near = !!room && placeOfMap(here)?.key === to;
    if (!near) {
      let ok = false;
      updateSlot(sl => { ok = rideTaxi(sl.meta, here, to, isNight()); });
      if (!ok) { toast('지금은 택시를 부를 수 없어요.'); return false; }
      playCry('corviknight');
      toast(`아머까오 택시를 타고 ${ro(nodeOf(to)?.name ?? '목적지')} 날아간다!`);
    }
    window.setTimeout(() => {
      if (to === FARM && (!room || room === to)) home.goHome();
      else fastTravel(room ?? to, at ?? ((room ?? to) === UNDERGROUND ? UG_SPAWN : undefined));
    }, near ? 0 : 500);
    return true;
  };
  const [panel, setPanel] = useState<null | 'inbox' | 'feed' | 'refresh' | 'gifts' | 'guide' | 'updates'>(() => (guideGreets(meta) ? 'guide' : null)); // 알림함 (X) / 친구 소식 (Y)
  const menus = useMemo(() => {
    const unread = unreadCount(meta);
    const away = !account || account.offline;
    const fishN = Object.values(meta.fishDex ?? {}).filter(e => e.n).length;
    // Grouped like the games' start menu: my Pokemon and things / life in the plaza / books and records / me.
    const x: MenuItem[] = [
      { id: 'today', group: '바로 가기', icon: '📋', label: '오늘', note: '받을 것 · 열린 것 · 남은 것', run: () => openPhone('today') },
      { id: 'search', group: '바로 가기', icon: '🔍', label: '빠른 검색', note: `메뉴 · 장소 · 게임 · 포켓몬${touchPad() ? '' : ' (Ctrl+K)'}`, run: () => setCorner('search') },
      { id: 'inbox', group: '포켓몬 · 소지품', icon: '🔔', label: '알림함', note: unread ? `새 알림 ${unread}개` : '받은 TP · 달성한 업적', badge: badgesOn ? unread : undefined, run: () => setPanel('inbox') },
      { id: 'mons', group: '포켓몬 · 소지품', icon: '◓', label: '포켓몬 · 트레이닝', note: `박스 ${meta.storage?.mons.length ?? 0}마리`, run: () => go('storage') },
      { id: 'shop', group: '포켓몬 · 소지품', icon: '🛒', label: '소지품 · TP 상점', note: tpText(meta.tp ?? 0), run: () => go('bpshop') },
      { id: 'refresh', group: '포켓몬 · 소지품', icon: '💗', label: '포켓리프레', note: '쓰다듬고 간식 주며 친해지기', run: () => setPanel('refresh') },
      { id: 'passive', group: '포켓몬 · 소지품', icon: '✦', label: '패시브 해금', run: () => go('passives') },
      { id: 'home', group: '광장 생활', icon: '🏡', label: '마이 하우스', note: '관리 모드 · 밭 · 일꾼 · 창고 · 꾸미기', run: () => setManage({ page: 'home' }) },
      { id: 'farmbag', group: '광장 생활', icon: '🎒', label: '농장 창고', note: '농사 창고 · 출하 창고 (Tab)', run: () => home.openBag() },
      { id: 'skills', group: '광장 생활', icon: '🛠️', label: '직업 기술', note: unspentTotal(meta) ? `기술 포인트 ${unspentTotal(meta)}` : '대장장이 · 채광 · 낚시 · 농사 · 탐험가 · 요리사', badge: badgesOn ? unspentTotal(meta) : undefined, run: () => setCorner('skills') },
      { id: 'poffin', group: '광장 생활', icon: '🧁', label: '포핀 만들기', note: `나무열매로 포핀 굽기 · 가진 포핀 ${(meta.poffins ?? []).length}개`, run: () => setCorner('poffin') },
      ...((meta.bike?.own ?? []).length ? [{ id: 'bike', group: '광장 생활', icon: '🚲', label: '자전거', note: riding(meta) ? `${BIKES[riding(meta)!].name} 타는 중 · 내리기` : '타기 (야외에서만)', run: bikeKey }] : []),
      { id: 'sandwich', group: '광장 생활', icon: '🍳', label: '요리', note: mealNow(meta) ? `${POWER[mealNow(meta)!.p].name} · ${mealLeftText(mealNow(meta)!)}` : '샌드위치 · 카레 · 피크닉 요리', run: () => setCorner('sandwich') },
      { id: 'rotom', key: 'phone', group: '광장 생활', icon: '📱', label: '스마트로토무', note: `지도 · 날씨 · 증권 · 원정 · 작업 현황 · ${(meta.tp ?? 0).toLocaleString()} TP`, run: () => openPhone() },
      { id: 'books', group: '도감 · 기록', icon: '📕', label: '도감', note: `포켓몬 ${meta.caught.length}종 · 고유 요소 · 증강 · 낚시`, sub: [
        { id: 'dex', icon: '📕', label: '포켓몬 도감', note: dexReady ? `${meta.caught.length}종 · 받을 보상 ${dexReady}개` : `${meta.caught.length}종`, badge: badgesOn ? dexReady : undefined, run: () => go('dex') },
        { id: 'uniquedex', icon: '✧', label: '고유 요소 도감', note: '이 게임만의 기술 · 특성 · 메가진화 · 리전폼', run: () => go('uniquedex') },
        { id: 'augdex', icon: '◆', label: '증강 도감', run: () => go('augdex') },
        { id: 'sightdex', icon: '📖', label: '통합 도감', note: `장소별 · 목격 ${Object.values(meta.sightings ?? {}).filter(e => e.n).length}종 · 낚시 ${fishN}종 · 출하`, run: () => setCorner('sightdex') },
        { id: 'finder', icon: '🔎', label: '포켓몬 찾기', note: '이름으로 사는 곳 · 때 · 날씨 찾기', run: () => openPhone('find') },
        { id: 'collection', icon: '✨', label: '컬렉션', note: '이로치 도감 · 리본', run: () => go('collection') },
      ] },
      { id: 'logs', group: '도감 · 기록', icon: '🏆', label: '업적 · 기록', note: `업적 ${meta.achievements.length}개 · 등반 · 통계`, sub: [
        { id: 'ach', icon: '🏆', label: '업적 · 칭호', note: `${meta.achievements.length}개 달성`, run: () => go('achievements') },
        { id: 'records', icon: '🏅', label: '기록 · 통계', note: '상징 · 연승', run: () => go('records') },
        { id: 'history', icon: '📜', label: '등반 기록', run: () => go('history') },
      ] },
      ...(guideOver(meta) ? [] : [{ id: 'guide', group: '나', icon: '🧭', label: '시작 길잡이', note: '처음 할 일 · 단계마다 보상', badge: badgesOn ? guideReady(meta).length || undefined : undefined, run: () => setPanel('guide') }]),
      { id: 'me', group: '나', icon: '🪪', label: myName, note: '트레이너 카드 · 아바타', sub: [
        { id: 'card', key: 'card', icon: '🪪', label: '트레이너 카드', note: '대표 포켓몬 · 배지 · 테두리 · 배경', run: () => go('card') },
        { id: 'avatar', icon: '👤', label: '아바타 · 모습', run: () => onAvatar() },
      ] },
      { id: 'updates', group: '나', icon: '📰', label: '업데이트 목록', note: `마지막 업데이트 ${UPDATES[0]!.date.slice(5).replace('-', '/')}`, run: () => setPanel('updates') },
      { id: 'settings', group: '나', icon: '⚙', label: '설정', run: () => go('settings') },
      ...(TRAVEL_ON ? [{ id: 'travel', group: '나', icon: '🗺', label: '빠른 이동', note: '건물 안으로 바로', run: () => setTravelOpen(true) }] : []),
      ...(touchPad() ? [{ id: 'pad', group: '나', icon: '✥', label: '조작 버튼 위치 조정', run: () => editPad(true) }] : []),
      ...(admin ? [{ id: 'admin', group: '나', icon: '🛠', label: '관리자', run: () => go('admin') }] : []),
    ];
    const y: MenuItem[] = [
      { id: 'friends', icon: '👥', label: '친구', note: [invites && `초대 ${invites}개`, requests && `친구 신청 ${requests}개`].filter(Boolean).join(' · ') || (away ? '온라인 전용' : '친구 목록 · 친구 소식'), sub: [
        { id: 'friendlist', icon: '👥', label: '친구 목록', note: [invites && `초대 ${invites}개`, requests && `친구 신청 ${requests}개`].filter(Boolean).join(' · ') || (away ? '온라인 전용' : undefined), badge: badgesOn ? invites + requests : undefined, run: () => go('friends') },
        { id: 'feed', icon: '📰', label: '친구 소식', note: away ? '온라인 전용' : '친구들의 기록 · 업적 · 영입', run: () => setPanel('feed') },
        { id: 'gifts', icon: '🎁', label: '친구 선물', note: away ? '온라인 전용' : '생산물 · 볼 · 가구 · TP 주고받기', run: () => setPanel('gifts') },
      ] },
      { id: 'multi', icon: '🔗', label: '협동 · 대전 방', note: away ? '온라인 전용' : '친구와 등반 · 시설 · 대전', run: () => go('multi') },
      { id: 'battle', icon: '⚔', label: '대전', note: `PvP ${meta.pvp?.wins ?? 0}승 · 고스트 ${meta.ghost?.wins ?? 0}승`, sub: [
        { id: 'pvp', icon: '⚔', label: 'PvP 배틀', note: away ? '온라인 전용' : `${meta.pvp?.wins ?? 0}승 ${meta.pvp?.losses ?? 0}패`, run: () => go('pvp') },
        { id: 'ghost', icon: '👻', label: '고스트 배틀', note: slot.ghostBattle ? '도전 중' : `${meta.ghost?.wins ?? 0}승 ${meta.ghost?.losses ?? 0}패`, run: () => go('ghost') },
        ...(RANKED_OPEN ? [{ id: 'ranked', icon: '🏆', label: '랭크 배틀', run: () => go('ranked') }] : []),
      ] },
      { id: 'trade', icon: '⇄', label: '포켓몬 교환', note: away ? '온라인 전용' : '친구와 박스 포켓몬 주고받기', run: () => go('trade') },
    ];
    const lit = (l: MenuItem[]): boolean => badgesOn && l.some(i => (i.sub ? lit(i.sub) : typeof i.badge === 'number' ? i.badge > 0 : !!i.badge));
    return { x, y, yBadge: lit(y), xBadge: lit(x) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slot, admin, invites, badgesOn, dexReady, requests, account]);

  // Players in the same room show up in town. Talking to one offers card / friend / battle / trade;
  // battle and trade requests go through the shared room, so you don't need to be friends.
  const [cardOf, setCardOf] = useState<string | null>(null);
  const ask = (v: Visitor, kind: Ask['kind']) => {
    const r = room;
    if (!r || !account) return;
    // Get a room code first and send the request over the town room, then move into the new room.
    void api.createRoom('versus').then(({ room: code }) => {
      r.send({ t: 'ask', to: v.id, kind, code, name: myName } satisfies Ask & { t: string; to: string });
      if (kind === 'pvp') enterPvp(code, account.username, myName, 'singles'); else if (kind === 'volley') enterVolleyRoom(code, account.username, myName); else if (kind === 'pleague') enterLeagueRoom(code, account.username, myName, partnerOf(currentSlot().meta)); else enterTrade(code, account.username, myName);
      go(kind === 'pvp' ? 'pvp' : kind === 'volley' ? 'volleyroom' : kind === 'pleague' ? 'leagueroom' : 'trade');
    }, () => toast('방을 만들 수 없어요.'));
  };
  const offline = !account || account.offline;
  // 우두머리 with a friend (useTownLife's 「친구와 함께 배틀하기」): the players on that map, and the invite.
  alphaFriends.list = map => (offline ? [] : visitorsRef.current.filter(v => v.map === map));
  alphaFriends.ask = (v, foe) => {
    const r = room;
    if (!r || !account) return;
    void api.createRoom('versus').then(({ room: code }) => {
      r.send({ t: 'ask', to: v.id, kind: 'alpha', code, name: myName, foe } satisfies Ask & { t: string; to: string });
      enterAlphaRoom(code, account.username, myName, foe);
      go('alpharoom');
    }, () => toast('방을 만들 수 없어요.'));
  };
  // 함께 다니기: walk after another player (Town `follow`); a map change follows them there.
  const [following, setFollowing] = useState<string | null>(null);
  // The one followed went to another map (not a home): go there too, onto the tile they arrived at.
  const followed = following ? visitors.find(v => v.id === following) : undefined;
  useEffect(() => {
    if (!following) return;
    if (!followed) { setFollowing(null); toast('함께 다니던 상대가 보이지 않아 따라가기를 멈췄다.'); return; }
    if (followed.map === here && sameHome(followed.map, followed.home, myHome)) return;
    // home: nobody follows anyone into a home; the island: the ferry is paid on its own (no free ride on someone's heels)
    if (HOME_MAPS.has(followed.map) || onHomeMap(followed.map)) { setFollowing(null); toast(`${iga(followed.name)} 집으로 돌아가서 따라가기를 멈췄다.`); return; }
    if (followed.map === ISLAND && here !== ISLAND && !isUnderwater(here)) { setFollowing(null); toast(`${iga(followed.name)} 외딴 섬으로 건너가서 따라가기를 멈췄다. (라프라스 연락선을 타면 갈 수 있다)`); return; }
    fastTravel(followed.map, { x: followed.x, y: followed.y, dir: followed.dir, low: followed.low });
  }, [followed?.map, followed?.home, following]); // eslint-disable-line react-hooks/exhaustive-deps
  const visitorChoices = (v: Visitor): Talk['choices'] => [
    following === v.id ? { label: '함께 다니기 그만두기', run: () => setFollowing(null) } : { label: '함께 다니기 (따라가기)', run: () => { setFollowing(v.id); room?.send({ t: 'follow', to: v.id, name: myName }); toast(`${v.name}의 뒤를 따라간다. 방향키를 누르면 잠시 혼자 움직이고, 멈추면 다시 따라간다.`); } },
    { label: '트레이너 카드 보기', run: () => setCardOf(v.id) },
    { label: '대전 신청', run: () => ask(v, 'pvp'), disabled: offline },
    { label: '교환 신청', run: () => ask(v, 'trade'), disabled: offline },
    { label: '피카츄 배구 신청', run: () => ask(v, 'volley'), disabled: offline },
    { label: '퍼즐리그 신청', run: () => ask(v, 'pleague'), disabled: offline },
    { label: '친구 신청', run: () => void api.addFriend(v.id).then(() => toast(`${v.name}에게 친구 신청을 보냈어요.`), e => toast((e as Error).message)), disabled: offline },
  ];
  const onAsk = (a: Ask) => {
    if (a.kind === 'alpha') {
      // visitors are each player's own (game/townLife.ts wildNow): join when it is on the map I am on
      const foe = a.foe;
      const seen = isCatchTarget(foe) && foe.place === hereRef.current;
      if (!seen) return;
      setNotice({ name: a.name, text: `${a.name}에게서 함께 싸우자는 신청이 왔다!\n\n우두머리 ${koSpecies(foe.sp)}에게 2마리씩 더블 배틀로 맞선다. 받을까?`, choices: [
        { label: '받는다', run: () => { if (!joinRoomOf('alpha', a.code)) toast('지금은 방에 들어갈 수 없어요.'); } },
        { label: '거절한다', run: () => undefined },
      ] });
      return;
    }
    if (a.kind === 'volley' || a.kind === 'pleague') {
      setNotice({ name: a.name, text: `${a.name}에게서 ${a.kind === 'volley' ? '피카츄 배구' : '퍼즐리그'} 대전 신청이 왔다!\n\n받을까?`, choices: [
        { label: '받는다', run: () => { if (!joinRoomOf(a.kind, a.code)) toast('지금은 방에 들어갈 수 없어요.'); } },
        { label: '거절한다', run: () => undefined },
      ] });
      return;
    }
    const what = a.kind === 'pvp' ? '대전' : '교환';
    setNotice({ name: a.name, text: `${a.name}에게서 ${what} 신청이 왔다!\n\n받을까?`, choices: [
      { label: '받는다', run: () => { if (!account) return; if (a.kind === 'pvp') enterPvp(a.code, account.username, myName); else enterTrade(a.code, account.username, myName); go(a.kind === 'pvp' ? 'pvp' : 'trade'); } },
      { label: '거절한다', run: () => undefined },
    ] });
  };
  useEffect(() => {
    if (!room) return;
    const seen = new Map<string, Visitor & { at: number }>();
    const off = room.on(m => {
      const d = m.data as { t?: string } & Partial<Visitor>;
      if (d.t === 'ask' && (m.data as { to?: string }).to === room.me) { onAsk(m.data as unknown as Ask); return; }
      if (d.t === 'follow' && (m.data as { to?: string }).to === room.me) { toast(`${iga((m.data as { name?: string }).name ?? m.from)} 뒤따라오기 시작했다!`); return; }
      if (d.t === 'mine' && m.from !== room.me) { const spot = (m.data as { spot?: string }).spot; if (spot) setMineShared(x => ({ ...x, [spot]: { takenAt: x[spot]?.takenAt ?? 0, busy: true } })); return; }
      if (d.t === 'raid-gone') { const id = (m.data as { den?: unknown }).den; if (typeof id === 'string' && noteCleared([id])) setMineTick(n => n + 1); return; }
      if (d.t === 'raid') { const c = hearCall(m.from, m.data as object), z = c && zoneOfCall(c.den); if (c && z === me.current?.map) toast(`${iga(c.name)} 이 근처 레이드 존에서 함께할 트레이너를 찾고 있다!`); return; }
      if (d.t === 'digging' && d.map === me.current?.map) { toast(`${iga(d.name ?? m.from)} 근처에서 벽을 파고 있다! 함께 파면 더 잘 파진다.`); return; }
      if (d.t !== 'town' || m.from === room.me) return;
      const fresh = !seen.has(m.from);
      seen.set(m.from, { id: m.from, name: d.name ?? m.from, map: d.map!, x: d.x!, y: d.y!, dir: d.dir!, look: d.look!, home: d.home, low: typeof d.low === 'boolean' ? d.low : undefined, at: Date.now() });
      setVisitors([...seen.values()]);
      if (fresh && me.current) room.send({ t: 'town', ...me.current, ...homeTag(me.current.map), look, name: myName });
    });
    const sweep = setInterval(() => {
      for (const [k, v] of seen) if (Date.now() - v.at > 20000) seen.delete(k);
      setVisitors([...seen.values()]);
      if (me.current) room.send({ t: 'town', ...me.current, ...homeTag(me.current.map), look, name: myName });
    }, 8000);
    return () => { off(); clearInterval(sweep); };
  }, [room, look, myName]); // eslint-disable-line react-hooks/exhaustive-deps

  // Remember where we were (saved now and then, and when leaving the town).
  const saveAt = useRef(0);
  const savePos = () => { const p = me.current; if (p) updateSlot(s => { s.meta.townPos = p; }); };
  useEffect(() => {
    // A reload or a closed tab doesn't unmount: keep the place then too.
    const hide = () => { if (document.visibilityState === 'hidden') savePos(); };
    addEventListener('pagehide', savePos); document.addEventListener('visibilitychange', hide);
    return () => { removeEventListener('pagehide', savePos); document.removeEventListener('visibilitychange', hide); savePos(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const onMove = (p: TownPos) => {
    const mapChanged = me.current?.map !== p.map;
    if (mapChanged) setHere(p.map);
    me.current = p;
    // 뉴보라 발전소: a floor button puts its colour's beams out and the other's on, as the foot comes down on it
    if (p.map === NEWMAUVILLE) { const c = buttonAt(p.x, p.y); if (c && c !== beamRef.current && !mapChanged) setTimeout(() => pressBeam(c), 180); }
    room?.send({ t: 'town', ...p, ...homeTag(p.map), look, name: myName });
    if (mapChanged || Date.now() - saveAt.current > 15000) { saveAt.current = Date.now(); savePos(); }
  };
  const [start] = useState(() => meta.townPos);

  // The PC in a Pokémon Center: your box and the bag.
  const pcAt = (): Talk => ({ name: '', text: `${myName}의 PC를 켰다.\n\n무엇을 할까?`, choices: [
    { label: '포켓몬 박스', run: () => go('storage') },
    { label: '소지품 · TP 상점', run: () => go('bpshop') },
    { label: 'PC를 끈다', run: () => undefined },
  ] });

  return (
    <div className="col" style={{ gap: 6 }}>
      <Town world={world} player={look} follower={here === 'mauville' ? follower : undefined} sense={dowseSense} light={trenchLight} haze={home.haze} visitors={shownVisitors} onMove={onMove} menus={menus} start={start} visitorChoices={visitorChoices} follow={following} notice={notice} pc={pcAt} place={placeOf} hud={home.visiting ? home.hud : <>{home.hud}<GuideChip onOpen={() => setPanel('guide')} /></>} alias={home.alias} warpFix={home.warpFix} useTile={home.useTile} hoverTip={home.hoverTip} roomSkin={home.roomSkin} marks={life.found} bike={bikeOn} onSearch={() => setCorner('search')} onBikeKey={bikeKey} onHotkey={a => { sfx('select'); if (a === 'phone') openPhone(); else go('card'); }} weather={k => (OUTDOOR_WX.has(k) ? placeWeather(k) : home.weather(k))} fish={fishHere} />
      {home.windows}
      {manage && <Suspense fallback={<Opening />}><Manage key={manage.page + (manage.at ?? '')} page={manage.page} at={manage.at} placeAhead={home.placeAhead} onDecorate={home.decorate ? () => { setManage(null); home.setMoving(null); home.decorate!(); } : undefined} move={{ here, moving: home.moving, setMoving: home.setMoving, nudge: home.nudge, visiting: false }} onVisit={(o, v) => { setManage(null); home.setMoving(null); home.visitFarm(o, v); }} onClose={() => { setManage(null); home.setMoving(null); }} /></Suspense>}
      <Suspense fallback={<Opening />}>
      {corner === 'slots' && <SlotMachine onClose={() => setCorner(null)} />}
      {(corner === 'prizes' || corner === 'capsule') && <PrizeCounter {...(corner === 'capsule' ? { at: 'capsule' as const } : {})} onClose={() => setCorner(null)} />}
      {corner === 'stocks' && <StockBoard onClose={() => setCorner(null)} />}
      {corner === 'search' && <QuickSearch onClose={() => setCorner(null)} here={here} menus={menus} fly={flyTo} openPhone={a => openPhone(a as RotomApp)} openHome={t => setManage({ page: t as FarmPage })} openMon={sp => openPhone('find', sp)} />}
      {corner === 'rotom' && <SmartRotom key={(phone.start ?? '') + (phone.first ?? '')} start={phone.start} first={phone.first} onClose={() => setCorner(null)} here={here} wild={lifeRef.current?.wild() ?? []}
        onTaxi={to => { if (flyTo(to)) setCorner(null); }}
        onGo={phoneGo} pin={dockable ? { pinned: false, toggle: a => { setDock(a ?? 'home'); setCorner(null); } } : undefined} />}
      {dockable && dock && <SmartRotom key="dock" start={dock === 'home' ? undefined : dock} onClose={() => setDock(null)} here={here} wild={() => lifeRef.current?.wild() ?? []}
        onTaxi={to => { flyTo(to); }} onGo={phoneGo} pin={{ pinned: true, onApp: a => setDock(a ?? 'home'), toggle: a => { setDock(null); openPhone(a ?? undefined); } }} />}
      {corner === 'voltorb' && <VoltorbFlip onClose={() => setCorner(null)} />}
      {corner === 'memory' && <MemoryGame onClose={() => setCorner(null)} />}
      {corner === 'race' && <RaceGame onClose={() => setCorner(null)} />}
      {corner === 'highlow' && <HighLow onClose={() => setCorner(null)} />}
      {corner === 'cards' && <GamePick title="🂡 카드 창구" text="어느 자리에 앉을까요?" ids={CARD_GAMES} onPick={setCorner} onClose={() => setCorner(null)}
        friends={getState().account?.offline === false ? { tcg: openTcg, blackjack: () => openRoom('blackjack'), holdem: () => openRoom('holdem') } : undefined} />}
      {corner === 'machines' && <GamePick title="🕹️ 게임기" wide text="무료로 하고, 결과만큼 TP를 받아요." ids={MACHINE_GAMES.filter(id => !inPick(id))} onPick={id => (id === 'maze' || id === 'maze2' || id === 'party' ? go(id) : setCorner(id))} onClose={() => setCorner(null)}
        friends={getState().account?.offline === false ? { volley: () => openRoom('volley'), pleague: () => openRoom('pleague'), golf: () => openRoom('golf'), rhythm: openRhythm, hide: () => openRoom('hide'), party: () => { void import('../components/party/open').then(m => m.createParty()); }, maze: () => { void import('../components/maze/open').then(m => m.createMaze()); }, maze2: () => { void import('../components/maze/open').then(m => m.createMaze(2)); }, auto: () => { void import('../components/auto/open').then(m => m.createAuto()); } } : undefined} />}
      {corner === 'puzzles' && <GamePick title="🧩 퍼즐" text="빨리 풀수록 TP를 더 받아요." ids={PUZZLE_GAMES} onPick={setCorner} onClose={() => setCorner(null)} />}
      {corner === 'blackjack' && <Blackjack onClose={() => setCorner(null)} />}
      {corner === 'holdem' && <Holdem onClose={() => setCorner(null)} />}
      {corner === 'mahjong' && <Mahjong onClose={() => setCorner(null)} />}
      {corner === 'quiz' && <Quiz onClose={() => setCorner(null)} />}
      {corner === 'fishing' && <FishingGame pool={fishAt} onClose={() => setCorner(null)} />}
      {corner === 'fishshop' && <FishShop onClose={() => setCorner(null)} />}
      {corner === 'bikeshop' && <BikeShop onClose={() => setCorner(null)} />}
      {stall && <Bazaar stall={stall} onClose={() => setStall(null)} />}
      {corner === 'fishdex' && <UnifiedDex start="fish" onClose={() => setCorner(null)} />}
      {corner === 'sightdex' && <UnifiedDex onClose={() => setCorner(null)} />}
      {corner === 'skills' && <SkillWindow onClose={() => setCorner(null)} />}
      {corner === 'wheel' && <BallRoulette onClose={() => setCorner(null)} />}
      {corner === 'sicbo' && <DittoDice onClose={() => setCorner(null)} />}
      {corner === 'crash' && <GiratinaCrash onClose={() => setCorner(null)} />}
      {corner === 'toto' && <TotoGame onClose={() => setCorner(null)} />}
      {corner === 'cafe' && <CafeGame onClose={() => setCorner(null)} pantry={() => allGoods(homeOf(structuredClone(currentSlot().meta))) as Record<string, number>}
        onPantryUsed={used => updateSlot(s => { const h = homeOf(s.meta); for (const [k, n] of Object.entries(used)) takeGood(h, k as GoodId, n ?? 0); })} />}
      {corner === 'picross' && <PicrossGame onClose={() => setCorner(null)} />}
      {corner === 'pokepedia' && <PokepediaGame onClose={() => setCorner(null)} />}
      {corner === 'typespeed' && <TypeSpeedGame onClose={() => setCorner(null)} />}
      {corner === 'worddict' && <WordDictGame onClose={() => setCorner(null)} />}
      {corner === 'shisen' && <ShisenGame onClose={() => setCorner(null)} />}
      {corner === 'pokedoku' && <PokedokuGame onClose={() => setCorner(null)} />}
      {corner === 'pokepips' && <PokepipsGame onClose={() => setCorner(null)} />}
      {corner === 'spa' && <SpaWindow onClose={() => setCorner(null)} />}
      {corner === 'sandwich' && <SandwichWindow onClose={() => setCorner(null)} />}
      {corner === 'poffin' && <PoffinWindow onClose={() => setCorner(null)} />}
      {corner === 'shuffle' && <ShuffleGame onClose={() => setCorner(null)} />}
      {corner === 'sketch' && <SketchGame onClose={() => setCorner(null)} />}
      {corner === 'hide' && <HideGame onClose={() => setCorner(null)} onFriends={getState().account?.offline === false ? () => openRoom('hide') : undefined} />}
      {corner === 'shaft' && <ShaftStart onClose={() => setCorner(null)} onFriends={getState().account?.offline === false ? openShaft : undefined} />}
      {corner === 'tcg' && <TcgGame onClose={() => setCorner(null)} onFriends={getState().account?.offline === false ? openTcg : undefined} />}
      {corner === 'rhythm' && <RhythmGame onClose={() => setCorner(null)} onFriends={getState().account?.offline === false ? openRhythm : undefined} />}
      {corner === 'golf' && <GolfGame onClose={() => setCorner(null)} onFriends={getState().account?.offline === false ? () => openRoom('golf') : undefined} />}
      {corner === 'pleague' && <PuzzleLeagueGame onClose={() => setCorner(null)} />}
      {corner === 'defense' && <DefenseGame onClose={() => setCorner(null)} />}
      {corner === 'auto' && <AutoBattleGame onClose={() => setCorner(null)} onFriends={getState().account?.offline === false ? () => { void import('../components/auto/open').then(m => m.createAuto()); } : undefined} />}
      {corner === 'volley' && <VolleyGame onClose={() => setCorner(null)} />}
      {corner === 'athlon' && <AthlonGame onClose={() => setCorner(null)} />}
      {corner === 'scout' && <Scout onClose={() => setCorner(null)} />}
      {corner === 'tpbook' && <TpBook onClose={() => setCorner(null)} />}
      {corner === 'forge' && <Forge onClose={() => setCorner(null)} />}
      {corner === 'homeforge' && <Forge place="home" onClose={() => setCorner(null)} />}
      </Suspense>
      {raidCatch && <Suspense fallback={<Opening />}><RaidCatch onClose={() => setRaidCatch(false)} /></Suspense>}
      {catching && <Suspense fallback={<Opening />}><CatchGame {...catching} at={me.current?.map === catching.place ? { x: me.current.x, y: me.current.y } : null} onClose={() => setCatching(null)} /></Suspense>}
      {obstacle && <Suspense fallback={<Opening />}><ObstacleGame o={obstacle.o} onClose={() => setObstacle(null)} onDone={() => {
        const { o, map } = obstacle;
        let r: ReturnType<typeof clearObstacle> = null;
        updateSlot(s => { r = clearObstacle(s.meta, o, map); });
        setObstacle(null);
        const res = r as ReturnType<typeof clearObstacle>;
        if (!res) return;
        townFx(map, o.x, o.y, res.mon ? 'shiny' : 'dig_find');
        setNotice({ name: '', text: `${OBSTACLE_NAME[o.kind]}${o.kind === 'rock' ? '가 깨졌다' : o.kind === 'boulder' ? '를 밀어냈다' : '을 헤쳤다'}! 그 자리에서 ${eul(lootText(res.loot))} 찾았다!${res.mon ? `\n\n앗, 뒤에 숨어 있던 ${iga(koSpecies(res.mon))} 모습을 드러냈다!` : ''}${res.lvUp ? `\n\n${levelUpText('explorer', res.lvUp)}` : ''}${res.mineUp ? `\n\n${levelUpText('miner', res.mineUp)}` : ''}` });
      }} /></Suspense>}
      {digSpot && <Suspense fallback={<Opening />}><Dig spot={digSpot.spot} first={digSpot.first} rare={!!digSpot.rare} helpers={digSpot.helpers} onEnd={() => spotDone(digSpot.spot)} onClose={() => setDigSpot(null)} /></Suspense>}
      {veinSpot && <Suspense fallback={<Opening />}><Vein kinds={veinSpot.kinds} rare={veinSpot.rare} onEnd={() => spotDone(veinSpot.spot)} onClose={() => setVeinSpot(null)} /></Suspense>}
      {cardOf && <Suspense fallback={<Opening />}><FriendCard username={cardOf} onClose={() => setCardOf(null)} /></Suspense>}
      {panel === 'inbox' && <Inbox onClose={() => setPanel(null)} />}
      {panel === 'gifts' && <Suspense fallback={<Opening />}><GiftsWindow onClose={() => setPanel(null)} /></Suspense>}
      {panel === 'refresh' && <Suspense fallback={<Opening />}><RefreshWindow onClose={() => setPanel(null)} /></Suspense>}
      {panel === 'guide' && <GuideWindow here={here} onClose={() => setPanel(null)} onGo={g => flyTo(g.to, g.room, g.at)} />}
      {panel === 'updates' && <Updates onClose={() => setPanel(null)} />}
      {panel === 'feed' && <FriendFeed onClose={() => setPanel(null)} />}
      {travelOpen && (
        <Modal title="빠른 이동" onClose={() => setTravelOpen(false)}>
          <div className="col" data-numkeys style={{ gap: 6 }}>
            {TRAVEL.map(([map, label, note]) => (
              <button key={map} className="btn" style={{ display: 'flex', justifyContent: 'space-between' }} onClick={() => { setTravelOpen(false); fastTravel(map, map === UNDERGROUND ? UG_SPAWN : undefined); }}>
                <span>{label}</span><span className="muted" style={{ fontSize: 12 }}>{note}</span>
              </button>
            ))}
          </div>
        </Modal>
      )}
      {room && <span className="muted" style={{ fontSize: 11 }}>{getRoom() ? `방 ${room.code}에 있는 사람들이 광장에 보여요.` : '지금 접속한 사람들이 광장에 보여요.'}</span>}
    </div>
  );
}
