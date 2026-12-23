import { Kbd } from './Kbd';
// 연구소 조수's Pokemon quiz: silhouette, cry or type questions, four choices. TP per right answer, every right answer pays.
import { noteStat } from '../../game/stats';
import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../store';
import { updateSlot } from '../save';
import { mini, useFxOverlay } from '../miniFx';
import { sfx, playCry, music, nowPlaying } from '../audio';
import { ORIGINAL_SPECIES as ALL_SPECIES, koSpecies, koType, species, TYPES } from '../../game/dex';
import { Modal, TypeBadge } from './bits';
import { Sprite } from './Sprite';
import { addTp } from '../../game/tp';
import { holdInput } from '../inputGuard';
import { BEAT } from '../beat';

export const QUIZ_PER_DAY = Infinity; // no daily limit any more (owner's call, 2026-12)
export const QUIZ_WON = 10;
type Kind = 'silhouette' | 'cry' | 'type';
interface Q { kind: Kind; answer: string; choices: string[]; mon: string }

const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
function makeQuestion(): Q {
  const kind = pick<Kind>(['silhouette', 'silhouette', 'cry', 'type']);
  const mon = pick(ALL_SPECIES);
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
  // No music while the quiz is open (owner's call: the cries must be heard); the town's comes back on closing.
  useEffect(() => { const back = nowPlaying(); music(''); return () => { if (back) music(back); }; }, []);
  const q = useMemo(makeQuestion, [n]);
  const [chosen, setChosen] = useState<string | null>(null);
  const [streak, setStreak] = useState(0);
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
      updateSlot(s => { const e = s.meta.quiz?.day === day ? s.meta.quiz.bp : 0; s.meta.quiz = { day, bp: Math.min(QUIZ_PER_DAY, e + 1), best: Math.max(s.meta.quiz?.best ?? 0, streak + 1) }; if (e < QUIZ_PER_DAY) addTp(s.meta, QUIZ_WON, 'quiz'); noteStat(s.meta, 'quiz'); });
    } else { sfx('error'); mini.sound('lose', 0.5); setStreak(0); }
  };
  const label = (c: string) => (q.kind === 'type' ? koType(c) : koSpecies(c));
  const hidden = q.kind === 'silhouette' && !chosen;
  return (
    <Modal title="포켓몬 퀴즈" onClose={onClose} help="quiz">
      <div ref={fx.box} className="col" style={{ gap: 10, alignItems: 'center', position: 'relative' }}>
        {fx.layer}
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
        <span className="muted" style={{ fontSize: 12 }}>연속 정답 {streak} · 최고 {Math.max(meta.quiz?.best ?? 0, streak)} · 오늘 받은 상금 {(earned * QUIZ_WON).toLocaleString()} TP</span>
      </div>
    </Modal>
  );
}
