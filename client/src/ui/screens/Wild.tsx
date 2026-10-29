// 아스달 battles: a wild Pokemon you touched in the grass, or a trainer who spotted you (story bosses too).
// Your first six box Pokemon fight as they are (HP, status and PP carry over); winners gain experience up to the
// badge level cap; a caught Pokemon goes to the box. All fainted = carried back to the last Pokemon Center (or home).
import { meal } from '../../game/sandwich';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Sprite } from '../components/Sprite';
import { Kbd } from '../components/Kbd';
import { go, toast, currentSlot } from '../store';
import { battleTransition } from '../battleTransition';
import { updateSlot } from '../save';
import { music, battleTrack } from '../audio';
import { BattleController, type ControllerOutcome } from '../../game/battle/controller';
import { fieldWeather, type Weather } from '../../game/weather';
import { BattleView, localFeed } from './BattleView';
import { createMon, gainExp, evolve, learnMove, remember, expYield, healMon, evTotal } from '../../game/mon';
import { koSpecies, koMove, specMeta, expForLevel } from '../../game/dex';
import { deposit } from '../../game/storage';
import { registerDex } from '../../game/run';
import { eun, iga, eul, gwa, ro } from '../../game/battle/josa';
import type { Meta, Mon } from '../../game/types';
import { bagOf, BALLS, MEDS, prize, addMoney, money, won as wonText } from '../../game/asdalBag';
import { forgeOf, ORES, type Ore } from '../../game/forge';
import { species as speciesOf, toID } from '../../game/dex';
import { keyFor } from '../keymap';
import { addCatch, hiddenOdds } from '../../game/asdalLuck';
import { ROAM_TURNS } from '../../game/roamers';

/** A strong wild Pokémon has its hidden ability (or its first one). */
const hiddenAbility = (id: string) => { const a = speciesOf(id).abilities as unknown as Record<string, string>; return toID(a.H ?? a[0]); };

export type Encounter =
  | { kind: 'wild'; species: string; level: number; shiny?: boolean; map: string; id: string; alpha?: boolean; arena?: string; weather?: Weather | null; /** 떠도는 세 마리: runs after a few turns */ roamer?: boolean; /** caught napping (N11) */ asleep?: boolean; /** held item (가이오가's 쪽빛구슬: it reverts at once) */ item?: string }
  | { kind: 'trainer'; id: string; name: string; title: string; sprite: string; team: [string, number, string[]?][]; skill?: number; intro?: string; lose?: string; /** said with their last Pokemon */ last?: string; reward?: number; boss?: boolean; arena?: string; weather?: Weather | null };
let pending: Encounter | null = null;
let after: ((e: Encounter, won: boolean, caught: boolean) => void) | null = null;
/** Start a battle from the town; `done` hears back once it is over. */
export function startEncounter(e: Encounter, done: (e: Encounter, won: boolean, caught: boolean) => void = () => undefined) {
  battleTransition(e.kind === 'wild' ? 'wild' : e.boss ? 'boss' : 'trainer', () => { pending = e; after = done; go('wild'); });
}
export const startWild = (e: Omit<Extract<Encounter, { kind: 'wild' }>, 'kind'>, done: (e: Encounter, won: boolean, caught: boolean) => void) => startEncounter({ kind: 'wild', ...e }, done);
export const adventureParty = (box: Mon[]) => box.slice(0, 6);
export const HOME: { map: string; x: number; y: number; dir: 'down' } = { map: 'asdal/home', x: 5, y: 5, dir: 'down' };
/** Experience for the box Pokemon that fought (and are still standing), up to the badge level cap, with what they learn
 * and evolve into as notes. Shared with 함께 걷기 battles (ui/multi/together.ts). */
export function giveExp(meta: Meta, fought: Set<string | undefined>, amount: number, notes: string[]) {
  const cap = levelCap(meta);
  for (const m of (meta.storage?.mons ?? []).filter(x => fought.has(x.uid) && x.hp > 0)) {
    if (m.level >= cap) continue;
    const give = Math.min(amount, Math.max(0, expForLevel(m.species, cap) - m.exp));
    const name = m.nickname ?? koSpecies(m.species);
    for (const ev of gainExp(m, give)) {
      if (ev.kind === 'level') notes.push(`${eun(name)} ${iga(`레벨 ${ev.level}`)} 되었다!`);
      if (ev.kind === 'learn') { if (m.moves.length < 4) { learnMove(m, ev.move); notes.push(`${eun(name)} ${eul(koMove(ev.move))} 배웠다!`); } else { remember(m, ev.move); notes.push(`${eun(name)} ${eul(koMove(ev.move))} 배울 수 있게 되었다. (박스에서 바꿀 수 있다)`); } }
      if (ev.kind === 'evolve') { for (const l of evolve(m, ev.options[0])) if (l.kind === 'learn') { if (m.moves.length < 4) learnMove(m, l.move); else remember(m, l.move); } notes.push(`${iga(name)} ${ro(koSpecies(m.species))} 진화했다!`); }
    }
    if (m.level >= cap) notes.push(`${eun(name)} 지금 배지로는 더 강해질 수 없다. (레벨 상한 ${cap})`);
  }
}
/** All of the adventure party down: carried back to the last center (or home), healed, half the money dropped. */
export function blackoutIfDown(meta: Meta, notes: string[]): boolean {
  const box = meta.storage?.mons ?? [];
  if (adventureParty(box).some(m => m.hp > 0)) return false;
  for (const m of box) healMon(m);
  const lost = Math.floor(money(meta) / 2); addMoney(meta, -lost); if (lost) notes.push(`당황해서 ${wonText(lost)}을 잃어버렸다…`);
  meta.townPos = meta.asdal?.center ?? HOME;
  return true;
}
/** Levels your Pokemon can reach by battling, by badges held (0, 1, 2...). */
export const LEVEL_CAPS = [15, 20, 25, 30, 35, 40, 45, 50, 60];
/** After the league the cap rises to 70 (the post-game: 기원단의 남은 자들, 5장); after 5장 there is none. */
export const levelCap = (meta: Meta) => {
  const f = meta.asdal?.flags ?? [];
  if (f.includes('ch5')) return 100;
  if (f.includes('champion')) return 70;
  return LEVEL_CAPS[Math.min(LEVEL_CAPS.length - 1, meta.asdal?.badges?.length ?? 0)];
};

export function WildScreen() {
  const enc = useRef(pending).current;
  const done = useRef(false);
  const team = useRef<Mon[]>([]);
  const foes = useRef<Mon[]>([]);
  const feed = useMemo(() => {
    if (!enc) return null;
    const meta = currentSlot().meta;
    const p1 = adventureParty(meta.storage?.mons ?? []).map(m => structuredClone(m));
    p1.sort((a, b) => Number(b.hp > 0) - Number(a.hp > 0));
    team.current = p1;
    const p2 = enc.kind === 'wild'
      ? [createMon(enc.species, { level: enc.level, shinyChance: enc.shiny ? 1 : 0, ...(enc.item ? { item: enc.item } : {}), evs: enc.alpha ? { hp: 84, atk: 84, def: 84, spa: 84, spd: 84, spe: 84 } : { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }, ...(enc.alpha || Math.random() < hiddenOdds(meta, enc.species) ? { ability: hiddenAbility(enc.species) } : {}) })]
      : enc.team.map(([sp, lv, moves]) => createMon(sp, { level: lv, moves }));
    if (enc.kind === 'wild' && enc.alpha) p2[0].ribbons = ['강한 기운'];
    if (enc.kind === 'wild' && enc.asleep) p2[0].status = 'slp';
    foes.current = p2;
    music(enc.kind === 'wild' ? battleTrack({ kind: 'wild', region: 'hoenn', stage: 1, species: enc.species }) : battleTrack({ kind: enc.boss ? 'boss' : 'trainer', region: 'hoenn', stage: enc.boss ? 3 : 1, sprite: enc.sprite }));
    const ctl = new BattleController({
      p1, p2, kind: enc.kind === 'wild' ? 'wild' : 'trainer', doubles: false,
      gimmicks: { mega: false, z: false, dmax: false, tera: false }, enemyGimmicks: false,
      ai: { p2: enc.kind === 'wild' ? 1 : enc.skill ?? 2 },
      trainers: enc.kind === 'trainer' ? { p2: { name: enc.name, title: enc.title, sprite: enc.sprite, boss: enc.boss, intro: enc.intro, lose: enc.lose, last: enc.last } } : undefined,
      install: fieldWeather(enc.weather),
      ...(enc.kind === 'trainer' && enc.boss ? { aiPotions: { p2: 2 } } : {}),
      ...(enc.kind === 'wild' && enc.roamer ? { wildFlees: ROAM_TURNS } : {}),
      ...(enc.kind === 'wild' && meal(meta)?.catch ? { catchMult: 1.5 } : {}),   // 샌드위치 파워
    });
    // Your adventure bag: balls (wild only) and medicine.
    const bag = bagOf(structuredClone(meta));
    ctl.bag.p1 = Object.fromEntries([...(enc.kind === 'wild' ? BALLS : []), ...MEDS].filter(b => bag[b]).map(b => [b, bag[b]]));
    return localFeed(ctl, 'p1', enc.arena ?? (enc.kind === 'wild' ? 'grass' : 'battle'), ctl.bag.p1);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // 빠른 전투: a plain wild Pokemon far below your lead can be beaten at once (exp as usual). Not offered for a
  // strong one or a shiny, which you may want to catch, nor for one-off encounters (the kings: only grass spawns and fishing).
  const lead = team.current.find(m => m.hp > 0);
  const quick = !!enc && enc.kind === 'wild' && /^(wild|fish)/.test(enc.id) && !enc.alpha && !enc.shiny && !!lead && lead.level >= enc.level + 10;
  const [asking, setAsking] = useState(quick);
  useEffect(() => {
    if (!asking) return;
    const key = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === keyFor('A').toLowerCase() || k === 'enter' || k === ' ') { e.preventDefault(); quickWin(); }
      else if (k === keyFor('B').toLowerCase() || k === 'escape') { e.preventDefault(); setAsking(false); }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });
  if (!enc || !feed) { go('lobby'); return null; }

  const finish = (o: ControllerOutcome) => {
    if (done.current) return;
    done.current = true;
    const won = o.winner === 'p1' || !!o.caught;
    const notes: string[] = [];
    let blackout = false;
    updateSlot(s => {
      const box = s.meta.storage?.mons ?? [];
      const bag = bagOf(s.meta);
      for (const b of [...(enc.kind === 'wild' ? BALLS : []), ...MEDS]) if (bag[b] !== undefined) bag[b] = feed.bag?.[b] ?? 0;
      for (const t of team.current) {
        const m = box.find(x => x.uid === t.uid);
        if (m) { m.hp = t.hp; m.status = t.status; m.moves = t.moves; }
      }
      if (won) {
        const trainer = enc.kind === 'trainer';
        const amount = foes.current.reduce((n, f) => n + expYield(specMeta(f.species).baseExp, f.level, trainer), 0);
        const fought = new Set(o.participants.filter(p => p.side === 'p1').map(p => team.current[p.index]?.uid));
        giveExp(s.meta, fought, meal(s.meta)?.exp ? Math.round(amount * 1.5) : amount, notes);
        if (trainer) { const p = prize(foes.current.map(f => f.level), enc.boss); addMoney(s.meta, p); notes.push(`상금으로 ${wonText(p)}을 받았다.`); }
        // A strong one (강한 기운): it drops something when it is beaten or caught.
        if (enc.kind === 'wild' && enc.alpha) {
          const p = 1500 + foes.current[0].level * 40;
          addMoney(s.meta, p);
          const f = forgeOf(s.meta), ore = (['iron', 'copper', 'silver', 'gem', 'gold'] as Ore[])[Math.floor(Math.random() * 5)];
          f.ore[ore] = (f.ore[ore] ?? 0) + 2;
          notes.push(`강한 기운의 포켓몬이 떨어뜨린 ${wonText(p)}과 ${ORES[ore].name} 2개를 주웠다!`);
        }
      }
      if (o.caught) {
        const c = foes.current[0];
        registerDex(s.meta, c.species, true, c.shiny);
        if (enc.kind === 'wild') { const n = addCatch(s.meta, c.species); if (n >= 2) notes.push(`${koSpecies(c.species)} 연속 포획 ${n}회째!${n === 10 || n === 20 || n === 30 ? ' 이로치를 만날 확률이 올랐다.' : ''}`); }
        // 강한 기운 (elite wild): keeps the effort values it was born with; other new box Pokemon start at zero.
        if (enc.kind === 'wild' && enc.alpha) c.evBought = evTotal(c.evs);
        notes.push(deposit(s.meta, [c]) ? `${eun(koSpecies(c.species))} 외부 박스로 보내졌다.` : '외부 박스가 가득 차서 놓아주었다…');
      } else for (const f of foes.current) registerDex(s.meta, f.species, false);
      blackout = blackoutIfDown(s.meta, notes);
    });
    if (blackout) toast('눈앞이 캄캄해졌다… 정신을 차려 보니 쉴 곳에 와 있었다.');
    for (const n of notes.slice(0, 5)) toast(n);
    after?.(enc, won, !!o.caught);
    music('');
    go('lobby');
  };
  function quickWin() {
    if (done.current || !lead) return;
    if (enc!.kind === 'wild') toast(`${eul(koSpecies(enc!.species))} 가볍게 물리쳤다!`);
    finish({ winner: 'p1', fled: false, defeated: [{ side: 'p2', index: 0 }], participants: [{ side: 'p1', index: team.current.indexOf(lead) }] });
  }
  if (asking && enc.kind === 'wild') {
    return (
      <div className="col" style={{ gap: 14, alignItems: 'center', justifyContent: 'center', minHeight: '60vh', textAlign: 'center' }}>
        <Sprite species={enc.species} shiny={false} size={120} />
        <b style={{ fontSize: 18 }}>야생 {koSpecies(enc.species)} Lv.{enc.level}</b>
        <span className="muted" style={{ maxWidth: 320 }}>{gwa(`${lead!.nickname ?? koSpecies(lead!.species)}(Lv.${lead!.level})`)} 레벨 차이가 커서 바로 물리칠 수 있다. 경험치는 그대로 받는다.</span>
        <div className="row" style={{ gap: 10 }}>
          <button className="btn primary" onClick={quickWin}><Kbd k="U" />빠른 전투</button>
          <button className="btn" onClick={() => setAsking(false)}><Kbd k="I" />싸운다</button>
        </div>
      </div>
    );
  }
  // A trainer's prize and the exp each Pokemon that fought gets, as finish() pays them (victory summary).
  const rewards = () => {
    if (enc.kind !== 'trainer') return undefined;
    const amount = foes.current.reduce((n, f) => n + expYield(specMeta(f.species).baseExp, f.level, true), 0);
    return { exp: meal(currentSlot().meta)?.exp ? Math.round(amount * 1.5) : amount, money: prize(foes.current.map(f => f.level), enc.boss) };
  };
  return <BattleView feed={{ ...feed, canForfeit: false, lastingWeather: !!fieldWeather(enc?.weather), fog: enc?.weather === 'fog' }} rewards={rewards} onEnd={finish} />;
}
