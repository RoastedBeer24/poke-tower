// Free stakes (owner's call, 2026-12: 「도박 판돈은 자유, 칩 느낌으로」): every chance game takes any amount. Chips of
// 10 / 100 / 1천 / 1만 / 10만 TP add to the stake, the number can be typed (QtyInput: wheel, ↑↓, 「최대」), 「지우기」 resets it.
// Table games (룰렛, 주사위, 토토) use the same chips as the value one click puts down.
import { QtyInput } from '../QtyInput';

export const CHIPS = [10, 100, 1000, 10000, 100000] as const;
/** 10 · 100 · 1천 · 1만 · 10만 */
export const chipText = (n: number) => (n >= 10000 && n % 10000 === 0 ? `${n / 10000}만` : n >= 1000 && n % 1000 === 0 ? `${n / 1000}천` : n.toLocaleString());

/** One stake for a round: chips add to it. `max` = what may be staked (the TP held; Infinity in practice). */
export function StakePicker({ value, set, max, min = 10, disabled }: { value: number; set: (n: number) => void; max: number; min?: number; disabled?: boolean }) {
  const hi = Math.max(min, Number.isFinite(max) ? Math.floor(max) : 10_000_000);
  return (
    <div className="row stake-pick" style={{ gap: 6, justifyContent: 'center', flexWrap: 'wrap', alignItems: 'center' }}>
      <span className="muted" style={{ fontSize: 12 }}>판돈</span>
      {!disabled && <QtyInput value={Math.min(value, hi)} set={set} min={min} max={hi} step={min} unit="TP" width={96} />}
      {disabled && <b>{value.toLocaleString()} TP</b>}
      <div className="tabs">
        {CHIPS.map(c => (
          <button key={c} className="tab" disabled={disabled || value + c > hi} title={`${c.toLocaleString()} TP 더 걸기`}
            onClick={() => set(Math.min(hi, (value <= min && value < c ? 0 : value) + c))}>+{chipText(c)}</button>
        ))}
        <button className="tab" disabled={disabled || value === min} onClick={() => set(min)}>지우기</button>
      </div>
    </div>
  );
}

/** The chip one click puts on a table spot (룰렛, 주사위, 토토). */
export function ChipPicker({ chip, set, sum, max, pic }: { chip: number; set: (n: number) => void; sum?: number; max?: number; /** a chip's picture */ pic?: ((n: number, mid?: boolean) => string) | null }) {
  return (
    <div className="row" style={{ gap: 6, justifyContent: 'center', flexWrap: 'wrap', alignItems: 'center' }}>
      <span className="muted" style={{ fontSize: 12 }}>칩</span>
      <div className="tabs">{CHIPS.map(c => <button key={c} className={'tab' + (chip === c ? ' on' : '')} disabled={max != null && c > max && chip !== c} onClick={() => set(c)}>{!!pic?.(c) && <img className="cz-chip-pic" src={pic(c, true)} alt="" />}{chipText(c)}</button>)}</div>
      {sum != null && <span className="chip">건 TP {sum.toLocaleString()}</span>}
    </div>
  );
}
