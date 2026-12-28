// Talking to the follower (HGSS style, 개선안 15): what it does depends on the time of day, the day's weather and its
// own types. The follower walks on the plaza only (owner's call, 2026-12). Pure: TownLobby passes the
// time and weather. Emotions = emote_follow.png's balloons (pokeemerald-expansion's FOLLOWER_EMOTION_*).
import { eun, iga } from './battle/josa';
import { species } from './dex';

export const EMO = { happy: 0, neutral: 1, sad: 2, upset: 3, angry: 4, pensive: 5, love: 6, surprise: 7, curious: 8, music: 9 } as const;
export type Phase = 'dawn' | 'day' | 'dusk' | 'night';
export interface PetAt { phase: Phase; weather: 'rain' | 'snow' | null; /** beside the pond */ water?: boolean }
interface Line { t: string; e: number }

/** What a follower thinks of the water: Water types can't wait to get in, Fire / Ground / Rock ones stay at the edge (whoever is
 *  also a Water type loves it all the same), Electric ones are careful, Grass ones drink, Ice ones cool down. */
export type WaterMood = 'love' | 'dread' | 'careful' | 'drink' | 'cool' | 'look';
export function waterMood(sp: string): WaterMood {
  const has = (...ts: string[]) => ts.some(t => (species(sp).types as string[]).includes(t));
  return has('Water') ? 'love' : has('Fire', 'Ground', 'Rock') ? 'dread' : has('Electric') ? 'careful' : has('Grass') ? 'drink' : has('Ice') ? 'cool' : 'look';
}
const WATER: Record<WaterMood, { e: number; lines: (n: string) => string[] }> = {
  love: { e: EMO.music, lines: n => [`${iga(n)} 물가에서 첨벙첨벙 물장구를 치고 있다.`, `${iga(n)} 연못에 들어가고 싶어서 몸을 들썩이고 있다.`, `${iga(n)} 연못물을 한 모금 머금더니 힘차게 내뿜었다!`] },
  dread: { e: EMO.sad, lines: n => [`${iga(n)} 물이 튈까 봐 멀찍이 물러서 있다.`, `${iga(n)} 물가에 멈춰 서서 더는 다가가지 않으려고 한다.`] },
  careful: { e: EMO.pensive, lines: n => [`${iga(n)} 물에 전기가 통할까 봐 조심하고 있다.`] },
  drink: { e: EMO.happy, lines: n => [`${iga(n)} 연못물을 맛있게 마시고 있다.`] },
  cool: { e: EMO.happy, lines: n => [`${iga(n)} 시원한 물가가 마음에 든 모양이다.`] },
  look: { e: EMO.curious, lines: n => [`${iga(n)} 물에 비친 자기 모습을 신기하게 들여다보고 있다.`, `${iga(n)} 잔잔한 물결을 가만히 바라보고 있다.`] },
};
/** Coming to the water's edge: its balloon, and whether it dabbles in the water. */
export const petWater = (sp: string): { e: number; play: boolean } => { const m = waterMood(sp); return { e: WATER[m].e, play: m === 'love' }; };

/** The candidate lines for a follower here; `n` = its name. */
export function petLines(sp: string, n: string, at: PetAt): Line[] {
  const types = species(sp).types as string[];
  const has = (t: string) => types.includes(t);
  const out: Line[] = [];
  if (at.water) { const w = WATER[waterMood(sp)]; return w.lines(n).map(t => ({ t, e: w.e })); }   // beside the pond it talks of nothing else
  const add = (e: number, ...ts: string[]) => { for (const t of ts) out.push({ t, e }); };
  add(EMO.happy, `${iga(n)} 광장 구경에 신이 났다.`, `${iga(n)} 지나가는 사람들을 흥미롭게 바라보고 있다.`); add(EMO.curious, `${iga(n)} 노점 쪽에서 나는 냄새에 코를 킁킁거린다.`);
  // Time of day.
  if (at.phase === 'night') {
    if (has('Ghost') || has('Dark')) add(EMO.happy, `${iga(n)} 밤이 되자 오히려 기운이 넘친다.`);
    else add(EMO.pensive, `${iga(n)} 졸린 듯 눈을 비비고 있다.`, `${iga(n)} 밤하늘의 별을 올려다보고 있다.`);
  } else if (at.phase === 'dawn') add(EMO.happy, `${iga(n)} 아침 공기를 크게 들이마신다.`);
  else if (at.phase === 'dusk') add(EMO.pensive, `${iga(n)} 붉게 물든 하늘을 바라보고 있다.`);
  else if (has('Grass') || has('Fire')) add(EMO.happy, `${iga(n)} 따스한 햇볕을 듬뿍 쬐고 있다.`);
  // Weather.
  if (at.weather === 'rain') {
    if (has('Water') || has('Grass')) add(EMO.music, `${iga(n)} 빗방울을 맞으며 콧노래를 부르고 있다.`, `${iga(n)} 물웅덩이에서 첨벙첨벙 놀고 있다.`);
    else if (has('Fire')) add(EMO.sad, `${iga(n)} 비를 피해 몸을 잔뜩 웅크렸다.`);
    else add(EMO.neutral, `${iga(n)} 몸을 부르르 떨어 빗물을 털어 냈다.`);
  }
  if (at.weather === 'snow') {
    if (has('Ice')) add(EMO.happy, `${iga(n)} 눈 내리는 날이 너무 좋은 모양이다.`);
    else if (has('Fire')) add(EMO.happy, `${iga(n)} 주위의 눈을 녹이며 걷고 있다.`);
    else add(EMO.surprise, `${iga(n)} 코끝에 내려앉은 눈송이에 깜짝 놀랐다.`);
  }
  return out;
}

/** One line (seeded by `r` in [0, 1)). */
export function petTalk(sp: string, n: string, at: PetAt, r = Math.random()): { text: string; emotion: number } {
  const ls = petLines(sp, n, at);
  const l = ls[Math.min(ls.length - 1, Math.floor(r * ls.length))] ?? { t: `${eun(n)} 기분이 좋아 보인다.`, e: EMO.happy };
  return { text: l.t, emotion: l.e };
}

/** A balloon on its own now and then: the mood of a random line here (or null, most of the time). */
export function petIdle(sp: string, n: string, at: PetAt, r = Math.random()): number | null {
  if (r > 0.35) return null;
  return petTalk(sp, n, at, r / 0.35).emotion;
}
