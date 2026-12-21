// A beat between two steps of a minigame (owner's call: nothing jumps straight to the next step or window).
// While a beat runs the game takes no input and the step's buttons are disabled; once it is over only a NEW press counts
// (keydown handlers ignore `e.repeat`, so a key or finger still held from before never carries over).
import { useEffect, useMemo, useRef, useState } from 'react';
import { holdInput } from './inputGuard';

/** How long the usual beats last (ms). */
export const BEAT = { short: 600, step: 1000, result: 1300 } as const;

export interface Beat {
  /** Start a beat of `ms` (a longer one already running is kept). `label` = what the game shows meanwhile. */
  start(ms: number, label?: string): void;
  /** A beat is running: ignore input. */
  busy(): boolean;
  /** The label of the running beat (empty when none). */
  label(): string;
  /** 0-1 progress of the running beat (1 when none), for a fade. */
  progress(): number;
  /** End it now (a window closing). */
  clear(): void;
}

export function makeBeat(onChange: () => void = () => undefined, now: () => number = () => performance.now()): Beat & { dispose(): void } {
  let from = 0, until = 0, text = '';
  let timer: ReturnType<typeof setTimeout> | undefined;
  return {
    start(ms, label = '') {
      const t = now();
      if (until - t >= ms) return;
      from = t; until = t + ms; text = label;
      holdInput(Math.min(ms, 700)); // the press that ended the step can't take the next one (window-wide)
      clearTimeout(timer);
      timer = setTimeout(() => { text = ''; onChange(); }, ms + 16);
      onChange();
    },
    busy: () => now() < until,
    label: () => (now() < until ? text : ''),
    progress: () => (now() >= until ? 1 : Math.max(0, (now() - from) / Math.max(1, until - from))),
    clear() { until = 0; text = ''; clearTimeout(timer); onChange(); },
    dispose() { clearTimeout(timer); },
  };
}

/** The beat of one component (re-renders when a beat starts and ends). */
export function useBeat(): Beat {
  const [, force] = useState(0);
  const alive = useRef(true);
  const beat = useMemo(() => makeBeat(() => { if (alive.current) force(n => (n + 1) % 1e6); }), []);
  useEffect(() => { alive.current = true; return () => { alive.current = false; beat.dispose(); }; }, [beat]);
  return beat;
}
