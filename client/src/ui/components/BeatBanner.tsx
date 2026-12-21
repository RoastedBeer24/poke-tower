// The caption of a beat between two minigame steps (ui/beat.ts), over the game's stage.
import type { Beat } from '../beat';

export function BeatBanner({ beat }: { beat: Beat }) {
  const text = beat.label();
  if (!text) return null;
  return <div className="beat-banner" aria-live="polite"><b key={text}>{text}</b></div>;
}
