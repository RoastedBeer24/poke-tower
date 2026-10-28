import type { FeedEvent, ControllerOutcome } from './controller';

/** One of my Pokemon's share of a won battle (victory summary). */
export interface MonScore { index: number; kos: number; pct: number; hp?: number }
export interface BattleSummary { turns: number; mons: MonScore[]; mvp: number | null }

/**
 * Counts what one side saw of a battle from its event stream: turns, the direct damage each of its Pokemon dealt
 * (credited to the last Pokemon of that side to move, like the controller's own tally) and knockouts.
 * Used when the outcome carries no tally (battles fed from another player's simulator).
 */
export class BattleTally {
  turns = 0;
  private hp: Record<string, number> = {}; // "p2:1" -> fraction of max HP
  private last: Record<string, number> = {}; // side -> index of its last mover
  readonly out = new Set<number>(); // my Pokemon that were on the field
  readonly pct: Record<number, number> = {};
  readonly kos: Record<number, number> = {};
  constructor(private me: string) {}

  see(ev: FeedEvent) {
    switch (ev.t) {
      case 'turn': this.turns = Math.max(this.turns, ev.n); break;
      case 'switch':
        if (ev.replace) break; // an Illusion broke: not a send-out, no HP on the line
        this.hp[`${ev.side}:${ev.index}`] = ev.maxhp ? ev.hp / ev.maxhp : 1;
        if (ev.side === this.me) this.out.add(ev.index);
        break;
      case 'move': this.last[ev.side] = ev.index; break;
      case 'hp': {
        const k = `${ev.side}:${ev.index}`;
        const frac = ev.maxhp && ev.hp > 0 ? ev.hp / ev.maxhp : 0;
        const prev = this.hp[k] ?? 1;
        this.hp[k] = frac;
        const by = this.last[ev.side === 'p1' ? 'p2' : 'p1'];
        if (ev.hit && ev.side !== this.me && frac < prev && by !== undefined) this.pct[by] = (this.pct[by] ?? 0) + Math.round((prev - frac) * 100);
        break;
      }
      case 'faint': {
        const by = this.last[this.me];
        if (ev.side !== this.me && by !== undefined) this.kos[by] = (this.kos[by] ?? 0) + 1;
        break;
      }
    }
  }

  /** The summary for my side: the controller's own tally when the outcome has one, else what was seen here. */
  summary(o: ControllerOutcome): BattleSummary {
    const me = this.me;
    const fromOutcome = !!o.dmg && !!o.kos;
    const ids = new Set<number>([...this.out, ...o.participants.filter(p => p.side === me).map(p => p.index)]);
    const mons: MonScore[] = [...ids].sort((a, b) => a - b).map(index => {
      if (!fromOutcome) return { index, kos: this.kos[index] ?? 0, pct: this.pct[index] ?? 0 };
      const d = o.dmg!.find(x => x.side === me && x.index === index);
      return { index, kos: o.kos!.filter(x => x.side === me && x.index === index).length, pct: d?.pct ?? 0, hp: d?.hp ?? 0 };
    });
    // MVP: most knockouts, then most damage; nobody if nothing was dealt.
    const best = [...mons].sort((a, b) => b.kos - a.kos || b.pct - a.pct)[0];
    return { turns: this.turns, mons, mvp: best && (best.kos || best.pct) ? best.index : null };
  }
}
