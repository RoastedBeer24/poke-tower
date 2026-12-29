// How every minigame looks (mini/<id>.ts, `export default` a View; the rules under the same id: game/games/party/minis.ts), fetched when it is played.
import type { View } from './stage';
const files = import.meta.glob<{ default: View }>('./mini/*.ts'), got = new Map<string, View>();
export async function loadView(id: string): Promise<View> { const g = got.get(id); if (g) return g; const f = files[`./mini/${id}.ts`]; if (!f) throw new Error('no picture of ' + id); const d = (await f()).default; got.set(id, d); return d; }
