import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';
import './ui/errlog';
import './ui/tooltip';
import { registerPwa } from './ui/pwa';

void registerPwa();

// Browser tests (e2e/smoke.cjs) open the game with ?e2e and jump between screens through this hook.
if (new URLSearchParams(location.search).has('e2e')) {
  void Promise.all([import('./ui/store'), import('./ui/screens/Facility')]).then(([store, fac]) => {
    (window as unknown as { __pt: unknown }).__pt = { go: store.go, getState: store.getState, openFacility: fac.openFacility };
  });
}

createRoot(document.getElementById('root')!).render(<App />);
