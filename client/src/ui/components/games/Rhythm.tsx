// 포켓몬 리듬 스테이지 alone (게임기): choose a song and a level, play it, be paid by how exact it was.
import { useEffect, useRef, useState } from 'react';
import { updateSlot } from '../../save';
import { toast } from '../../store';
import { music, nowPlaying } from '../../audio';
import { blockedWhy, startPlay } from '../../../game/games/common';
import { noteStat } from '../../../game/stats';
import { CLEAR, fullOf, LEVEL_KO, noteRhythm, rhythmPay, RHYTHM_RATE, SONG_IDS, songOf, type Level, type RhythmResult } from '../../../game/games/rhythm';
import { loadSong, rhythmCtx } from '../../rhythmAudio';
import { cornerResult, GameFrame, payRound, useMeta, useSeat } from './frame';
import { useHeld } from './Landscape';
import { RhythmField } from './RhythmField';
import { KeyNote, LevelPick, ResultCard, RhythmSettings, SongList, SongSource, TeamPick, useDancers } from './RhythmParts';

const LAST = 'pt:rhythm:last';
const last = (): { song: string; level: Level } => { try { const l = JSON.parse(localStorage.getItem(LAST) ?? '{}') as { song?: string; level?: number }; return { song: l.song && songOf(l.song) ? l.song : SONG_IDS[0]!, level: ([0, 1, 2].includes(l.level!) ? l.level : 0) as Level }; } catch { return { song: SONG_IDS[0]!, level: 0 }; } };
export function RhythmGame({ onClose, onFriends }: { onClose: () => void; onFriends?: () => void }) {
  const meta = useMeta(), dancers = useDancers(meta), [pick, setPick] = useState(last), [busy, setBusy] = useState(false), [set, setSet] = useState(false), held = useHeld();
  const [run, setRun] = useState<{ song: string; level: Level; buf: AudioBuffer; n: number } | null>(null), [end, setEnd] = useState<{ r: RhythmResult; paid: number; best: boolean } | null>(null);
  useSeat('rhythm', run ? 0 : null);
  const back = useRef<string | null>(null), alive = useRef(true);
  useEffect(() => { alive.current = true; back.current = nowPlaying() ?? null; return () => { alive.current = false; if (back.current) music(back.current as Parameters<typeof music>[0]); }; }, []);
  const choose = (p: Partial<typeof pick>) => { const n = { ...pick, ...p }; setPick(n); try { localStorage.setItem(LAST, JSON.stringify(n)); } catch { /* not kept */ } };
  const start = async (p = pick) => {
    const why = blockedWhy(meta, 'rhythm'); if (why) return toast(why); if (busy) return; rhythmCtx(); setBusy(true);
    try { const buf = await loadSong(p.song); if (!alive.current) return; music(''); updateSlot(s => startPlay(s.meta, 'rhythm')); setEnd(null); setRun({ ...p, buf, n: Date.now() }); } catch { if (alive.current) toast('곡을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.'); } finally { if (alive.current) setBusy(false); }
  };
  const finish = (r: RhythmResult, quit: boolean) => {
    const { paid } = payRound('rhythm', rhythmPay(r.song, r.level, r.acc), !quit && r.acc >= CLEAR); let best = false;
    if (!quit) updateSlot(s => { const had = (s.meta.rhythm?.best?.[`${r.song}:${r.level}`] ?? 0) > 0; best = noteRhythm(s.meta, r) && had; if (fullOf(r)) noteStat(s.meta, 'rhythm:full'); });
    cornerResult(paid); setRun(null); if (quit) toast(paid ? `여기까지 맞힌 만큼 ${paid.toLocaleString()} TP를 받았어요.` : '곡을 그만두었어요.'); else setEnd({ r, paid, best }); if (back.current) music(back.current as Parameters<typeof music>[0]);
  };
  const s = songOf(pick.song)!;
  return (
    <GameFrame id="rhythm" onClose={onClose} wide land="any">
      {run ? <RhythmField key={run.n} song={run.song} level={run.level} buf={run.buf} dancers={dancers} onEnd={r => finish(r, false)} onQuit={r => finish(r, true)} />
        : end ? <><ResultCard r={end.r} best={end.best} paid={end.paid} /><div className="row" data-numkeys style={{ gap: 8, justifyContent: 'center' }}><button className="btn primary" disabled={busy} onClick={() => void start({ song: end.r.song, level: end.r.level })}>한 번 더</button><button className="btn" onClick={() => setEnd(null)}>곡 고르기</button></div></>
        : <div className="ry-menu">
          <SongList meta={meta} song={pick.song} level={pick.level} onPick={id => choose({ song: id })} />
          <div className="col" style={{ gap: 10 }}>
            <h2 style={{ margin: 0 }}>{s.name}</h2><SongSource song={pick.song} />
            <LevelPick song={pick.song} level={pick.level} onPick={level => choose({ level })} />
            <span style={{ fontSize: 13 }}>{LEVEL_KO[pick.level]} · 다 맞히면 {rhythmPay(pick.song, pick.level, 1).toLocaleString()} TP (1분에 {RHYTHM_RATE[pick.level]} TP, 정확도에 비례)</span>
            <span style={{ fontSize: 13 }}>{meta.rhythm?.best?.[`${pick.song}:${pick.level}`] ? `최고 기록 ${meta.rhythm.best[`${pick.song}:${pick.level}`]!.toLocaleString()}점` : '아직 기록이 없어요.'}</span>
            <TeamPick meta={meta} />
            <button className="btn primary" style={{ fontSize: 17, padding: '10px 18px' }} disabled={busy} onClick={() => void start()}>{busy ? '곡을 불러오는 중…' : '무대에 오르기'}</button>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}><button className="btn small" onClick={() => setSet(true)}>⚙ 빠르기 · 소리 지연</button>{onFriends && <button className="btn small" onClick={onFriends}>친구와 함께 (2~4명)</button>}</div>
            {held === 'no' && <KeyNote />}
          </div>
        </div>}
      {set && <RhythmSettings onClose={() => setSet(false)} />}
    </GameFrame>
  );
}
