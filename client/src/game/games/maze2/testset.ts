// The 시험장's own cast: twelve to choose three from, each with four moves it really learns, and the wild ones of the test land by where and how they live.
import type { Temper, World } from './world';
export interface Pick { sp: string; ab: string; item: string; mv: string[]; say: string }
export const PICKS: Pick[] = [
  { sp: 'charizard', ab: 'blaze', item: 'charcoal', mv: ['flamethrower', 'airslash', 'fly', 'dragondance'], say: '날아서 절벽과 물을 넘고, 풀밭을 태운다' },
  { sp: 'swampert', ab: 'torrent', item: 'leftovers', mv: ['earthquake', 'waterfall', 'icebeam', 'rockslide'], say: '깊은 물에서 빠르고, 지진이 둘레를 뒤흔든다' },
  { sp: 'venusaur', ab: 'chlorophyll', item: 'leftovers', mv: ['solarbeam', 'sleeppowder', 'sludgebomb', 'leechseed'], say: '쾌청이면 솔라빔이 바로 나가고 발이 빨라진다' },
  { sp: 'pikachu', ab: 'static', item: 'lightball', mv: ['thunderbolt', 'quickattack', 'irontail', 'thunder'], say: '빠르고, 물에 있는 적에게는 전기가 번진다' },
  { sp: 'gengar', ab: 'cursedbody', item: 'lifeorb', mv: ['shadowball', 'sludgewave', 'phantomforce', 'willowisp'], say: '사라졌다 나타나고, 화상으로 물리 공격을 꺾는다' },
  { sp: 'lucario', ab: 'innerfocus', item: 'lifeorb', mv: ['closecombat', 'aurasphere', 'extremespeed', 'swordsdance'], say: '파동탄은 빗나가지 않고, 신속은 준비 없이 나간다' },
  { sp: 'garchomp', ab: 'roughskin', item: 'rockyhelmet', mv: ['earthquake', 'dragonclaw', 'dig', 'stoneedge'], say: '땅속으로 파고들고, 닿는 적이 도리어 다친다' },
  { sp: 'sylveon', ab: 'pixilate', item: 'leftovers', mv: ['hypervoice', 'moonblast', 'calmmind', 'wish'], say: '소리는 벽 너머까지 닿고, 동료를 회복시킨다' },
  { sp: 'ninetales', ab: 'drought', item: 'heatrock', mv: ['heatwave', 'willowisp', 'extrasensory', 'solarbeam'], say: '앞에 나서면 해가 쨍쨍해진다' },
  { sp: 'politoed', ab: 'drizzle', item: 'damprock', mv: ['surf', 'hypnosis', 'icebeam', 'bodyslam'], say: '앞에 나서면 비가 내린다' },
  { sp: 'snorlax', ab: 'thickfat', item: 'leftovers', mv: ['bodyslam', 'crunch', 'rest', 'earthquake'], say: '무겁고 튼튼하다. 자면서 회복한다' },
  { sp: 'talonflame', ab: 'galewings', item: 'sharpbeak', mv: ['bravebird', 'flareblitz', 'uturn', 'roost'], say: 'HP가 가득하면 비행 기술이 준비 없이 나간다' },
];
export interface WildGroup { sp: string; ab: string; mv: string[]; at: string; n: number; temper: Temper; lv: number }
export const WILDS: WildGroup[] = [
  { sp: 'mareep', ab: 'static', mv: ['thundershock', 'tackle', 'cottonspore'], at: 'herd', n: 4, temper: 'calm', lv: 26 },
  { sp: 'ampharos', ab: 'static', mv: ['thunderpunch', 'powergem', 'discharge'], at: 'herd', n: 1, temper: 'calm', lv: 34 },
  { sp: 'ursaring', ab: 'guts', mv: ['slash', 'hammerarm', 'scaryface'], at: 'wood', n: 1, temper: 'bold', lv: 38 },
  { sp: 'scyther', ab: 'technician', mv: ['aerialace', 'xscissor', 'quickattack', 'swordsdance'], at: 'ridge', n: 2, temper: 'hunter', lv: 34 },
  { sp: 'sharpedo', ab: 'roughskin', mv: ['aquajet', 'crunch', 'waterpulse'], at: 'lake', n: 2, temper: 'hunter', lv: 33 },
  { sp: 'golduck', ab: 'cloudnine', mv: ['surf', 'zenheadbutt', 'confusion'], at: 'shore', n: 2, temper: 'calm', lv: 32 },
  { sp: 'snorlax', ab: 'thickfat', mv: ['bodyslam', 'yawn', 'heavyslam', 'rest'], at: 'bluff', n: 1, temper: 'sleepy', lv: 42 },
  { sp: 'altaria', ab: 'naturalcure', mv: ['dragonbreath', 'moonblast', 'cottonguard'], at: 'high', n: 2, temper: 'bold', lv: 36 },
  { sp: 'abra', ab: 'synchronize', mv: ['confusion'], at: 'south', n: 2, temper: 'shy', lv: 28 },
  { sp: 'graveler', ab: 'sturdy', mv: ['rockthrow', 'bulldoze', 'rollout'], at: 'east', n: 3, temper: 'bold', lv: 32 },
];
/** puts everybody where they live */
export function people(w: World, team: number[], lv = 36) {
  const at = w.land.src.at!, spot = (n: string, swim: boolean): [number, number] => { const [x, y] = at[n]![0]!; for (let r = 0; r < 60; r++) { const a = w.rnd() * 6.283, d = r * 1.3, X = x * 16 + 8 + Math.cos(a) * d, Y = y * 16 + 8 + Math.sin(a) * d; if (!w.land.solid(X, Y) && (swim || w.land.water(X, Y) < 2) && Math.abs(w.land.z(X, Y) - w.land.z(x * 16 + 8, y * 16 + 8)) < 6 && !w.mons.some(m => Math.hypot(m.x - X, m.y - Y) < 20)) return [X, Y]; } return [x * 16 + 8, y * 16 + 8]; };
  for (const t of team) { const p = PICKS[t]!, [x, y] = spot('start', false); w.add({ ...p, lv, side: 0, x, y, skill: 0.72 }); } w.lead = [w.mons[0]!.id];
  let h = 0; for (const g of WILDS) { h++; for (let k = 0; k < g.n; k++) { const [x, y] = spot(g.at, g.at === 'lake'); w.add({ sp: g.sp, ab: g.ab, mv: g.mv, lv: g.lv, side: 1, x, y, temper: g.temper, herd: g.at === 'herd' ? 1 : h, skill: 0.45 }); } }
}
