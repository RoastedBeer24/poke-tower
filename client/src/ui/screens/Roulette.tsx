// Battle Roulette: the spinning board before each battle, and how a result changes the battle.
import { useEffect, useRef, useState } from 'react';
import type { Mon, Meta } from '../../game/types';
import type { Battle } from '@pkmn/sim';
import { Rng } from '../../game/rng';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { EFFECTS, effect, makeBoard, spinSpeed, type RouletteEffect } from '../../game/facility/roulette';
import { FACILITIES, winBp, tierFor, isBossBattle, type FacilityState } from '../../game/facility/facility';
import type { ControllerConfig } from '../../game/battle/controller';

const COLOR: Record<RouletteEffect['who'], string> = { self: '#3b78d8', foe: '#d8453b', both: '#8a4fd0', gold: '#c8901c' };

/** The effects in play this battle (the Arcade Star adds a second one). */
const active = (st: FacilityState) => [st.roulette?.result, st.roulette?.result2].map(id => (id ? effect(id) : undefined)).filter(Boolean) as RouletteEffect[];

export function RouletteView({ st, onDone }: { st: FacilityState; onDone: (walkover?: boolean) => void }) {
  const board = st.roulette?.board ?? [];
  const [pos, setPos] = useState(0);
  const [spinning, setSpinning] = useState(!st.roulette?.result);
  const posRef = useRef(0);
  useEffect(() => {
    if (!board.length) {
      updateSlot(x => { if (x.facility) x.facility.roulette = { board: makeBoard(new Rng(x.facility.seed + x.facility.wins * 31), x.facility.wins) }; });
      return;
    }
    if (!spinning) return;
    const t = setInterval(() => { posRef.current = (posRef.current + 1) % board.length; setPos(posRef.current); sfx('select'); }, 1000 / spinSpeed(st.wins));
    return () => clearInterval(t);
  }, [spinning, board, st.wins]);
  const stop = () => {
    if (!spinning) return;
    setSpinning(false);
    sfx('confirm');
    const id = board[posRef.current];
    // The Arcade Star spins a second time herself, and picks what hurts you most.
    const boss = isBossBattle(FACILITIES.roulette, st.wins);
    const second = boss ? [...board].filter(x => x !== id).sort((a, b) => (effect(a)!.good - effect(b)!.good))[0] : undefined;
    updateSlot(x => { if (x.facility?.roulette) { x.facility.roulette.result = id; x.facility.roulette.result2 = second; } });
  };
  const res = active(st);
  return (
    <div className="col" style={{ gap: 12 }}>
      <h1>배틀룰렛 · {st.wins + 1}번째 전투</h1>
      <p className="muted">버튼을 누르면 룰렛이 멈춰요. 파랑은 자신, 빨강은 상대, 보라는 양쪽, 금색은 특수 효과예요.</p>
      <div className="roulette">
        {board.map((id, i) => {
          const e = effect(id)!;
          const on = spinning ? i === pos : res.some(r => r.id === id);
          return (
            <div key={id} className={'rcell' + (on ? ' on' : '')} style={{ borderColor: COLOR[e.who] }} data-tip={e.desc}>
              <span className="rdot" style={{ background: COLOR[e.who] }} />{e.name}
            </div>
          );
        })}
      </div>
      {spinning ? (
        <button className="btn primary" style={{ fontSize: 18, padding: '12px' }} onClick={stop}>멈춰!</button>
      ) : (
        <div className="box col" style={{ gap: 6 }}>
          {res.map((e, i) => <p key={e.id}><b style={{ color: COLOR[e.who] }}>{i === 1 ? '룰렛 퀸의 선택: ' : ''}{e.name}</b> — {e.desc}</p>)}
          <button className="btn primary" onClick={() => onDone(res.some(e => e.walkover))}>{res.some(e => e.walkover) ? '승리 처리' : '전투 시작'}</button>
        </div>
      )}
    </div>
  );
}

/** Apply the roulette result to this battle's team copies; returns extra controller config. */
export function rouletteBattle(st: FacilityState, mine: Mon[], foe: Mon[]): Partial<ControllerConfig> {
  const res = active(st);
  const rng = new Rng(st.seed + st.wins * 977);
  for (const e of res) e.teams?.(mine, foe, rng, st.level, tierFor(st.wins));
  const out: Partial<ControllerConfig> = {};
  const g = res.find(e => e.gimmick)?.gimmick;
  if (g) out.gimmicks = { mega: g === 'mega', z: g === 'z', dmax: g === 'dmax', tera: g === 'tera' };
  else out.gimmicks = { mega: false, z: false, dmax: false, tera: false };
  const hooks = res.filter(e => e.battle);
  if (hooks.length) out.install = (b: Battle) => { for (const e of hooks) e.battle!(b as never, 'p1'); };
  return out;
}

/** After a win: BP multipliers, then a fresh board for the next battle. */
export function rouletteAfterWin(st: FacilityState, meta: Meta) {
  const mult = Math.max(1, ...active(st).map(e => e.bpMult ?? 1));
  if (mult > 1) meta.bp += winBp(FACILITIES.roulette, st.wins) * (mult - 1);
  st.roulette = { board: makeBoard(new Rng(st.seed + st.wins * 31), st.wins) };
}

export const ROULETTE_EFFECT_COUNT = EFFECTS.length;
