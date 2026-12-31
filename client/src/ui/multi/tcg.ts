// 포켓몬 카드 배틀 · 친구와 대전: the room (rules game/games/tcg/room.ts, the room itself party.ts). The host works every step; each device plays the same steps over from the match's beginning to show them.
import { makeParty } from './party';
import { freshTcg, tcgStep, tcgTick, tcgWinner, validTcg, type TcgRoomState } from '../../game/games/tcg/room';
import { allDecks, playable, shinyCards } from '../../game/games/tcg/collect';
import { BASE_DECKS } from '../../game/games/tcg/decks';
import { wearing } from '../../game/games/tcg/deco';
import { updateSlot } from '../save';
import { currentSlot } from '../store';
import { noteStat } from '../../game/stats';

/** what I sit down with: the deck played last */
export const mySeat = () => { const { meta, character } = currentSlot(), d = allDecks(meta).find(x => x.id === meta.tcg?.last && !playable(meta, x)) ?? BASE_DECKS[0]!, sh = new Set(shinyCards(meta)); return { cards: d.cards, deck: d.name, shiny: [...new Set(d.cards)].filter(c => sh.has(c)), look: character.avatar, back: wearing(meta, 'back')?.id, plate: wearing(meta, 'name')?.id }; };
const counted = new Set<string>();
export const tcgRoom = makeParty<TcgRoomState>({
  kind: 'tcg', tag: 'tc', fresh: freshTcg, step: tcgStep, tick: tcgTick, valid: validTcg, hello: () => ({ seat: mySeat() }),
  onState(st, _was, me) { if (st.phase !== 'end' || !st.match || !st.in.includes(me) || counted.has(st.match)) return; counted.add(st.match); updateSlot(s => { noteStat(s.meta, 'tcg:online'); if (tcgWinner(st) === me) noteStat(s.meta, 'tcg:online:win'); }); },
});
