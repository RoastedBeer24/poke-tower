import { watchConnection } from './ui/offline';
import { lazy, Suspense, useEffect, useState } from 'react';
import { installGlobalKeys } from './ui/keys';
import { useApp, go } from './ui/store';
import { restoreSession, startSync } from './ui/save';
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
import { usePwa, hasUpdate, applyUpdate, updateComing } from './ui/pwa';
import { music } from './ui/audio';
import { ErrorBoundary } from './ui/components/ErrorBoundary';
import { setState, getState } from './ui/store';

// Screens past the lobby load when first opened, so the first visit downloads less.
const lazyOf = <M, K extends keyof M>(load: () => Promise<M>, key: K) => lazy(() => load().then(m => ({ default: m[key] as unknown as React.ComponentType })));
const Setup = lazyOf(() => import('./ui/screens/Setup'), 'Setup');
const Starter = lazyOf(() => import('./ui/screens/Starter'), 'Starter');
const RunScreen = lazyOf(() => import('./ui/screens/RunScreen'), 'RunScreen');
const End = lazyOf(() => import('./ui/screens/End'), 'End');
const AugDex = lazyOf(() => import('./ui/screens/AugDex'), 'AugDex');
const FacilityScreen = lazyOf(() => import('./ui/screens/Facility'), 'FacilityScreen');
const PvpScreen = lazyOf(() => import('./ui/screens/Pvp'), 'PvpScreen');
const RaidScreen = lazyOf(() => import('./ui/screens/Raid'), 'RaidScreen');
const PyramidScreen = lazyOf(() => import('./ui/screens/Pyramid'), 'PyramidScreen');
const FriendsScreen = lazyOf(() => import('./ui/screens/Friends'), 'FriendsScreen');
const AdminScreen = lazyOf(() => import('./ui/screens/Admin'), 'AdminScreen');
const TradeScreen = lazyOf(() => import('./ui/screens/Trade'), 'TradeScreen');
const LuckRoomScreen = lazyOf(() => import('./ui/screens/LuckRoom'), 'LuckRoomScreen');
const RecordsScreen = lazyOf(() => import('./ui/screens/Records'), 'RecordsScreen');
const PracticeScreen = lazyOf(() => import('./ui/screens/Practice'), 'PracticeScreen');
const WildScreen = lazyOf(() => import('./ui/screens/Wild'), 'WildScreen');
const TogetherScreen = lazyOf(() => import('./ui/screens/Together'), 'TogetherScreen');
const PwtRoomScreen = lazyOf(() => import('./ui/screens/LuckRoom'), 'PwtRoomScreen');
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

  useEffect(() => {
    if (['title', 'auth', 'slots', 'create'].includes(screen)) music('title');
    else if (!['map', 'coop', 'end'].includes(screen)) music('menu');
  }, [screen]);

  useEffect(() => {
    // Only from the title: a slow answer must not pull a player out of what they opened meanwhile.
    void restoreSession().then(ok => ok && ['title', 'auth'].includes(getState().screen) && go('slots'));
    startSocial();
    startSync();
    return watchConnection(setOnline);
  }, []);
  const [online, setOnline] = useState(() => navigator.onLine);

  const settings = useApp(s => s.settings);
  const slotScreens = ['lobby', 'setup', 'starter', 'map', 'end', 'dex', 'achievements', 'history', 'storage', 'bpshop', 'pvp', 'raid', 'friends', 'trade', 'passives', 'card', 'collection', 'admin', 'multi', 'coop', 'augdex', 'facility', 'luckroom', 'houseroom', 'pwtroom', 'records', 'practice', 'wild', 'together', 'pyramid'];
  const current = slotScreens.includes(screen) && needsSlot ? 'title' : screen;

  return (
    <div className={'app' + (settings.colorblind ? ' cb' : '') + (settings.highContrast ? ' hc' : '') + (settings.reduceMotion ? ' rm' : '') + (settings.leftHanded ? ' lh' : '')} style={{ ['--scale' as string]: scale, ['--font-scale' as string]: settings.fontScale ?? 1 }}>
      <ErrorBoundary key={current} onReset={() => setState({ screen: current === 'map' ? 'lobby' : current })}
        onLeave={slotScreens.includes(current) ? () => setState({ screen: current === 'lobby' ? 'slots' : 'lobby', modal: null }) : undefined}
        leaveLabel={current === 'lobby' ? '기록 선택으로' : undefined}>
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
      {current === 'raid' && <RaidScreen />}
      {current === 'pyramid' && <PyramidScreen />}
      {current === 'friends' && <FriendsScreen />}
      {current === 'passives' && <PassiveShop />}
      {current === 'augdex' && <AugDex />}
      {current === 'facility' && <FacilityScreen />}
      {current === 'card' && <CardScreen />}
      {current === 'admin' && <AdminScreen />}
      {current === 'collection' && <CollectionScreen />}
      {current === 'trade' && <TradeScreen />}
      {current === 'luckroom' && <LuckRoomScreen />}
      {current === 'pwtroom' && <PwtRoomScreen />}
      {current === 'records' && <RecordsScreen />}
      {current === 'practice' && <PracticeScreen />}
      {current === 'wild' && <WildScreen />}
      {current === 'together' && <TogetherScreen />}
      {current === 'houseroom' && <HouseRoomScreen />}
      {current === 'multi' && <Multi />}
      {current === 'coop' && <CoopScreen />}
      </Suspense>
      </ErrorBoundary>
      <InviteBar />
      <LinkStatus />
      <SaveSync />
      {!online && <div className="offline-chip" role="status">오프라인 · 기록은 기기에 저장돼요</div>}
      {toastMsg && <div className="toast" role="status">{toastMsg}</div>}
      {updateComing() && screen !== 'map' && screen !== 'coop' && (
        <div className="toast" role="status" style={{ bottom: 'calc(70px + env(safe-area-inset-bottom, 0px))' }}>새 버전을 받는 중이에요… 곧 업데이트할 수 있어요.</div>
      )}
      {hasUpdate() && screen !== 'map' && screen !== 'coop' && (
        <div className="toast" role="status" style={{ bottom: 'calc(70px + env(safe-area-inset-bottom, 0px))' }}>
          새 버전이 있어요. <button className="btn small primary" onClick={applyUpdate}>업데이트</button>
        </div>
      )}
    </div>
  );
}
