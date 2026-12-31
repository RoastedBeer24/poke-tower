// 시공의 미궁 2.0: how the eighteen types look and sound. ramp = dark to bright; el = the sound family (legend/se.ts); bit = what is shed; smoke = whether its clouds end in smoke.
export interface Look { ramp: string[]; el: string; bit: 'spark' | 'ember' | 'drop' | 'leaf' | 'star' | 'stone' | 'flake' | 'bubble' | 'feather' | 'wisp'; smoke?: string; /** how far it lights what stands round it */ lamp: number }
const L = (ramp: string, el: string, bit: Look['bit'], lamp = 0.5, smoke?: string): Look => ({ ramp: ramp.split(' ').map(c => '#' + c), el, bit, lamp, smoke });
export const TYPE: Record<string, Look> = {
  Fire: L('4a1118 8c1d1c cc3a1a f2701f ffae35 ffe27a fff8d6', 'fire', 'ember', 1, '#3a3138'), Water: L('0e2e5a 14508c 1c76bc 36a2e0 78ccf4 c4ecff ffffff', 'water', 'drop', 0.25), Grass: L('173a1c 2a6428 46922f 74bd40 a9de62 dcf69c ffffe0', 'grass', 'leaf', 0.4),
  Electric: L('5e3a0c a86810 e8a218 ffd23a fff08a fffbd0 ffffff', 'volt', 'spark', 1), Ice: L('1c4470 2f78b4 58b4ec 90d8fa c4f0ff e8fbff ffffff', 'ice', 'flake', 0.5), Psychic: L('4a0c54 80208c c03cb8 f060c8 ff9ae0 ffd4f4 ffffff', 'psy', 'spark', 0.7),
  Ghost: L('120824 26104a 481c88 6b2cc0 9a5cf0 c8a0ff f4e8ff', 'ghost', 'wisp', 0.55, '#241a34'), Dark: L('0c0610 200a20 4a1030 8a1840 d02850 ff6a78 ffd0d0', 'dark', 'wisp', 0.35, '#1a1220'), Dragon: L('140a3a 28187c 4430c8 6c5cff a094ff d4ccff ffffff', 'dragon', 'spark', 0.7),
  Fairy: L('5a1840 a03070 e0589c ff8cc4 ffbade ffe2f2 ffffff', 'fairy', 'star', 0.7), Poison: L('2c0c3c 541c6c 8434a4 b058d0 d48cec f0c8ff ffffff', 'poison', 'bubble', 0.35, '#4a3058'), Ground: L('3a2414 5e3c1e 8a5c2c b4823e d6ac66 efd49c fff4d8', 'ground', 'stone', 0.1, '#7a6448'),
  Rock: L('2e2820 4c4336 6e6350 938670 b8ab92 dad0ba f6f0e2', 'rock', 'stone', 0.05, '#7c7264'), Steel: L('28344c 44587c 6c84ac 98b0d0 c0d4ec e6f0fc ffffff', 'steel', 'spark', 0.35), Fighting: L('4a160c 842c14 c04c1c ec7c30 ffb060 ffdca4 fff8e8', 'fight', 'spark', 0.4),
  Normal: L('4c4438 787060 a8a08c d0c8b4 ece6d6 faf6ec ffffff', 'normal', 'star', 0.25), Flying: L('1c3c50 30687c 58a0a8 90d0c8 c4f0e0 ecfff4 ffffff', 'wind', 'feather', 0.2), Bug: L('1e2c08 3c5410 668a18 98c02c ccec58 f0ffa8 ffffff', 'bug', 'spark', 0.35),
};
export const lookOf = (type: string | undefined): Look => TYPE[type ?? 'Normal'] ?? TYPE.Normal!;
export const rgbOf = (h: string): [number, number, number] => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
/** the same as light, for lamps and marks on the ground */
export const linOf = (h: string): [number, number, number] => rgbOf(h).map(v => v ** 2.2) as [number, number, number];
export const TYPE_CSS: Record<string, string> = { Normal: '#a8a090', Fire: '#ef6c35', Water: '#4a94ee', Electric: '#f2c12e', Grass: '#5fb548', Ice: '#68c9da', Fighting: '#d1503a', Poison: '#a655b8', Ground: '#cf9a4c', Flying: '#8aa2ea', Psychic: '#f0608e', Bug: '#9aab2a', Rock: '#b6a25c', Ghost: '#7a62a8', Dragon: '#6a56ea', Dark: '#6d5a50', Steel: '#8da0b8', Fairy: '#ec88b8' };
