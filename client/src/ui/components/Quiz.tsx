import { Kbd } from './Kbd';
// 연구소 조수's Pokemon quiz: silhouette, cry or type questions, four choices. TP per right answer, every right answer pays.
// 울음소리 퀴즈 (owner's pick 18, 2026-12): only cries, one of its own: the longer the streak, the closer the choices.
import { noteStat } from '../../game/stats';
import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../store';
import { updateSlot } from '../save';
import { mini, useFxOverlay } from '../miniFx';
import { sfx, playCry, music, nowPlaying } from '../audio';
import { ORIGINAL_SPECIES as ALL_SPECIES, koSpecies, koType, species, TYPES } from '../../game/dex';
import { Modal, TypeBadge } from './bits';
import { Sprite } from './Sprite';
import { cryChoices, cryLevel } from '../../game/games/cryQuiz';
import { useTab } from '../remember';
import { addTp } from '../../game/tp';
import { holdInput } from '../inputGuard';
import { BEAT } from '../beat';

export const QUIZ_PER_DAY = Infinity; // no daily limit any more (owner's call, 2026-12)
export const QUIZ_WON = 10;
type Kind = 'silhouette' | 'cry' | 'type';
interface Q { kind: Kind; answer: string; choices: string[]; mon: string }

const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
type Mode = 'all' | Kind;
const MODES: [Mode, string][] = [['all', '모두'], ['silhouette', '실루엣'], ['cry', '울음소리'], ['type', '타입']];
function makeQuestion(mode: Mode, streak: number): Q {
  const kind = mode === 'all' ? pick<Kind>(['silhouette', 'silhouette', 'cry', 'type']) : mode;
  const mon = pick(ALL_SPECIES);
  if (mode === 'cry') return { kind, mon, answer: mon, choices: cryChoices(mon, streak) };
  if (kind === 'type') {
    const types = species(mon).types;
    const answer = pick(types);
    const wrong = TYPES.filter(t => !types.includes(t)).sort(() => Math.random() - 0.5).slice(0, 3);
    return { kind, mon, answer, choices: [answer, ...wrong].sort(() => Math.random() - 0.5) };
  }
  const wrong = new Set<string>();
  while (wrong.size < 3) { const w = pick(ALL_SPECIES); if (w !== mon) wrong.add(w); }
  return { kind, mon, answer: mon, choices: [mon, ...wrong].sort(() => Math.random() - 0.5) };
}

export function Quiz({ onClose }: { onClose: () => void }) {
  const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null))!;
  const day = new Date().toDateString();
  const earned = meta.quiz?.day === day ? meta.quiz.bp : 0;
  const [n, setN] = useState(0);
  const [streak, setStreak] = useState(0);
  // No music while the quiz is open (owner's call: the cries must be heard); the town's comes back on closing.
  useEffect(() => { const back = nowPlaying(); music(''); return () => { if (back) music(back); }; }, []);
  const [mode, setMode] = useTab<Mode>('quiz', 'all', m => MODES.some(x => x[0] === m));
  const q = useMemo(() => makeQuestion(mode, streak), [n, mode]); // eslint-disable-line react-hooks/exhaustive-deps
  // the cry plays by itself as its question comes (a moment later, so the last answer's cry has gone)
  useEffect(() => { if (q.kind !== 'cry') return; const t = setTimeout(() => playCry(q.mon), 250); return () => clearTimeout(t); }, [q]);
  const [chosen, setChosen] = useState<string | null>(null);
  const fx = useFxOverlay(mini);
  const answer = (c: string) => {
    if (chosen) return;
    holdInput(BEAT.short); // the answer shows before 다음 문제 can be pressed
    setChosen(c);
    if (q.kind !== 'type') playCry(q.mon);
    if (c === q.answer) {
      sfx('level');
      fx.play('win', fx.box.current ? fx.box.current.clientWidth / 2 : 0, 70, 2);
      setStreak(streak + 1);
      updateSlot(s => { const e = s.meta.quiz?.day === day ? s.meta.quiz.bp : 0; s.meta.quiz = { day, bp: Math.min(QUIZ_PER_DAY, e + 1), best: Math.max(s.meta.quiz?.best ?? 0, streak + 1), cry: Math.max(s.meta.quiz?.cry ?? 0, mode === 'cry' ? streak + 1 : 0) }; if (mode === 'cry') noteStat(s.meta, 'cryquiz'); if (e < QUIZ_PER_DAY) addTp(s.meta, QUIZ_WON, 'quiz'); noteStat(s.meta, 'quiz'); });
    } else { sfx('error'); mini.sound('lose', 0.5); setStreak(0); }
  };
  const label = (c: string) => (q.kind === 'type' ? koType(c) : koSpecies(c));
  const hidden = q.kind === 'silhouette' && !chosen;
  return (
    <Modal title="포켓몬 퀴즈" onClose={onClose} help="quiz">
      <div ref={fx.box} className="col" style={{ gap: 10, alignItems: 'center', position: 'relative' }}>
        {fx.layer}
        <div className="row" style={{ gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
          {MODES.map(([m, name]) => <button key={m} className={'btn small' + (mode === m ? ' primary' : '')} onClick={e => { e.currentTarget.blur(); if (m === mode) return; setChosen(null); setStreak(0); setMode(m); }}>{name}</button>)}
        </div>
        {mode === 'cry' && <span className="chip">난이도 {cryLevel(streak).name}{streak < 10 ? ` · ${(streak < 5 ? 5 : 10) - streak}번 더 이어 맞히면 어려워져요` : ''}</span>}
        <b>{q.kind === 'silhouette' ? '이 포켓몬은 누구일까?' : q.kind === 'cry' ? '이 울음소리의 주인은?' : `${koSpecies(q.mon)}의 타입 중 하나는?`}</b>
        <div style={{ minHeight: 110, display: 'grid', placeItems: 'center' }}>
          {q.kind === 'cry' && !chosen ? <button className="btn" onClick={() => playCry(q.mon)}>🔊 다시 듣기</button>
            : <div style={{ filter: hidden ? 'brightness(0)' : undefined, transition: 'filter .4s' }}><Sprite species={q.mon} size={110} /></div>}
        </div>
        <div className="grid" data-numkeys={chosen ? undefined : true} style={{ gridTemplateColumns: '1fr 1fr', width: '100%', gap: 6 }}>
          {q.choices.map(c => (
            <button key={c} className={'btn' + (chosen && c === q.answer ? ' primary' : '')} style={{ opacity: chosen && c !== q.answer && c !== chosen ? 0.5 : 1, textDecoration: chosen === c && c !== q.answer ? 'line-through' : undefined }} onClick={() => answer(c)}>
              {q.kind === 'type' ? <TypeBadge type={c} /> : label(c)}
            </button>
          ))}
        </div>
        {chosen && <b>{chosen === q.answer ? `정답! +${QUIZ_WON} TP` : `아쉬워요! 정답은 ${label(q.answer)}`}</b>}
        {chosen && <button className="btn primary" data-numkeys onClick={() => { setChosen(null); setN(n + 1); }}><Kbd k="1" />다음 문제</button>}
        <span className="muted" style={{ fontSize: 12 }}>연속 정답 {streak} · 최고 {Math.max((mode === 'cry' ? meta.quiz?.cry : meta.quiz?.best) ?? 0, streak)} · 오늘 받은 상금 {(earned * QUIZ_WON).toLocaleString()} TP</span>
      </div>
    </Modal>
  );
}
