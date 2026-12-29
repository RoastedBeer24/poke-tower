// 포켓몬 파티 (docs/party.md): its own screen over everything, alone against computers ('party') or with friends ('partyroom').
import { useEffect, useMemo, useState } from 'react';
import { currentSlot, go, useApp } from '../store';
import { music } from '../audio';
import { useSideways, TurnCover } from '../components/games/Landscape';
import { HowTo } from '../components/bits';
import { InviteFriends } from '../components/InviteFriends';
import { MiniPlay } from '../components/party/Play';
import { PartyCanvas } from '../components/party/Canvas';
import { BadgeGot, MatchView } from '../components/party/Match';
import { Lobby } from '../components/party/Lobby';
import { readyStage, type View } from '../components/party/stage';
import { loadView } from '../components/party/views';
import { loadMini, MINI_LIST } from '../../game/games/party/minis';
import { places, type Base, type MiniDef } from '../../game/games/party/core';
import { MiniHost, type SeatBy } from '../../game/games/party/net';
import { noteMini, type MiniNote } from '../../game/games/party/records';
import { seatIn } from '../../game/games/party/room';
import { myPick, onlineHub, partyRoom, soloHub, type Hub } from '../multi/partyRoom';
import { updateSlot } from '../save';
import { askYes } from '../ask';
import { BOARD_TRACK, MINI_TRACK } from '../components/party/tracks';
import '../components/party/party.css';

function Party({ hub, code }: { hub: Hub; code?: string }) {
  const st = hub.use(), held = useSideways(true), [how, setHow] = useState(false), [prac, setPrac] = useState<string | null>(null), m = st?.m ?? null, phase = prac ? 'prac' : m ? (m.mini && m.phase !== 'turn' ? 'mini' : 'board') : 'lobby';
  useEffect(() => { music(phase === 'mini' || phase === 'prac' ? MINI_TRACK[MINI_LIST.find(g => g.id === (prac ?? m?.mini?.id))?.kind ?? 'ffa'] : phase === 'board' && m ? BOARD_TRACK[m.board] : 'town'); }, [phase, m?.board, m?.mini?.id, prac]); // eslint-disable-line react-hooks/exhaustive-deps
  const leave = async () => { if (m && m.phase !== 'end' && seatIn(st!, hub.me) >= 0 && !(await askYes(hub.online ? '정말 나갈까요? 내 자리는 컴퓨터가 대신하고, 끝나기 전에 다시 들어오면 이어서 할 수 있어요.' : '나갈까요? 이 판은 이 기기에 남아 있어서 다음에 이어서 할 수 있어요.'))) return; hub.leave(); music('town'); go('lobby'); };
  const bar = <><button className="btn small" onClick={() => setHow(true)}>❓ 설명</button>{code && !m && <><span className="chip">방 코드 {code}</span><InviteFriends code={code} kind="party" /></>}{!hub.online && m && m.phase !== 'end' && <button className="btn small" onClick={async () => { if (await askYes('이 판을 그만두고 처음 화면으로 갈까요? 지금까지 한 판은 사라져요.')) hub.send({ t: 'pt-stop' }); }}>그만두기</button>}</>;
  return <div className="pt-root" onErrorCapture={again}>{!st ? <div className="pt-cover"><b>{hub.online ? '방에 들어가는 중…' : '여는 중…'}</b><button className="btn" onClick={leave}>나가기</button></div>
    : prac ? <Practice id={prac} onClose={() => setPrac(null)} /> : m ? <PartyCanvas><MatchView key={m.id} hub={hub} st={st} onLeave={leave} bar={bar} /></PartyCanvas> : <Lobby hub={hub} st={st} onLeave={leave} bar={bar} onPractice={setPrac} />}
    {held === 'tall' && <TurnCover name="포켓몬 파티" onClose={leave} />}{how && <HowTo id="party" title="포켓몬 파티" onClose={() => setHow(false)} />}</div>;
}
/** one minigame alone, over and over: for the hands and for a record */
function Practice({ id, onClose }: { id: string; onClose: () => void }) {
  const mons = useMemo(() => { const me = myPick().mon; return [me, ...['snorlax', 'gengar', 'eevee', 'lucario'].filter(m => m !== me)].slice(0, 4); }, []), [n, setN] = useState(0), [got, setGot] = useState<{ d: MiniDef; v: View } | null>(null), [best, setBest] = useState(''), [badge, setBadge] = useState<MiniNote | null>(null);
  useEffect(() => { let on = true; void (async () => { const [d, v] = await Promise.all([loadMini(id), loadView(id)]); await readyStage(v, [...mons, ...(v.mons ?? [])]); if (on) setGot({ d, v }); })().catch(e => { console.error(e); onClose(); }); return () => { on = false; }; }, [id, mons]); // eslint-disable-line react-hooks/exhaustive-deps
  const d = got?.d, drive = useMemo(() => (d ? new MiniHost(d, { seed: (Date.now() ^ n) >>> 0 }, (d.kind === 'duel' ? [0, 1] : [0, 1, 2, 3]).map((k): SeatBy => (k ? { by: 'bot', lv: 1 } : { by: 'me' })), 0) : null), [d, n]);
  const end = (s: Base) => { const q: { r: ReturnType<typeof noteMini> } = { r: null }; updateSlot(a => { q.r = noteMini(a.meta.party ??= {}, d!, s, 0, places(d!.score(s))[0]!, true); }); setBadge(q.r?.badge ? q.r : null); setBest(q.r?.n != null && d!.record ? `${q.r.best ? '새 기록! ' : ''}${d!.record.text(q.r.n)}` : ''); setN(v => v + 1); };
  return <PartyCanvas>{got && drive ? <MiniPlay key={n} d={got.d} view={got.v} drive={drive} mons={d!.kind === 'duel' ? mons.slice(0, 2) : mons} names={['나', '컴퓨터 1', '컴퓨터 2', '컴퓨터 3']} onEnd={end} practice /> : <div className="pt-cover"><b>불러오는 중…</b></div>}<div className="pt-side"><button className="btn small" data-esc onClick={onClose}>닫기</button></div>{(best || badge) && <div className="pt-wait">{best}{badge && <BadgeGot id={id} opened={badge.opened} />}</div>}</PartyCanvas>;
}
/** a picture that did not come (many asked for at once) is asked for again, three times at most */
function again(e: React.SyntheticEvent) { const im = e.target as HTMLImageElement, n = Number(im.dataset?.again ?? 0); if (im.tagName !== 'IMG' || n >= 3) return; im.dataset.again = String(n + 1); const src = im.src; setTimeout(() => { if (im.src === src) { im.removeAttribute('src'); im.src = src; } }, 900 * (n + 1)); }
export function PartyScreen() { const [hub] = useState(() => soloHub(currentSlot().character.name)); return <Party hub={hub} />; }
export function PartyRoomScreen() {
  const me = useApp(s => s.account)?.username ?? '', code = partyRoom.use(s => s.code), hub = useMemo(() => onlineHub(me), [me]); useEffect(() => { if (!code) go('lobby'); }, [code]); if (!code) return null; return <Party hub={hub} code={code} />;
}
