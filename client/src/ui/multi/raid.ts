// 레이드 online: the room (rules game/raid/room.ts, the room itself party.ts), the fight's messages (`rd-p`: game/raid/net.ts, straight between the players) and the notice of an open lobby to whoever is in town
// (`raid` in the presence room: TownLobby shows it to those in the same place and offers it at the den).
import { makeParty } from './party';
import { getPresence, getRoom } from '../../net/room';
import { currentSlot, getState } from '../store';
import { heroOf } from '../avatars';
import { Net, type RaidMsg } from '../../game/raid/net';
import { Raid } from '../../game/raid/fight';
import { fillSeats } from '../../game/raid/bots';
import { baseOf } from '../../game/raid/second';
import { raidBoss } from '../../game/raid/bosses';
import { deedOf } from '../../game/raid/score';
import { denShiny, type Den } from '../../game/raid/dens';
import { freshRaid, isOpen, jobOf, raidRoomStep, validRaid, type RaidRoomState } from '../../game/raid/room';
import { shinyCharm } from '../../game/charm';
import { wildMon } from '../../game/catch';

/** The den a new room is for. */
let wanted = '';
const luck = (den: string) => { const m = currentSlot().meta; return !!den && denShiny(den, m.wildSalt ?? 0, shinyCharm(m)); };
export const fight: { match: string; net: Net | null; told: boolean } = { match: '', net: null, told: false };
const boxes = new Set<() => void>();
export const onFight = (f: () => void) => { boxes.add(f); return () => { boxes.delete(f); }; };

/** The fight of the state, made once; somebody who comes back in the middle joins it as it is. */
function enterFight(st: RaidRoomState, me: string, joining: boolean) {
  const seat = st.crew.findIndex(c => c.who === me); if (seat < 0) { fight.net = null; fight.match = st.match; return; }
  const { den, ground } = jobOf(st), g = new Raid(raidBoss(den.sp), fillSeats(st.crew.map(c => ({ name: c.name, look: c.look, bot: false, team: c.team })), den.sp, st.seed), wildMon(`raid${st.seed}`, baseOf(den.sp), st.lucky), st.seed, den.hard, ground);
  const who = [...st.crew.map(c => c.who), '', '', '', ''].slice(0, g.crew.length);
  fight.match = st.match; fight.told = false; fight.net = new Net(g, seat, who, (m, to) => getRoom()?.send({ t: 'rd-p', m: st.match, d: m }, to), () => [me, ...raidRoom.get().members.filter(p => p !== me && raidRoom.get().state?.players.includes(p))], () => performance.now(), joining);
}
export const raidRoom: ReturnType<typeof makeParty<RaidRoomState>> = makeParty<RaidRoomState>({
  kind: 'raid', tag: 'rd', fresh: (me, name) => freshRaid(me, name, wanted), step: raidRoomStep, valid: validRaid,
  hello: () => { const den = raidRoom.get().state?.den || wanted; return { look: heroOf(currentSlot().meta), den, shiny: luck(den) }; },
  onState(st, was, me) {
    // the first state names the den: only now this player's own luck there is known
    if (!was && st.den && st.den !== wanted && !!st.shiny[me] !== luck(st.den)) raidRoom.send({ t: 'rd-luck', den: st.den, shiny: luck(st.den) });
    if (st.phase === 'fight' && st.match !== fight.match) enterFight(st, me, !was || was.phase === 'fight'); boxes.forEach(f => f());
  },
  onMsg(from, d, st) { const n = fight.net; if (d.t === 'rd-p' && n && d.m === st.match && d.m === fight.match && n.who[(d.d as RaidMsg)?.from] === from) n.hear(d.d as RaidMsg); },
});
/** Told once by whoever works the boss out: the room goes back to its lobby. */
export function tellOver() {
  const n = fight.net; if (!n || fight.told || !n.g.over || !n.boss) return; fight.told = true; const deeds: Record<string, unknown> = {}; n.who.forEach((u, i) => { if (u) deeds[u] = deedOf(n.g, n.g.crew[i]!); });
  raidRoom.send({ t: 'rd-over', m: fight.match, win: n.g.over === 'win', sec: n.g.t, deeds });
}
export async function openRaidRoom(den: Den, me: string, name: string) { wanted = den.id; await raidRoom.create(me, name); }
export function enterRaidRoom(code: string, me: string, name: string) { wanted = ''; fight.match = ''; fight.net = null; raidRoom.enter(code, me, name); }
export function leaveRaid() { fight.net?.bye(); fight.net = null; fight.match = ''; tellTown(true); raidRoom.leave(); }

/** Said to the town every few seconds by the host while the lobby has room (`gone` = it hasn't any more). */
export function tellTown(gone = false) {
  const a = getState().account, l = raidRoom.get(), st = l.state; if (!a || a.offline || !l.code || !l.host || !st) return; const open = !gone && st.phase === 'lobby' && st.players.length < 4 && isOpen(st.den, Date.now());
  getPresence(a.username).send({ t: 'raid', den: st.den, code: l.code, name: st.names[a.username] ?? a.username, n: open ? st.players.length : 0 });
}
