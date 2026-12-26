// 포켓몬 셔플 (Smart Rotom 게임 app). Rules: game/games/shuffle.ts.
import { useEffect, useMemo, useRef, useState } from 'react';
import { updateSlot } from '../../save';
import { sfx } from '../../audio';
import { koSpecies, koType } from '../../../game/dex';
import { blockedWhy, startPlay } from '../../../game/games/common';
import { storageOf } from '../../../game/storage';
import {
  autoSupports, canMove, dropRocks, hasMove, makeBoard, makeStage, reshuffle, resolveStep, shuffleLoss, shufflePay, supportOf, swap, typeMult,
  ROCK, SH_LEVELS, SH_N, type ShBoard, type ShLevel, type ShStage,
} from '../../../game/games/shuffle';
import { monStatic } from '../../assets';
import { Sprite } from '../Sprite';
import { eul, iga } from '../../../game/battle/josa';
import { GameFrame, useMeta, useSeat, cornerResult, cornerCard, payRound, PRACTICE } from './frame';

const multWord = (m: number) => (m >= 4 ? '효과가 굉장함' : m >= 2 ? '' : m >= 1 ? '효과가 별로' : '효과가 거의 없음');
const mText = (m: number) => (m >= 4 ? '×2' : m >= 2 ? '×1' : m >= 1 ? '×½' : '×¼');
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

export function ShuffleGame({ onClose }: { onClose: () => void }) {
  const meta = useMeta();
  const [level, setLevel] = useState<ShLevel>('normal');
  const [stage, setStage] = useState<ShStage | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [state, setState] = useState<'idle' | 'team' | 'play' | 'won' | 'lost'>('idle');
  const [board, setBoard] = useState<ShBoard>([]);
  const [gone, setGone] = useState<number[]>([]);
  const [hp, setHp] = useState(0);
  const [moves, setMoves] = useState(0);
  const [sel, setSel] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [pop, setPop] = useState<{ k: number; text: string } | null>(null);
  const [msg, setMsg] = useState('같은 포켓몬을 3마리 이상 줄 세우면 공격해요. 상대에게 효과가 굉장한 타입일수록 세요.');
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);
  useSeat('shuffle', state === 'play' ? 0 : null);

  const box = useMemo(() => [...new Set(storageOf(meta).mons.map(m => m.species))], [meta]);
  const sups = useMemo(() => picked.map(supportOf), [picked]);

  const newStage = () => {
    const st = makeStage(level);
    setStage(st); setPicked(autoSupports(st.foe, box)); setState('team');
    setMsg(`${koSpecies(st.foe)}! 함께 싸울 포켓몬 4마리를 골라요. (박스 포켓몬 중 상성 좋은 넷을 미리 골라 뒀어요)`);
  };
  const toggle = (id: string) => setPicked(p => (p.includes(id) ? p.filter(x => x !== id) : p.length < 4 ? [...p, id] : p));
  const go = () => {
    if (!stage) return;
    const why = blockedWhy(meta, 'shuffle');
    if (why) return setMsg(why);
    const team = autoSupports(stage.foe, picked); // fewer than 4 picked: the rest are filled in
    setPicked(team);
    updateSlot(s => startPlay(s.meta, 'shuffle'));
    setBoard(reshuffle(makeBoard())); setGone([]); setHp(stage.hp); setMoves(stage.moves); setSel(null); setState('play');
    setMsg('포켓몬을 끌어서(또는 눌러서) 아무 칸과 바꿀 수 있어요.'); sfx('confirm');
  };

  const run = async (from: number, to: number) => {
    if (!stage || busy) return;
    if (!canMove(board, from, to)) { sfx('error'); setSel(null); return; }
    setBusy(true); setSel(null);
    let b = swap(board, from, to);
    setBoard(b);
    const left = moves - 1;
    setMoves(left);
    let h = hp, chain = 1;
    await wait(120);
    for (let st = resolveStep(b, sups, stage.foe, chain); st; st = resolveStep(b, sups, stage.foe, chain)) {
      if (!alive.current) return;
      setGone(st.cleared.map((v, i) => (v < 0 ? i : -1)).filter(i => i >= 0));
      h = Math.max(0, h - st.clear.damage);
      setHp(h);
      const l0 = st.clear.lines[0]!;
      const m = typeMult(sups[l0.kind]!.type, stage.foe);
      setPop({ k: Date.now(), text: `${chain > 1 ? `${chain}연쇄! ` : ''}${st.clear.damage.toLocaleString()}${multWord(m) ? ` · ${multWord(m)}` : ''}` });
      cornerCard(); sfx(m >= 4 ? 'super' : m < 2 ? 'weak' : 'hit');
      await wait(330);
      if (!alive.current) return;
      b = st.after; setGone([]); setBoard(b); chain++;
      await wait(180);
      if (h <= 0) break;
    }
    if (h <= 0) {
      const pay = shufflePay(stage, left);
      const { paid: got, free } = payRound('shuffle', pay, true);
      setState('won'); cornerResult(got, 0, free); sfx('faint');
      setMsg(`${eul(koSpecies(stage.foe))} 쓰러뜨렸다! 남은 횟수 ${left}` + (free ? PRACTICE : ` → ${got.toLocaleString()} TP`));
      setBusy(false); return;
    }
    if (left <= 0) { const { paid } = payRound('shuffle', shuffleLoss(stage, h)); setState('lost'); cornerResult(paid); setMsg(`${iga(koSpecies(stage.foe))} 도망쳤다… (남은 HP ${h.toLocaleString()})` + (paid ? ` · 준 피해만큼 ${paid} TP` : '')); setBusy(false); return; }
    if ((stage.moves - left) % stage.rockEvery === 0) { b = dropRocks(b, stage.rocks); setMsg(`${iga(koSpecies(stage.foe))} 바위를 떨어뜨렸다! 옆에서 줄을 맞추면 부서져요.`); sfx('statdown'); }
    if (!hasMove(b)) { b = reshuffle(b); setMsg('움직일 곳이 없어서 판을 섞었어요.'); }
    setBoard(b); setBusy(false);
  };

  // tap a piece, then where it goes; or drag it there
  const drag = useRef<number | null>(null);
  const down = (i: number, e: React.PointerEvent) => {
    if (state !== 'play' || busy || board[i] === ROCK) return;
    (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);
    if (sel !== null && sel !== i) { void run(sel, i); return; }
    setSel(i); drag.current = i;
  };
  const up = (e: React.PointerEvent) => {
    const from = drag.current; drag.current = null;
    if (from === null) return;
    const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
    const to = el?.closest<HTMLElement>('[data-sh]')?.dataset.sh;
    if (to !== undefined && Number(to) !== from) void run(from, Number(to));
  };

  return (
    <GameFrame id="shuffle" onClose={onClose}>
      {stage && state !== 'idle' && (
        <div className="sh-foe">
          <Sprite species={stage.foe} size={72} />
          <div className="col" style={{ gap: 3, flex: 1 }}>
            <b>{koSpecies(stage.foe)} <span className="muted" style={{ fontSize: 11 }}>{SH_LEVELS[level].label}</span></b>
            <div className="sh-hp"><i style={{ width: `${(100 * (state === 'team' ? stage.hp : hp)) / stage.hp}%` }} /></div>
            <span className="muted" style={{ fontSize: 11 }}>HP {(state === 'team' ? stage.hp : hp).toLocaleString()} / {stage.hp.toLocaleString()} · 남은 횟수 <b>{state === 'team' ? stage.moves : moves}</b></span>
          </div>
          {pop && <span key={pop.k} className="sh-pop">{pop.text}</span>}
        </div>
      )}
      {state === 'idle' && (
        <div className="row" style={{ gap: 6, justifyContent: 'center' }} data-numkeys>
          {(Object.keys(SH_LEVELS) as ShLevel[]).map(l => (
            <button key={l} className={'btn' + (level === l ? ' primary' : '')} onClick={() => setLevel(l)}>{SH_LEVELS[l].label} <span className="muted">({SH_LEVELS[l].moves}회 · 클리어 {SH_LEVELS[l].pay} TP+)</span></button>
          ))}
        </div>
      )}
      {state === 'team' && stage && (
        <div className="col" style={{ gap: 6 }}>
          <div className="row" style={{ gap: 6, justifyContent: 'center' }}>
            {Array.from({ length: 4 }, (_, k) => picked[k]).map((id, k) => (
              <div key={k} className="sh-sup">{id ? <><img src={monStatic(id)} alt="" /><span>{koType(supportOf(id).type)} {mText(typeMult(supportOf(id).type, stage.foe))}</span></> : <span className="muted">빈 자리</span>}</div>
            ))}
          </div>
          <div className="sh-pick">
            {box.length ? box.map(id => (
              <button key={id} className={'sh-pickmon' + (picked.includes(id) ? ' on' : '')} onClick={() => toggle(id)} title={koSpecies(id)}>
                <img src={monStatic(id)} alt="" /><span>{mText(typeMult(supportOf(id).type, stage.foe))}</span>
              </button>
            )) : <span className="muted" style={{ fontSize: 12 }}>박스에 포켓몬이 없어서 기본 포켓몬과 함께 싸워요.</span>}
          </div>
          <span className="muted" style={{ fontSize: 11 }}>공격 타입은 첫 번째 타입, 힘은 공격·특수공격 중 높은 쪽으로 정해져요. 넷이 안 되면 기본 포켓몬이 채워요.</span>
        </div>
      )}
      {(state === 'play' || state === 'won' || state === 'lost') && (
        <div className="sh-board" style={{ gridTemplateColumns: `repeat(${SH_N}, var(--sh))` }} onPointerUp={up} onContextMenu={e => e.preventDefault()}>
          {board.map((v, i) => (
            <div key={i} data-sh={i} onPointerDown={e => down(i, e)} className={'sh-cell k' + v + (sel === i ? ' sel' : '') + (gone.includes(i) ? ' gone' : '') + (v === ROCK ? ' rock' : '')}>
              {v >= 0 && v < ROCK && picked[v] && <img src={monStatic(picked[v]!)} alt="" draggable={false} />}
            </div>
          ))}
        </div>
      )}
      <b style={{ textAlign: 'center' }}>{msg}</b>
      {state === 'play' && <button className="btn small" disabled={busy} onClick={() => { setState('lost'); setMsg('그만뒀어요.'); }}>그만두기</button>}
      {state === 'team' && (
        <div className="row" style={{ gap: 6, justifyContent: 'center' }} data-numkeys>
          <button className="btn" onClick={() => setState('idle')}>돌아가기</button>
          <button className="btn primary" onClick={go}>도전!</button>
        </div>
      )}
      {(state === 'idle' || state === 'won' || state === 'lost') && (
        <div className="row" style={{ gap: 6, justifyContent: 'center' }} data-numkeys>
          {state !== 'idle' && <button className="btn" onClick={() => { setStage(null); setState('idle'); }}>난이도 바꾸기</button>}
          <button className="btn primary" onClick={newStage}>{state === 'idle' ? '시작' : '다음 스테이지'}</button>
        </div>
      )}
    </GameFrame>
  );
}
