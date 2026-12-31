// Every body the game can show (public/mon3d, made by tools/pokemodels/ingame.mjs) is there, can be read and moves without a jump.
import { readdirSync, readFileSync } from 'fs';
import { gunzipSync } from 'zlib';
import { describe, expect, it } from 'vitest';
import IDS from '../src/data/mon3d.json';
import { decode, FLOATS, pose } from '../src/ui/scene/mon3d';

const dir = __dirname + '/../public/mon3d/', read = (id: string) => { const b = gunzipSync(readFileSync(dir + id + '.bin')); return decode(id, b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer); };
describe('포켓몬 입체 모델 파일', () => {
  it('목록과 파일이 같다', () => { expect([...IDS].sort()).toEqual(readdirSync(dir).filter(f => f.endsWith('.bin')).map(f => f.slice(0, -4)).sort()); });
  it('모두 읽히고, 크기가 있고, 용암 표시(178-182)와 겹치는 투명도가 없다', () => {
    const bad: string[] = []; for (const id of IDS) { const m = read(id); let lava = false; for (let i = 3; i < m.pic.length; i += 4) if (m.pic[i]! > 177 && m.pic[i]! < 183) lava = true; if (!(m.k > 0.001) || !m.n || !m.anims.idle || lava) bad.push(id); } expect(bad).toEqual([]);
  }, 60_000);
  it('돌고 도는 동작은 끝과 처음이 이어진다', () => {
    const bad: string[] = []; for (const id of ['electrode', 'voltorb', 'magneton', 'gossifleur', 'spiritomb', 'steelix', 'persian', 'pikachu', 'garchomp', 'rotomfan', 'weezing', 'doduo']) { const m = read(id), n = m.n;
      const at = (name: string, t: number) => { const o = new Float32Array(n * FLOATS); pose({ m, x: 0, y: 0, z: 0, turn: 0, layers: [[name, t, 1]], yaw: 0, pitch: 0, roll: 0, lean: 0, squash: 0, k: 1, shiny: false, wet: false, face: 0, up: 0 }, o, 0); return o; };
      for (const name of ['idle', 'walk']) { const a = m.anims[name]; if (!a) continue; const step = a.len / a.n, far = (p: Float32Array, q: Float32Array) => { let s = 0; for (let i = 0; i < p.length; i += 11) s = Math.max(s, Math.hypot(p[i]! - q[i]!, p[i + 1]! - q[i + 1]!, p[i + 2]! - q[i + 2]!)); return s; };
        let most = 0; for (let f = 1; f < a.n; f++) most = Math.max(most, far(at(name, (f - 1) * step), at(name, f * step))); const gap = far(at(name, (a.n - 1) * step), at(name, 0)); if (gap > most * 2.5 + 0.6) bad.push(`${id} ${name} ${gap.toFixed(1)}/${most.toFixed(1)}`); } } expect(bad).toEqual([]);
  }, 60_000);
});
