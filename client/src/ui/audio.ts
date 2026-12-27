import { cryUrl, species } from '../game/dex';
import { monKey } from './assets';
import { getState, subscribeSettings } from './store';

// Music and sound effects stream from PokeRogue's public asset repository.
import { REGIONS } from '../game/regions';
export const AUDIO_BASE = 'https://raw.githubusercontent.com/pagefaultgames/pokerogue-assets/beta/audio';
const ASSETS = AUDIO_BASE;

export const vol = (kind: 'sfx' | 'bgm') => {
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

let battleNo = 0;
export function music(track: string) {
  // Leaving a battle (any non-battle track): the next battle draws a new random favourite.
  if (track !== wanted && !/^battle|^encounter/.test(track) && ![...favPick.values()].includes(track)) battleNo++;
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
let skipJingle = () => {};
/** Cut a playing jingle short (a skipped cut-scene); a resuming jingle brings its track back. */
export const endJingle = () => skipJingle();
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
  skipJingle = () => { if (jingleEl !== el) return; stopJingle(); if (resume) music(back || wanted); };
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
type Sfx = 'select' | 'confirm' | 'door' | 'jump' | 'hit' | 'super' | 'weak' | 'faint' | 'heal' | 'ball' | 'catch' | 'level' | 'error' | 'statup' | 'statdown' | 'buy' | 'flee' | 'shiny';
const FILES: Partial<Record<Sfx, string>> = {
  hit: 'hit', super: 'hit_strong', weak: 'hit_weak', faint: 'faint', heal: 'restore', ball: 'pb_throw', catch: 'pb_catch',
  level: 'level_up', statup: 'stat_up', statdown: 'stat_down', buy: 'buy', flee: 'flee', shiny: 'sparkle',
};
const cache: Record<string, HTMLAudioElement> = {};

let ctx: AudioContext | null = null;
function synth(kind: 'select' | 'confirm' | 'error' | 'door' | 'jump', v: number) {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    return;
  }
  const seq: Record<string, [number, number][]> = { select: [[880, 0.04]], confirm: [[660, 0.05], [990, 0.07]], error: [[200, 0.12]], door: [[330, 0.03], [220, 0.06]], jump: [[440, 0.03], [660, 0.03], [880, 0.05]] };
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

/** A crowd cheering (filtered noise that swells and fades), for tournament finals. */
export function cheer(sec = 2.6) {
  const v = vol('sfx');
  if (v <= 0) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    return;
  }
  const n = Math.floor(ctx.sampleRate * sec);
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buf.getChannelData(0);
  // Noise with a slow random "voices" flutter.
  let flutter = 0;
  for (let i = 0; i < n; i++) { if (i % 800 === 0) flutter = 0.6 + Math.random() * 0.4; d[i] = (Math.random() * 2 - 1) * flutter; }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass'; bp.frequency.value = 1100; bp.Q.value = 0.6;
  const g = ctx.createGain();
  const t = ctx.currentTime;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v * 0.35, t + 0.5);
  g.gain.setValueAtTime(v * 0.35, t + sec * 0.55);
  g.gain.exponentialRampToValueAtTime(0.0001, t + sec);
  src.connect(bp).connect(g).connect(ctx.destination);
  src.start(t);
}

export function sfx(kind: Sfx) {
  const v = vol('sfx');
  if (v <= 0) return;
  const file = FILES[kind];
  if (!file) return synth(kind as 'select' | 'confirm' | 'error' | 'door' | 'jump', v);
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

/** Battle music is chosen per content (the climb, each battle facility, PvP...), never for the whole game at once. */
export const BGM_CONTENTS: [string, string][] = [
  ['climb', '탑 등반'], ['coop', '협동 등반'], ['tower', '배틀타워'], ['house', '배틀하우스'], ['factory', '배틀팩토리'], ['roulette', '배틀룰렛'],
  ['adversity', '하나의 난관'], ['pwt', '포켓몬 월드 토너먼트'], ['luck', '완전 운빨 대전'], 
  ['pvp', '대전 · 연습 대전'], ['ghost', '고스트 배틀'], ['legend', '전설 보스전'], ['maze', '시공의 미궁'],
];
/** Which content the current screen belongs to. */
export function bgmContent(): string {
  const st = getState();
  const fac = st.slot !== null ? st.slots[st.slot]?.facility?.id : undefined;
  switch (st.screen) {
    case 'facility': return fac ?? 'tower';
    case 'houseroom': return 'house';
    case 'luckroom': return 'luck';
    case 'pwtroom': return 'pwt';
    case 'coop': return 'coop';
    case 'ghost': return 'ghost';
    case 'legend': return 'legend';
    case 'maze': case 'mazeroom': return 'maze';
    case 'pvp': case 'multi': case 'practice': case 'alpha': return 'pvp';
    default: return 'climb';
  }
}
/** A content's choice ('' automatic, '*fav', or a track); the old single setting is every content's starting value. */
export const battleBgmOf = (content: string) => { const st = getState().settings; return st.battleBgms?.[content] ?? st.battleBgm ?? ''; };

/** The player's own battle music for this content, or null for the automatic choice. A random favourite stays put per battle. */
const favPick = new Map<string, string>();
export function chosenBattleTrack(key: string, content = bgmContent()): string | null {
  const st = getState().settings;
  const pick = battleBgmOf(content);
  if (!pick) return null;
  if (pick !== '*fav') return pick;
  const favs = st.bgmFavs ?? [];
  if (!favs.length) return null;
  if (!favPick.has(key)) { if (favPick.size > 20) favPick.clear(); favPick.set(key, favs[Math.floor(Math.random() * favs.length)]); }
  return favPick.get(key)!;
}
/** What is playing now (to come back to after a preview). */
export const nowPlaying = () => wanted;

export function battleTrack(opts: { kind: string; region: string; stage: number; legendary?: boolean; pvp?: boolean; sprite?: string; species?: string; key?: string }): string {
  const mine = chosenBattleTrack(opts.key ?? `${opts.kind}:${opts.stage}:${opts.sprite ?? ''}:${opts.species ?? ''}:${battleNo}`);
  if (mine) return mine;
  // A trainer with a theme of their own always gets it.
  const own = opts.kind !== 'wild' && opts.sprite ? trainerTrack(opts.sprite) : null;
  if (own) return own;
  if (opts.pvp) return opts.stage >= 11 ? 'battle_final' : 'battle_rival_3';
  if (opts.kind === 'wild') return opts.legendary ? (opts.species && legendaryTrack(opts.species)) || 'battle_legendary_kanto' : opts.stage >= 6 ? 'battle_wild_strong' : 'battle_wild';
  if (opts.kind === 'npc') return VILLAIN[opts.region] ?? 'battle_trainer';
  if (opts.kind === 'boss') {
    if (opts.stage >= 10) return CHAMPION[opts.region] ?? 'battle_final';
    if (opts.stage === 9) return ELITE.has(opts.region) ? `battle_${opts.region}_elite` : 'battle_hoenn_elite';
    return GYM.has(opts.region) ? `battle_${opts.region}_gym` : 'battle_hoenn_gym';
  }
  return opts.kind === 'elite' ? 'battle_rival' : 'battle_trainer';
}

/** Trainers with a theme of their own (PokeRogue's tracks), by sprite. */
const OWN: Record<string, string> = {
  alder: 'battle_champion_alder', iris: 'battle_champion_iris', geeta: 'battle_champion_geeta', kieran: 'battle_champion_kieran', kukui: 'battle_champion_kukui',
  nemona: 'battle_champion_nemona', colress: 'battle_colress', mustard: 'battle_mustard', oleana: 'battle_oleana', jacinthe: 'battle_jacinthe',
  giovanni: 'battle_rocket_boss', teamrocket: 'battle_rocket_grunt', rocket_grunt_m: 'battle_rocket_grunt', rocket_grunt_f: 'battle_rocket_grunt', giwon_m: 'battle_rocket_grunt', giwon_f: 'battle_rocket_grunt', archer: 'battle_rocket_grunt', ariana: 'battle_rocket_grunt', teammagma: 'battle_aqua_magma_grunt', teamaqua: 'battle_aqua_magma_grunt', teamgalactic: 'battle_galactic_grunt', teamplasma: 'battle_plasma_grunt', teamskull: 'battle_skull_grunt', teamstar: 'battle_star_grunt', macro: 'battle_macro_grunt', aether: 'battle_aether_grunt', maxie: 'battle_aqua_magma_boss', archie: 'battle_aqua_magma_boss',
  cyrus: 'battle_galactic_boss', mars: 'battle_galactic_admin', jupiter: 'battle_galactic_admin', saturn: 'battle_galactic_admin',
  ghetsis: 'battle_plasma_boss', n: 'battle_plasma_boss', lysandre: 'battle_flare_boss', teamflare: 'battle_flare_grunt',
  lusamine: 'battle_aether_boss', guzma: 'battle_skull_boss', plumeria: 'battle_skull_admin', rose: 'battle_macro_boss',
  penny: 'battle_star_boss', giacomo: 'battle_star_admin', ortega: 'battle_star_admin', mela: 'battle_star_admin', atticus: 'battle_star_admin', eri: 'battle_star_admin',
  blue: 'battle_rival', silver: 'battle_rival', bede: 'battle_rival_2', hop: 'battle_rival_2', red: 'battle_final',
};
/** The battle theme of a trainer: their own theme, else their region's gym / Elite Four / champion / villain theme. */
export function trainerTrack(sprite: string): string | null {
  if (OWN[sprite]) return OWN[sprite];
  for (const [id, r] of Object.entries(REGIONS)) {
    if (r.champion.sprite === sprite) return CHAMPION[id] ?? 'battle_final';
    if (r.elite4.some(b => b.sprite === sprite)) return ELITE.has(id) ? `battle_${id}_elite` : 'battle_hoenn_elite';
    if (r.leaders.some(b => b.sprite === sprite)) return GYM.has(id) ? `battle_${id}_gym` : 'battle_hoenn_gym';
    if (r.npcs.some(b => b.sprite === sprite)) return VILLAIN[id] ?? 'battle_rival';
  }
  return null;
}
/** The "a trainer spotted you" theme for a trainer class (facility lobbies play it before the battle). */
export function encounterTrack(sprite: string): string {
  const k = sprite.replace(/_\d+$/, '');
  const pairs: [RegExp, string][] = [[/ace_trainer|veteran|dragon_tamer|striker/, 'encounter_ace_trainer'], [/rich|gentleman|madame|lady/, 'encounter_rich'],
    [/psychic|hex_maniac/, 'encounter_psychic'], [/scientist/, 'encounter_scientist'], [/youngster|school_kid|preschooler/, 'encounter_youngster'],
    [/lass|beauty|aroma|parasol/, 'encounter_lass'], [/hiker|black_belt|worker|roughneck/, 'encounter_roughneck'], [/breeder|pokefan/, 'encounter_pokefan'],
    [/twins/, 'encounter_twins'], [/cyclist|ranger|pilot/, 'encounter_cyclist'], [/clerk/, 'encounter_clerk'], [/backpacker/, 'encounter_backpacker']];
  for (const [re, t] of pairs) if (re.test(k)) return t;
  return trainerTrack(sprite) ? 'encounter_final' : 'encounter_ace_trainer';
}

/** Legendary and mythical Pokemon with a battle theme of their own. */
const LEGEND: [RegExp, string][] = [
  [/^(articuno|zapdos|moltres)galar$/, 'battle_legendary_birds_galar'], [/^(articuno|zapdos|moltres|mewtwo)/, 'battle_legendary_kanto'], [/^mew$/, 'battle_legendary_mew'],
  [/^raikou/, 'battle_legendary_raikou'], [/^entei/, 'battle_legendary_entei'], [/^suicune/, 'battle_legendary_suicune'], [/^lugia/, 'battle_legendary_lugia'], [/^hooh/, 'battle_legendary_ho_oh'],
  [/^(regirock|regice|registeel)$/, 'battle_legendary_regis_g5'], [/^(regieleki|regidrago|regigigas)/, 'battle_legendary_regis_g6'], [/^(kyogre|groudon)/, 'battle_legendary_gro_kyo'],
  [/^ursalunabloodmoon/, 'battle_legendary_loyal_three'], [/^lucariopomona/, 'battle_legendary_ruinous'], [/^rayquaza/, 'battle_legendary_rayquaza'], [/^deoxys/, 'battle_legendary_deoxys'], [/^(uxie|mesprit|azelf)/, 'battle_legendary_lake_trio'],
  [/^(dialga|palkia)origin/, 'battle_legendary_origin_forme'], [/^(dialga|palkia)/, 'battle_legendary_dia_pal'], [/^giratina/, 'battle_legendary_giratina'],
  [/^(heatran|cresselia|darkrai|shaymin|manaphy|phione)/, 'battle_legendary_sinnoh'], [/^arceus/, 'battle_legendary_arceus'],
  [/^(cobalion|terrakion|virizion|keldeo|tornadus|thundurus|landorus|meloetta|genesect|victini)/, 'battle_legendary_unova'],
  [/^(reshiram|zekrom)/, 'battle_legendary_res_zek'], [/^kyurem/, 'battle_legendary_kyurem'], [/^(xerneas|yveltal|zygarde)/, 'battle_legendary_xern_yvel'],
  [/^tapu/, 'battle_legendary_tapu'], [/^(solgaleo|lunala|cosmog|cosmoem)/, 'battle_legendary_sol_lun'], [/^necrozmaultra/, 'battle_legendary_ultra_nec'],
  [/^necrozma(duskmane|dawnwings)/, 'battle_legendary_dusk_dawn'], [/^necrozma/, 'battle_legendary_sol_lun'],
  [/^(nihilego|buzzwole|pheromosa|xurkitree|celesteela|kartana|guzzlord|poipole|naganadel|stakataka|blacephalon)/, 'battle_legendary_ub'],
  [/^(zacian|zamazenta)/, 'battle_legendary_zac_zam'], [/^eternatus/, 'battle_legendary_eternatus_p1'], [/^calyrex/, 'battle_legendary_calyrex'],
  [/^(glastrier|spectrier)/, 'battle_legendary_glas_spec'], [/^(wochien|chienpao|tinglu|chiyu)/, 'battle_legendary_ruinous'],
  [/^(okidogi|munkidori|fezandipiti)/, 'battle_legendary_loyal_three'], [/^ogerpon/, 'battle_legendary_ogerpon'], [/^terapagos/, 'battle_legendary_terapagos'],
  [/^pecharunt/, 'battle_legendary_pecharunt'], [/^(koraidon|miraidon)/, 'battle_legendary_kor_mir'],
];
export function legendaryTrack(species: string): string | null {
  for (const [re, t] of LEGEND) if (re.test(species)) return t;
  return null;
}
