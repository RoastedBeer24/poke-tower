// 박스 배경화면 (2026-12): Emerald's 16 ordinary wallpapers are free; its 16 「Friends」 wallpapers (tools/town/wallpapers.py
// friends) are bought: half with TP in the box, half from the Game Corner's GP prize counter (game/games/gp.ts).
import type { Meta } from './types';
import { payTp } from './tp';
import { storageOf } from './storage';

export interface WallDef { id: string; name: string; tp?: number; gp?: number }
export const WALLS: WallDef[] = [
  { id: 'forest', name: '숲' }, { id: 'city', name: '도시' }, { id: 'desert', name: '사막' }, { id: 'savanna', name: '사바나' },
  { id: 'crag', name: '바위산' }, { id: 'volcano', name: '화산' }, { id: 'snow', name: '눈' }, { id: 'cave', name: '동굴' },
  { id: 'beach', name: '해변' }, { id: 'seafloor', name: '해저' }, { id: 'river', name: '강' }, { id: 'sky', name: '하늘' },
  { id: 'polkadot', name: '물방울' }, { id: 'pokecenter', name: '포켓몬센터' }, { id: 'machine', name: '기계' }, { id: 'plain', name: '심플' },
  // 「Friends」: TP
  { id: 'zigzagoon', name: '지그제구리', tp: 3000 }, { id: 'screen', name: '스크린', tp: 2000 }, { id: 'horizontal', name: '가로줄', tp: 2000 },
  { id: 'diagonal', name: '사선', tp: 2000 }, { id: 'block', name: '블록', tp: 2000 }, { id: 'ribbon', name: '리본', tp: 2000 },
  { id: 'pokecenter2', name: '포켓몬센터 2', tp: 2000 }, { id: 'frame', name: '액자', tp: 2000 },
  // 「Friends」: GP prize counter
  { id: 'blank', name: '하얀 종이', gp: 300 }, { id: 'circles', name: '동그라미', gp: 500 }, { id: 'azumarill', name: '마릴리', gp: 1500 },
  { id: 'pikachu', name: '피카츄', gp: 1500 }, { id: 'legendary', name: '전설', gp: 3000 }, { id: 'dusclops', name: '미라몽', gp: 1500 },
  { id: 'ludicolo', name: '로파파', gp: 1500 }, { id: 'whiscash', name: '메깅', gp: 1500 },
];
export const wallDef = (id: string) => WALLS.find(w => w.id === id);
export const wallUrl = (id: string) => `${import.meta.env?.BASE_URL ?? '/'}box/${id}.png`;
export const hasWall = (meta: Meta, id: string) => { const d = wallDef(id); return !!d && (!d.tp && !d.gp || !!meta.storage?.walls?.includes(id)); };
export function giveWall(meta: Meta, id: string) {
  const w = (storageOf(meta).walls ??= []);
  if (!w.includes(id)) w.push(id);
}
/** Buy a TP wallpaper; '' = done, else why not. */
export function buyWall(meta: Meta, id: string): string {
  const d = wallDef(id);
  if (!d?.tp) return '살 수 없는 배경이에요.';
  if (hasWall(meta, id)) return '이미 가지고 있어요.';
  if (!payTp(meta, d.tp, 'box')) return 'TP가 모자라요.';
  giveWall(meta, id);
  return '';
}
