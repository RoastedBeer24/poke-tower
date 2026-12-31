// Opening a room for two: from the maze's own screen, the 게임기 window and the Y menu's 협동 · 대전 방.
import { currentSlot, getState, go, toast } from '../../store';
import { roomOf } from '../../multi/maze';
export async function createMaze(ed: 1 | 2 = 1) { const a = getState().account; if (!a || a.offline) return; try { await roomOf(ed).create(a.username, currentSlot().character.name); go(ed === 2 ? 'maze2room' : 'mazeroom'); } catch { toast('방을 만들 수 없어요. 서버 연결을 확인하세요.'); } }
