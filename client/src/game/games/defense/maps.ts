// 타워 디펜스: its fields. The cells come from tools/tdplaces/maps.mjs (which also draws the pictures: public/front/maps/<id>.png), so the picture and the cells are one thing.
import data from '../../../data/tdmaps.json';
import type { FrontMap } from '../front';

export interface TdMap extends FrontMap { /** 1-3 = the floor it is met on, 0 = an 우두머리's own */ floor: number }
export const TD_MAP_LIST = data as unknown as TdMap[];
export const TD_MAPS: Record<string, TdMap> = Object.fromEntries(TD_MAP_LIST.map(m => [m.id, m]));
/** Where each kind of 우두머리 is fought. */
export const BOSS_MAP = { mid: 'den', final: 'summit', hidden: 'rift' } as const;
