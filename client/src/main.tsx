import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';
import './ui/errlog';
import './ui/tooltip';
import { registerPwa } from './ui/pwa';

void registerPwa();

createRoot(document.getElementById('root')!).render(<App />);
