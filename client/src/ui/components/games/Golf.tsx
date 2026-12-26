// 찌리리공 골프 alone (게임기): choose a course of nine holes, play it, be paid by the strokes. Rules game/games/golf.ts, the hole GolfField.tsx.
import { useEffect, useRef, useState } from 'react';
import { updateSlot } from '../../save';
import { toast } from '../../store';
import { music, nowPlaying } from '../../audio';
import { blockedWhy, startPlay } from '../../../game/games/common';
import { noteStat } from '../../../game/stats';
import { COURSES, courseOf, GOLF_PAR_PAY, GOLF_STROKE, golfPay, overText, parOf } from '../../../game/games/golf';
import { cornerResult, GameFrame, payRound, useMeta, useSeat } from './frame';
import { BallPick, GolfCard, GolfField, holeStyle } from './GolfField';

const BGM: Record<string, string> = { green: 'forest', wild: 'desert', extreme: 'ice_cave' };
export function GolfGame({ onClose, onFriends }: { onClose: () => void; onFriends?: () => void }) {
  const meta = useMeta(), save = meta.golf ?? {};
  const [run, setRun] = useState<{ course: string; scores: number[] } | null>(null), [end, setEnd] = useState<{ course: string; scores: number[]; paid: number; best: boolean } | null>(null);
  const holes = run ? courseOf(run.course).holes : [], over = run ? run.scores.reduce((s, n, i) => s + n - holes[i]!.par, 0) : 0;
  const worth = (r: { course: string; scores: number[] }) => { const h = courseOf(r.course).holes; return r.scores.length ? Math.round((golfPay(r.course, r.scores.reduce((s, n, i) => s + n - h[i]!.par, 0)) * r.scores.length) / h.length) : 0; };
  useSeat('golf', run ? worth(run) : null);
  const back = useRef<string | null>(null);
  useEffect(() => { back.current = nowPlaying() ?? null; return () => { if (back.current) music(back.current as Parameters<typeof music>[0]); }; }, []);
  useEffect(() => { if (run?.course) music(BGM[run.course] as Parameters<typeof music>[0]); }, [run?.course]);
  const start = (id: string) => {
    const why = blockedWhy(meta, 'golf'); if (why) return toast(why);
    updateSlot(s => startPlay(s.meta, 'golf')); setEnd(null); setRun({ course: id, scores: [] });
  };
  const close = (r: { course: string; scores: number[] }) => {
    const c = courseOf(r.course), full = r.scores.length === c.holes.length, sum = r.scores.reduce((s, n) => s + n, 0), was = meta.golf?.best?.[r.course], best = full && (was === undefined || sum < was);
    const { paid } = payRound('golf', worth(r), full && sum <= parOf(c));
    if (best) updateSlot(s => { const g = (s.meta.golf ??= {}); (g.best ??= {})[r.course] = Math.min(sum, g.best[r.course] ?? 999); });
    cornerResult(paid); setRun(null); setEnd({ ...r, paid, best: best && was !== undefined });
  };
  const done = (n: number) => {
    if (!run) return;
    if (n === 1) updateSlot(s => noteStat(s.meta, 'golf:ace'));
    const r = { ...run, scores: [...run.scores, n] };
    if (r.scores.length < holes.length) setRun(r); else close(r);
  };
  const quit = () => { if (run && confirm(run.scores.length ? `여기서 마칠까요? 끝낸 ${run.scores.length}홀만큼 (${worth(run).toLocaleString()} TP) 받아요.` : '여기서 마칠까요? 아직 끝낸 홀이 없어 TP는 받지 못해요.')) close(run); };
  return (
    <GameFrame id="golf" onClose={onClose} wide>
      {run ? <>
        <GolfField key={run.course + run.scores.length} hole={holes[run.scores.length]!} no={run.scores.length + 1} skin={save.ball ?? 0} onDone={done} />
        <div className="spread" style={{ gap: 8, flexWrap: 'wrap' }}><GolfCard holes={holes} now={run.scores.length} rows={[{ name: '나', scores: run.scores, me: true }]} /><div className="row" style={{ gap: 8 }}><b>{overText(over)}</b><button className="btn small" onClick={quit}>그만두기</button></div></div>
      </> : end ? <div className="col" style={{ gap: 10, alignItems: 'center' }}>
        <h2>{courseOf(end.course).name} {end.scores.length < 9 ? `· ${end.scores.length}홀에서 마침` : `· ${end.scores.reduce((s, n) => s + n, 0)}타 (${overText(end.scores.reduce((s, n) => s + n, 0) - parOf(courseOf(end.course)))})`}</h2>
        {end.best && <b className="golf-best">최고 기록 경신!</b>}
        <GolfCard holes={courseOf(end.course).holes} rows={[{ name: '나', scores: [...end.scores, ...Array(9 - end.scores.length).fill(null)], me: true }]} />
        <b>{end.paid ? `${end.paid.toLocaleString()} TP를 받았다!` : 'TP는 받지 못했다.'}</b>
        <div className="row" data-numkeys style={{ gap: 8 }}><button className="btn primary" onClick={() => start(end.course)}>같은 코스 다시</button><button className="btn" onClick={() => setEnd(null)}>코스 고르기</button></div>
      </div> : <>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}><b>굴릴 공</b><BallPick value={save.ball ?? 0} onPick={i => updateSlot(s => { (s.meta.golf ??= {}).ball = i; })} /></div>
        <div className="golf-courses" data-numkeys>
          {COURSES.map(c => { const best = save.best?.[c.id], par = parOf(c); return (
            <div key={c.id} className="box col" style={{ gap: 6 }}>
              <div className="golf-shot"><div style={holeStyle(c.holes[4]!, GOLF_SHOT)} /></div>
              <b>{c.name}</b>
              <span style={{ fontSize: 12 }}>9홀 · 기준 {par}타 · {[...new Set(c.holes.map(h => PLACE[h.map]))].join(' · ')}</span>
              <span className="muted" style={{ fontSize: 12 }}>기준 타수에 {GOLF_PAR_PAY[c.id]!.toLocaleString()} TP · 한 타마다 ±{GOLF_STROKE} TP</span>
              <span style={{ fontSize: 12 }}>{best === undefined ? '아직 기록이 없어요.' : `최고 기록 ${best}타 (${overText(best - par)})`}</span>
              <button className="btn primary" data-num onClick={() => start(c.id)}>이 코스로</button>
            </div>); })}
        </div>
        {onFriends && <button className="btn" style={{ alignSelf: 'center' }} onClick={onFriends}>친구와 함께 (2~6명)</button>}
      </>}
    </GameFrame>
  );
}
export const GOLF_SHOT = 416;
export const PLACE: Record<string, string> = { forest: '초록 숲길', beach: '물빛 해변', flowerhill: '꽃밭 언덕', island: '외딴 섬', desert: '모래바람 사막', volcano: '불꽃산 기슭', snowfield: '은빛 설원', swamp: '안개 늪지', moonwood: '달빛 숲', icecave: '얼음 동굴', skypillar: '하늘기둥 정상', ruins: '고대 유적', crater_top: '대공동', crater_mid: '대공동', crater_low: '대공동' };
