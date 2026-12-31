import { watchConnection } from './ui/offline';
import { lazy, Suspense, useEffect, useState } from 'react';
import { installGlobalKeys } from './ui/keys';
import { useApp } from './ui/store';
import { startRestore, startSync } from './ui/save';
import { SaveSync } from './ui/components/SaveSync';
import { Title } from './ui/screens/Title';
import { Auth } from './ui/screens/Auth';
import { Slots } from './ui/screens/Slots';
import { Create } from './ui/screens/Create';
import { Lobby } from './ui/screens/Lobby';
import { Settings } from './ui/screens/Settings';
import { InviteBar } from './ui/components/InviteBar';
import { LinkStatus } from './ui/components/LinkStatus';
import { startSocial } from './ui/social';
import { usePwa } from './ui/pwa';
import { UpdateGate } from './ui/components/UpdateGate';
import { AchieveFx } from './ui/components/AchieveFx';
import { AskHost } from './ui/ask';
import { music } from './ui/audio';
import { ErrorBoundary } from './ui/components/ErrorBoundary';
import { setState, toast, getState } from './ui/store';
import { onTickets, ticketsOf, piecesOf, PIECES_PER_TICKET } from './game/tickets';

// Screens past the lobby load when first opened, so the first visit downloads less.
const lazyOf = <M, K extends keyof M>(load: () => Promise<M>, key: K) => lazy(() => load().then(m => ({ default: m[key] as unknown as React.ComponentType })));
const Setup = lazyOf(() => import('./ui/screens/Setup'), 'Setup');
const Starter = lazyOf(() => import('./ui/screens/Starter'), 'Starter');
const RunScreen = lazyOf(() => import('./ui/screens/RunScreen'), 'RunScreen');
const End = lazyOf(() => import('./ui/screens/End'), 'End');
const AugDex = lazyOf(() => import('./ui/screens/AugDex'), 'AugDex');
const UniqueDex = lazyOf(() => import('./ui/screens/UniqueDex'), 'UniqueDex');
const FacilityScreen = lazyOf(() => import('./ui/screens/Facility'), 'FacilityScreen');
const PvpScreen = lazyOf(() => import('./ui/screens/Pvp'), 'PvpScreen');
const RankedScreen = lazyOf(() => import('./ui/screens/Ranked'), 'RankedScreen');
const GhostScreen = lazyOf(() => import('./ui/screens/Ghost'), 'GhostScreen');
const FriendsScreen = lazyOf(() => import('./ui/screens/Friends'), 'FriendsScreen');
const AdminScreen = lazyOf(() => import('./ui/screens/Admin'), 'AdminScreen');
const TradeScreen = lazyOf(() => import('./ui/screens/Trade'), 'TradeScreen');
const LuckRoomScreen = lazyOf(() => import('./ui/screens/LuckRoom'), 'LuckRoomScreen');
const RecordsScreen = lazyOf(() => import('./ui/screens/Records'), 'RecordsScreen');
const AlphaScreen = lazyOf(() => import('./ui/screens/AlphaBattle'), 'AlphaScreen');
const RaidRoomScreen = lazyOf(() => import('./ui/screens/RaidRoom'), 'RaidRoomScreen');
const RaidScreen = lazyOf(() => import('./ui/screens/Raid'), 'RaidScreen');
const LegendScreen = lazyOf(() => import('./ui/screens/LegendBattle'), 'LegendScreen');
const AlphaRoomScreen = lazyOf(() => import('./ui/screens/AlphaRoom'), 'AlphaRoomScreen');
const PwtRoomScreen = lazyOf(() => import('./ui/screens/LuckRoom'), 'PwtRoomScreen');
const AutoRoomScreen = lazyOf(() => import('./ui/screens/AutoRoom'), 'AutoRoomScreen');
const ShaftScreen = lazyOf(() => import('./ui/screens/Shaft'), 'ShaftScreen'), ShaftRoomScreen = lazyOf(() => import('./ui/screens/ShaftRoom'), 'ShaftRoomScreen');
const GolfRoomScreen = lazyOf(() => import('./ui/screens/GolfRoom'), 'GolfRoomScreen'), RhythmRoomScreen = lazyOf(() => import('./ui/screens/RhythmRoom'), 'RhythmRoomScreen'), TcgRoomScreen = lazyOf(() => import('./ui/screens/TcgRoom'), 'TcgRoomScreen');
const MazeScreen = lazy(() => import('./ui/screens/Maze').then(m => ({ default: m.MazeScreen })));
const MazeRoomScreen = lazy(() => import('./ui/screens/MazeRoom').then(m => ({ default: m.MazeRoomScreen })));
const PartyScreen = lazyOf(() => import('./ui/screens/Party'), 'PartyScreen'), PartyRoomScreen = lazyOf(() => import('./ui/screens/Party'), 'PartyRoomScreen');
const HideRoomScreen = lazyOf(() => import('./ui/screens/HideRoom'), 'HideRoomScreen');
const LeagueRoomScreen = lazyOf(() => import('./ui/screens/LeagueRoom'), 'LeagueRoomScreen');
const VolleyRoomScreen = lazyOf(() => import('./ui/screens/VolleyRoom'), 'VolleyRoomScreen');
const RaceRoomScreen = lazyOf(() => import('./ui/screens/RaceRoom'), 'RaceRoomScreen');
const CardRoomScreen = lazyOf(() => import('./ui/screens/CardRoom'), 'CardRoomScreen');
const HouseRoomScreen = lazyOf(() => import('./ui/screens/HouseRoom'), 'HouseRoomScreen');
const Multi = lazyOf(() => import('./ui/screens/Multi'), 'Multi');
const CoopScreen = lazyOf(() => import('./ui/screens/CoopScreen'), 'CoopScreen');
const Dex = lazyOf(() => import('./ui/screens/MetaScreens'), 'Dex');
const Achievements = lazyOf(() => import('./ui/screens/MetaScreens'), 'Achievements');
const History = lazyOf(() => import('./ui/screens/MetaScreens'), 'History');
const PassiveShop = lazyOf(() => import('./ui/screens/MetaScreens'), 'PassiveShop');
const StorageScreen = lazyOf(() => import('./ui/screens/Storage'), 'StorageScreen');
const BpShop = lazyOf(() => import('./ui/screens/Storage'), 'BpShop');
const CardScreen = lazyOf(() => import('./ui/screens/Card'), 'CardScreen');
const CollectionScreen = lazyOf(() => import('./ui/screens/Card'), 'CollectionScreen');

installGlobalKeys();

export default function App() {
  const screen = useApp(s => s.screen);
  const scale = useApp(s => s.settings.scale);
  const toastMsg = useApp(s => s.toast);
  const needsSlot = useApp(s => s.slot === null || !s.slots[s.slot]);
  usePwa();
  // 스카우트 티켓 / 조각 earned (game/tickets.ts): gathered for a moment, then one toast.
  useEffect(() => {
    let t = 0, n = 0, p = 0, why = '';
    return onTickets(g => {
      n += g.tickets; p += g.pieces; why = g.why || why;
      clearTimeout(t);
      t = window.setTimeout(() => {
        const st = getState(), meta = st.slot !== null ? st.slots[st.slot]?.meta : undefined;
        const parts = [p ? `조각 +${p}` : '', n ? `티켓 +${n}` : ''].filter(Boolean).join(' · ');
        if (parts) toast(`🎫 스카우트 ${parts}${why ? ` (${why})` : ''}${meta ? ` · 보유 ${ticketsOf(meta)}장, 조각 ${piecesOf(meta)}/${PIECES_PER_TICKET}` : ''}`);
        n = 0; p = 0; why = '';
      }, 600);
    });
  }, []);

  useEffect(() => {
    if (['title', 'auth', 'slots', 'create'].includes(screen)) music('title');
    else if (!['map', 'coop', 'end'].includes(screen)) music('menu');
  }, [screen]);

  useEffect(() => {
    // A kept login is checked in the background; the game opens only when the player presses 시작하기 (Title.tsx).
    startRestore();
    startSocial();
    startSync();
    return watchConnection(setOnline);
  }, []);
  const [online, setOnline] = useState(() => navigator.onLine);

  const settings = useApp(s => s.settings);
  const slotScreens = ['legend', 'raid', 'raidroom', 'shaft', 'shaftroom', 'party', 'partyroom', 'maze', 'mazeroom', 'maze2', 'maze2room', 'autoroom', 'lobby', 'setup', 'starter', 'map', 'end', 'dex', 'achievements', 'history', 'storage', 'bpshop', 'pvp', 'friends', 'trade', 'passives', 'card', 'collection', 'admin', 'multi', 'coop', 'augdex', 'uniquedex', 'facility', 'luckroom', 'houseroom', 'pwtroom', 'records', 'ranked', 'ghost', 'alpha', 'volleyroom', 'leagueroom', 'raceroom', 'golfroom', 'rhythmroom', 'tcgroom', 'hideroom', 'cardroom'];
  const current = slotScreens.includes(screen) && needsSlot ? 'title' : screen;

  return (
    <div className={'app' + (settings.colorblind ? ' cb' : '') + (settings.highContrast ? ' hc' : '') + (settings.reduceMotion ? ' rm' : '') + (settings.leftHanded ? ' lh' : '')} style={{ ['--scale' as string]: scale, ['--font-scale' as string]: settings.fontScale ?? 1 }}>
      <ErrorBoundary key={current} onReset={() => setState({ screen: current === 'map' ? 'lobby' : current })}
        onLeave={slotScreens.includes(current) ? () => setState({ screen: current === 'lobby' ? 'slots' : 'lobby', modal: null }) : undefined}
        leaveLabel={current === 'lobby' ? '기록 관리로' : undefined}>
      <Suspense fallback={<div className="box" style={{ alignSelf: 'center' }}>불러오는 중...</div>}>
      {current === 'title' && <Title />}
      {current === 'auth' && <Auth />}
      {current === 'slots' && <Slots />}
      {current === 'create' && <Create />}
      {current === 'lobby' && <Lobby />}
      {current === 'settings' && <Settings />}
      {current === 'setup' && <Setup />}
      {current === 'starter' && <Starter />}
      {current === 'map' && <RunScreen />}
      {current === 'end' && <End />}
      {current === 'dex' && <Dex />}
      {current === 'achievements' && <Achievements />}
      {current === 'history' && <History />}
      {current === 'storage' && <StorageScreen />}
      {current === 'bpshop' && <BpShop />}
      {current === 'pvp' && <PvpScreen />}
      {current === 'ranked' && <RankedScreen />}
      {current === 'ghost' && <GhostScreen />}
      {current === 'friends' && <FriendsScreen />}
      {current === 'passives' && <PassiveShop />}
      {current === 'augdex' && <AugDex />}
      {current === 'uniquedex' && <UniqueDex />}
      {current === 'facility' && <FacilityScreen />}
      {current === 'card' && <CardScreen />}
      {current === 'admin' && <AdminScreen />}
      {current === 'collection' && <CollectionScreen />}
      {current === 'trade' && <TradeScreen />}
      {current === 'luckroom' && <LuckRoomScreen />}
      {current === 'pwtroom' && <PwtRoomScreen />}
      {current === 'records' && <RecordsScreen />}
      {current === 'alpha' && <AlphaScreen />}
      {current === 'legend' && <LegendScreen />}
      {current === 'raid' && <RaidScreen />}
      {current === 'raidroom' && <RaidRoomScreen />}
      {current === 'alpharoom' && <AlphaRoomScreen />}
      {current === 'houseroom' && <HouseRoomScreen />}
      {current === 'leagueroom' && <LeagueRoomScreen />}
      {current === 'volleyroom' && <VolleyRoomScreen />}
      {current === 'golfroom' && <GolfRoomScreen />}
      {current === 'shaft' && <ShaftScreen />}
      {current === 'shaftroom' && <ShaftRoomScreen />}
      {current === 'rhythmroom' && <RhythmRoomScreen />}
      {current === 'tcgroom' && <TcgRoomScreen />}
      {current === 'maze' && <MazeScreen key="1" ed={1} />}{current === 'maze2' && <MazeScreen key="2" ed={2} />}
      {current === 'party' && <PartyScreen />}{current === 'partyroom' && <PartyRoomScreen />}
      {current === 'mazeroom' && <MazeRoomScreen key="1" ed={1} />}{current === 'maze2room' && <MazeRoomScreen key="2" ed={2} />}
      {current === 'autoroom' && <AutoRoomScreen />}
      {current === 'hideroom' && <HideRoomScreen />}
      {current === 'raceroom' && <RaceRoomScreen />}
      {current === 'cardroom' && <CardRoomScreen />}
      {current === 'multi' && <Multi />}
      {current === 'coop' && <CoopScreen />}
      </Suspense>
      </ErrorBoundary>
      <InviteBar />
      <LinkStatus />
      <SaveSync />
      {!online && <div className="offline-chip" role="status">오프라인 · 기록은 기기에 저장돼요</div>}
      {toastMsg && <div className="toast" role="status">{toastMsg}</div>}
      <AchieveFx />
      <AskHost />
      <UpdateGate screen={screen} />
    </div>
  );
}
