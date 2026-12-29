// Opening a room of 포켓몬 파티: from the 게임기 window and the Y menu's 협동 · 대전 방.
import { currentSlot, getState, go, toast } from '../../store';
import { partyRoom } from '../../multi/partyRoom';
export async function createParty() { const a = getState().account; if (!a || a.offline) return; try { await partyRoom.create(a.username, currentSlot().character.name); go('partyroom'); } catch { toast('방을 만들 수 없어요. 서버 연결을 확인하세요.'); } }
