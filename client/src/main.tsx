import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';
import './ui/errlog';
import './ui/tooltip';
import { registerPwa } from './ui/pwa';

void registerPwa();

// Browser tests (e2e/smoke.cjs) open the game with ?e2e and jump between screens through this hook.
if (new URLSearchParams(location.search).has('e2e')) {
  void Promise.all([import('./ui/store'), import('./ui/screens/Facility'), import('./ui/save'), import('./ui/screens/Wild'), import('./game/mon')]).then(([store, fac, save, wild, mon]) => {
    // place(): stand somewhere in the town (re-enters the town screen there).
    const place = (map: string, x: number, y: number) => { store.go('settings'); setTimeout(() => { save.updateSlot(s => { s.meta.townPos = { map, x, y, dir: 'up' }; }); store.go('lobby'); }, 100); };
    const edit = (f: (s: import('./game/types').SaveSlot) => void) => save.updateSlot(f);
    // encounter(): start a wild or trainer battle the way the town does.
    const encounter = (e: import('./ui/screens/Wild').Encounter) => wild.startEncounter(e);
    (window as unknown as { __pt: unknown }).__pt = { go: store.go, getState: store.getState, setState: store.setState, openFacility: fac.openFacility, place, edit, encounter, createMon: mon.createMon };
  });
}

createRoot(document.getElementById('root')!).render(<App />);
