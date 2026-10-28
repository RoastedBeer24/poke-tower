// 별의 신전 (N3): Babylonian star-reading on the roof of the sand temple (6번 도로). Each night shows one of the
// MUL.APIN constellations; join its stars as the clay tablet draws them and its Pokemon comes down. Some nights
// are meteor nights (the same for everyone): something else comes then, once.
import type { Meta } from './types';

export interface Constellation {
  id: string; name: string; old: string; note: string;
  stars: [number, number][];   // 0..100 on the tablet
  edges: [number, number][];
  mon: [string, number];
}

export const CONSTELLATIONS: Constellation[] = [
  { id: 'lion', name: '큰 사자', old: 'UR.GU.LA', note: '여름 해가 머무는 자리. 사자의 가슴에 왕의 별이 있다.',
    stars: [[18, 28], [26, 16], [40, 14], [46, 26], [38, 38], [30, 46], [62, 44], [84, 52], [70, 66]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [4, 6], [6, 7], [7, 8], [8, 6]], mon: ['solrock', 50] },
  { id: 'bull', name: '하늘의 황소', old: 'GU.AN.NA', note: '이슈타르가 내려보낸 황소. 뿔 끝에 일곱 자매별이 모여 있다.',
    stars: [[14, 18], [30, 34], [44, 44], [56, 40], [76, 20], [52, 56], [40, 70], [64, 72]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5], [5, 6], [5, 7]], mon: ['lunatone', 50] },
  { id: 'scorpion', name: '전갈', old: 'GIR.TAB', note: '해 뜨는 산의 문을 지키는 전갈 인간. 붉은 심장별이 빛난다.',
    stars: [[20, 18], [30, 22], [40, 30], [46, 44], [50, 58], [60, 70], [74, 74], [84, 66], [80, 54]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8]], mon: ['minior', 50] },
  { id: 'goatfish', name: '염소물고기', old: 'SUHUR.MASH', note: '지혜의 신 엔키의 짐승. 앞은 염소, 뒤는 물고기.',
    stars: [[16, 30], [34, 22], [56, 26], [80, 36], [66, 54], [46, 66], [26, 52]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 0]], mon: ['starmie', 50] },
  { id: 'twins', name: '큰 쌍둥이', old: 'MASH.TAB.BA.GAL.GAL', note: '저승 문 앞에 나란히 선 두 신. 머리마다 밝은 별이 하나씩.',
    stars: [[30, 14], [56, 16], [30, 40], [56, 42], [24, 70], [38, 72], [50, 70], [66, 72]],
    edges: [[0, 2], [1, 3], [2, 3], [2, 4], [2, 5], [3, 6], [3, 7]], mon: ['clefable', 50] },
  { id: 'hireling', name: '일꾼', old: 'LU.HUN.GA', note: '봄을 여는 별자리. 품을 팔러 온 일꾼이 하늘에 누워 있다.',
    stars: [[18, 50], [38, 40], [58, 36], [80, 28], [60, 58], [44, 72]],
    edges: [[0, 1], [1, 2], [2, 3], [2, 4], [4, 5]], mon: ['beheeyem', 50] },
];

export const METEOR: [string, number] = ['jirachi', 55];

/** The night a moment belongs to: nights run 19:00 → 06:00, so after midnight still counts as the evening before. */
export const nightKey = (now = new Date()) => {
  const t = new Date(now.getTime() - 6 * 3600 * 1000);
  return Math.floor(Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) / 86400000);
};
const hash = (n: number) => { let x = (n * 2654435761) >>> 0; x ^= x >>> 13; x = Math.imul(x, 0x5bd1e995) >>> 0; return (x ^ (x >>> 15)) >>> 0; };
export const tonight = (now = new Date()) => CONSTELLATIONS[hash(nightKey(now)) % CONSTELLATIONS.length]!;
/** About one night in six is a meteor night. */
export const meteorNight = (now = new Date()) => hash(nightKey(now) + 7919) % 6 === 0;
export const readTonight = (meta: Meta, now = new Date()) => meta.asdal?.starNight === nightKey(now);

const key = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);
/** The lines drawn match the tablet exactly (in any order and direction). */
export const solved = (c: Constellation, lines: [number, number][]) => {
  const want = new Set(c.edges.map(([a, b]) => key(a, b)));
  const got = new Set(lines.map(([a, b]) => key(a, b)));
  return want.size === got.size && [...want].every(k => got.has(k));
};

/** The sky for tonight: the constellation's stars placed somewhere in a 100x70 sky, among dim filler stars. */
export function sky(c: Constellation, night: number) {
  let s = hash(night) || 1;
  const rnd = () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return (s >>> 8) / 0x1000000; };
  const scale = 0.62, ox = 6 + rnd() * (100 - 100 * scale - 12), oy = 4 + rnd() * (70 - 100 * scale * 0.9 - 8);
  const stars = c.stars.map(([x, y]) => [ox + x * scale, oy + y * scale * 0.9] as [number, number]);
  const filler: [number, number][] = [];
  for (let i = 0; filler.length < 22 && i < 400; i++) {
    const p: [number, number] = [3 + rnd() * 94, 3 + rnd() * 64];
    if ([...stars, ...filler].every(([x, y]) => Math.hypot(x - p[0], y - p[1]) > 6)) filler.push(p);
  }
  return { stars, filler };
}
