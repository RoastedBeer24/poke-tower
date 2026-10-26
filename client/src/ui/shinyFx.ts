// Shiny Pokemon: a sparkle burst over the whole screen when one is obtained.
import { AUDIO_BASE } from './audio';
import { getState } from './store';

function sparkleSound() {
  const s = getState().settings;
  const v = Math.max(0, Math.min(1, s.master * s.sfx)) * 0.7;
  if (v <= 0) return;
  try { const a = new Audio(); a.crossOrigin = 'anonymous'; a.src = `${AUDIO_BASE}/se/sparkle.wav`; a.volume = v; void a.play().catch(() => undefined); } catch { /* no audio */ }
}

/** Sparkles over the screen and a sound; `label` shows in the middle (e.g. "색이 다른 포켓몬!"). */
export function celebrateShiny(label = '✦ 색이 다른 포켓몬! ✦') {
  sparkleSound();
  const root = document.createElement('div');
  root.className = 'shiny-burst';
  for (let i = 0; i < 28; i++) {
    const s = document.createElement('i');
    s.textContent = i % 3 ? '✦' : '✧';
    s.style.left = `${50 + (Math.random() - 0.5) * 80}%`;
    s.style.top = `${50 + (Math.random() - 0.5) * 70}%`;
    s.style.animationDelay = `${Math.random() * 0.6}s`;
    s.style.fontSize = `${14 + Math.random() * 26}px`;
    root.appendChild(s);
  }
  const t = document.createElement('b');
  t.textContent = label;
  root.appendChild(t);
  document.body.appendChild(root);
  setTimeout(() => root.remove(), 2600);
}
export { sparkleSound };
