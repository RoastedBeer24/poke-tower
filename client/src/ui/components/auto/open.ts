// Opening a 협동 room: from the game's own menu, the 게임기 window and the Y menu's 협동 · 대전 방.
import { currentSlot, getState, go, toast } from '../../store';
export async function createAuto() { const a = getState().account; if (!a || a.offline) return; try { const { autoRoom } = await import('../../multi/auto'); await autoRoom.create(a.username, currentSlot().character.name); go('autoroom'); } catch { toast('방을 만들 수 없어요. 서버 연결을 확인하세요.'); } }
