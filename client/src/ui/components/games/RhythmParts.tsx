// What 포켓몬 리듬 스테이지 alone and with friends share: the songs to choose from, who dances, the settings with the latency check, a result.
import { useEffect, useMemo, useRef, useState } from 'react';
import { updateSlot } from '../../save';
import { storageOf } from '../../../game/storage';
import { teamOf } from '../../../game/games/rhythmTeam';
import { koSpecies } from '../../../game/dex';
import type { Meta } from '../../../game/types';
import { fullOf, hardness, JUDGE_KO, LEVEL_KO, rankOf, SONG_IDS, SONG_KINDS, songOf, sourceOf, TEAM, type Judge, type Level, type RhythmResult, type SongKind } from '../../../game/games/rhythm';
import { ADJ, codeKo, keepRhythmSet, LANE_KEYS, LAT, rhythmCtx, rhythmSet, tickAt } from '../../rhythmAudio';
import { scoreOf } from '../../../game/quickSearch';
import { useTab } from '../../remember';
import { Modal } from '../bits';
import { Kbd } from '../Kbd';
import { Sprite } from '../Sprite';
import './rhythm.css';

export const LEVEL_COL = ['#4fb86a', '#e09a2a', '#df4f5f'];
export const FULL_KO = ['', '풀 콤보', '올 퍼펙트'];
export function RankMark({ acc, size = 20 }: { acc: number; size?: number }) { const r = rankOf(acc); return <b className={`ry-rank r${r}`} style={{ fontSize: size }}>{r}</b>; }

const long = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
const ALL = SONG_IDS.map(id => songOf(id)!), GAMES = [...new Set(ALL.map(s => s.game))], KINDS = Object.keys(SONG_KINDS) as SongKind[];
export function SongList({ meta, song, level, onPick }: { meta: Meta; song: string; level: Level; onPick?: (id: string) => void }) {
  const m = meta.rhythm, [kind, setKind] = useTab<string>('rhythm-kind', '', v => v === '' || v in SONG_KINDS), [game, setGame] = useTab<string>('rhythm-game', '', v => v === '' || GAMES.includes(v)), [q, setQ] = useState(''), box = useRef<HTMLDivElement>(null);
  const list = useMemo(() => { const w = q.replace(/\s/g, '').toLowerCase(); return ALL.filter(s => (!kind || s.kind === kind) && (!game || s.game === game) && (!w || scoreOf({ id: s.id, kind: '게임', icon: '', name: s.name, also: `${s.of} ${s.by ?? ''}`, note: `${s.of} ${s.game}` }, w) !== null)); }, [kind, game, q]);
  // the chosen one is in sight when the list opens
  useEffect(() => { const b = box.current, e = b?.querySelector<HTMLElement>('.on'); if (b && e) b.scrollTop = Math.max(0, e.offsetTop - b.offsetTop - b.clientHeight / 2 + e.clientHeight / 2); }, [kind, game]);
  return <div className="ry-list">
    <div className="ry-find"><input type="text" value={q} onChange={e => setQ(e.target.value)} placeholder="곡 · 인물 · 장소 찾기" aria-label="곡 찾기" /><select value={game} onChange={e => setGame(e.target.value)} aria-label="작품"><option value="">모든 작품</option>{GAMES.map(g => <option key={g} value={g}>{g}</option>)}</select></div>
    <div className="ry-kinds">{['', ...KINDS].map(k => <button key={k} className={'btn small' + (kind === k ? ' primary' : '')} aria-pressed={kind === k} onClick={() => setKind(k)}>{k ? SONG_KINDS[k as SongKind] : `전체 ${ALL.length}`}</button>)}</div>
    <div className="ry-songs" data-numkeys ref={box}>{list.map(s => { const k = `${s.id}:${level}`, a = m?.acc?.[k], f = m?.full?.[k] ?? 0; return (
      <button key={s.id} className={'ry-song' + (song === s.id ? ' on' : '')} aria-pressed={song === s.id} disabled={!onPick && song !== s.id} onClick={() => onPick?.(s.id)}>
        <span className="ry-lv" style={{ background: LEVEL_COL[level] }}>{hardness(s.id, level)}</span><span className="grow"><b>{s.name}</b><small className="ry-src">{s.game} · {s.of}{s.by ? ` · ${s.by}` : ''}</small></span>
        {a !== undefined ? <span className="ry-had"><RankMark acc={a / 1000} /><small>{f ? FULL_KO[f] : `${(a / 10).toFixed(1)}%`}</small></span> : <small className="ry-len">{long(s.end)}</small>}
      </button>); })}{!list.length && <p className="muted" style={{ textAlign: 'center' }}>찾는 곡이 없어요.</p>}</div>
  </div>;
}
/** What a song is and where it is from. */
export function SongSource({ song }: { song: string }) { const s = songOf(song)!; return <span className="ry-from"><span>{sourceOf(s)}</span><small className="muted">{long(s.end)} · {Math.round(s.bpm)} BPM</small></span>; }
export function LevelPick({ song, level, onPick }: { song: string; level: Level; onPick: (l: Level) => void }) {
  return <div className="row" style={{ gap: 6 }}>{([0, 1, 2] as Level[]).map(l => <button key={l} className={'btn small' + (level === l ? ' primary' : '')} aria-pressed={level === l} style={level === l ? { background: LEVEL_COL[l], borderColor: LEVEL_COL[l], color: '#fff' } : undefined} onClick={() => onPick(l)}>{LEVEL_KO[l]} {hardness(song, l)}</button>)}</div>;
}

export function TeamPick({ meta, onChange }: { meta: Meta; onChange?: () => void }) {
  const [open, setOpen] = useState(false), box = storageOf(meta).mons, team = teamOf(meta), on = new Set(team.map(t => t.key));
  const toggle = (uid: string) => updateSlot(s => { const r = (s.meta.rhythm ??= {}), l = teamOf(s.meta).map(t => t.key).filter(k => k !== 'p'); r.team = l.includes(uid) ? l.filter(u => u !== uid) : [...l.slice(-(TEAM - 1)), uid]; });
  return <>
    <button className="ry-team" onClick={() => setOpen(true)} disabled={!box.length} title="무대에 설 포켓몬 고르기">{team.map(t => <Sprite key={t.key} species={t.sp} shiny={t.shiny} size={52} />)}<small>{box.length ? '무대에 설 포켓몬 바꾸기' : '박스에 포켓몬이 생기면 고를 수 있어요'}</small></button>
    {open && <Modal title="무대에 설 포켓몬" onClose={() => setOpen(false)} className="wide"><p className="muted" style={{ fontSize: 12 }}>셋까지 골라요. 새로 고르면 가장 먼저 고른 포켓몬이 내려가요. 게임의 결과에는 영향이 없어요.</p>
      <div className="ry-box">{box.map(m => <button key={m.uid} className={on.has(m.uid) ? 'on' : ''} aria-pressed={on.has(m.uid)} onClick={() => { toggle(m.uid); onChange?.(); }} title={koSpecies(m.species)}><Sprite species={m.species} shiny={m.shiny} size={56} /><small>{m.nickname || koSpecies(m.species)}</small></button>)}</div></Modal>}
  </>;
}

const GAP = 0.6, TAPS = 12;
/** Speed of the notes, and how much later the sound comes on this device (by tapping along, or by hand). */
export function RhythmSettings({ onClose }: { onClose: () => void }) {
  const [s, setS] = useState(rhythmSet), [test, setTest] = useState<{ n: number; got: number | null } | null>(null), run = useRef<{ t0: number; d: number[]; timer: ReturnType<typeof setInterval> } | null>(null);
  const put = (p: Partial<typeof s>) => { keepRhythmSet(p); setS(rhythmSet()); };
  const end = () => { if (run.current) clearInterval(run.current.timer); run.current = null; }; useEffect(() => end, []);
  const begin = () => {
    end(); const c = rhythmCtx(), t0 = c.currentTime + 0.8; let i = 0; const lay = () => { while (t0 + i * GAP < c.currentTime + 1.2 && i < TAPS + 6) { tickAt(c, t0 + i * GAP, i % 4 === 0); i++; } if (c.currentTime > t0 + (TAPS + 6) * GAP) { end(); setTest(null); } };
    run.current = { t0, d: [], timer: setInterval(lay, 200) }; lay(); setTest({ n: 0, got: null });
  };
  const tap = (at: number) => {
    const r = run.current; if (!r) return; const c = rhythmCtx() as AudioContext & { outputLatency?: number }, t = c.currentTime - (performance.now() - at) / 1000 - Math.min(0.4, c.outputLatency || c.baseLatency || 0) - r.t0, k = Math.round(t / GAP); if (t < -GAP / 2) return; r.d.push(t - k * GAP);
    if (r.d.length >= TAPS) { const l = r.d.slice(3).sort((a, b) => a - b), m = Math.round(l[Math.floor(l.length / 2)]! * 1000); end(); put({ lat: Math.max(-LAT, Math.min(LAT, m)) }); setTest({ n: TAPS, got: m }); } else setTest({ n: r.d.length, got: null });
  };
  useEffect(() => { const k = (e: KeyboardEvent) => { if (!run.current || e.repeat || e.key === 'Escape' || e.key === 'Tab') return; e.preventDefault(); e.stopImmediatePropagation(); tap(e.timeStamp); }; window.addEventListener('keydown', k, true); return () => window.removeEventListener('keydown', k, true); });
  const on = !!test && test.got === null, [pick, setPick] = useState(-1);
  useEffect(() => { if (pick < 0) return; const k = (e: KeyboardEvent) => { e.preventDefault(); e.stopImmediatePropagation(); if (!['Escape', 'Tab', 'Space', 'Enter'].includes(e.code) && e.code) { const had = rhythmSet().keys, keys = had.map((q, i) => (i === pick ? e.code : q === e.code ? had[pick]! : q)); put({ keys }); } setPick(-1); }; window.addEventListener('keydown', k, true); return () => window.removeEventListener('keydown', k, true); }, [pick]);
  return <Modal title="리듬 스테이지 설정" onClose={onClose}><div className="col" style={{ gap: 12, minWidth: 'min(420px, 100%)' }}>
    <label className="col" style={{ gap: 4 }}><b>노트가 내려오는 빠르기 {s.speed}</b><input type="range" min={1} max={10} value={s.speed} onChange={e => put({ speed: Number(e.target.value) })} /><small className="muted">빠를수록 노트 사이가 벌어져 보여요. 곡의 빠르기는 바뀌지 않아요.</small></label>
    <div className="col" style={{ gap: 6 }}><b>소리 지연 {s.lat > 0 ? '+' : ''}{s.lat}ms</b><small className="muted">블루투스 이어폰처럼 소리가 늦게 들리는 기기에서 박자를 맞춰요. 이 기기에만 저장돼요.</small>
      <input type="range" min={-LAT} max={LAT} step={5} value={s.lat} onChange={e => put({ lat: Number(e.target.value) })} aria-label="소리 지연" />
      <button className={'btn' + (on ? ' primary ry-tap' : '')} onPointerDown={e => { if (on) { e.preventDefault(); tap(e.timeStamp); } }} onClick={() => { if (!on) begin(); }}>{on ? `소리에 맞춰 누르세요 ${test!.n} / ${TAPS}` : '박자에 맞춰 눌러서 재기'}</button>
      {test?.got !== null && test && <b style={{ textAlign: 'center' }}>{Math.abs(test.got) < 12 ? '거의 딱 맞아요.' : `소리가 ${Math.abs(test.got)}ms ${test.got > 0 ? '늦게' : '일찍'} 들려요.`} 그만큼 맞춰 두었어요.</b>}
      {on && <small className="muted" style={{ textAlign: 'center' }}>아무 키나 버튼을 「틱」 소리에 맞춰 {TAPS}번 눌러요.</small>}
    </div>
    <label className="col" style={{ gap: 4 }}><b>판정 {s.adj > 0 ? '+' : ''}{s.adj}ms</b><input type="range" min={-ADJ} max={ADJ} step={2} value={s.adj} onChange={e => put({ adj: Number(e.target.value) })} /><small className="muted">눈과 귀는 맞는데 늘 「느림」이 나오면 올리고, 늘 「빠름」이 나오면 내려요. 곡을 마치면 결과 창에서 한 번에 맞출 수도 있어요.</small></label>
    <div className="col ry-pc" style={{ gap: 6 }}><b>네 줄의 키</b><div className="row" style={{ gap: 6 }}>{s.keys.map((k, i) => <button key={i} className={'btn small grow' + (pick === i ? ' primary' : '')} onClick={e => { e.currentTarget.blur(); setPick(pick === i ? -1 : i); }}>{pick === i ? '새 키를 누르세요' : codeKo(k)}</button>)}<button className="btn small" disabled={s.keys.join() === LANE_KEYS.join()} onClick={() => put({ keys: LANE_KEYS })}>처음대로</button></div><small className="muted">방향키 ← ↓ ↑ →는 언제나 함께 쓸 수 있어요.</small></div>
  </div></Modal>;
}

export function ResultCard({ r, best, paid }: { r: RhythmResult; best?: boolean; paid?: number }) {
  const f = fullOf(r), [set, setSet] = useState(false), off = r.lean ?? 0;
  return <div className="col ry-result" style={{ gap: 8, alignItems: 'center' }}>
    <h2>{songOf(r.song)!.name} <span style={{ color: LEVEL_COL[r.level] }}>{LEVEL_KO[r.level]}</span></h2><SongSource song={r.song} />
    <div className="row" style={{ gap: 18, alignItems: 'center' }}><RankMark acc={r.acc} size={64} /><div className="col" style={{ gap: 2 }}><b className="num" style={{ fontSize: 26 }}>{r.score.toLocaleString()}점</b><span>정확도 {(Math.floor(r.acc * 1000) / 10).toFixed(1)}% · 최대 {r.combo}콤보{r.combo >= r.notes ? '' : ` / ${r.notes}`}</span>{f > 0 && <b style={{ color: '#d8892b' }}>{FULL_KO[f]}!</b>}</div></div>
    {best && <b className="golf-best">최고 기록 경신!</b>}
    <div className="row" style={{ gap: 14, flexWrap: 'wrap', justifyContent: 'center' }}>{(['perfect', 'great', 'good', 'miss'] as Judge[]).map(j => <span key={j}><small className="muted">{JUDGE_KO[j]}</small> <b className="num">{r.tally[j]}</b></span>)}</div>
    {Math.abs(off) >= 10 && <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' }}><small className="muted">{set ? '다음 곡부터 그만큼 맞춰서 판정해요.' : `보통 ${Math.abs(off)}ms ${off > 0 ? '늦게' : '일찍'} 눌렀어요.`}</small>{!set && <button className="btn small" onClick={() => { keepRhythmSet({ adj: Math.max(-ADJ, Math.min(ADJ, rhythmSet().adj + off)) }); setSet(true); }}>내 박자에 판정 맞추기</button>}</div>}
    {paid !== undefined && <b>{paid ? `${paid.toLocaleString()} TP를 받았다!` : 'TP는 받지 못했다.'}</b>}
  </div>;
}
export const useDancers = (meta: Meta) => useMemo(() => teamOf(meta), [meta]);
export const KeyNote = () => <span className="muted" style={{ fontSize: 12 }}>{rhythmSet().keys.map((k, i) => <Kbd key={i} k={codeKo(k)} />)}(방향키도 돼요) · 휴대폰은 네 줄을 직접 눌러요.</span>;
