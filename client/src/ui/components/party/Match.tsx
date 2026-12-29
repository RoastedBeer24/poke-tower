// A match of 포켓몬 파티 on the screen: the board with its windows, the minigames between, the end. The state comes from a Hub (ui/multi/partyRoom.ts: a room with friends, or alone on this device); the board's picture and numbers run a little
// behind it (board.ts `Shown` plays the events), so a question is only put once everything before it has been seen.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BOARDS } from '../../../game/games/party/boards';
import { BONUS, CLAW, SPEC, SPEC_USES, gaugeAt, hardOf, priceOf, rulesOf, isLast3, rankOf, ranking, ribbonWay, spaceName, waitsFor, ways, type Answer, type Ask, type Match, type MiniRound } from '../../../game/games/party/match';
import { HOLD, itemOf, type ItemId } from '../../../game/games/party/items';
import { loadMini, miniName } from '../../../game/games/party/minis';
import { MiniGuest, MiniHost, type Drive, type SeatBy } from '../../../game/games/party/net';
import { handsOf, type Base, type MiniDef } from '../../../game/games/party/core';
import { seatIn, type PartyRoom } from '../../../game/games/party/room';
import { noteEnd, noteMini, DICE_OPEN, FOOT_OPEN, type MiniNote, type PartyEnd } from '../../../game/games/party/records';
import { addTp, tpText } from '../../../game/tp';
import { noteStat } from '../../../game/stats';
import { iga, eul } from '../../../game/battle/josa';
import { updateSlot } from '../../save';
import { ears, soloHold, soloSkip, type Hub } from '../../multi/partyRoom';
import { checkAchievementsNow } from '../../handoff';
import { playCry, preloadCry } from '../../audio';
import { howtoOpen, ItemIcon } from '../bits';
import { GIcon } from '../RichText';
import { Kbd } from '../Kbd';
import { monPic } from '../maze/parts';
import { useHeld } from '../games/Landscape';
import { boardState, boardView, loadLook, Shown, type BoardLook } from './board';
import { useParty, usePartyScene, type Scene } from './Canvas';
import { useBubbles } from './bubbles';
import { EMOTES, SEAT } from './look';
import { MiniPlay } from './Play';
import { readyStage, type View } from './stage';
import { loadView } from './views';
import { KINDS } from './kinds';
import { Review } from './Review';
import { BADGES } from '../../../game/games/party/badges';

type Got = { id: string; d: MiniDef; v: View };
export function MatchView({ hub, st, onLeave, bar }: { hub: Hub; st: PartyRoom; onLeave: () => void; bar: React.ReactNode }) {
  const m = st.m!, seat = seatIn(st, hub.me), board = m.mode === 'board', { stage } = useParty(), [, redraw] = useState(0), again = useCallback(() => redraw(n => n + 1), []);
  const sh = useMemo(() => { const s = new Shown(m); s.looks = st.look; s.meId = hub.me; return s; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [look, setLook] = useState<BoardLook | null>(null), [got, setGot] = useState<Got | null>(null), [bad, setBad] = useState(''), whole = useRef(false), sel = useRef(0), mRef = useRef(m); mRef.current = m; sh.looks = st.look;
  const mons = useMemo(() => m.p.map(p => p.mon), [m.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const names = m.p.map(p => p.name);
  useEffect(() => { sh.hear(m); again(); }, [m, sh, again]);
  useEffect(() => { let on = true; void (async () => { try { const l = board ? await loadLook(m.board) : null; await readyStage({ stage: board ? 'board_' + m.board : 'ice' }, [...mons, ...(l?.mons ?? [])]); if (on) setLook(l ?? NOLOOK); } catch (e) { console.error(e); if (on) setBad('말판을 불러오지 못했어요. 나갔다가 다시 들어와 주세요.'); } })(); mons.forEach(preloadCry); return () => { on = false; }; }, [board, m.board, mons]);
  const mini = m.mini, key = m.id + ':' + m.past.length;
  useEffect(() => { if (!mini) return; let on = true; const id = mini.id; void (async () => { try { const [d, v] = await Promise.all([loadMini(id), loadView(id)]); await readyStage(v, [...mons, ...(v.mons ?? [])]); if (on) setGot({ id, d, v }); } catch (e) { console.error(e); if (on) setBad('미니게임을 불러오지 못했어요. 나갔다가 다시 들어와 주세요.'); } })(); return () => { on = false; }; }, [mini?.id, mons]); // eslint-disable-line react-hooks/exhaustive-deps
  // the board's clock: what was told is played whatever is on the screen
  useEffect(() => { let raf = 0, was = performance.now(); sh.onEvent = again; const loop = (t: number) => { raf = requestAnimationFrame(loop); let dt = Math.min(0.1, (t - was) / 1000); was = t; const sp = (window as { __ptSpeed?: number }).__ptSpeed ?? 1; if (sp > 1 && !hub.online && !mRef.current.mini) { soloSkip(dt * (sp - 1) * 1000); dt *= sp; } if (!hub.online) { soloHold(howtoOpen()); if (howtoOpen()) return; } const i = sh.idle; sh.step(dt, look ? stage() : null, look); if (sh.idle !== i) again(); }; raf = requestAnimationFrame(loop); return () => { cancelAnimationFrame(raf); sh.onEvent = null; if (!hub.online) soloHold(false); }; }, [sh, look, stage, hub, again]);
  // what is on: a minigame from the moment its card has been seen until its result has been read
  const keep = useRef<{ key: string; g: MiniRound } | null>(null); if (mini) keep.current = { key, g: mini }; const res = sh.cur?.[1] === 'result', G = mini ?? (res ? keep.current?.g ?? null : null), on = !!G && got?.id === G.id && ((m.phase === 'intro' && sh.idle) || m.phase === 'play' || res || m.phase === 'result' /* never a moment without it: it would come back as a new game */);
  const ask = m.ask && sh.idle ? m.ask : null, mine = ask && ask.who === seat ? ask : null, forks = mine?.k === 'fork' ? mine.to : null;
  const send = useCallback((a: Answer) => hub.send({ t: 'pt-ans', en: mRef.current.en, a }), [hub]);
  const [emotes, setEmotes] = useState<{ seat: number; id: string; n: number }[]>([]), mute = useRef(new Set<number>()), en = useRef(0);
  const bubble = useCallback((k: number, id: number) => { if (k < 0 || mute.current.has(k)) return; const e = { seat: k, id: String(id), n: ++en.current }; setEmotes(l => [...l.slice(-5), e]); playCry(mRef.current.p[k]!.mon); }, []);
  useEffect(() => { ears.emote = (from, id) => bubble(mRef.current.p.findIndex(p => p.id === from), id); return () => { ears.emote = null; }; }, [bubble]);
  const emote = (id: number) => { bubble(seat, id); hub.emote(id); };
  if (bad) return <div className="pt-cover"><div className="col" style={{ gap: 12, alignItems: 'center' }}><b>{bad}</b><button className="btn" onClick={onLeave}>나가기</button></div></div>;
  if (!look) return <div className="pt-cover"><b>말판을 펼치는 중…</b></div>;
  return <>
    {on && got && G ? <MiniOn key={(mini ? key : keep.current!.key) + (m.phase === 'intro' ? 'i' : '')} hub={hub} m={m} G={G} got={got} seat={seat} mons={mons} names={names} emotes={emotes} intro={m.phase === 'intro'} res={res || m.phase === 'result'} n={m.past.length} />
      : board ? <BoardOn sh={sh} look={look} mons={mons} names={names} seat={seat} mine={mine} forks={forks} sel={sel} whole={whole} emotes={emotes} send={send} m={m} /> : m.phase !== 'end' && m.phase !== 'final' && <div className="pt-cover"><b>{G ? miniName(G.id) : ''} 불러오는 중…</b></div>}
    {board && !on && <BoardHud m={m} sh={sh} seat={seat} st={st} />}
    {board && !on && !!mini && m.phase !== 'result' && sh.cur?.[1] === 'mini' && <MiniCard g={mini} m={m} />}
    {board && !on && <Banner sh={sh} m={m} />}
    {board && !on && seat >= 0 && m.phase === 'turn' && (mine ? <AskBox key={mine.since} m={m} q={mine} hub={hub} send={send} sel={sel} forks={forks} /> : <Waiting m={m} sh={sh} seat={seat} hub={hub} />)}
    {m.phase === 'end' && <EndCard hub={hub} m={m} seat={seat} onLeave={onLeave} />}
    <Side low={!!on} bar={bar} onLeave={onLeave} whole={board && !on ? whole : null} emote={seat >= 0 && hub.online ? emote : null} m={m} seat={seat} mute={mute.current} />
  </>;
}
const NOLOOK = { light: () => { throw new Error('no board'); }, draw: () => undefined } as unknown as BoardLook;

// ---------------- the board
function BoardOn({ sh, look, mons, names, seat, mine, forks, sel, whole, emotes, send, m }: { sh: Shown; look: BoardLook; mons: string[]; names: string[]; seat: number; mine: Ask | null; forks: number[] | null; sel: React.MutableRefObject<number>; whole: React.MutableRefObject<boolean>; emotes: { seat: number; id: string; n: number }[]; send: (a: Answer) => void; m: Match }) {
  const asks = useRef<Parameters<Shown['draw']>[1]>(null), base = useMemo(boardState, []); asks.current = forks ? { to: forks, sel: sel.current } : mine?.k === 'turn' || mine?.k === 'warp' ? { ahead: ahead(m, sh.at[seat]!) } : null;
  const scene = useMemo((): Scene => ({ view: boardView(sh.board, look, sh, () => (asks.current?.to ? { ...asks.current, sel: sel.current } : asks.current), () => whole.current), mons, names, me: seat, tick: dt => { base.n += dt * 60; return { s: base, frac: 0 }; } }), [sh, look, seat]); // eslint-disable-line react-hooks/exhaustive-deps
  const { stage, box } = usePartyScene(scene); useBubbles(emotes, stage);
  const pick = (e: React.PointerEvent) => { const st = stage(), b = box(); if (!forks || !st || !b) return; const r = b.getBoundingClientRect(); let best = -1, d = 46; forks.forEach((j, i) => { const s = sh.spaces()[j]!, a = st.at(s.x, s.y, s.z + 5), q = Math.hypot(a.x - (e.clientX - r.left), a.y - (e.clientY - r.top)); if (q < d) { d = q; best = i; } }); if (best >= 0) send({ to: forks[best]! }); };
  return <div className="pt-play" onPointerDown={pick} />;
}
/** the way ahead, as far as two dice go (at a fork: the first way) */
const ahead = (m: Match, at: number) => { const l: number[] = []; let s = at; for (let i = 0; i < 12; i++) { s = ways(m, s)[0]!; l.push(s); } return l; };
function BoardHud({ m, sh, seat, st }: { m: Match; sh: Shown; seat: number; st: PartyRoom }) {
  const pos = (k: number) => 1 + sh.rib.filter((r, i) => r > sh.rib[k]! || (r === sh.rib[k] && sh.coins[i]! > sh.coins[k]!)).length, B = BOARDS[m.board], b = BONUS[m.bonus]!; void st;
  return <><div className="pt-corner">{m.order.map((_, k) => { const p = m.p[k]!, c = SEAT[k]!; return <div key={k} className={`pt-card q${k}` + (sh.who === k && m.phase === 'turn' ? ' on' : '') + (k === seat ? ' me' : '')} style={{ ['--c' as string]: c.c, ['--d' as string]: c.d }}>
    <i>{c.mark}</i><img src={monPic(p.mon)} alt="" /><div className="col"><b>{k === seat ? '나' : p.name}{p.away ? ' (자리 비움)' : ''}</b><span className="pt-nums"><GIcon id="party_ribbon" size={18} /><b>{sh.rib[k]}</b><GIcon id="party_coin" size={16} /><b>{sh.coins[k]}</b></span></div><em className={'r' + pos(k)}>{pos(k)}위</em>
    <span className="pt-bag">{p.bag.map((id, i) => <span key={i} title={itemOf(id).name}><ItemIcon id={id} size={18} /></span>)}{p.fx.half ? <u>절반</u> : null}{p.fx.tox ? <u>맹독 {p.fx.tox}</u> : null}{p.fx.last ? <u>느림보</u> : null}{p.spec && p.used < SPEC_USES && k === seat ? <u className="good">{SPEC[p.spec].name} {SPEC_USES - p.used}</u> : null}</span></div>; })}</div>
    <div className="pt-top"><b>{sh.round} / {m.rounds} 라운드</b><span>{B.name}</span>{rulesOf(m).last && <span className="pt-bonus">보너스 {b.name}: {b.text}</span>}</div></>;
}
/** what is being told right now, in words over the board */
function Banner({ sh, m }: { sh: Shown; m: Match }) {
  const [, tick] = useState(0); useEffect(() => { const t = setInterval(() => tick(n => n + 1), 100); return () => clearInterval(t); }, []); const e = sh.cur, n = (k: number) => m.p[k]!.name; let big = '', sub = '', cls = ''; const pop = sh.pop, D = sh.dice;
  if (e) switch (e[1]) {
    case 'order': big = '순서를 정해요!'; sub = m.order.map((k, i) => `${i + 1}번째 ${n(k)}`).join(' · '); break; case 'round': big = `${e[2]}라운드`; break; case 'turn': big = `${n(e[2] as number)}의 차례`; cls = 'small'; break; case 'last3': big = '마지막 세 라운드!'; sub = '미니게임 코인이 1.5배가 돼요.'; break;
    case 'ribbon': big = '리본을 얻었어요!'; sub = `${n(e[2] as number)} · 리본 ${e[3]}개`; break; case 'gift': big = '도구 선물!'; sub = '모두 도구를 하나씩 받아요. 가방이 가득 차 있으면 코인 5개를 받아요.'; cls = 'small'; break; case 'mart': big = '도구 가게'; sub = e[3] ? `${iga(n(e[2] as number))} ${eul(itemOf(String(e[3])).name)} 샀어요.` : `${iga(n(e[2] as number))} 그냥 지나가요.`; cls = 'small'; break; case 'moved': big = '리본 가게가 옮겨 갔어요!'; cls = 'small'; break; case 'gate': big = '노점이 옮겨 가서 막힌 길이 바뀌었어요!'; cls = 'small'; break; case 'hot': big = '아랫길의 땅이 붉게 빛나요!'; sub = '다음 라운드가 끝나면 용암이 덮쳐요.'; cls = 'small'; break; case 'lava': big = '용암이 아랫길을 덮쳐요!'; break; case 'beam': big = e[2] ? '초록 빔이 켜졌어요!' : '파란 빔이 켜졌어요!'; cls = 'small'; break;
    case 'broke': big = '얼음이 깨졌어요!'; break; case 'flow': big = '해류가 밀려와요!'; break; case 'turnflow': big = '해류의 방향이 바뀌었어요!'; cls = 'small'; break; case 'sturdy': big = '옹골참으로 버텼어요!'; cls = 'small'; break; case 'duel': big = '결투!'; sub = `${n(e[2] as number)} 대 ${n(e[3] as number)} · 코인 ${e[4]}개`; break; case 'gauge': big = ['빗나갔어요!', '본전!', '두 배!', '한가운데! 세 배!'][e[4] as number]!; break;
    case 'bonus': { const b = BONUS[String(e[2])]!, w = e.slice(4) as number[]; big = b.name; sub = w.length ? `${b.text}: ${w.map(n).join(', ')}` : '이번에는 받을 포켓몬이 없어요.'; break; } case 'rank': big = `${iga(n(e[2] as number))} 우승했어요!`; break; default: }
  return <>{big && <div className={'pt-banner ' + cls} key={e![0]}><b>{big}</b>{sub && <span>{sub}</span>}</div>}{sh.says && <div className="pt-says"><img src={monPic(m.p[sh.says.who]!.mon)} alt="" /><span>{sh.says.text}</span></div>}
    {pop && <div className="pt-pop" key={pop.id + pop.who}><ItemIcon id={pop.id} size={40} /><b>{itemOf(pop.id).name}</b><span>{n(pop.who)}</span></div>}{D && D.t > 0.95 && e?.[1] !== 'mart' && <div className="pt-left"><b>{sh.left}</b>{(D.half || !!D.plus) && D.t < 1.8 && <span>{D.half ? '절반!' : ''}{D.plus ? `+${D.plus}` : ''}</span>}</div>}</>;
}
function MiniCard({ g, m }: { g: MiniRound; m: Match }) { const k = KINDS[g.kind]; return <div className="pt-minicard"><GIcon id={k.icon} size={48} /><em>{k.name}</em><b>{miniName(g.id)}</b>{g.kind !== 'ffa' && g.kind !== 'coop' && <span>{sides(g).map(l => l.map(i => m.p[g.who[i]!]!.name).join(' · ')).join(' 대 ')}</span>}{isLast3(m) && g.ret === 'round' && <u>코인 1.5배</u>}</div>; }
const sides = (g: MiniRound) => [...new Set(g.tm)].sort().map(t => g.tm.flatMap((q, i) => (q === t ? [i] : [])));

// ---------------- what one has to choose
function useLeft(hub: Hub, until: number) { const [n, set] = useState(0); useEffect(() => { const f = () => set(Math.max(0, Math.ceil((until - hub.now()) / 1000))); f(); const t = setInterval(f, 250); return () => clearInterval(t); }, [hub, until]); return n; }
function AskBox({ m, q, hub, send, sel, forks }: { m: Match; q: NonNullable<Match['ask']>; hub: Hub; send: (a: Answer) => void; sel: React.MutableRefObject<number>; forks: number[] | null }) {
  const left = useLeft(hub, q.until), p = m.p[q.who]!, [item, setItem] = useState<ItemId | null>(null), [warp, setWarp] = useState(false), [, re] = useState(0), sent = useRef(false), once = (a: Answer) => { if (sent.current) return; sent.current = true; send(a); setTimeout(() => { sent.current = false; }, 1500); };
  const others = m.p.map((_, k) => k).filter(k => k !== q.who), who = (k: number, on: () => void, note?: string, off = false) => <button key={k} className="btn pt-who" disabled={off} style={{ ['--c' as string]: SEAT[k]!.c }} onClick={on}><i>{SEAT[k]!.mark}</i><img src={monPic(m.p[k]!.mon)} alt="" /><span>{m.p[k]!.name}</span><small>{note ?? `리본 ${m.p[k]!.rib} · 코인 ${m.p[k]!.coins}`}</small></button>;
  useEffect(() => { if (!forks) return; sel.current = 0; const f = (e: KeyboardEvent) => { if (howtoOpen()) return; const d = e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.code === 'KeyA' || e.code === 'KeyW' ? -1 : e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.code === 'KeyD' || e.code === 'KeyS' ? 1 : 0; if (!d || e.repeat) return; e.preventDefault(); sel.current = (sel.current + d + forks.length) % forks.length; re(n => n + 1); }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, [forks, sel]);
  const head = (t: string, s?: React.ReactNode) => <div className="pt-askhead"><b>{t}</b>{s && <span>{s}</span>}<em className={left <= 5 ? 'few' : ''}>{left}</em></div>; let body: React.ReactNode = null;
  if (q.k === 'turn') { const d = item ? itemOf(item) : null, far = ribbonWay(m, p.at).length; body = !d ? <>{head('내 차례예요!', `리본 가게까지 ${far}칸`)}<div className="pt-row" data-numkeys><button className="btn primary big" autoFocus onClick={() => once({ warp })}>주사위 굴리기</button>{p.bag.map((id, i) => <button key={i} className="btn pt-item" disabled={itemOf(id).auto} title={itemOf(id).text} onClick={() => setItem(id)}><ItemIcon id={id} size={28} /><span>{itemOf(id).name}</span>{itemOf(id).auto && <small>저절로 써져요</small>}</button>)}{p.spec === 'warp' && p.used < SPEC_USES && <button className={'btn' + (warp ? ' on' : '')} onClick={() => setWarp(!warp)}>{warp ? '✓ ' : ''}순간이동 쓰기 ({SPEC_USES - p.used})</button>}</div></>
      : <>{head(d.name, d.text)}<div className="pt-row" data-numkeys>{d.at ? others.map(k => who(k, () => once({ item: d.id, to: k, warp }))) : d.num ? Array.from({ length: CLAW }, (_, i) => <button key={i} className={'btn pt-n' + (i + 1 === ribbonWay(m, p.at).length ? ' primary' : '')} onClick={() => once({ item: d.id, num: i + 1, warp })}>{i + 1}</button>) : <button className="btn primary" autoFocus onClick={() => once({ item: d.id, warp })}>{eul(d.name)} 쓰고 굴리기</button>}<button className="btn" data-esc onClick={() => setItem(null)}>뒤로</button></div></>; }
  if (q.k === 'warp') body = <>{head('순간이동', `나온 수는 ${q.n}이에요. 1칸 더 가거나 덜 갈 수 있어요.`)}<div className="pt-row" data-numkeys>{[-1, 0, 1].map(d => { let s = p.at; for (let i = 0; i < q.n + d; i++) s = ways(m, s)[0]!; return <button key={d} className={'btn' + (d ? '' : ' primary')} onClick={() => once({ num: d })}>{q.n + d}칸<small> {spaceName[BOARDS[m.board].spaces[s]!.k]}</small></button>; })}</div></>;
  if (q.k === 'fork') body = <>{head('갈림길이에요', `${q.left}칸 남았어요`)}<div className="pt-row" data-numkeys>{q.to.map((t, i) => <button key={t} className={'btn' + (sel.current === i ? ' primary' : '')} onPointerEnter={() => { sel.current = i; re(n => n + 1); }} onClick={() => once({ to: t })}>{arrow(BOARDS[m.board].spaces[p.at]!, BOARDS[m.board].spaces[t]!)} <small>{t === m.shop ? '바로 리본 가게!' : `가게까지 ${1 + ribbonWay(m, t).length}칸`}</small></button>)}</div></>;
  if (q.k === 'shop') body = <>{head('리본 가게예요!', `리본 하나에 코인 ${priceOf(m)}개예요. 지금 코인이 ${p.coins}개 있어요.`)}<div className="pt-row" data-numkeys><button className="btn primary" autoFocus onClick={() => once({ yes: true, num: 1 })}><GIcon id="party_ribbon" size={20} /> 1개 사기</button>{p.coins >= priceOf(m) * 2 && <button className="btn primary" onClick={() => once({ yes: true, num: 2 })}><GIcon id="party_ribbon" size={20} /> 2개 사기</button>}<button className="btn" onClick={() => once({ yes: false })}>그냥 지나가기</button></div></>;
  if (q.k === 'mart') { const l = (m.stock ?? []).filter((i): i is ItemId => !!i); body = <>{head('도구 가게예요!', `지금 코인이 ${p.coins}개, 도구가 ${p.bag.length}개(최대 ${HOLD}개) 있어요. 리본 가게까지는 ${ribbonWay(m, p.at).length}칸이에요.`)}<div className="pt-row cards" data-numkeys>{l.map(id => <button key={id} className="btn pt-pickitem" disabled={itemOf(id).cost > p.coins} onClick={() => once({ item: id })}><ItemIcon id={id} size={36} /><b>{itemOf(id).name}</b><span className="cost"><GIcon id="party_coin" size={16} />{itemOf(id).cost}</span><small>{itemOf(id).text}</small></button>)}</div><div className="pt-row"><button className="btn" autoFocus data-esc onClick={() => once({})}>그냥 지나가기</button></div></>; }
  if (q.k === 'pick') body = <>{head('도구를 하나 골라요')}<div className="pt-row cards" data-numkeys>{q.ids.map(id => <button key={id} className="btn pt-pickitem" onClick={() => once({ item: id })}><ItemIcon id={id} size={36} /><b>{itemOf(id).name}</b><small>{itemOf(id).text}</small></button>)}</div></>;
  if (q.k === 'drop') body = <>{head('도구가 가득 찼어요', '버릴 것을 하나 골라요.')}<div className="pt-row cards" data-numkeys>{[...p.bag, q.id].map((id, i) => <button key={i} className="btn pt-pickitem" onClick={() => once({ num: i })}><ItemIcon id={id} size={32} /><b>{itemOf(id).name}</b><small>{i === p.bag.length ? '방금 고른 도구' : itemOf(id).text}</small></button>)}</div></>;
  if (q.k === 'duel') body = <Duel head={head} p={p.coins} m={m} others={others} who={who} once={once} />;
  if (q.k === 'dare') body = <>{head('모험 칸이에요!', '왔다 갔다 하는 표시를 가운데에 멈추면 건 코인이 최대 세 배가 돼요.')}<div className="pt-row" data-numkeys>{[3, 5, 10].filter(n => n <= p.coins).map(n => <button key={n} className="btn primary" onClick={() => once({ stake: n })}>코인 {n}개 걸기</button>)}<button className="btn" onClick={() => once({})}>그만두기</button></div></>;
  if (q.k === 'stop') body = <Gauge q={q} hub={hub} head={head} once={once} />;
  return <div className={'pt-ask k-' + q.k}>{body}</div>;
}
const arrow = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) => { const dx = b.x - a.x, dy = b.y - a.y - (b.z - a.z) * 1.3, i = ((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8; return ['→ 오른쪽', '↘ 오른쪽 아래', '↓ 아래', '↙ 왼쪽 아래', '← 왼쪽', '↖ 왼쪽 위', '↑ 위', '↗ 오른쪽 위'][i]!; };
function Duel({ head, p, m, others, who, once }: { head: (t: string, s?: React.ReactNode) => React.ReactNode; p: number; m: Match; others: number[]; who: (k: number, on: () => void, note?: string, off?: boolean) => React.ReactNode; once: (a: Answer) => void }) { const [n, setN] = useState(5); return <>{head('결투 칸이에요!', '누구와 겨룰까요? 이긴 쪽이 건 코인을 가져가요.')}<div className="pt-row">{[3, 5, 10].map(v => <button key={v} className={'btn small' + (n === v ? ' primary' : '')} disabled={v > p} onClick={() => setN(v)}>코인 {v}개</button>)}</div><div className="pt-row" data-numkeys>{others.map(k => who(k, () => once({ to: k, stake: n }), undefined, m.p[k]!.coins <= 0))}</div></>; }
/** 모험: the marker runs by this device's own clock from the moment it is shown; the host works the pay out of the time told */
function Gauge({ q, hub, head, once }: { q: Extract<Ask, { k: 'stop' }>; hub: Hub; head: (t: string, s?: React.ReactNode) => React.ReactNode; once: (a: Answer) => void }) {
  const at = useRef(0), dot = useRef<HTMLElement>(null), t0 = useRef(performance.now()); void hub;
  useEffect(() => { let raf = 0; const f = () => { raf = requestAnimationFrame(f); at.current = performance.now() - t0.current; if (dot.current) dot.current.style.left = `${gaugeAt(q.seed, at.current) * 100}%`; }; raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf); }, [q.seed]);
  return <>{head('지금이다 싶을 때 멈춰요!', `코인 ${q.bet}개를 걸었어요`)}<div className="pt-gauge"><s className="g1" /><s className="g2" /><s className="g3" /><i ref={dot as never} /></div><div className="pt-row" data-numkeys><button className="btn primary big" autoFocus onPointerDown={e => { e.preventDefault(); once({ t: performance.now() - t0.current }); }} onClick={() => once({ t: performance.now() - t0.current })}>멈추기</button></div></>;
}
/** while the others play: an item and a way may be chosen beforehand */
function Waiting({ m, sh, seat, hub }: { m: Match; sh: Shown; seat: number; hub: Hub }) {
  const p = m.p[seat]!, pre = m.pre[seat], [item, setItem] = useState<ItemId | null>(null), done = m.order.indexOf(seat) < m.turn || (m.t?.who === seat), plan = (a: Answer | null) => { hub.send({ t: 'pt-plan', a: a ?? {} }); setItem(null); }, w = m.ask && sh.idle ? m.p[m.ask.who]! : null;
  const usable = p.bag.filter(id => !itemOf(id).auto), d = item ? itemOf(item) : null; if (done || !usable.length) return w ? <div className="pt-wait">{iga(w.name)} 고르는 중…</div> : null;
  return <div className="pt-wait plan"><span>{pre?.item ? <>미리 고른 도구: <b>{itemOf(pre.item).name}</b></> : '내 차례에 쓸 도구를 미리 고를 수 있어요'}</span>{d ? <>{d.at ? m.p.map((q, k) => (k === seat ? null : <button key={k} className="btn small" onClick={() => plan({ item: d.id, to: k })}>{q.name}</button>)) : d.num ? Array.from({ length: CLAW }, (_, i) => <button key={i} className="btn small" onClick={() => plan({ item: d.id, num: i + 1 })}>{i + 1}</button>) : null}<button className="btn small" onClick={() => setItem(null)}>뒤로</button></> : <>{usable.map((id, i) => <button key={i} className={'btn small pt-item' + (pre?.item === id ? ' primary' : '')} onClick={() => (itemOf(id).at || itemOf(id).num ? setItem(id) : plan({ item: id }))}><ItemIcon id={id} size={20} /></button>)}{pre?.item && <button className="btn small" onClick={() => plan(null)}>취소</button>}</>}</div>;
}

// ---------------- a minigame of the match
function MiniOn({ hub, m, G, got, seat, mons, names, emotes, intro, res, n }: { hub: Hub; m: Match; G: MiniRound; got: Got; seat: number; mons: string[]; names: string[]; emotes: { seat: number; id: string; n: number }[]; intro: boolean; res: boolean; n: number }) {
  const { d, v } = got, me = G.who.indexOf(seat), id = (m.id % 100000) * 100 + n, watch = me < 0, host = hub.host(), nobody = !G.who.some(k => m.p[k]!.id && !m.p[k]!.away), [round, setRound] = useState(0), last = useRef<Drive | null>(null), G0 = useRef(G); G0.current = G;
  const seatsBy = (): SeatBy[] => G0.current.who.map((k, j): SeatBy => { const p = m.p[k]!; return j === me ? { by: 'me' } : intro ? { by: 'bot', lv: 1 } : p.id && !p.away ? { by: 'net' } : { by: 'bot', lv: p.id ? 1 : p.lv }; });
  const drive = useMemo((): Drive => { const o = { seed: intro ? (G.seed + round * 101 + 7) >>> 0 : G.seed, seats: G.who.length, tm: G.tm, hard: G.kind === 'coop' ? hardOf(m, G.who) : 0 }; const from = !intro && last.current ? last.current.s : o; const q = intro ? new MiniHost(d, o, seatsBy(), me) : host ? new MiniHost(d, from, seatsBy(), me, id, hub.online ? hub.snap : undefined) : new MiniGuest(d, o, me, id, hub.input); last.current = q; return q; }, [d, host, intro, round]); // eslint-disable-line react-hooks/exhaustive-deps
  if (drive instanceof MiniHost) drive.seats = seatsBy();
  useEffect(() => { if (intro) return; if (drive instanceof MiniGuest) { ears.snap = s => drive.hear(s); return () => { ears.snap = null; }; } ears.input = (from, i) => { const k = m.p.findIndex(p => p.id === from), j = G0.current.who.indexOf(k); if (j >= 0) (drive as MiniHost).hear(j, i); }; return () => { ears.input = null; }; }, [drive, intro]); // eslint-disable-line react-hooks/exhaustive-deps
  const over = useCallback((s: Base) => { if (intro) return setRound(r => r + 1); if (host) hub.send({ t: 'pt-over', mini: n, score: d.score(s), pt: s.g.map(g => g.pt) }); }, [intro, host, hub, n, d]);
  // what it adds to one's records, once its places are known
  const [best, setBest] = useState<MiniNote | null>(null), noted = useRef(false);
  useEffect(() => { if (!res || noted.current || me < 0 || !G.place) return; noted.current = true; const q: { r: ReturnType<typeof noteMini> } = { r: null }; updateSlot(s => { q.r = noteMini(s.meta.party ??= {}, d, drive.s, me, G.place![me]!); noteStat(s.meta, 'partymini'); }); setBest(q.r); checkAchievementsNow(); }, [res, me, G, d, drive]);
  const mm = G.who.map(k => mons[k]!), nn = G.who.map(k => names[k]!), em = useMemo(() => emotes.map(e => ({ ...e, seat: G.who.indexOf(e.seat) })).filter(e => e.seat >= 0), [emotes, G]);
  return <MiniPlay key={intro ? 'i' + round : 'p'} d={d} view={v} drive={drive} mons={mm} names={nn} live={hub.online && !intro} onEnd={over} emotes={em} practice={intro} speed={nobody && !intro ? 3 : 1}>
    {intro && <Intro d={d} m={m} G={G} seat={seat} me={me} hub={hub} n={n} watch={watch} />}{!intro && watch && !res && <div className="pt-practice">{nobody ? '컴퓨터끼리 겨루는 중 (빠르게)' : '구경하는 중'}</div>}
    {res && G.place && <Result d={d} m={m} G={G} seat={seat} drive={drive} best={best} />}</MiniPlay>;
}
function Intro({ d, m, G, seat, me, hub, n, watch }: { d: MiniDef; m: Match; G: MiniRound; seat: number; me: number; hub: Hub; n: number; watch: boolean }) {
  const left = useLeft(hub, m.free + 60000), ready = G.ready.includes(seat), wait = waitsFor(m).map(k => m.p[k]!.name), k = KINDS[G.kind], [small, setSmall] = useState(false), go = useRef(() => undefined as void); go.current = () => { if (!ready && !watch) hub.send({ t: 'pt-ready', mini: n }); };
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key !== 'Enter' || e.repeat || howtoOpen()) return; e.preventDefault(); e.stopImmediatePropagation(); go.current(); }; window.addEventListener('keydown', f, true); return () => window.removeEventListener('keydown', f, true); }, []);
  const H = handsOf(d, G.tm, me).keys, rows: [string, string | undefined][] = H.point ? [['마우스 · 손가락', H.point]] : [['이동', H.move], ['A', H.a], ['B', H.b]];
  const phone = useHeld() !== 'no';
  return <div className={'pt-intro' + (small ? ' small' : '')} onPointerDown={e => e.stopPropagation()}>{!small && <><div className="pt-introhead"><GIcon id={k.icon} size={30} /><div><em>{k.name}</em><h2>{d.name}</h2></div></div><p className="goal">{d.goal}</p>
    {(G.kind === '2v2' || G.kind === '1v3') && <div className={'pt-sides' + (G.kind === '2v2' ? ' two' : '')}>{sides(G).map((l, i) => <span key={i} className={l.includes(me) ? 'my' : ''}>{l.map(j => <img key={j} src={monPic(m.p[G.who[j]!]!.mon)} alt="" title={m.p[G.who[j]!]!.name} />)}</span>)}</div>}
    {G.ret === 'duel' && <p>이긴 쪽이 코인 {G.stake}개를 가져가요.</p>}<ul className="keys">{rows.filter(r => r[1]).map(([a, b]) => <li key={a}>{a === 'A' ? <KeyA phone={phone} k="U" /> : a === 'B' ? <KeyA phone={phone} k="I" /> : <kbd>{a}</kbd>}<span>{b}</span></li>)}</ul><ul className="tips">{d.tips.map(t => <li key={t}>{t}</li>)}</ul></>}
    <div className="pt-row">{!watch && <button className="btn primary" disabled={ready} onClick={() => go.current()}>{ready ? '준비했어요' : <>준비 <Kbd k="Enter" /></>}</button>}<button className="btn small" onClick={() => setSmall(!small)}>{small ? '설명 보기' : '연습 화면 넓게'}</button></div>
    {wait.length > 0 && (ready || watch) && <small>{wait.join(', ')} 기다리는 중… ({left})</small>}{!ready && !watch && !small && <small>지금 화면에서 바로 연습할 수 있어요. ({left})</small>}</div>;
}
const KeyA = ({ phone, k }: { phone: boolean; k: string }) => (phone ? <kbd>{k === 'U' ? '큰 버튼' : '작은 버튼'}</kbd> : <Kbd k={k} />);
function Result({ d, m, G, seat, drive, best }: { d: MiniDef; m: Match; G: MiniRound; seat: number; drive: Drive; best: MiniNote | null }) {
  const l = G.who.map((_, i) => i).sort((a, b) => G.place![a]! - G.place![b]! || a - b), coop = G.kind === 'coop', ok = coop && (G.score?.[0] ?? 0) > 0, title = coop ? (ok ? '모두 해냈어요!' : '아쉽지만 실패했어요') : G.place!.every(p => p === 1) ? '비겼어요!' : '';
  return <div className="pt-result"><h2>{title || d.name}</h2>{l.map(i => { const k = G.who[i]!, g = G.gain?.[i] ?? 0; return <div key={i} className={'pt-resrow' + (k === seat ? ' me' : '') + (G.place![i] === 1 && !coop ? ' first' : '')} style={{ ['--c' as string]: SEAT[k]!.c }}><em>{coop ? SEAT[k]!.mark : `${G.place![i]}등`}</em><img src={monPic(m.p[k]!.mon)} alt="" /><b>{k === seat ? '나' : m.p[k]!.name}</b><span>{d.show?.(drive.s, i) ?? ''}</span>{m.mode === 'board' ? <strong className={g < 0 ? 'bad' : ''}><GIcon id="party_coin" size={18} />{g >= 0 ? '+' : ''}{g}</strong> : <strong>{g > 0 ? '+1승 ' : ''}{m.p[k]!.rib}승</strong>}</div>; })}{best?.n != null && d.record && <small className={best.best ? 'new' : ''}>{best.best ? '새 기록! ' : '이번 기록 '}{d.record.text(best.n)}</small>}{best?.badge && <BadgeGot id={d.id} opened={best.opened} />}</div>;
}

// ---------------- round the edge, and the end
function Side({ low, bar, onLeave, whole, emote, m, seat, mute }: { low: boolean; bar: React.ReactNode; onLeave: () => void; whole: React.MutableRefObject<boolean> | null; emote: ((id: number) => void) | null; m: Match; seat: number; mute: Set<number> }) {
  const [open, setOpen] = useState(false), [on, setOn] = useState(false), [, re] = useState(0); useEffect(() => { if (whole) whole.current = on; }, [on, whole]);
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.repeat || howtoOpen()) return; if (e.code === 'KeyM' && whole) { e.preventDefault(); setOn(v => !v); } if (e.code === 'KeyT' && emote) { e.preventDefault(); setOpen(v => !v); } }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, [whole, emote]);
  return <><div className={'pt-side' + (low ? ' low' : '')}>{whole && <button className={'btn small' + (on ? ' primary' : '')} onClick={() => setOn(!on)} title="말판 전체 보기"><GIcon id="party_map" size={18} /><Kbd k="M" /></button>}{emote && <button className="btn small" onClick={() => setOpen(!open)} title="감정 표현"><Bubble i={0} /><Kbd k="T" /></button>}{bar}<button className="btn small" data-esc onClick={onLeave}><Kbd k="Esc" />나가기</button></div>
    {open && emote && <div className="pt-emotes"><div data-numkeys>{EMOTES.map((e, i) => <button key={e.ko} className="btn" title={e.ko} onClick={() => { emote(i); setOpen(false); }}><Bubble i={e.i} /></button>)}</div><div className="pt-mute">{m.p.map((p, k) => (p.id && k !== seat ? <label key={k}><input type="checkbox" checked={!mute.has(k)} onChange={() => { if (mute.has(k)) mute.delete(k); else mute.add(k); re(n => n + 1); }} />{p.name}의 표현 보기</label> : null))}</div></div>}</>;
}
const Bubble = ({ i }: { i: number }) => <i className="pt-bub" style={{ backgroundImage: `url(${import.meta.env.BASE_URL}town/emote_follow.png)`, backgroundPosition: `${-(i * 2) * 32}px 0` }} />;
/** a 숙련 배지 earned just now, and what opened by it */
export function BadgeGot({ id, opened }: { id: string; opened: string[] }) { const b = BADGES[id]!, l = [...DICE_OPEN, ...FOOT_OPEN].filter(o => opened.includes(o.id)); return <div className="pt-badge got"><GIcon id="party_badge" size={32} /><div><b>숙련 배지 「{b.name}」</b><small>{b.text}</small>{l.map(o => <small key={o.id}>새 꾸미기 「{o.name}」도 열렸어요!</small>)}</div></div>; }
function EndCard({ hub, m, seat, onLeave }: { hub: Hub; m: Match; seat: number; onLeave: () => void }) {
  const [end, setEnd] = useState<PartyEnd | null>(null), did = useRef(false), [back, setBack] = useState(false), mini = m.mode === 'mini';
  useEffect(() => { if (did.current) return; did.current = true; const q: { e: PartyEnd | null } = { e: null }; updateSlot(s => { const p = (s.meta.party ??= {}); q.e = noteEnd(p, m, seat, m.p.filter(x => x.id).length > 1); if (!q.e) return; addTp(s.meta, q.e.tp, 'party'); noteStat(s.meta, 'play:party'); if (q.e.first) noteStat(s.meta, 'clear:party'); if (m.p.filter(x => x.id).length > 1) { noteStat(s.meta, 'party:online'); if (q.e.first) noteStat(s.meta, 'party:online:win'); } }); setEnd(q.e); checkAchievementsNow(); }, [m, seat]);
  const l = ranking(m), open = [...DICE_OPEN, ...FOOT_OPEN].filter(o => end?.opened.includes(o.id));
  return <div className="pt-cover end"><div className="pt-end"><h1>{m.p[l[0]!]!.id === hub.me ? '우승했어요!' : `${iga(m.p[l[0]!]!.name)} 우승했어요!`}</h1>{back ? <Review m={m} seat={seat} /> : <div className="pt-podium">{l.map((k, i) => { const p = m.p[k]!; return <div key={k} className={'pt-pod p' + Math.min(4, rankOf(m, k)) + (k === seat ? ' me' : '')} style={{ ['--c' as string]: SEAT[k]!.c, order: [2, 1, 3, 4][i] }}><img src={monPic(p.mon)} alt="" /><b>{k === seat ? '나' : p.name}</b><span>{rankOf(m, k)}위</span><small>{mini ? `${p.rib}승` : <><GIcon id="party_ribbon" size={16} />{p.rib} <GIcon id="party_coin" size={14} />{p.coins}</>}</small><small>미니게임 1등 {p.st.win}번</small></div>; })}</div>}
    {end && !back && <p className="pt-tp">{tpText(end.tp)}{eulTp(tpText(end.tp))} 받았어요!</p>}{!back && open.map(o => <p key={o.id} className="pt-new">새 꾸미기 「{o.name}」{iga(o.name).slice(o.name.length)} 열렸어요!</p>)}
    <div className="pt-row" data-numkeys>{hub.host() ? <button className="btn primary" autoFocus onClick={() => hub.send({ t: 'pt-again' })}>한 판 더</button> : <span>방장이 다음 판을 고르는 중…</span>}{m.hist.length > 0 && <button className="btn" onClick={() => setBack(!back)}>{back ? '순위 보기' : '경기 돌아보기'}</button>}<button className="btn" data-esc onClick={onLeave}><Kbd k="Esc" />나가기</button></div></div></div>;
}
const eulTp = (t: string) => eul(t).slice(t.length);
