import { cryUrl, species } from '../game/dex';
import { monKey } from './assets';
import { getState, subscribeSettings } from './store';

// Music and sound effects stream from PokeRogue's public asset repository.
export const AUDIO_BASE = 'https://raw.githubusercontent.com/pagefaultgames/pokerogue-assets/beta/audio';
const ASSETS = AUDIO_BASE;

const vol = (kind: 'sfx' | 'bgm') => {
  const s = getState().settings;
  return Math.max(0, Math.min(1, s.master * s[kind]));
};

// ---------------- background music ----------------
let current: HTMLAudioElement | null = null;
let currentTrack = '';
let wanted = '';
let unlocked = false;
let fadeTimer: ReturnType<typeof setInterval> | undefined;

function fade(el: HTMLAudioElement, to: number, ms: number, done?: () => void) {
  const from = el.volume;
  const steps = 12;
  let i = 0;
  const t = setInterval(() => {
    i++;
    el.volume = Math.max(0, Math.min(1, from + ((to - from) * i) / steps));
    if (i >= steps) {
      clearInterval(t);
      done?.();
    }
  }, ms / steps);
  return t;
}

/** Switch the looping background track (no-op if it is already playing). */
let jingleEl: HTMLAudioElement | null = null;
function stopJingle() {
  if (jingleEl) {
    jingleEl.onended = null;
    const el = jingleEl;
    fade(el, 0, 300, () => el.pause());
    jingleEl = null;
  }
}

/** An <audio> fetched with CORS, so the service worker can cache it properly. */
function corsAudio(src: string) {
  const el = new Audio();
  el.crossOrigin = 'anonymous';
  el.src = src;
  return el;
}

export function music(track: string) {
  wanted = track;
  // No music (result screens): stop the track but let a victory jingle finish.
  if (!track) {
    const old = current;
    if (old) fade(old, 0, 400, () => old.pause());
    current = null;
    currentTrack = '';
    return;
  }
  if (!unlocked || (track === currentTrack && !jingleEl)) return;
  stopJingle();
  currentTrack = track;
  const old = current;
  if (old) fade(old, 0, 400, () => old.pause());
  if (!track) {
    current = null;
    return;
  }
  const el = new Audio();
  el.crossOrigin = 'anonymous'; // a CORS response, so the service worker can cache it and serve ranges
  el.src = `${ASSETS}/bgm/${track}.mp3`;
  el.loop = true;
  el.volume = 0;
  current = el;
  // If this track fails (network, autoplay block), forget it so the next call or tap tries again.
  const failed = () => { if (current === el) { current = null; currentTrack = ''; } };
  el.onerror = failed;
  void el.play().then(
    () => {
      clearInterval(fadeTimer);
      fadeTimer = fade(el, vol('bgm'), 600);
    },
    failed,
  );
}

/**
 * Play a jingle once. With `resume` the previous track comes back afterwards (heal, evolution);
 * without it the jingle plays until the next screen picks its own music (victory).
 */
export function jingle(track: string, resume = false) {
  if (!unlocked || vol('bgm') <= 0) return;
  const back = currentTrack;
  stopJingle();
  if (current) {
    const old = current;
    fade(old, 0, 200, () => old.pause());
    current = null;
  }
  currentTrack = '';
  if (!resume) wanted = ''; // a victory jingle ends the battle music; the next screen picks its own
  const el = corsAudio(`${ASSETS}/bgm/${track}.mp3`);
  el.volume = vol('bgm');
  el.loop = false;
  jingleEl = el;
  el.onended = () => {
    jingleEl = null;
    if (resume) music(back || wanted);
  };
  void el.play().catch(() => {
    jingleEl = null;
    if (resume) music(back);
  });
}

// Browsers only allow audio after the first tap / key press.
function unlock() {
  unlocked = true;
  // Also retries the music after a failed start (every tap or key until it plays).
  if (wanted && !current && !jingleEl) music(wanted);
}
window.addEventListener('pointerdown', unlock, { once: false, capture: true });
window.addEventListener('keydown', unlock, { once: false, capture: true });

subscribeSettings(() => {
  if (current) current.volume = vol('bgm');
  if (jingleEl) jingleEl.volume = vol('bgm');
});

// ---------------- sound effects ----------------
type Sfx = 'select' | 'confirm' | 'hit' | 'super' | 'weak' | 'faint' | 'heal' | 'ball' | 'catch' | 'level' | 'error' | 'statup' | 'statdown' | 'buy' | 'flee' | 'shiny';
const FILES: Partial<Record<Sfx, string>> = {
  hit: 'hit', super: 'hit_strong', weak: 'hit_weak', faint: 'faint', heal: 'restore', ball: 'pb_throw', catch: 'pb_catch',
  level: 'level_up', statup: 'stat_up', statdown: 'stat_down', buy: 'buy', flee: 'flee', shiny: 'sparkle',
};
const cache: Record<string, HTMLAudioElement> = {};

let ctx: AudioContext | null = null;
function synth(kind: 'select' | 'confirm' | 'error', v: number) {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    return;
  }
  const seq: Record<string, [number, number][]> = { select: [[880, 0.04]], confirm: [[660, 0.05], [990, 0.07]], error: [[200, 0.12]] };
  let t = ctx.currentTime;
  for (const [f, d] of seq[kind]) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'square';
    o.frequency.value = f;
    g.gain.setValueAtTime(v * 0.1, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + d);
    t += d;
  }
}

export function sfx(kind: Sfx) {
  const v = vol('sfx');
  if (v <= 0) return;
  const file = FILES[kind];
  if (!file) return synth(kind as 'select' | 'confirm' | 'error', v);
  try {
    const base = (cache[file] ??= corsAudio(`${ASSETS}/se/${file}.wav`));
    const el = base.cloneNode() as HTMLAudioElement;
    el.volume = v * 0.6;
    void el.play().catch(() => undefined);
  } catch {
    /* audio unavailable */
  }
}

const cryPre = new Set<string>();
/** Warm the browser cache with a cry so it plays on time. */
export function preloadCry(id: string) {
  const src = `${ASSETS}/cry/${monKey(id)}.m4a`;
  if (cryPre.has(src)) return;
  cryPre.add(src);
  try {
    const el = new Audio();
    el.crossOrigin = 'anonymous';
    el.preload = 'auto';
    el.src = src;
  } catch {
    /* audio unavailable */
  }
}

/** PokeRogue's m4a cries play everywhere (iOS Safari cannot play the PokeAPI ogg files). */
export function playCry(id: string) {
  const v = vol('sfx');
  if (v <= 0) return;
  const num = String(species(id).num);
  const srcs = [...new Set([monKey(id), num])].map(k => `${ASSETS}/cry/${k}.m4a`).concat(cryUrl(id));
  const next = (i: number) => {
    if (i >= srcs.length) return;
    try {
      const el = corsAudio(srcs[i]);
      el.volume = v * 0.45;
      let failed = false;
      const fail = () => { if (!failed) { failed = true; next(i + 1); } };
      el.onerror = fail;
      void el.play().catch(e => (e as Error)?.name === 'NotAllowedError' ? undefined : fail());
    } catch {
      /* audio unavailable */
    }
  };
  next(0);
}

// ---------------- track choice ----------------
const GYM = new Set(['kanto', 'johto', 'hoenn', 'sinnoh', 'unova', 'kalos', 'galar', 'paldea']);
const ELITE = new Set(['hoenn', 'unova', 'kalos', 'alola', 'galar', 'paldea']);
const CHAMPION: Record<string, string> = {
  kanto: 'battle_kanto_champion', johto: 'battle_johto_champion', hoenn: 'battle_hoenn_champion_g6', sinnoh: 'battle_sinnoh_champion',
  unova: 'battle_champion_alder', kalos: 'battle_kalos_champion', alola: 'battle_alola_champion', galar: 'battle_galar_champion', paldea: 'battle_champion_geeta',
};
const VILLAIN: Record<string, string> = {
  kanto: 'battle_rocket_boss', johto: 'battle_rocket_grunt', hoenn: 'battle_aqua_magma_boss', sinnoh: 'battle_galactic_boss',
  unova: 'battle_plasma_boss', kalos: 'battle_flare_boss', alola: 'battle_skull_boss', galar: 'battle_macro_boss', paldea: 'battle_star_boss',
};

export const biomeTrack = (biome: string) => biome.replace(/-/g, '_');

export function battleTrack(opts: { kind: string; region: string; stage: number; legendary?: boolean; pvp?: boolean }): string {
  if (opts.pvp) return opts.stage >= 11 ? 'battle_final' : 'battle_rival_3';
  if (opts.kind === 'wild') return opts.legendary ? 'battle_legendary_kanto' : opts.stage >= 6 ? 'battle_wild_strong' : 'battle_wild';
  if (opts.kind === 'npc') return VILLAIN[opts.region] ?? 'battle_trainer';
  if (opts.kind === 'boss') {
    if (opts.stage >= 10) return CHAMPION[opts.region] ?? 'battle_final';
    if (opts.stage === 9) return ELITE.has(opts.region) ? `battle_${opts.region}_elite` : 'battle_hoenn_elite';
    return GYM.has(opts.region) ? `battle_${opts.region}_gym` : 'battle_hoenn_gym';
  }
  return opts.kind === 'elite' ? 'battle_rival' : 'battle_trainer';
}
