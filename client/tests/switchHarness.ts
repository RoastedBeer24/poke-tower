// Shared helpers for the switching / multi-turn lock tests: real battles, both sides human unless an AI is given.
import { BattleController, type ControllerConfig, type ControllerSave, type FeedEvent, type SideRequest } from '../src/game/battle/controller';
import { createMon } from '../src/game/mon';
import type { Mon } from '../src/game/types';
import type { SideId } from '../src/game/battle/engine';

export function mon(species: string, moves: string[], opts: { ability?: string; item?: string; level?: number; hp?: number } = {}): Mon {
  const m = createMon(species, { level: opts.level ?? 50, moves, ability: opts.ability, item: opts.item, nature: 'hardy' } as never);
  if (opts.hp !== undefined) m.hp = opts.hp;
  return m;
}

export interface Harness {
  ctl: BattleController;
  req: Record<SideId, SideRequest | null>;
  msgs: Record<SideId, string[]>;
  evs: Record<SideId, FeedEvent[]>;
  log(): string[];
  sim(side: SideId): { active: { species: { id: string }; fainted: boolean; hp: number; volatiles: Record<string, unknown>; boosts: Record<string, number> }[]; pokemon: { species: { id: string }; fainted: boolean; hp: number; isActive: boolean }[] };
}

export function harness(cfg: Partial<ControllerConfig> & { p1: Mon[]; p2: Mon[] }, opts: { start?: boolean } = {}): Harness {
  const ctl = new BattleController({ kind: 'trainer', gimmicks: { mega: false, z: false, dmax: false, tera: false }, ai: {}, seed: 7, ...cfg } as ControllerConfig);
  const h: Harness = {
    ctl,
    req: { p1: null, p2: null },
    msgs: { p1: [], p2: [] },
    evs: { p1: [], p2: [] },
    log: () => (ctl.s.battle.log as string[]),
    sim: (side) => ctl.s.side(side) as never,
  };
  ctl.on((s, evs) => {
    h.evs[s].push(...evs);
    for (const e of evs) {
      if (e.t === 'request') h.req[s] = e.req;
      if (e.t === 'msg') h.msgs[s].push(e.text);
    }
  });
  if (opts.start !== false) ctl.start();
  return h;
}

/** Rebuild a battle from a save, with fresh Mon copies (like a reload). */
export function resumeFrom(h: Harness, save: ControllerSave): Harness {
  const cfg = h.ctl.cfg;
  return harness({ ...cfg, p1: cfg.p1.map(m => ({ ...m })), p2: cfg.p2.map(m => ({ ...m })), resume: JSON.parse(JSON.stringify(save)) });
}

export const strip = (r: SideRequest | null) => r && { forceSwitch: r.forceSwitch, revive: r.revive, slots: r.slots, active: r.active?.map(a => ({ moves: a.moves.map(m => ({ id: m.id, disabled: !!m.disabled })), trapped: !!a.trapped })) };
