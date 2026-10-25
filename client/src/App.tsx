import { watchConnection } from './ui/offline';
import { useEffect, useState } from 'react';
import { installGlobalKeys } from './ui/keys';
import { useApp, go } from './ui/store';
import { restoreSession } from './ui/save';
import { Title } from './ui/screens/Title';
import { Auth } from './ui/screens/Auth';
import { Slots } from './ui/screens/Slots';
import { Create } from './ui/screens/Create';
import { Lobby } from './ui/screens/Lobby';
import { Settings } from './ui/screens/Settings';
import { Setup } from './ui/screens/Setup';
import { Starter } from './ui/screens/Starter';
import { RunScreen } from './ui/screens/RunScreen';
import { End } from './ui/screens/End';
import { Dex, EggShop, Achievements, History, PassiveShop } from './ui/screens/MetaScreens';
import { AugDex } from './ui/screens/AugDex';
import { FacilityScreen } from './ui/screens/Facility';
import { StorageScreen, BpShop } from './ui/screens/Storage';
import { PvpScreen } from './ui/screens/Pvp';
import { RaidScreen } from './ui/screens/Raid';
import { FriendsScreen } from './ui/screens/Friends';
import { CardScreen, CollectionScreen } from './ui/screens/Card';
import { AdminScreen } from './ui/screens/Admin';
import { TradeScreen } from './ui/screens/Trade';
import { InviteBar } from './ui/components/InviteBar';
import { startSocial } from './ui/social';
import { Multi } from './ui/screens/Multi';
import { CoopScreen } from './ui/screens/CoopScreen';
import { usePwa, hasUpdate, applyUpdate } from './ui/pwa';
import { music } from './ui/audio';
import { ErrorBoundary } from './ui/components/ErrorBoundary';
import { setState } from './ui/store';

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
    void restoreSession().then(ok => ok && go('slots'));
    startSocial();
    return watchConnection(setOnline);
  }, []);
  const [online, setOnline] = useState(() => navigator.onLine);

  const settings = useApp(s => s.settings);
  const slotScreens = ['lobby', 'setup', 'starter', 'map', 'end', 'dex', 'eggshop', 'achievements', 'history', 'storage', 'bpshop', 'pvp', 'raid', 'friends', 'trade', 'passives', 'card', 'collection', 'admin', 'multi', 'coop', 'augdex', 'facility'];
  const current = slotScreens.includes(screen) && needsSlot ? 'title' : screen;

  return (
    <div className={'app' + (settings.colorblind ? ' cb' : '') + (settings.highContrast ? ' hc' : '') + (settings.reduceMotion ? ' rm' : '') + (settings.leftHanded ? ' lh' : '')} style={{ ['--scale' as string]: scale, ['--font-scale' as string]: settings.fontScale ?? 1 }}>
      <ErrorBoundary key={current} onReset={() => setState({ screen: current === 'map' ? 'lobby' : current })}>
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
      {current === 'eggshop' && <EggShop />}
      {current === 'achievements' && <Achievements />}
      {current === 'history' && <History />}
      {current === 'storage' && <StorageScreen />}
      {current === 'bpshop' && <BpShop />}
      {current === 'pvp' && <PvpScreen />}
      {current === 'raid' && <RaidScreen />}
      {current === 'friends' && <FriendsScreen />}
      {current === 'passives' && <PassiveShop />}
      {current === 'augdex' && <AugDex />}
      {current === 'facility' && <FacilityScreen />}
      {current === 'card' && <CardScreen />}
      {current === 'admin' && <AdminScreen />}
      {current === 'collection' && <CollectionScreen />}
      {current === 'trade' && <TradeScreen />}
      {current === 'multi' && <Multi />}
      {current === 'coop' && <CoopScreen />}
      </ErrorBoundary>
      <InviteBar />
      {!online && <div className="offline-chip" role="status">오프라인 · 기록은 기기에 저장돼요</div>}
      {toastMsg && <div className="toast" role="status">{toastMsg}</div>}
      {hasUpdate() && screen !== 'map' && screen !== 'coop' && (
        <div className="toast" role="status" style={{ bottom: 'calc(70px + env(safe-area-inset-bottom, 0px))' }}>
          새 버전이 있어요. <button className="btn small primary" onClick={applyUpdate}>업데이트</button>
        </div>
      )}
    </div>
  );
}
