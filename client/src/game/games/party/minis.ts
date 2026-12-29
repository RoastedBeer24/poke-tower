// Every minigame of 포켓몬 파티 by its id. A new one = its rules in mini/<id>.ts, its picture in ui/components/party/mini/<id>.ts (views.ts), its stage in tools/pixtown/party/<id>.mjs.
import type { MiniDef } from './core';
import { ice } from './mini/ice';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const L: MiniDef<any>[] = [ice];
export const MINIS: Record<string, MiniDef> = Object.fromEntries(L.map(d => [d.id, d]));
