// Every minigame of 포켓몬 파티. The rules (mini/<id>.ts, `export default` a MiniDef) and the pictures (ui/components/party/mini/<id>.ts) are fetched when they are played. A new game = one line here, those two files and its stage
// tools/pixtown/party/<id>.mjs.
import type { Kind, MiniDef } from './core';
export interface MiniName { id: string; name: string; kind: Kind }
const L = (kind: Kind, ...l: [string, string][]): MiniName[] => l.map(([id, name]) => ({ id, name, kind }));
export const MINI_LIST: MiniName[] = [
  ...L('ffa', ['ice', '녹는 빙판'], ['stones', '가라앉는 징검돌'], ['volt', '찌리리공 떠넘기기'], ['berry', '열매 바구니'], ['paint', '발자국 색칠'], ['raft', '급류 뗏목'], ['bolt', '번개 들판'], ['snowball', '눈덩이 키우기'], ['rings', '하늘 고리'], ['ruins', '모래 유적 보물찾기'], ['bridge', '기억의 다리'], ['odd', '다른 하나 찾기']),
  ...L('2v2', ['fort', '진지 눈싸움'], ['ball', '큰 공 축구'], ['log', '통나무 나르기'], ['cook', '주방 소동'], ['halfmap', '반쪽 지도']),
  ...L('1v3', ['giant', '거대해진 한 명'], ['beacon', '등대지기'], ['cart', '폭주 광차'], ['angler', '낚시꾼과 물고기']),
  ...L('duel', ['flash', '번쩍 승부'], ['count', '눈치 열매'], ['tower', '돌탑 쌓기']),
  ...L('coop', ['rope', '무너지는 다리'], ['boss', '우두머리 막기']),
];
const files = import.meta.glob<{ default: MiniDef }>('./mini/*.ts'), got = new Map<string, MiniDef>();
export const miniMade = (id: string) => `./mini/${id}.ts` in files;
export const miniName = (id: string) => MINI_LIST.find(m => m.id === id)?.name ?? id;
export async function loadMini(id: string): Promise<MiniDef> { const g = got.get(id); if (g) return g; const f = files[`./mini/${id}.ts`]; if (!f) throw new Error('no minigame ' + id); const d = (await f()).default; got.set(id, d); return d; }
/** once it has been fetched */
export const miniOf = (id: string): MiniDef | null => got.get(id) ?? null;
