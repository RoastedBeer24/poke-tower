// Battle Roulette: the spinning board before each battle, and how a result changes the battle.
import { useEffect, useRef, useState } from 'react';
import type { Mon, Meta } from '../../game/types';
import type { Battle } from '@pkmn/sim';
import { Rng } from '../../game/rng';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { EFFECTS, effect, makeBoard, type RouletteEffect } from '../../game/facility/roulette';
import { FACILITIES, winBp, tierFor, isBossBattle, type FacilityState } from '../../game/facility/facility';
import type { ControllerConfig } from '../../game/battle/controller';

const COLOR: Record<RouletteEffect['who'], string> = { self: '#3b78d8', foe: '#d8453b', both: '#8a4fd0', gold: '#c8901c' };

/** The effects in play this battle (the Arcade Star adds a second one). */
const active = (st: FacilityState) => [st.roulette?.result, st.roulette?.result2].map(id => (id ? effect(id) : undefined)).filter(Boolean) as RouletteEffect[];

export function RouletteView({ st, onDone }: { st: FacilityState; onDone: (walkover?: boolean) => void }) {
  const board = st.roulette?.board ?? [];
  const [angle, setAngle] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const started = useRef(false);
  const n = board.length || 1;
  const seg = 360 / n;
  useEffect(() => {
    if (!board.length) {
      updateSlot(x => { if (x.facility) x.facility.roulette = { board: makeBoard(new Rng(x.facility.seed + x.facility.wins * 31), x.facility.wins) }; });
      return;
    }
    if (st.roulette?.result || started.current) return;
    started.current = true;
    // Spin by itself: a few turns, slowing down, and stop on a random cell.
    const target = Math.floor(Math.random() * n);
    const turns = 5 + Math.min(4, Math.floor(st.wins / 7));
    const dur = 4200;
    const final = turns * 360 + (360 - (target * seg + seg / 2));
    setSpinning(true);
    requestAnimationFrame(() => setAngle(final));
    // Ticks that slow down with the wheel.
    let t = 0, gap = 45;
    const ticks: number[] = [];
    while (t < dur - 200) { ticks.push(window.setTimeout(() => sfx('select'), t)); t += gap; gap *= 1.09; }
    const done = window.setTimeout(() => {
      setSpinning(false);
      sfx('confirm');
      const id = board[target];
      // The Arcade Star spins a second time herself, and picks what hurts you most.
      const boss = isBossBattle(FACILITIES.roulette, st.wins);
      const second = boss ? [...board].filter(x => x !== id).sort((a, b) => (effect(a)!.good - effect(b)!.good))[0] : undefined;
      updateSlot(x => { if (x.facility?.roulette) { x.facility.roulette.result = id; x.facility.roulette.result2 = second; } });
    }, dur + 150);
    return () => { ticks.forEach(clearTimeout); clearTimeout(done); };
  }, [board.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const res = active(st);
  const grad = board.map((id, i) => `${COLOR[effect(id)!.who]}${i % 2 ? 'cc' : 'ff'} ${i * seg}deg ${(i + 1) * seg}deg`).join(', ');
  const shownAngle = st.roulette?.result && !spinning && !started.current ? 360 - (board.indexOf(st.roulette.result) * seg + seg / 2) : angle;
  return (
    <div className="col" style={{ gap: 12, alignItems: 'center' }}>
      <h1>배틀룰렛 · {st.wins + 1}번째 전투</h1>
      <p className="muted" style={{ fontSize: 12 }}>파랑은 자신, 빨강은 상대, 보라는 양쪽, 금색은 특수 효과예요.</p>
      <div className="wheel-wrap">
        <div className="wheel-pin" />
        <div className="wheel" style={{ background: `conic-gradient(${grad})`, transform: `rotate(${shownAngle}deg)`, transition: spinning ? 'transform 4.2s cubic-bezier(.12,.6,.1,1)' : 'none' }}>
          {board.map((id, i) => (
            <span key={id} className="wheel-label" style={{ transform: `rotate(${i * seg + seg / 2 - 90}deg)` }}>{effect(id)!.name}</span>
          ))}
        </div>
        <div className="wheel-hub" aria-hidden="true" />
      </div>
      {spinning || !res.length ? <p>룰렛이 돌아가고 있다...</p> : (
        <div className="box col" style={{ gap: 6, width: '100%', maxWidth: 560 }}>
          {res.map((e, i) => <p key={e.id}><b style={{ color: COLOR[e.who] }}>{i === 1 ? '룰렛 퀸의 선택: ' : ''}{e.name}</b> — {e.desc}</p>)}
          <button className="btn primary" onClick={() => onDone(res.some(e => e.walkover))}>{res.some(e => e.walkover) ? '승리 처리' : '전투 시작'}</button>
        </div>
      )}
      <details style={{ width: '100%', maxWidth: 560 }}>
        <summary className="muted" style={{ fontSize: 12 }}>이번 룰렛의 칸 보기</summary>
        <div className="roulette">{board.map(id => { const e = effect(id)!; return <div key={id} className={'rcell' + (res.some(r => r.id === id) ? ' on' : '')} style={{ borderColor: COLOR[e.who] }}><span className="rdot" style={{ background: COLOR[e.who] }} /><span><b>{e.name}</b><br /><span style={{ fontSize: 10 }}>{e.desc}</span></span></div>; })}</div>
      </details>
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
