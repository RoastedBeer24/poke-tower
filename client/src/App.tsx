import { useEffect } from 'react';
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
import { Dex, EggShop, Achievements } from './ui/screens/MetaScreens';
import { Multi } from './ui/screens/Multi';
import { CoopScreen } from './ui/screens/CoopScreen';

export default function App() {
  const screen = useApp(s => s.screen);
  const scale = useApp(s => s.settings.scale);
  const toastMsg = useApp(s => s.toast);
  const needsSlot = useApp(s => s.slot === null || !s.slots[s.slot]);

  useEffect(() => {
    void restoreSession().then(ok => ok && go('slots'));
  }, []);

  const slotScreens = ['lobby', 'setup', 'starter', 'map', 'end', 'dex', 'eggshop', 'achievements', 'multi', 'coop'];
  const current = slotScreens.includes(screen) && needsSlot ? 'title' : screen;

  return (
    <div className="app" style={{ ['--scale' as string]: scale }}>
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
      {current === 'multi' && <Multi />}
      {current === 'coop' && <CoopScreen />}
      {toastMsg && <div className="toast" role="status">{toastMsg}</div>}
    </div>
  );
}
