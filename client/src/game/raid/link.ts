// 레이드: how a screen plays a raid. `Solo` = this page works everything out, bots fill the other places; the online ones are in net.ts. The screen only asks `run` and draws `g`.
import { DT, type Input, type LEvent } from '../legend/engine';
import { botMem, MATE, mateInput, type BotMem } from './bots';
import type { Raid } from './fight';

export interface RaidLink {
  g: Raid; /** the place of whoever sits here */ me: number; /** nobody else plays: the fight may be held (a pause, a hit's short stop) */ alone: boolean; /** (online) nothing is heard of the others right now */ waiting?: boolean; /** (online) this page is going to sleep */ sleep?(): void;
  /** Goes on by `dt` seconds; `input` is asked once for the first step. What happened comes back step by step. */
  run(dt: number, input: () => Input): LEvent[][];
}
export class Solo implements RaidLink {
  alone = true; private acc = 0; private mem: BotMem[]; private seed: number;
  constructor(public g: Raid, public me = 0) { this.mem = g.crew.map((_, i) => botMem(i)); this.seed = 7; }
  /** The bots' own dice: theirs alone, never the fight's. */
  private rnd = () => { this.seed = (this.seed * 1103515245 + 12345) & 0x7fffffff; return this.seed / 0x7fffffff; };
  /** What everybody does this step: `mine` for this page's trainer, the bots for the rest. */
  protected inputs(mine: Input): Input[] { return this.g.crew.map((c, k) => (k === this.me ? mine : c.bot ? mateInput(this.g, k, MATE, this.rnd, this.mem[k]!) : { mx: 0, my: 0 })); }
  run(dt: number, input: () => Input) {
    this.acc += dt; const out: LEvent[][] = []; let i: Input | null = null; const g = this.g;
    while (this.acc >= DT) { this.acc -= DT; g.w = this.keep; if (!i) { const was = g.w; g.w = this.me; i = input(); g.w = was; } g.stepAll(this.inputs(i)); this.keep = g.w; out.push(g.ev); i = { mx: i.mx, my: i.my, roll: i.roll }; if (g.over) break; }
    // between two steps the fight is this page's trainer's: `g.hero`, `g.mon`... are what the screen reads
    g.w = this.me; return out;
  }
  /** whom the boss is after, kept while `g.w` stands at this page's trainer */ protected keep = 0;
}
