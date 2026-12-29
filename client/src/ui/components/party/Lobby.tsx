// Before a match of 포켓몬 파티: whose Pokemon, where, how long, against whom. Alone and with friends alike (the host chooses the match, everybody their own Pokemon, speciality and looks).
import { useEffect, useMemo, useState } from 'react';
import { BOARD_IDS, BOARDS } from '../../../game/games/party/boards';
import { GIFT_EVERY, PRICES, RULES0, SPEC, STARTS, type MatchSet, type Rules, type Spec } from '../../../game/games/party/match';
import { MINI_LIST, miniMade } from '../../../game/games/party/minis';
import type { Level } from '../../../game/games/party/core';
import { PICK0, ROUNDS, seatsOf, type PartyRoom, type Pick } from '../../../game/games/party/room';
import { badges, DICE_OPEN, FOOT_OPEN, isOpen, type PartySave } from '../../../game/games/party/records';
import { BADGES } from '../../../game/games/party/badges';
import { matchAt, squash } from '../../../game/games/pokepedia';
import { koSpecies, koType, species, TYPES } from '../../../game/dex';
import { useApp } from '../../store';
import { keepPick, keepSet, type Hub } from '../../multi/partyRoom';
import { playCry } from '../../audio';
import { monPic } from '../maze/parts';
import { GIcon } from '../RichText';
import { TypeBadge } from '../bits';
import { QtyInput } from '../QtyInput';
import { Kbd } from '../Kbd';
import { PARTY_IDS, inParty } from './mons';
import { KINDS } from './kinds';
import { SEAT } from './look';

const LV = ['쉬움', '보통', '어려움'];
const SWITCH: [keyof Rules & ('gift' | 'mart' | 'foe' | 'last' | 'quick'), string, string][] = [['quick', '빠른 진행', '컴퓨터의 차례가 두 배 넘게 빨리 지나가요.'], ['gift', '도구 선물', `${GIFT_EVERY}라운드마다 모두 도구를 하나씩 받아요.`], ['mart', '도구 가게', '지나가다가 코인으로 도구를 골라 살 수 있어요.'], ['foe', '방해 도구', '끄면 남을 방해하는 도구와 함정이 나오지 않아요.'], ['last', '보너스 리본', '마지막에 정해진 분야의 1등이 리본을 하나 더 받아요.']];
export function Lobby({ hub, st, onLeave, bar, onPractice }: { hub: Hub; st: PartyRoom; onLeave: () => void; bar: React.ReactNode; onPractice: (id: string) => void }) {
  const host = hub.host(), S = st.set, set = (p: Partial<MatchSet>, lv = st.lv) => { const n = { ...S, ...p }; hub.send({ t: 'pt-set', set: n, lv }); keepSet(n, lv); }, mine = st.pick[hub.me] ?? PICK0, [tab, setTab] = useState<'game' | 'mon' | 'mini' | 'rec'>('game'), save: PartySave = useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta.party : undefined)) ?? {}, B = BOARDS[S.board], members = hub.members();
  const pick = (p: Partial<Pick>) => { const n = { ...mine, ...p, look: { ...mine.look, ...p.look } }; hub.send({ t: 'pt-pick', ...n }); keepPick(n); }, off = !host, R: Rules = { ...RULES0, ...S.opt }, rule = (p: Partial<Rules>) => set({ opt: { ...R, ...p } });
  const list = MINI_LIST.filter(m => miniMade(m.id) && m.kind !== 'duel');
  return <div className="pt-lobby"><header><h1>포켓몬 파티</h1><div className="pt-row">{bar}<button className="btn small" data-esc onClick={onLeave}><Kbd k="Esc" />나가기</button></div></header>
    <div className="pt-seats">{seatsOf(st).map((q, k) => <div key={k} className={'pt-seat' + (q.id === hub.me ? ' me' : '') + (q.id ? '' : ' bot')} style={{ ['--c' as string]: SEAT[k]!.c }}><i>{SEAT[k]!.mark}</i><img src={monPic(q.mon)} alt="" /><b>{q.id === hub.me ? '나' : q.name}{q.id && q.id !== hub.me && !members.includes(q.id) ? ' (연결 끊김)' : ''}</b><small>{koSpecies(q.mon)} · {SPEC[q.spec].name}</small></div>)}</div>
    <nav data-numkeys>{([['game', '이번 판'], ['mon', '내 포켓몬'], ['mini', '미니게임'], ['rec', '기록']] as const).map(([id, ko]) => <button key={id} className={'btn' + (tab === id ? ' primary' : '')} onClick={() => setTab(id)}>{ko}</button>)}</nav>
    <div className="pt-tab">
      {tab === 'game' && <><div className="pt-row"><b>방식</b><button className={'btn small' + (S.mode === 'board' ? ' primary' : '')} disabled={off} onClick={() => set({ mode: 'board' })}>말판 놀이</button><button className={'btn small' + (S.mode === 'mini' ? ' primary' : '')} disabled={off} onClick={() => set({ mode: 'mini' })}>미니게임만</button><b className="gap">컴퓨터</b>{LV.map((n, i) => <button key={n} className={'btn small' + (st.lv === i ? ' primary' : '')} disabled={off} onClick={() => set({}, i as Level)}>{n}</button>)}</div>
        {S.mode === 'board' ? <><div className="pt-boards">{BOARD_IDS.map(id => <button key={id} className={'pt-board' + (S.board === id ? ' on' : '')} disabled={off} onClick={() => set({ board: id })}><img src={`${import.meta.env.BASE_URL}party/boards/${id}.webp`} alt="" onError={e => { e.currentTarget.style.visibility = 'hidden'; }} /><b>{BOARDS[id].name}</b><small>{BOARDS[id].note}</small></button>)}</div>
          <ul className="pt-rule">{B.rule.map(r => <li key={r}>{r}</li>)}</ul><div className="pt-row"><b>길이</b>{ROUNDS.map((n, i) => <button key={n} className={'btn small' + (S.rounds === n ? ' primary' : '')} disabled={off} onClick={() => set({ rounds: n })}>{n}라운드 (약 {(R.quick ? QUICK_MIN : [13, 21, 31])[i]}분)</button>)}</div>
            <div className="pt-rules"><b>방 규칙</b>{SWITCH.map(([k, ko, text]) => <button key={k} className={'pt-switch' + (R[k] ? ' on' : '')} role="switch" aria-checked={R[k]} disabled={off} onClick={() => rule({ [k]: !R[k] })}><b>{ko}</b><i>{R[k] ? '켜짐' : '꺼짐'}</i><small>{text}</small></button>)}</div><div className="pt-row"><b>처음 코인</b>{STARTS.map(n => <button key={n} className={'btn small' + (R.start === n ? ' primary' : '')} disabled={off} onClick={() => rule({ start: n })}>{n}개</button>)}<b className="gap">리본 값</b>{PRICES.map(n => <button key={n} className={'btn small' + (R.price === n ? ' primary' : '')} disabled={off} onClick={() => rule({ price: n })}>코인 {n}개</button>)}</div></>
          : <><div className="pt-row"><b>승부</b><button className={'btn small' + (S.goal === 'five' ? ' primary' : '')} disabled={off} onClick={() => set({ goal: 'five' })}>먼저 5번 이기기</button><button className={'btn small' + (S.goal === 'count' ? ' primary' : '')} disabled={off} onClick={() => set({ goal: 'count' })}>정한 수만큼</button>{S.goal === 'count' && <QtyInput value={S.count} set={n => set({ count: n })} min={1} max={20} unit="번" />}</div></>}
        <div className="pt-row"><b>나올 미니게임</b><span className="muted">{S.list.length ? `${S.list.length}가지만 나와요` : '모두 나와요'}</span>{S.list.length > 0 && !off && <button className="btn small" onClick={() => set({ list: [] })}>모두 나오게</button>}</div>
        <div className="pt-minis">{list.map(m => <button key={m.id} className={'pt-mini' + (!S.list.length || S.list.includes(m.id) ? ' on' : '')} disabled={off} onClick={() => { const l = S.list.length ? S.list : list.map(q => q.id), n = l.includes(m.id) ? l.filter(q => q !== m.id) : [...l, m.id]; set({ list: n.length === list.length || !n.length ? [] : n }); }}><GIcon id={KINDS[m.kind].icon} size={16} />{m.name}</button>)}</div></>}
      {tab === 'mon' && <MonPick mine={mine} pick={pick} save={save} />}
      {tab === 'mini' && <><p className="muted">{hub.online ? '연습은 혼자 할 때 할 수 있어요.' : '하나씩 혼자 연습하면서 기록을 세우고 숙련 배지를 모을 수 있어요. 연습은 TP를 주지 않아요.'} 숙련 배지 {badges(save)} / {MINI_LIST.length}</p><div className="pt-pracs">{MINI_LIST.filter(m => miniMade(m.id)).map(m => <button key={m.id} className="pt-prac" data-mini={m.id} disabled={hub.online} onClick={() => onPractice(m.id)}><GIcon id={KINDS[m.kind].icon} size={22} /><b>{m.name}</b><small>{KINDS[m.kind].name}{save.mini?.[m.id] ? ` · 1등 ${save.mini[m.id]!.w}번` : ''}</small><span className={'pt-badge' + (save.badge?.includes(m.id) ? ' on' : '')}><GIcon id="party_badge" size={16} />{BADGES[m.id]!.text}</span></button>)}</div></>}
      {tab === 'rec' && <Records p={save} />}
    </div>
    <footer>{host ? <button className="btn primary big" onClick={() => hub.send({ t: 'pt-start' })}>시작하기</button> : <b>방장이 시작하기를 기다리는 중…</b>}</footer></div>;
}
/** minutes with 빠른 진행, one player among computers */ const QUICK_MIN = [12, 18, 28];
const KEYS = new Map<string, string>(), keyOf = (id: string) => { let k = KEYS.get(id); if (!k) KEYS.set(id, k = squash(koSpecies(id))); return k; };
/** every Pokemon there is a sheet of; one's own lead and the ones played with come first */
function MonPick({ mine, pick, save }: { mine: Pick; pick: (p: Partial<Pick>) => void; save: PartySave }) {
  const [q, setQ] = useState(''), [type, setType] = useState(''), [n, setN] = useState(90), meta = useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null)), box = meta?.storage?.mons, lead = box?.find(m => m.uid === meta?.card?.lead)?.species;
  const all = useMemo(() => { const seen = Object.entries(save.mons ?? {}).sort((a, b) => b[1] - a[1]).map(e => e[0]), first = [...new Set([mine.mon, ...(lead ? [lead] : []), ...seen, ...(box ?? []).map(m => m.species)])].filter(inParty), rest = PARTY_IDS.filter(id => !first.includes(id)).sort((a, b) => species(a).num - species(b).num || a.localeCompare(b)); return [...first.slice(0, 40), ...rest, ...first.slice(40)]; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const s = squash(q), hits = useMemo(() => all.filter(id => (!type || species(id).types.includes(type as never)) && (!s || matchAt(keyOf(id), s) >= 0)).sort((a, b) => (s ? matchAt(keyOf(a), s) - matchAt(keyOf(b), s) : 0)), [all, s, type]); useEffect(() => setN(90), [s, type]);
  return <div className="pt-pick"><div className="col"><div className="pt-row"><img className="pt-chosen" src={monPic(mine.mon)} alt="" /><div className="col"><b>{koSpecies(mine.mon)}</b><span className="pt-row">{species(mine.mon).types.map(t => <TypeBadge key={t} type={t} />)}</span></div></div>
    <b>특기</b><div className="pt-row">{(Object.keys(SPEC) as Spec[]).map(k => <button key={k} className={'btn small' + (mine.spec === k ? ' primary' : '')} onClick={() => pick({ spec: k })}>{SPEC[k].name}</button>)}</div><p className="muted">{SPEC[mine.spec].text} 미니게임에서는 어떤 포켓몬이든 능력이 같아요.</p>
    <b>주사위</b><div className="pt-opens">{DICE_OPEN.map(o => <Opener key={o.id} o={o} p={save} on={mine.look.dice === o.id} go={() => pick({ look: { ...mine.look, dice: o.id } })} />)}</div><b>발자국</b><div className="pt-opens">{FOOT_OPEN.map(o => <Opener key={o.id} o={o} p={save} on={mine.look.foot === o.id} go={() => pick({ look: { ...mine.look, foot: o.id } })} />)}</div></div>
    <div className="col"><div className="pt-row find"><input className="input" value={q} placeholder="이름이나 초성으로 찾기" onChange={e => setQ(e.target.value)} /><select className="input" value={type} onChange={e => setType(e.target.value)}><option value="">모든 타입</option>{TYPES.map(t => <option key={t} value={t}>{koType(t)}</option>)}</select><span className="muted">{hits.length}마리</span></div>
    <div className="pt-mons" onScroll={e => { const el = e.currentTarget; if (el.scrollTop + el.clientHeight > el.scrollHeight - 200 && n < hits.length) setN(n + 90); }}>{hits.slice(0, n).map(id => <button key={id} className={'pt-mon' + (mine.mon === id ? ' on' : '')} title={koSpecies(id)} onClick={() => { pick({ mon: id }); playCry(id); }}><img src={monPic(id)} alt="" loading="lazy" /><small>{koSpecies(id)}</small></button>)}</div></div></div>;
}
function Opener({ o, p, on, go }: { o: (typeof DICE_OPEN)[number]; p: PartySave; on: boolean; go: () => void }) { const open = isOpen(o, p), [a, b] = o.now(p); return <button className={'btn small pt-open' + (on ? ' primary' : '')} disabled={!open} title={open ? o.name : `${o.how} (${Math.min(a, b)}/${b})`} onClick={go}>{open ? o.name : `🔒 ${o.name}`}{!open && <small>{o.how} {Math.min(a, b)}/{b}</small>}</button>; }
function Records({ p }: { p: PartySave }) {
  return <><p><b>{p.plays ?? 0}</b>판 · 1등 <b>{p.wins ?? 0}</b>번 · 모은 리본 <b>{p.rib ?? 0}</b>개 · 숙련 배지 <b>{badges(p)}</b> / {MINI_LIST.length}{p.on ? ` · 친구와 함께 ${p.on}판 (1등 ${p.onw ?? 0}번)` : ''}</p><h3>말판</h3><table className="pt-table"><tbody>{BOARD_IDS.map(b => { const t = p.board?.[b]; return <tr key={b}><th>{BOARDS[b].name}</th><td>{t?.n ?? 0}판</td><td>1등 {t?.w ?? 0}번</td><td>{t?.top ? `가장 많은 리본 ${t.top}개` : ''}</td></tr>; })}</tbody></table>
    <h3>미니게임</h3><table className="pt-table"><tbody>{MINI_LIST.map(m => { const got = !!p.badge?.includes(m.id), t = p.mini?.[m.id], r = p.hi?.[m.id] ?? p.lo?.[m.id]; return <tr key={m.id}><th><GIcon id={KINDS[m.kind].icon} size={16} /> {m.name}</th><td>{t?.n ?? 0}판</td><td>1등 {t?.w ?? 0}번</td><td>{r !== undefined ? <RecordText id={m.id} n={r} /> : ''}</td><td><span className={'pt-badge' + (got ? ' on' : '')} title={BADGES[m.id]!.text}><GIcon id="party_badge" size={16} />{got ? BADGES[m.id]!.name : BADGES[m.id]!.text}</span></td></tr>; })}</tbody></table></>;
}
function RecordText({ id, n }: { id: string; n: number }) { const [t, set] = useState(''); useEffect(() => { let on = true; void import('../../../game/games/party/minis').then(m => m.loadMini(id)).then(d => { if (on) set(d.record ? `최고 ${d.record.text(n)}` : ''); }, () => undefined); return () => { on = false; }; }, [id, n]); return <>{t}</>; }
