import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';
import { registerPwa } from './ui/pwa';

void registerPwa();

createRoot(document.getElementById('root')!).render(<App />);
