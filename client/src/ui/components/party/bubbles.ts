// The bubbles players show (8, look.ts `EMOTES`): over their Pokemon on the board and in a minigame.
import { useEffect, useRef } from 'react';
import { EMOTES } from './look';
import type { Stage } from './stage';
export function useBubbles(emotes: { seat: number; id: string; n: number }[], stage: () => Stage | null) { const last = useRef(0); useEffect(() => { const s = stage(); if (!s) return; s.emoteAt ??= bubblePic; for (const e of emotes) if (e.n > last.current) { last.current = e.n; s.emote[e.seat] = { id: e.id, till: s.t + 2.4 }; } }, [emotes, stage]); }
let sheet: HTMLImageElement | null = null;
/** the games' own balloon over a Pokemon */
function bubblePic(g: CanvasRenderingContext2D, id: string, x: number, y: number, k: number) { if (!sheet) { sheet = new Image(); sheet.src = import.meta.env.BASE_URL + 'town/emote_follow.png'; } const e = EMOTES[Number(id)]; if (!e || !sheet.complete || !sheet.naturalWidth) return; const f = Math.floor(performance.now() / 260) % 2, s = 44; g.imageSmoothingEnabled = false; g.globalAlpha = k; g.drawImage(sheet, (e.i * 2 + f) * 16, 0, 16, 16, x - s / 2, y - s, s, s); g.globalAlpha = 1; }

