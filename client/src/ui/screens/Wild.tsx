// 아스달: a wild Pokemon you touched in the grass. Your first six box Pokemon fight as they are (HP, status and
// PP carry over); winners gain experience, a caught Pokemon goes to the box. All fainted = carried home.
import { useMemo, useRef } from 'react';
import { go, toast, currentSlot } from '../store';
import { updateSlot } from '../save';
import { music, battleTrack } from '../audio';
import { BattleController, type ControllerOutcome } from '../../game/battle/controller';
import { BattleView, localFeed } from './BattleView';
import { createMon, gainExp, evolve, learnMove, remember, expYield, healMon } from '../../game/mon';
import { koSpecies, koMove, specMeta } from '../../game/dex';
import { deposit } from '../../game/storage';
import { registerDex } from '../../game/run';
import { eun, iga, eul } from '../../game/battle/josa';
import type { Mon } from '../../game/types';

export interface WildEncounter { species: string; level: number; shiny?: boolean; map: string; id: string }
let pending: WildEncounter | null = null;
let after: ((e: WildEncounter, won: boolean) => void) | null = null;
/** Start a battle with a wild Pokemon from the town; `done` hears back once it is over. */
export function startWild(e: WildEncounter, done: (e: WildEncounter, won: boolean) => void) { pending = e; after = done; go('wild'); }
export const adventureParty = (box: Mon[]) => box.slice(0, 6);
export const HOME: { map: string; x: number; y: number; dir: 'down' } = { map: 'asdal/home', x: 5, y: 5, dir: 'down' };

export function WildScreen() {
  const enc = useRef(pending).current;
  const done = useRef(false);
  const team = useRef<Mon[]>([]);
  const foeRef = useRef<Mon | null>(null);
  const feed = useMemo(() => {
    if (!enc) return null;
    music(battleTrack({ kind: 'wild', region: 'hoenn', stage: 1, species: enc.species }));
    const meta = currentSlot().meta;
    const p1 = adventureParty(meta.storage?.mons ?? []).map(m => structuredClone(m));
    // The first one still standing leads.
    p1.sort((a, b) => Number(b.hp > 0) - Number(a.hp > 0));
    team.current = p1;
    const foe = createMon(enc.species, { level: enc.level, shinyChance: enc.shiny ? 1 : 0, evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } });
    foeRef.current = foe;
    const ctl = new BattleController({
      p1, p2: [foe], kind: 'wild', doubles: false,
      gimmicks: { mega: false, z: false, dmax: false, tera: false }, enemyGimmicks: false,
      ai: { p2: 1 },
    });
    ctl.bag.p1 = { ...(meta.asdal?.balls ? { pokeball: meta.asdal.balls } : {}) };
    return localFeed(ctl, 'p1', 'grass', ctl.bag.p1);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!enc || !feed) { go('lobby'); return null; }

  const finish = (o: ControllerOutcome) => {
    if (done.current) return;
    done.current = true;
    const won = o.winner === 'p1' || !!o.caught;
    const notes: string[] = [];
    let blackout = false;
    updateSlot(s => {
      const box = s.meta.storage?.mons ?? [];
      const used = Object.keys(feed.bag ?? {}).length ? (s.meta.asdal?.balls ?? 0) - (feed.bag?.pokeball ?? 0) : 0;
      s.meta.asdal = { ...s.meta.asdal, balls: Math.max(0, (s.meta.asdal?.balls ?? 0) - used) };
      // HP, status and PP carry over.
      for (const t of team.current) {
        const m = box.find(x => x.uid === t.uid);
        if (m) { m.hp = t.hp; m.status = t.status; m.moves = t.moves; }
      }
      if (won) {
        const amount = expYield(specMeta(enc.species).baseExp, enc.level, false);
        const fought = new Set(o.participants.filter(p => p.side === 'p1').map(p => team.current[p.index]?.uid));
        for (const m of box.filter(x => fought.has(x.uid) && x.hp > 0)) {
          for (const ev of gainExp(m, amount)) {
            const name = m.nickname ?? koSpecies(m.species);
            if (ev.kind === 'level') notes.push(`${eun(name)} 레벨 ${ev.level}이 되었다!`);
            if (ev.kind === 'learn') { if (m.moves.length < 4) { learnMove(m, ev.move); notes.push(`${eun(name)} ${eul(koMove(ev.move))} 배웠다!`); } else { remember(m, ev.move); notes.push(`${eun(name)} ${eul(koMove(ev.move))} 배울 수 있게 되었다. (박스에서 바꿀 수 있다)`); } }
            if (ev.kind === 'evolve') { const before = name; for (const l of evolve(m, ev.options[0])) if (l.kind === 'learn') { if (m.moves.length < 4) learnMove(m, l.move); else remember(m, l.move); } notes.push(`${iga(before)} ${koSpecies(m.species)}로 진화했다!`); }
          }
        }
      }
      if (o.caught) {
        const c = foeRef.current!;
        registerDex(s.meta, c.species, true, c.shiny);
        notes.push(deposit(s.meta, [c]) ? `${koSpecies(c.species)}는 외부 박스로 보내졌다.` : '외부 박스가 가득 차서 놓아주었다…');
      } else registerDex(s.meta, enc.species, false);
      // Everyone down: carried back home and looked after.
      if (!adventureParty(box).some(m => m.hp > 0)) {
        blackout = true;
        for (const m of box) healMon(m);
        s.meta.townPos = HOME;
      }
    });
    if (blackout) {
      toast('눈앞이 캄캄해졌다… 정신을 차려 보니 집이었다.');
    }
    for (const n of notes.slice(0, 4)) toast(n);
    after?.(enc, won);
    music('');
    go('lobby');
  };
  return <BattleView feed={{ ...feed, canForfeit: false }} onEnd={finish} />;
}
