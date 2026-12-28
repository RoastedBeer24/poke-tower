import { holdHandlers, heldClick } from '../components/longPress';
import type { AugSet } from '../../game/augments/defs';
import { MonSheet } from '../components/MonSheet';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FeedEvent, SideRequest, Action, TrainerInfo, ControllerOutcome, BattleController } from '../../game/battle/controller';
import type { SideId } from '../../game/battle/engine';
import type { Mon } from '../../game/types';
import { koSpecies, koMove, Dex, species, koType, moveTip, abilityTip, koAbility, koItem, moveType } from '../../game/dex';
import { fieldLook, formeShows } from '../../game/battle/look';
import { itemDef, itemName, itemDesc } from '../../game/items';
import { arena, monAtlas, trainerAtlas, fieldKey } from '../assets';
import { eun } from '../../game/battle/josa';
import { Sprite, TrainerSprite, AvatarImage } from '../components/Sprite';
import { HpBar, StatusTag, TypeBadge, ItemIcon, ExpBar, Modal } from '../components/bits';
import { MonStatus, emptyField, FieldChips, BoostBadges, type FieldState } from '../components/BattleState';
import { getState, setState, battleSpeed } from '../store';
import { Kbd } from '../components/Kbd';
import { keyFor, keyOf } from '../keymap';
import { TypeIcon } from '../components/TypeIcon';
import { eul } from '../../game/battle/josa';
import { playMoveAnim, playBallAnim, playSendOut, playRecall, preloadMoveAnim, playGimmick, playBigMove, playShiny, fallbackAnim, TYPE_COLOR } from '../battleAnim';
import { preloadAtlas, atlasReady } from '../components/Atlas';
import { sfx, playCry, preloadCry } from '../audio';
import '../battle.css';
import { bossSeals } from '../../game/seals';
import { noteUniqueEvents, flushUniqueSeen } from '../uniqueSeen';
import { AugBar } from '../components/Augments';
import { estimateDamage, effectiveness as moveEffectiveness, moveTypeOf, gimmickPower, koLabel, type Side as CalcSide, type CalcOpts } from '../../game/battle/calc';
import { BattleWeather } from '../components/battle/BattleWeather';
import { useHitFx } from '../components/battle/HitFx';
import { VsIntro } from '../components/battle/VsIntro';
import { VictorySummary, type BattleRewards } from '../components/battle/VictorySummary';
import { BattleTally, type BattleSummary } from '../../game/battle/tally';

/** What a battle screen needs: one side's event stream and a way to send choices. */
/** Characters with their own bust (public/portraits/npc), by battle sprite: named people only, not trainer classes. */
const OWN_BUST = new Set(['archer', 'ariana', 'blaine', 'blue', 'brock', 'bruno', 'chuck', 'clair', 'erika', 'giovanni', 'jasmine', 'karen', 'koga', 'lance', 'misty', 'morty', 'oak', 'petrel', 'proton', 'pryce', 'red', 'sabrina', 'surge', 'will']);
export const uniqueBust = (sprite?: string): string | null => (!sprite ? null : sprite === 'rival_f' ? 'npc:lyra' : OWN_BUST.has(sprite) ? `npc:${sprite}` : null);

export interface Feed {
  side: SideId;
  controls: (slot: number) => boolean;
  team: Mon[];
  foeTeam: Mon[];
  wild: boolean;
  foeTrainer?: TrainerInfo;
  /** Spectating: the profile of the player whose side is shown as yours. */
  myAvatar?: string;
  biome: string;
  /** The field's weather lasts the whole battle (아스달 roads in rain / snow / sandstorm): no turn count on it. */
  lastingWeather?: boolean;
  /** The field is foggy (아스달): no battle weather, but the fog drifts over the arena. */
  fog?: boolean;
  bag?: Record<string, number>;
  canUse?: (m: Mon) => boolean; // co-op: only your own Pokemon (unless your partner is out)
  subscribe(cb: (evs: FeedEvent[]) => void): () => void;
  start?(): void;
  choose(slot: number, action: Action): void;
  /** Doubles: take back a slot's choice before the turn runs (local battles). */
  undo?(slot: number): boolean;
  /** Local battles: the weather straight from the simulator (also right after resuming a saved battle). */
  weatherNow?: () => string;
  /** A saved battle picked up mid-fight: no intro (trainer off the field, no throw). */
  resumed?: boolean;
  /** Battle facilities: "항복" instead of "도망친다" in trainer battles. */
  canForfeit?: boolean;
  /** The question asked before giving up (default: the facilities' one, about the streak). */
  forfeitNote?: string;
  /** Augments per team index, mine and the foe's (they are public), for the damage preview. */
  augs?: { me?: (AugSet | undefined)[]; foe?: (AugSet | undefined)[] };
  /** Your own augments, shown under the arena like the foe trainer's (Augment Climb, 운빨 대전). */
  myAugments?: string[];
  /** Random sets (운빨 대전): a foe's ability is never guessed from its species, only learnt when it shows. */
  randomAbilities?: boolean;
  /** 완전 운빨 대전: its own move/ability versions (the damage preview counts them). */
  luck?: boolean;
  /** Nobody can Terastallize here (배틀팩토리): Tera types aren't shown in the details. */
  noTera?: boolean;
  /** Watching two AI trainers (배틀 토토): no throw by your hero, no victory summary. */
  spectate?: boolean;
}

export function localFeed(ctl: BattleController, side: SideId, biome: string, bag?: Record<string, number>): Feed {
  const foe = side === 'p1' ? 'p2' : 'p1';
  ctl.bag[side] = bag;
  return {
    side,
    augs: { me: ctl.cfg.augments?.[side], foe: ctl.cfg.augments?.[foe] },
    controls: () => true,
    team: ctl.team(side),
    foeTeam: ctl.team(foe),
    wild: ctl.cfg.kind === 'wild',
    luck: !!ctl.cfg.luck,
    noTera: !ctl.cfg.gimmicks.tera && ctl.cfg.canForfeit,
    foeTrainer: ctl.cfg.trainers?.[foe],
    resumed: !!ctl.cfg.resume,
    biome,
    bag,
    subscribe: cb => ctl.on((s, evs) => s === side && cb(evs)),
    start: () => ctl.start(),
    choose: (slot, action) => void ctl.choose(side, slot, action),
    undo: slot => ctl.unchoose(side, slot),
    weatherNow: () => String(ctl.s.battle.field.weather ?? ''),
    canForfeit: !!ctl.cfg.canForfeit,
  };
}

interface SlotView {
  index: number;
  species: string;
  hp: number;
  maxhp: number;
  status: string | null;
  fx: string;
  dmax: boolean;
  tera: string | null;
  /** Types changed on the field (Soak, Protean, Transform...): null = the forme's own. addType: Forest's Curse, Trick-or-Treat. */
  types?: string[] | null;
  addType?: string;
}

/** Types on the field: Tera (Stellar keeps the old ones), else what changed them, else the forme's own. */
function typesNow(v: SlotView): string[] {
  if (v.tera && v.tera !== 'Stellar') return [v.tera];
  const base = (v.types ?? species(v.species).types).filter(t => t !== '???');
  return v.addType && !base.includes(v.addType) ? [...base, v.addType] : base;
}

/** The Gigantamax forme of a species (charizard -> charizardgmax), or of a Gigantamax forme its usual one. */
function gmaxForme(id: string, on: boolean): string {
  const s = species(id);
  if (on) { const g = species(s.name + '-Gmax'); return g.exists ? g.id : id; }
  return /Gmax$/.test(s.forme) && s.changesFrom ? species(s.changesFrom).id : id;
}

type Phase = 'idle' | 'command' | 'fight' | 'bag' | 'bagTarget' | 'party' | 'target' | 'allyWarn' | 'forfeit' | 'end';
const DELAY = { slow: 1500, normal: 950, fast: 480, instant: 180 };

/** Items that work every turn: no banner each time. */
const QUIET_ITEMS = new Set(['leftovers', 'blacksludge', 'lifeorb', 'shellbell', 'rockyhelmet', 'choiceband', 'choicespecs', 'choicescarf']);

/** Looping marks over a Pokemon's head: Zzz while asleep, stars while confused, sparks while paralysed... */
const HIDE = { display: 'none' } as const;   // the Pokemon behind its doll: kept mounted (its atlas stays loaded), not drawn
/** 대타출동: while the substitute stands, its doll (PokeRogue's sprites) stands where the Pokemon was. PokeRogue draws the
 *  back doll at half size (it is twice the pixels of the front one). */
function SubDoll({ back, px }: { back: boolean; px: number }) {
  const w = back ? 63 * 0.5 : 32;
  return <img className="sub-doll" src={`${import.meta.env.BASE_URL}substitute/${back ? 'sub_back' : 'sub'}.png`} alt="대타" draggable={false} style={{ width: Math.round(w * px), height: 'auto' }} />;
}

function StatusFx({ status, vols }: { status: string | null; vols?: string[] }) {
  const marks = [status && ['slp', 'par', 'brn', 'frz', 'psn', 'tox'].includes(status) ? status : '', vols?.some(v => /confusion/i.test(v)) ? 'cnf' : '', vols?.some(v => /attract/i.test(v)) ? 'att' : ''].filter(Boolean);
  if (!marks.length) return null;
  const glyph: Record<string, string> = { slp: 'Z z z', par: 'ϟ ϟ', brn: '🔥', frz: '❄', psn: '•°•', tox: '•°•', cnf: '★ ☆ ★', att: '♥' };
  return <div className="status-fx" aria-hidden="true">{marks.map(k => <span key={k} className={'sfx-' + k}>{glyph[k]}</span>)}</div>;
}

export function BattleView({ feed, onEnd, rewards }: {
  feed: Feed;
  onEnd: (o: ControllerOutcome) => void;
  /** What a win pays (exp / TP / money), when the caller knows it before the battle hands over: shown in the victory summary. */
  rewards?: (o: ControllerOutcome) => BattleRewards | undefined;
}) {
  const me = feed.side;
  const foe = me === 'p1' ? 'p2' : 'p1';
  const [view, setView] = useState<Record<'me' | 'foe', (SlotView | undefined)[]>>({ me: [], foe: [] });
  const viewRef = useRef(view);
  viewRef.current = view;
  const [message, setMessage] = useState('');
  const [outcomeTag, setOutcomeTag] = useState<{ text: string; key: number } | null>(null);
  const [busy, setBusy] = useState(true);
  const [req, setReq] = useState<SideRequest | null>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [allyWarn, setAllyWarn] = useState<{ i: number; target: number; spread: boolean } | null>(null);
  const [gimmick, setGimmick] = useState<'mega' | 'ultra' | 'zmove' | 'dynamax' | 'terastallize'>();
  const [pendingItem, setPendingItem] = useState<string | null>(null);
  const [sheet, setSheet] = useState<{ m: Mon; hp: [number, number] } | null>(null);
  useEffect(() => { setSheet(null); }, [phase]); // an info sheet belongs to the screen it was opened from
  const [pendingMove, setPendingMove] = useState<number | null>(null);
  const [chosen, setChosen] = useState<number[]>([]); // doubles: slots already chosen this turn (can be taken back)
  // The battle log opens on its newest line (whichever box scrolls: the list or the window around it).
  const logToEnd = useCallback((el: HTMLDivElement | null) => { if (el) { el.scrollTop = el.scrollHeight; el.lastElementChild?.scrollIntoView({ block: 'end' }); } }, []);
  const [, setFavTick] = useState(0); // re-render after starring a bag item (settings are read once per render)
  const [hl, setHl] = useState<string[]>([]); // arena Pokemon to highlight ('foe:0', 'me:1') while aiming
  const [throwing, setThrowing] = useState(false);
  // The protagonist seen from behind, throwing the first Poke Ball (only with their own art).
  const myAvatar = getState().slots[getState().slot ?? 0]?.character.avatar ?? '';
  const [heroBack, setHeroBack] = useState<'idle' | 'throw' | 'gone' | null>(/^hero_[mf](_ms)?$/.test(myAvatar) && getState().settings.battleAnim && !feed.resumed && !feed.spectate ? 'idle' : null);
  const heroBackRef = useRef(heroBack);
  const [opened, setOpened] = useState(false);   // arena and trainer art loaded: the opening can play
  const [trainerShown, setTrainerShown] = useState(!!feed.foeTrainer && !feed.resumed);
  const [flash, setFlash] = useState<string | null>(null);
  const [vs, setVs] = useState(false);
  const [cutin, setCutin] = useState<{ side: 'me' | 'foe'; sprite: string; avatar?: boolean; item: string; kind: string; key: number } | null>(null);
  const [banner, setBanner] = useState<{ side: 'me' | 'foe'; name: string; ability: string; item?: string; key: number } | null>(null);
  const vsShown = useRef(false);
  const hitFx = useHitFx();
  const tally = useRef(new BattleTally(me));
  const [summary, setSummary] = useState<{ s: BattleSummary; rewards?: BattleRewards; done: () => void } | null>(null);
  const [fainted, setFainted] = useState<Set<number>>(new Set());
  // Foe abilities the player has seen (revealed in the log, or the species only has one).
  const [speedLabel, setSpeedLabel] = useState(battleSpeed());
  const [field, setField] = useState<FieldState>(emptyField);
  const [inspect, setInspect] = useState<{ side: string; index: number } | null>(null);
  // What the player has seen of each foe this battle: moves used and its held item.
  const [memo, setMemo] = useState<Record<number, { moves: string[]; item?: string; gone?: boolean }>>({});
  const [showLog, setShowLog] = useState(false);
  const log = useRef<string[]>([]);
  const [known, setKnown] = useState<Record<number, string>>({});
  // Held items seen in battle by "side:index" ('' = lost it), both sides: Knock Off, Acrobatics and the like in the damage preview.
  const [held, setHeld] = useState<Record<string, string>>({});
  // Also for the preview: faints on each side this battle (Last Respects) and hits each Pokemon took (Rage Fist).
  const counts = useRef<{ faints: Record<string, number>; hits: Record<string, number> }>({ faints: {}, hits: {} });
  // Abilities taken on for now (Trace, Skill Swap, Transform...) by "side:index", both sides; '' = one not seen yet.
  // Gone when that Pokemon leaves the field. Kept in a ref too: events right after each other read it at once.
  const [abNow, setAbNowState] = useState<Record<string, string>>({});
  const abNowRef = useRef(abNow);
  const setAbNow = (f: (a: Record<string, string>) => Record<string, string>) => { abNowRef.current = f(abNowRef.current); setAbNowState(abNowRef.current); };
  // Foe moves first seen since each foe slot's last send-out: an Illusion that breaks hands them to the real Pokemon.
  const slotMoves = useRef<Record<number, string[]>>({});
  const queue = useRef<FeedEvent[]>([]);
  const running = useRef(false);
  const skipRef = useRef<(() => void) | null>(null);
  const settings = getState().settings;
  // Sprites are drawn at native pixel size scaled to the arena (PokeRogue's 180px-tall screen).
  const arenaRef = useRef<HTMLDivElement>(null);
  const [px, setPx] = useState(2);
  useEffect(() => {
    const el = arenaRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setPx(Math.max(1, el.clientHeight / 180)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Download everything this battle can show before it is needed.
  useEffect(() => {
    for (const [team, back] of [[feed.team, true], [feed.foeTeam, false]] as const) {
      for (const m of team) {
        preloadAtlas(monAtlas(m.species, { back, shiny: m.shiny })[0]);
        if (species(m.species).baseSpecies === 'Minior') preloadAtlas(monAtlas('miniormeteor', { back, shiny: m.shiny, key: fieldKey('miniormeteor', m.species) })[0]);
        preloadCry(m.species);
        for (const mv of m.moves) preloadMoveAnim(Dex.moves.get(mv.id).name);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const wait = (ms: number) =>
    new Promise<void>(res => {
      const t = setTimeout(done, ms / battleSpeed());
      function done() {
        clearTimeout(t);
        skipRef.current = null;
        res();
      }
      skipRef.current = done;
    });
  const who = (side: string) => (side === me ? 'me' : 'foe');
  const patch = (side: string, slot: number, p: Partial<SlotView>) =>
    setView(v => {
      const k = who(side);
      // Only a switch-in (index + species) puts a Pokemon in an empty slot: a late effect (a send-out's last frame,
      // a status glow) after the slot was emptied must not leave a half entry with no species (a crash on drawing).
      if (!v[k][slot] && (p.species === undefined || p.index === undefined)) return v;
      const arr = [...v[k]];
      arr[slot] = { ...(arr[slot] as SlotView), ...p };
      return { ...v, [k]: arr };
    });
  const slotOfIndex = (side: string, index: number, v = view) => v[who(side)].findIndex(x => x?.index === index);

  async function run() {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    const d = DELAY[settings.textSpeed];
    const anim = settings.battleAnim ? 1 : 0.4;
    while (queue.current.length) {
      const ev = queue.current.shift()!;
      tally.current.see(ev);
      switch (ev.t) {
        case 'msg': {
          // Short follow-up lines ("급소에 맞았다!", "효과가 굉장했다!") share one page with the line before.
          const lines = [ev.text];
          while (lines.length < 2 && queue.current[0]?.t === 'msg' && lines.join('').length + (queue.current[0] as { text: string }).text.length <= 46) lines.push((queue.current.shift() as { text: string }).text);
          for (const text of lines) {
            if (text === '효과가 굉장했다!') sfx('super');
            else if (text === '효과가 별로인 듯하다...') sfx('weak');
            else if (text === '무사히 도망쳤다!') sfx('flee');
            log.current.push(text);
          }
          setMessage(lines.join('\n'));
          await wait(getState().settings.manualText ? 600_000 : d * (lines.length > 1 ? 1.3 : 1));
          break;
        }
        case 'trainer':
          // Bosses: a VS splash the first time they appear.
          if (ev.show && !vsShown.current && feed.foeTrainer?.boss && settings.battleAnim) {
            vsShown.current = true;
            setVs(true);
            sfx('confirm');
            await wait(2600);   // a tap, Space or Enter skips it
            setVs(false);
          }
          // The trainer steps back onto the field (their last Pokemon, the end of the battle): their Pokemon
          // make room instead of standing inside the trainer's picture; they come back when the trainer leaves.
          if (ev.side !== me) {
            setView(v => ({ ...v, foe: v.foe.map(x => (x ? { ...x, fx: ev.show ? 'away' : x.hp > 0 ? '' : x.fx } : x)) }));
            if (ev.show && settings.battleAnim) await wait(250);
          }
          setTrainerShown(ev.show);
          break;
        case 'switch': {
          // Rage Fist's count starts again for a Pokemon coming in (Pokemon Champions, battle/champions.ts).
          if (!ev.replace) delete counts.current.hits[`${ev.side}:${ev.index}`];
          if (ev.replace) {
            // An Illusion broke: the real Pokemon where the copy stood, with the same HP, stat stages and effects.
            const old = viewRef.current[who(ev.side)][ev.slot]?.index;
            if (old !== undefined && old !== ev.index) {
              const [ok, nk] = [`${ev.side}:${old}`, `${ev.side}:${ev.index}`];
              setField(f => {
                const b = { ...f.boosts }, vo = { ...f.vols };
                if (b[ok]) b[nk] = b[ok]; if (vo[ok]) vo[nk] = vo[ok];
                delete b[ok]; delete vo[ok];
                return { ...f, boosts: b, vols: vo };
              });
              setAbNow(a => { const n = { ...a }; delete n[ok]; delete n[nk]; return n; });
              if (ev.side === foe) {
                const moved = slotMoves.current[ev.slot] ?? [];
                setMemo(m => ({ ...m, [old]: { ...(m[old] ?? { moves: [] }), moves: (m[old]?.moves ?? []).filter(x => !moved.includes(x)) }, [ev.index]: { ...(m[ev.index] ?? { moves: [] }), moves: [...new Set([...(m[ev.index]?.moves ?? []), ...moved])] } }));
              }
            }
            patch(ev.side, ev.slot, { index: ev.index, species: ev.species, types: null, addType: undefined });
            playCry(ev.species);
            await wait(250 * anim);
            break;
          }
          if (ev.side === foe) slotMoves.current[ev.slot] = [];
          const look = fieldLook(ev.species, ev.hp, ev.maxhp, (ev.side === me ? feed.team : feed.foeTeam)[ev.index]?.ability);
          setAbNow(a => { const n = { ...a }; delete n[`${ev.side}:${ev.index}`]; const o = viewRef.current[who(ev.side)][ev.slot]?.index; if (o !== undefined) delete n[`${ev.side}:${o}`]; return n; });
          const mon = (ev.side === me ? feed.team : feed.foeTeam)[ev.index];
          // Stat stages and volatile effects leave with the Pokemon that switched out. Queued right away (not from inside
          // a setView updater, which runs later): boosts that come with the switch-in (투지, Intrepid Sword) must stay.
          {
            const old = viewRef.current[who(ev.side)][ev.slot]?.index;
            setField(f => {
              const b = { ...f.boosts }, vo = { ...f.vols };
              for (const i of [old, ev.index]) if (i !== undefined) { delete b[`${ev.side}:${i}`]; delete vo[`${ev.side}:${i}`]; }
              return { ...f, boosts: b, vols: vo };
            });
          }
          // Balls like the games: the one going back is recalled with a red beam, the new one is sent out
          // in a burst of its ball's sparks (wild Pokemon just appear).
          const arena = arenaRef.current;
          const foeSide = ev.side !== me;
          const balls = !(foeSide && feed.wild) && settings.battleAnim && !!arena;
          const sel = `.mon.${foeSide ? 'foe' : 'me'}.s${ev.slot} .fx`;
          const ballOf = (i: number) => (foeSide ? feed.foeTeam : feed.team)[i]?.ball ?? 'pokeball';
          // 볼 꾸미기: the Pokemon's own stickers, else mine for every Pokemon; trainers who announce themselves dress theirs in its types.
          const sealsFor = (i: number) => {
            const m = (foeSide ? feed.foeTeam : feed.team)[i], st = getState(), myMeta = st.slot !== null ? st.slots[st.slot]?.meta : null;
            if (settings.reduceMotion) return undefined;
            return m?.seals?.length ? m.seals : foeSide ? (feed.foeTrainer?.boss && m ? bossSeals(m.species) : undefined) : feed.spectate ? undefined : myMeta?.seals?.all;
          };
          const prev = viewRef.current[who(ev.side)][ev.slot];
          if (balls && prev && prev.hp > 0 && prev.index !== ev.index) {
            const el = arena!.querySelector<HTMLElement>(sel);
            if (el) await playRecall(arena!, el, ballOf(prev.index), foeSide).catch(() => undefined);
          }
          if (!foeSide && heroBackRef.current === 'idle') {
            heroBackRef.current = 'throw';
            setHeroBack('throw');
            await wait(850);
            setTimeout(() => { heroBackRef.current = 'gone'; setHeroBack('gone'); }, 450);
          }
          if (balls) {
            // Hidden (class, so a re-rendered sprite stays hidden too) until the ball opens.
            patch(ev.side, ev.slot, { index: ev.index, species: look, hp: ev.hp, maxhp: ev.maxhp, status: mon?.status ?? null, fx: 'hidden', dmax: false, tera: null, types: null, addType: undefined });
            await wait(40);
            const el2 = arena!.querySelector<HTMLElement>(sel);
            if (el2) await playSendOut(arena!, el2, ballOf(ev.index), foeSide, () => patch(ev.side, ev.slot, { fx: '' }), sealsFor(ev.index)).catch(() => undefined);
            patch(ev.side, ev.slot, { fx: '' });
          } else {
            patch(ev.side, ev.slot, { index: ev.index, species: look, hp: ev.hp, maxhp: ev.maxhp, status: mon?.status ?? null, fx: 'out', dmax: false, tera: null, types: null, addType: undefined });
            await wait(60);
            patch(ev.side, ev.slot, { fx: '' });
          }
          playCry(ev.species);
          if (mon?.shiny) {
            sfx('shiny');
            patch(ev.side, ev.slot, { fx: 'shiny-in' });
            const el3 = settings.battleAnim ? arenaRef.current?.querySelector<HTMLElement>(`.mon.${ev.side === me ? 'me' : 'foe'}.s${ev.slot} .fx`) : null;
            if (el3) await playShiny(arenaRef.current!, el3).catch(() => undefined);
            else await wait(900 * anim);
            patch(ev.side, ev.slot, { fx: '' });
          } else await wait(250 * anim);
          break;
        }
        case 'hp': {
          // A Pokemon on the bench (Revival Blessing): nothing on the field changes; a revived foe's ball lights up again.
          if (ev.slot < 0) {
            if (ev.side === foe && ev.hp > 0) setFainted(f => { const n = new Set(f); n.delete(ev.index); return n; });
            break;
          }
          // Let the bar finish draining before the next message (a KO bar must be empty before "기절").
          const before = viewRef.current[who(ev.side)][ev.slot];
          const drain = before && before.maxhp ? (Math.abs(before.hp - ev.hp) / before.maxhp) * HP_MS[getState().settings.hpSpeed ?? 'normal'] / battleSpeed() : 0;
          if (ev.hit && before && ev.hp < before.hp) counts.current.hits[`${ev.side}:${ev.index}`] = (counts.current.hits[`${ev.side}:${ev.index}`] ?? 0) + 1;
          // A move's hit: a few frames of hitstop, then the damage floats up over the target.
          if (ev.hit && before && ev.hp < before.hp && getState().settings.damageNumbers !== false)
            await hitFx.hit(arenaRef.current, who(ev.side), ev.slot, before, ev.hp, ev.hit, settings.battleAnim && !settings.reduceMotion);
          setView(v => {
            const k = who(ev.side);
            const cur = v[k][ev.slot];
            if (!cur) return v;
            if (ev.hp < cur.hp) sfx('hit');
            const arr = [...v[k]];
            // A faint arrives as "0 fnt" with no max HP: keep the one we know (else the box reads 173/1).
            arr[ev.slot] = { ...cur, hp: ev.hp, maxhp: ev.hp === 0 && ev.maxhp === 1 ? cur.maxhp : ev.maxhp, fx: ev.hp < cur.hp ? 'hit' : '' };
            return { ...v, [k]: arr };
          });
          await Promise.all([wait(500 * anim), new Promise(r => setTimeout(r, drain + 60))]);
          patch(ev.side, ev.slot, { fx: '' });
          break;
        }
        case 'faint': {
          const sp = view[who(ev.side)][ev.slot]?.species ?? (ev.side === me ? feed.team : feed.foeTeam)[ev.index]?.species;
          if (sp) playCry(sp);
          await wait(350 * anim);
          sfx('faint');
          counts.current.faints[ev.side] = (counts.current.faints[ev.side] ?? 0) + 1;
          if (ev.side === foe) setFainted(f => new Set(f).add(ev.index));
          // Commander: a Tatsugiri inside the Dondozo that fainted comes back out. A substitute goes with the Pokemon behind it.
          setField(f => {
            const vo = { ...f.vols };
            for (const k of Object.keys(vo)) if (k.startsWith(ev.side + ':') && vo[k].includes('Commander')) vo[k] = vo[k].filter(x => x !== 'Commander');
            const own = `${ev.side}:${ev.index}`;
            if (vo[own]?.includes('Substitute')) vo[own] = vo[own].filter(x => x !== 'Substitute');
            return { ...f, vols: vo };
          });
          patch(ev.side, ev.slot, { fx: 'faint', hp: 0 });
          await wait(400 * anim);
          break;
        }
        case 'move': {
          const mv = Dex.moves.get(ev.move);
          // The type it really has (Hidden Power is Dark, Weather Ball, Tera Blast, -ate abilities...) colours the effects.
          const userV = viewRef.current[who(ev.side)][ev.slot];
          const calcType = userV ? moveTypeOf(mv.id, calcSide(userV, ev.side === me), calcOpts()).type : mv.type;
          const mvType = calcType === '???' || calcType === 'Stellar' ? moveType(mv.id) : calcType;
          if (ev.side === foe) {
            (slotMoves.current[ev.slot] ??= []).includes(mv.id) || slotMoves.current[ev.slot].push(mv.id);
            setMemo(m => { const cur = m[ev.index] ?? { moves: [] }; return cur.moves.includes(mv.id) ? m : { ...m, [ev.index]: { ...cur, moves: [...cur.moves, mv.id] } }; });
          }
          const arena = arenaRef.current;
          const el = (side: string, slot: number) => arena?.querySelector<HTMLElement>(`.mon.${who(side)}.s${slot}`) ?? null;
          const user = el(ev.side, ev.slot);
          let played = false;
          if (settings.battleAnim && !ev.still && arena && user) {
            const tg = ev.target ? el(ev.target.side, ev.target.slot) : el(ev.side === me ? foe : me, 0);
            const big = mv.isMax ? 'max' : mv.isZ ? 'z' : null;
            if (big) void playBigMove(arena, big, mvType);
            played = await playMoveAnim(arena, user, tg, mv.name, fallbackAnim(mvType, mv.category)).catch(() => false);
          }
          if (!played) {
            patch(ev.side, ev.slot, { fx: 'attack' });
            if (settings.battleAnim && mv.category !== 'Status') setFlash(mvType);
            await wait(300 * anim);
            setFlash(null);
            patch(ev.side, ev.slot, { fx: '' });
          }
          break;
        }
        case 'status':
          setView(v => {
            const k = who(ev.side);
            const i = slotOfIndex(ev.side, ev.index, v);
            if (i < 0) return v;
            const arr = [...v[k]];
            arr[i] = { ...(arr[i] as SlotView), status: ev.status };
            return { ...v, [k]: arr };
          });
          // A status landing: the Pokemon glows in its colour for a moment.
          if (ev.status && settings.battleAnim) {
            const i = slotOfIndex(ev.side, ev.index, viewRef.current);
            if (i >= 0) {
              patch(ev.side, i, { fx: 'st-' + ev.status });
              await wait(450 * anim);
              patch(ev.side, i, { fx: '' });
            }
          }
          break;
        case 'gimmick': {
          const arena = arenaRef.current;
          const el = arena?.querySelector<HTMLElement>(`.mon.${who(ev.side)}.s${ev.slot}`);
          // The trainer raises their Key Stone / Dynamax Band / Tera Orb / Z-Ring first.
          const ITEM: Record<string, string> = { mega: '키스톤', primal: '', ultra: 'Z링', dmax: '다이맥스밴드', tera: '테라스탈오브', zpower: 'Z링' };
          const mine = getState().slots[getState().slot ?? 0]?.character.avatar;
          // The band shows profile pictures: yours, the other player's, or an NPC's own bust (else their trainer sprite).
          const foe = feed.foeTrainer;
          const foePic = foe ? (foe.avatar !== undefined ? foe.avatar || null : uniqueBust(foe.sprite)) : null;
          const myPic = feed.myAvatar ?? mine;
          const sprite = ev.side === me ? myPic : foePic ?? foe?.sprite;
          if (settings.battleAnim && ITEM[ev.kind] && sprite && !(ev.side !== me && feed.wild)) {
            setCutin({ side: ev.side === me ? 'me' : 'foe', sprite, avatar: ev.side === me || !!foePic, item: ITEM[ev.kind], kind: ev.kind, key: Date.now() });
            sfx('confirm');
            await wait(1900);   // long enough to see who it is (the band's own fade is 1.9 s too)
            setCutin(null);
          }
          if (ev.kind === 'mega' || ev.kind === 'ultra' || ev.kind === 'dmax') { const sp = view[who(ev.side)][ev.slot]?.species; if (sp) playCry(sp); }
          if (settings.battleAnim && arena && el) await playGimmick(arena, el, ev.kind, ev.type, () => {
            if (ev.species) patch(ev.side, ev.slot, { species: ev.species, types: null, addType: undefined });
            if (ev.kind === 'tera') patch(ev.side, ev.slot, { tera: ev.type! });
            if (ev.kind === 'dmax' || ev.kind === 'dmaxEnd') patch(ev.side, ev.slot, { dmax: ev.kind === 'dmax' });
          }).catch(() => undefined);
          break;
        }
        case 'forme': {
          const cur = viewRef.current[who(ev.side)][ev.slot];
          // Transform / Imposter: the target's look, types and ability; Reflect Type: only its types.
          const src = ev.copy && viewRef.current[who(ev.copy.side)][ev.copy.slot];
          if (src && ev.copy!.types) patch(ev.side, ev.slot, { types: typesNow({ ...src, tera: null }), addType: undefined });
          else if (src) {
            patch(ev.side, ev.slot, { species: src.species, types: src.types ?? null, addType: src.addType });
            if (cur) setAbNow(a => ({ ...a, [`${ev.side}:${cur.index}`]: abilityShown(ev.copy!.side, src) ?? '' }));
          }
          // A new forme has its own types (Mega, Zen Mode...); changed types stay until it leaves the field.
          // (Not Palafin's Hero forme as it is recalled: that shows when it comes back in, look.ts.)
          if (ev.species && formeShows(cur?.species, ev.species)) patch(ev.side, ev.slot, { species: ev.species, types: null, addType: undefined });
          if (ev.types !== undefined) patch(ev.side, ev.slot, { types: ev.types });
          if (ev.addType) patch(ev.side, ev.slot, { addType: ev.addType });
          if (ev.dynamax !== undefined) {
            patch(ev.side, ev.slot, { dmax: ev.dynamax });
            // Gigantamax: its own big forme while it lasts.
            if (cur && (ev.gmax || !ev.dynamax)) patch(ev.side, ev.slot, { species: gmaxForme(cur.species, ev.dynamax) });
          }
          if (ev.tera) patch(ev.side, ev.slot, { tera: ev.tera });
          break;
        }
        case 'ball': {
          const arena = arenaRef.current;
          const tg = arena?.querySelector<HTMLElement>(`.mon.foe.s${ev.slot ?? 0} .fx`);
          if (arena && tg) {
            await playBallAnim(arena, tg, ev.key ?? 'pokeball', ev.shakes, ev.caught).catch(() => undefined);
          } else {
            sfx('ball');
            setThrowing(true);
            for (let k = 0; k <= ev.shakes; k++) await wait(600);
            setThrowing(false);
          }
          if (ev.caught) sfx('catch');
          break;
        }
        case 'swap':
          // Ally Switch: the two Pokemon trade places (HP, status and all go with them).
          setView(v => {
            const k = who(ev.side);
            const arr = [...v[k]];
            [arr[ev.slot], arr[ev.to]] = [arr[ev.to], arr[ev.slot]];
            return { ...v, [k]: arr };
          });
          await wait(300 * anim);
          break;
        case 'request':
          setReq(ev.req);
          break;
        case 'end': {
          // Last moment: the winners' Pokemon still standing strike a pose; both sides down at once (or a tie) gets its own line.
          const o = ev.outcome;
          if (!o.fled && !o.caught) {
            const alive = (w: 'me' | 'foe') => viewRef.current[w].map((v, i) => (v && v.hp > 0 ? i : -1)).filter(i => i >= 0);
            const ws = o.winner === me ? 'me' : o.winner ? 'foe' : null;
            if (!ws || !alive(ws).length) {
              setMessage(o.winner ? '양쪽 포켓몬이 동시에 쓰러졌다!\n아슬아슬하게 승부가 났다!' : '양쪽 모두 쓰러져 무승부가 되었다!');
              setOutcomeTag({ text: o.winner ? (o.winner === me ? '아슬아슬한 승리' : '아슬아슬한 패배') : '무승부', key: Date.now() });
              await wait(1300 * anim);
            } else if (settings.battleAnim) {
              const sideId = ws === 'me' ? me : foe;
              const first = viewRef.current[ws][alive(ws)[0]];
              if (first) playCry(first.species);
              for (const i of alive(ws)) patch(sideId, i, { fx: 'victory' });
              await wait(1100 * anim);
              for (const i of alive(ws)) patch(sideId, i, { fx: '' });
            }
          }
          setPhase('end');
          await wait(300);
          // A won battle (not a wild one): a short summary first, one tap to go on.
          if (o.winner === me && !o.fled && !o.caught && !feed.wild && !feed.spectate) {
            const s = tally.current.summary(o);
            let pay: BattleRewards | undefined;
            try { pay = rewards?.(o); } catch (e) { console.error(e); }
            if (s.mons.length) {
              await new Promise<void>(res => {
                let over = false;
                const done = () => { if (over) return; over = true; skipRef.current = null; setSummary(null); res(); };
                setSummary({ s, rewards: pay, done });
                // Space / Enter too, after a moment (the key that ended the last message must not skip it).
                setTimeout(() => { if (!over) skipRef.current = done; }, 350);
              });
            }
          }
          running.current = false;
          finish(ev.outcome);
          return;
        }
        case 'boost': {
          setField(f => {
            const b = { ...f.boosts };
            if (ev.clear) {
              for (const k of Object.keys(b)) {
                if (ev.side !== '*' && k !== `${ev.side}:${ev.index}`) continue;
                // negative: lowered stats go back (White Herb...); positive: raised ones (Spectral Thief steals them).
                b[k] = ev.stat === 'negative' || ev.stat === 'positive' ? Object.fromEntries(Object.entries(b[k]).filter(([, x]) => (ev.stat === 'negative' ? x > 0 : x < 0))) : {};
              }
            } else {
              const k = `${ev.side}:${ev.index}`;
              const cur = { ...(b[k] ?? {}) };
              cur[ev.stat] = Math.max(-6, Math.min(6, (cur[ev.stat] ?? 0) + ev.amount));
              b[k] = cur;
            }
            return { ...f, boosts: b };
          });
          if (ev.clear || !ev.amount) break;
          sfx(ev.amount > 0 ? 'statup' : 'statdown');
          const bslot = slotOfIndex(ev.side, ev.index);
          if (bslot >= 0 && settings.battleAnim) {
            patch(ev.side, bslot, { fx: ev.amount > 0 ? 'up' : 'down' });
            await wait(450 * anim);
            patch(ev.side, bslot, { fx: '' });
          }
          break;
        }
        case 'env':
          setField(f => {
            // Remember when timed effects started so the chips can count down.
            const since = { ...f.since };
            const mark = (key: string, on: boolean, was: boolean) => { if (on && !was) since[key] = f.turn; if (!on) delete since[key]; };
            if (ev.weather !== undefined) {
              mark('weather', !!ev.weather, f.weather === ev.weather);
              return { ...f, weather: ev.weather, since };
            }
            if (ev.side) {
              const cur = f.sides[ev.side] ?? [];
              mark(`${ev.side}:${ev.field}`, !!ev.on, cur.includes(ev.field!));
              return { ...f, since, sides: { ...f.sides, [ev.side]: ev.on ? [...new Set([...cur, ev.field!])] : cur.filter(x => x !== ev.field) } };
            }
            mark(ev.field!, !!ev.on, f.fields.includes(ev.field!));
            return { ...f, since, fields: ev.on ? [...new Set([...f.fields, ev.field!])] : f.fields.filter(x => x !== ev.field) };
          });
          // Weather and fields starting: a full-arena burst in their colours.
          if (settings.battleAnim && (ev.weather || (ev.field && ev.on && !ev.side))) {
            const key = (ev.weather ?? ev.field ?? '').toLowerCase().replace(/[^a-z]/g, '');
            const kind = /rain|primordial/.test(key) ? 'rain' : /sun|desolate/.test(key) ? 'sun' : /sand/.test(key) ? 'sand' : /snow|hail/.test(key) ? 'snow'
              : /electric/.test(key) ? 'electric' : /grassy/.test(key) ? 'grassy' : /misty/.test(key) ? 'misty' : /psychic/.test(key) ? 'psychic' : /trickroom/.test(key) ? 'trick' : /gravity/.test(key) ? 'gravity' : null;
            const arena = arenaRef.current;
            if (kind && arena) {
              const d = document.createElement('div');
              d.className = 'env-burst env-' + kind;
              arena.appendChild(d);
              setTimeout(() => d.remove(), 1300);
              await wait(700 * anim);
            }
          }
          break;
        case 'vol':
          setField(f => {
            const k = `${ev.side}:${ev.index}`;
            const cur = f.vols[k] ?? [];
            return { ...f, vols: { ...f.vols, [k]: ev.on ? [...new Set([...cur, ev.name])] : cur.filter(x => x !== ev.name) } };
          });
          break;
        case 'ability': {
          // Taken on for now (or shown while it has a borrowed one): until it leaves the field. Else it is its own.
          const key = `${ev.side}:${ev.index}`;
          if (ev.temp || key in abNowRef.current) setAbNow(a => ({ ...a, [key]: ev.ability }));
          else if (ev.side === foe) setKnown(k => ({ ...k, [ev.index]: ev.ability }));
          // Like the games: a strip with the ability's name slides out beside the Pokemon.
          if (settings.battleAnim && !ev.quiet) {
            const mon = (ev.side === me ? feed.team : feed.foeTeam)[ev.index];
            setBanner({ side: ev.side === me ? 'me' : 'foe', name: mon?.nickname ?? koSpecies(mon?.species ?? ''), ability: koAbility(ev.ability), key: Date.now() });
            await wait(1000 * anim);
            setBanner(null);
          }
          break;
        }
        case 'item':
          setHeld(h => ({ ...h, [`${ev.side}:${ev.index}`]: ev.gone ? '' : ev.item }));
          if (ev.side === foe) setMemo(m => ({ ...m, [ev.index]: { moves: m[ev.index]?.moves ?? [], item: ev.item, gone: ev.gone } }));
          // Like the ability strip, with the item's icon; items that work every turn stay quiet.
          if (ev.use && settings.battleAnim && !QUIET_ITEMS.has(ev.item)) {
            const mon = (ev.side === me ? feed.team : feed.foeTeam)[ev.index];
            setBanner({ side: ev.side === me ? 'me' : 'foe', name: mon?.nickname ?? koSpecies(mon?.species ?? ''), ability: koItem(ev.item), item: ev.item, key: Date.now() });
            await wait(900 * anim);
            setBanner(null);
          }
          break;
        case 'shake': {
          // The arena jolts on a critical or super-effective hit.
          const arena = arenaRef.current;
          if (arena && settings.battleAnim) {
            arena.classList.remove('shake', 'shake-strong');
            void arena.offsetWidth;
            arena.classList.add(ev.strong ? 'shake-strong' : 'shake');
            setTimeout(() => arena.classList.remove('shake', 'shake-strong'), 450);
          }
          break;
        }
        case 'turn':
          setField(f => ({ ...f, turn: ev.n }));
          break;
        case 'escape': {
          // Wild battles: blown away by Roar / Whirlwind (it tumbles off the field) or gone by Teleport (a flicker); the
          // battle ends right after, so its box goes with it.
          const k = who(ev.side);
          if (viewRef.current[k][ev.slot]?.index === ev.index) {
            if (ev.how === 'blown' || ev.side !== me) sfx('flee'); // (your own Teleport: "무사히 도망쳤다!" plays it)
            patch(ev.side, ev.slot, { fx: settings.battleAnim ? (ev.how === 'blown' ? 'blown' : 'teleport') : 'out' });
            await wait(settings.battleAnim ? 650 : 250);
            patch(ev.side, ev.slot, { fx: 'gone' });
          }
          break;
        }
        case 'known': {
          // A resumed battle: what was seen before the save (revealed abilities, items, moves, fainted foes).
          const k = ev.known;
          setKnown(x => ({ ...x, ...k.abilities }));
          setMemo(m => ({ ...m, ...k.memo }));
          setHeld(h => ({ ...h, ...k.held }));
          setAbNow(a => ({ ...a, ...k.now }));
          if (k.fainted.length) setFainted(f => new Set([...f, ...k.fainted]));
          for (const [sl, mv] of Object.entries(k.slotMoves)) slotMoves.current[+sl] = [...mv];
          break;
        }
      }
    }
    running.current = false;
    setBusy(false);
  }

  // Hand the result to the run screen once; if that fails, keep a button so the game never stalls.
  const ended = useRef<ControllerOutcome | null>(null);
  const [endError, setEndError] = useState(false);
  function finish(o: ControllerOutcome) {
    ended.current = o;
    try {
      onEnd(o);
    } catch (e) {
      console.error(e);
      setEndError(true);
    }
  }

  // The opening waits (at most 2s) for the arena and the opposing trainer to load, so the slide-in is seen.
  const assetsReady = useRef<Promise<unknown> | null>(null);
  if (!assetsReady.current) {
    const bg = new Promise<void>(res => { const im = new Image(); im.onload = im.onerror = () => res(); im.src = arena(feed.biome).bg; });
    assetsReady.current = Promise.race([Promise.all([bg, feed.foeTrainer ? atlasReady(trainerAtlas(feed.foeTrainer.sprite)) : null]), wait(2000)]);
  }
  useEffect(() => { void assetsReady.current!.then(() => setOpened(true)); }, []);
  useEffect(() => {
    const unsub = feed.subscribe(evs => {
      noteUniqueEvents(evs, !!feed.luck);
      queue.current.push(...evs);
      void assetsReady.current!.then(() => run());
    });
    feed.start?.();
    return () => {
      unsub();
      flushUniqueSeen(); // 고유 요소 도감: what this battle showed
      // Leaving the screen mid-animation: the queued events of this battle are not played any more (no sounds or
      // updates from a battle that is gone).
      queue.current.length = 0;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Which of my slots is waiting for a choice.
  const slot = req?.slots.find(s => feed.controls(s));
  const ready = !busy && req && slot !== undefined && phase !== 'end';
  useEffect(() => {
    if (!ready) return;
    setGimmick(undefined);
    setChosen(c => c.filter(s => !req!.slots.includes(s)));
    setHl([]);
    setPhase(req!.forceSwitch ? 'party' : 'command');
    const active = view.me[slot!];
    setMessage(req!.revive ? '되살릴 포켓몬을 골라 주세요.' : req!.forceSwitch ? '다음 포켓몬을 골라 주세요.' : `${eun(active ? name(active.index) : '')} 무엇을 할까?`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, req, slot]);

  /** The ability a Pokemon on the field has now, as far as this player can tell (a foe's: only what it has shown). */
  function abilityShown(side: string, v: SlotView): string | undefined {
    const key = `${side}:${v.index}`;
    if (key in abNowRef.current) return abNowRef.current[key] || undefined;
    const mon = (side === me ? feed.team : feed.foeTeam)[v.index];
    return formeAbility(v, mon) ?? (side === me ? mon?.ability : knownAbility(v, known, !feed.randomAbilities));
  }
  /** A foe's ability that has really shown itself (the info box tag). */
  function revealedAbility(v: SlotView): string | undefined {
    const key = `${foe}:${v.index}`;
    return key in abNowRef.current ? abNowRef.current[key] || undefined : formeAbility(v, feed.foeTeam[v.index]) ?? known[v.index];
  }
  function name(i: number) {
    const m = feed.team[i];
    return m ? m.nickname ?? koSpecies(species(m.species).baseSpecies) : '';
  }
  function send(action: Action) {
    sfx('select');
    setPhase('idle');
    setReq(null);
    setHl([]);
    if (feed.undo && action.kind !== 'flee' && (req?.slots.length ?? 0) > 1) setChosen(c => [...c, slot!]);
    feed.choose(slot!, action);
  }
  /** Doubles: back to the previous slot's choice (the turn has not run yet). */
  function undoChoice() {
    const prev = chosen[chosen.length - 1];
    if (prev === undefined || !feed.undo?.(prev)) return;
    sfx('select');
    setChosen(c => c.slice(0, -1));
  }
  /** Highlight the Pokemon a move would hit (spread moves: all of them; single targets: the one aimed at). */
  function hlMove(i: number | null) {
    if (i === null || !act || !doubles) return setHl([]);
    const t = Dex.moves.get(shownMove(i).mv.id).target;
    const foes = foesAlive.map(([, j]) => `foe:${j}`);
    setHl(t === 'allAdjacentFoes' ? foes : t === 'allAdjacent' ? [...foes, ...(allyAlive ? [`me:${allySlot}`] : [])] : []);
  }
  const hlTarget = (target: number | null) => setHl(target === null ? [] : [target > 0 ? `foe:${target - 1}` : `me:${-target - 1}`]);

  const act = slot !== undefined ? req?.active?.[slot] : undefined;
  const doubles = (req?.active?.length ?? 1) > 1 || view.foe.length > 1;
  const myActive = slot !== undefined && view.me[slot] ? feed.team[view.me[slot]!.index] : undefined;
  const foesAlive = view.foe.map((v, i) => [v, i] as const).filter(([v]) => v && v.hp > 0);
  // Doubles targets: foes are 1/2, the partner is -(its slot + 1), yourself is -(your slot + 1).
  const allySlot = slot === 0 ? 1 : 0;
  const allyAlive = doubles && !!view.me[allySlot] && view.me[allySlot]!.hp > 0;
  function targetsFor(moveIdx: number): { target: number; who: 'foe' | 'ally' | 'self'; v: SlotView }[] {
    const t = shownMove(moveIdx).mv.target; // a Z-Move / Max Move aims like itself, not like the base move
    const out: { target: number; who: 'foe' | 'ally' | 'self'; v: SlotView }[] = [];
    const hidden = slot !== undefined ? req?.noTarget?.[slot] ?? [] : []; // 여왕의광채: foes it can't choose
    if (['normal', 'any', 'adjacentFoe'].includes(t)) for (const [v, i] of foesAlive) if (!hidden.includes(i)) out.push({ target: i + 1, who: 'foe', v: v! });
    if ((['normal', 'any', 'adjacentAlly', 'adjacentAllyOrSelf'].includes(t)) && allyAlive) out.push({ target: -(allySlot + 1), who: 'ally', v: view.me[allySlot]! });
    if (t === 'adjacentAllyOrSelf' && slot !== undefined && view.me[slot]) out.push({ target: -(slot + 1), who: 'self', v: view.me[slot]! });
    return out;
  }
  function pickMove(i: number) {
    const t = shownMove(i).mv.target;
    const opts = doubles ? targetsFor(i) : [];
    // Ask only when there is a real choice; a move that only targets the partner goes straight to it.
    if (opts.length > 1 && t !== 'adjacentAlly') {
      setPendingMove(i);
      setPhase('target');
      return;
    }
    aim(i, opts[0]?.target ?? (foesAlive[0] ? foesAlive[0][1] + 1 : 1));
  }
  /** Use a move on a target; damaging moves that would hit the partner ask first (settings can turn it off). */
  function aim(i: number, target: number) {
    const mv = shownMove(i).mv;
    const hitsAlly = mv.category !== 'Status' && allyAlive && (target < 0 || mv.target === 'allAdjacent');
    if (hitsAlly && settings.allyWarn !== false) {
      setAllyWarn({ i, target, spread: target >= 0 });
      setPhase('allyWarn');
      return;
    }
    send({ kind: 'move', slot: i, gimmick, target });
  }

  // The move as it will be used (Z-Move / Max Move when that gimmick is chosen or the Pokemon is Dynamaxed).
  const shownMove = (i: number) => {
    const meV = slot !== undefined ? view.me[slot] : undefined;
    const base = act?.moves[i]?.id ?? '';
    const zName = gimmick === 'zmove' ? act?.canZMove?.[i]?.move : undefined;
    const maxName = gimmick === 'dynamax' || meV?.dmax ? act?.maxMoves?.maxMoves[i]?.move : undefined;
    const g = Dex.moves.get(zName ?? maxName ?? base);
    return { mv: g.exists ? g : Dex.moves.get(base), base, zName, maxName }; // Z status moves ("Z-Heal Pulse") aren't in the data: they aim like the base move
  };
  /** Real base power of a Z-Move / Max Move (the data only has a placeholder). */
  const shownPower = (i: number) => {
    const { base, zName, maxName } = shownMove(i);
    return zName ? gimmickPower(base, 'zmove', zName) : maxName ? gimmickPower(base, 'dynamax', maxName) : undefined;
  };
  /** What the damage preview and the effectiveness label know of a Pokemon on the field: the forme and types on the field
   *  (Mega, Zen Mode, Soak, Transform...), a Dynamaxed one's doubled HP, its ability and item as far as this player can tell. */
  const calcSide = (v: SlotView, mine: boolean, tera: string | null = v.tera): CalcSide => {
    const sd = mine ? me : foe;
    const key = `${sd}:${v.index}`;
    return {
      mon: (mine ? feed.team : feed.foeTeam)[v.index], species: v.species, types: changedTypes(v), tera, dmax: v.dmax,
      boosts: field.boosts[key], status: v.status, hpPct: v.hp / v.maxhp, augs: (mine ? feed.augs?.me : feed.augs?.foe)?.[v.index],
      ability: abilityShown(sd, v), item: held[key], conds: field.sides[sd], vols: field.vols[key],
      faints: counts.current.faints[sd] ?? 0, timesHit: counts.current.hits[key] ?? 0,
      team: mine ? req?.team.map(t => ({ species: feed.team[t.index]?.species ?? '', fainted: t.fainted, status: t.status })) : undefined,
    };
  };
  const calcOpts = (): CalcOpts => {
    const terrain = field.fields.find(f => /Terrain/.test(f));
    return {
      weather: (feed.weatherNow?.() || field.weather || '').toLowerCase().replace(/[^a-z]/g, '') || undefined, terrain: terrain ? terrain.toLowerCase().replace(/[^a-z]/g, '') : undefined,
      trickRoom: field.fields.includes('Trick Room'), gravity: field.fields.includes('Gravity'), doubles, luck: !!feed.luck,
    };
  };
  /** The Tera type this Pokemon fights with: the one chosen for this turn, or the one it has. */
  const teraNow = (meV: SlotView) => (gimmick === 'terastallize' && act?.canTerastallize ? act.canTerastallize : meV.tera);
  /** Damage estimate of move slot i against a foe on the field, including the chosen gimmick and the field. */
  const preview = (i: number, target: SlotView) => {
    const meV = slot !== undefined ? view.me[slot] : undefined;
    if (!myActive || !meV || !feed.foeTeam[target.index]) return null;
    const { mv, base, zName, maxName } = shownMove(i);
    const bp = shownPower(i);
    // Spread moves lose a quarter of their power when they hit more than one Pokemon.
    const spread = (mv.target === 'allAdjacentFoes' && foesAlive.length > 1) || (mv.target === 'allAdjacent' && foesAlive.length + (allyAlive ? 1 : 0) > 1);
    return estimateDamage(mv.id, calcSide(meV, true, teraNow(meV)), calcSide(target, false), { ...calcOpts(), gimmick: !!gimmick || !!meV.dmax, bp, spread, baseMove: zName || maxName ? base : undefined });
  };

  // Keyboard (PC): number keys press the numbered buttons on screen (commands, moves, targets, party, bag),
  // Space / Enter / U advance text, Esc / I / Backspace go back, G toggles the gimmick, L log, F speed.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t?.tagName === 'INPUT' || t?.tagName === 'SELECT' || t?.tagName === 'TEXTAREA' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = keyOf(e);
      if (showLog || inspect || sheet) return; // the open window handles Esc itself
      if (k === ' ' || k === 'Enter' || k === keyFor('A')) {
        if (skipRef.current) { e.preventDefault(); skipRef.current(); }
        return;
      }
      if (k === 'Escape' || k === keyFor('B') || k === 'Backspace') {
        if (phase !== 'command' && phase !== 'idle' && phase !== 'end' && !req?.forceSwitch) { e.preventDefault(); sfx('select'); setHl([]); setPhase(phase === 'bagTarget' ? 'bag' : phase === 'target' || phase === 'allyWarn' ? 'fight' : 'command'); }
        else if (phase === 'command' && chosen.length) { e.preventDefault(); undoChoice(); }
        return;
      }
      if (k === keyFor('log')) { setShowLog(true); return; }
      if (k === keyFor('speed')) { arenaRef.current?.closest('.battle')?.querySelector<HTMLButtonElement>('.speed-btn:not(.log-btn)')?.click(); return; }
      if (k === keyFor('gimmick') && phase === 'fight') {
        // G cycles through the gimmicks on offer, then back to none.
        const gs = [...(arenaRef.current?.closest('.battle')?.querySelectorAll<HTMLButtonElement>('.gimmicks .gimmick') ?? [])];
        const on = gs.findIndex(b => b.classList.contains('on'));
        (on >= 0 ? gs[on + 1] ?? gs[on] : gs[0])?.click();
        return;
      }
      const n = Number(k);
      if (!(n >= 1 && n <= 9)) return;
      const list = arenaRef.current?.closest('.battle')?.querySelector('[data-numkeys]');
      const btn = list?.querySelectorAll<HTMLButtonElement>(':scope > button')[n - 1];
      if (btn && !btn.disabled) { e.preventDefault(); btn.click(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const ar = arena(feed.biome);
  const envClass = [field.weather ? `w-${field.weather}` : '', ...field.fields.map(f => `f-${f.replace(/\s+/g, '')}`)].join(' ');
  const doublesView = view.foe.length > 1 || view.me.length > 1;
  const fav = getState().settings.bagFav ?? [];
  // Starred items first (in the order they were starred), then the rest as the bag has them.
  const bagItems = Object.entries(feed.bag ?? {}).filter(([k, n]) => n > 0 && itemDef(k).battle && (feed.wild || itemDef(k).kind !== 'ball'))
    .map((e, i) => ({ e, r: fav.includes(e[0]) ? fav.indexOf(e[0]) : fav.length + i })).sort((a, b) => a.r - b.r).map(x => x.e);
  const toggleFav = (k: string) => { sfx('select'); setState({ settings: { ...getState().settings, bagFav: fav.includes(k) ? fav.filter(x => x !== k) : [...fav, k] } }); setFavTick(t => t + 1); };
  const team = req?.team ?? feed.team.map((m, i) => ({ index: i, hp: m.hp, maxhp: m.hp, fainted: m.hp <= 0, active: false, status: m.status ?? '' }));

  return (
    <div className="battle">
      <div className="info-strip foe">
        {view.foe.map((v, i) => v && v.fx !== 'away' && v.fx !== 'gone' && !(v.hp <= 0 && v.fx === 'faint') && <InfoBox key={'sf' + i + ':' + v.index} side="foe" slot={i} v={v} boosts={field.boosts[`${foe}:${v.index}`]} mon={feed.foeTeam[v.index]} showNumbers={false} ability={abilityShown(foe, v)} revealed={revealedAbility(v)} onInspect={i => setInspect({ side: foe, index: i })} />)}
      </div>
      <div ref={arenaRef} className={'arena ' + envClass + (doublesView ? ' doubles' : '')} style={{ backgroundImage: `url(${ar.bg})` }}>
        <BattleWeather weather={field.weather} fog={feed.fog} />
        <FieldChips field={field} me={me} lastingWeather={feed.lastingWeather} />
        {[me, foe].map(sd => (field.sides[sd] ?? []).length > 0 && (
          <div key={'sfx' + sd} className={'side-fx ' + (sd === me ? 'me' : 'foe') + (doublesView ? ' doubles' : '')} aria-hidden="true">
            {(field.sides[sd] ?? []).map(c => <i key={c} className={'sc-' + c.replace(/[^A-Za-z]/g, '')} />)}
          </div>
        ))}
        <img className="plat foe" src={ar.enemy} alt="" onError={e => (e.currentTarget.style.display = 'none')} />
        <img className="plat me" src={ar.player} alt="" onError={e => (e.currentTarget.style.display = 'none')} />
        {!!feed.foeTrainer?.augments?.length && <div className="foe-augs"><AugBar keys={feed.foeTrainer.augments} label="상대" /></div>}
        {!!feed.myAugments?.length && <div className="my-augs"><AugBar keys={feed.myAugments} label="나" /></div>}
        {feed.foeTrainer && opened && <div className={'trainer-pic' + (trainerShown ? '' : ' gone') + (!feed.resumed && settings.battleAnim ? ' intro' : '')}><TrainerSprite sprite={feed.foeTrainer.sprite} size={Math.round(80 * px)} /></div>}
        {view.foe.map((v, i) => v && (
          <div key={'f' + i + ':' + v.index} className={`mon foe s${i}${hl.includes(`foe:${i}`) ? ' hl' : ''}`} onClick={() => setInspect({ side: foe, index: v.index })} style={{ cursor: 'pointer' }} title="상대 정보">
            <div className={`fx ${v.fx}${v.dmax ? ' dmax' : ''}${v.tera ? ' tera' : ''}${field.vols[`${foe}:${v.index}`]?.includes('Commander') ? ' inside' : ''}`} style={v.tera ? { ['--c' as string]: TYPE_COLOR[v.tera] } : undefined}>
              {v.tera && <i className="tera-crown" />}
              {field.vols[`${foe}:${v.index}`]?.includes('Substitute') && <SubDoll back={false} px={px} />}
              <Sprite species={v.species} form={fieldKey(v.species, feed.foeTeam[v.index]?.species)} shiny={feed.foeTeam[v.index]?.shiny} scale={px} style={field.vols[`${foe}:${v.index}`]?.includes('Substitute') ? HIDE : undefined} />
            </div>
            <StatusFx status={v.status} vols={field.vols[`${foe}:${v.index}`]} />
          </div>
        ))}
        {view.me.map((v, i) => v && (
          <div key={'m' + i + ':' + v.index} className={`mon me s${i}${hl.includes(`me:${i}`) ? ' hl' : ''}${doublesView && i === slot && ['command', 'fight', 'target', 'bag', 'bagTarget'].includes(phase) ? ' acting' : ''}`} onClick={() => setInspect({ side: me, index: v.index })} style={{ cursor: 'pointer' }}>
            <div className={`fx ${v.fx}${v.dmax ? ' dmax' : ''}${v.tera ? ' tera' : ''}${field.vols[`${me}:${v.index}`]?.includes('Commander') ? ' inside' : ''}`} style={v.tera ? { ['--c' as string]: TYPE_COLOR[v.tera] } : undefined}>
              {v.tera && <i className="tera-crown" />}
              {field.vols[`${me}:${v.index}`]?.includes('Substitute') && <SubDoll back={true} px={px} />}
              <Sprite species={v.species} form={fieldKey(v.species, feed.team[v.index]?.species)} back shiny={feed.team[v.index]?.shiny} scale={px} style={field.vols[`${me}:${v.index}`]?.includes('Substitute') ? HIDE : undefined} />
            </div>
            <StatusFx status={v.status} vols={field.vols[`${me}:${v.index}`]} />
          </div>
        ))}
        {heroBack && opened && <div className={'hero-back ' + heroBack} style={{ backgroundImage: `url(${import.meta.env.BASE_URL}trainers/${myAvatar.replace(/_ms$/, '')}_back.png)`, height: Math.round(96 * px * 0.95) }} aria-hidden="true" />}
        {throwing && <div className="pokeball-throw" />}
        {cutin && (
          <div key={cutin.key} className={`cutin ${cutin.side} cutin-${cutin.kind}`}>
            <div className="cutin-band" />
            <div className={'cutin-trainer' + (cutin.avatar ? ' avatar' : '')}>{!cutin.avatar ? <TrainerSprite sprite={cutin.sprite} size={120} still /> : cutin.sprite.startsWith('npc:') ? <img src={`${import.meta.env.BASE_URL}portraits/npc/${cutin.sprite.slice(4)}.png`} alt="" width={120} height={120} style={{ objectFit: 'contain' }} /> : <AvatarImage avatar={cutin.sprite} size={120} />}</div>
            <div className="cutin-item">✦ {cutin.item}</div>
          </div>
        )}
        {outcomeTag && <div key={outcomeTag.key} className="outcome-tag">{outcomeTag.text}</div>}
        {banner && <div key={banner.key} className={'ab-banner ' + banner.side + (banner.item ? ' item' : '')}>{banner.item && <ItemIcon id={banner.item} size={28} />}<div><span>{banner.name}의</span><b>{banner.ability}</b></div></div>}
        {vs && feed.foeTrainer && (
          <VsIntro foe={feed.foeTrainer} foePic={feed.foeTrainer.avatar !== undefined ? feed.foeTrainer.avatar || null : uniqueBust(feed.foeTrainer.sprite)}
            myPic={feed.myAvatar ?? myAvatar} myName={getState().slots[getState().slot ?? 0]?.character.name || '나'} onSkip={() => skipRef.current?.()} />
        )}
        {hitFx.layer}
        {flash && <div className={`flash on t-${flash}`} />}
        <div className="arena-btns">
        <button className="speed-btn log-btn" aria-label="배틀 로그" onClick={() => setShowLog(true)}><Kbd k="L" />로그</button>
        <button className="speed-btn" aria-label="전투 배속" onClick={() => { const steps = [1, 1.25, 1.5, 2, 4] as const; const n = steps[(steps.indexOf(battleSpeed() as typeof steps[number]) + 1) % steps.length]; setState({ settings: { ...getState().settings, battleSpeed: n } }); setSpeedLabel(n); }}><Kbd k="F" />▶×{speedLabel}</button>
        </div>
        {!feed.wild && (
          <div className="balls foe">{feed.foeTeam.map((_m, i) => <i key={i} className={fainted.has(i) ? 'x' : ''} />)}</div>
        )}
        {view.foe.map((v, i) => v && v.fx !== 'gone' && <InfoBox key={'fi' + i + ':' + v.index} side="foe" slot={i} v={v} boosts={field.boosts[`${foe}:${v.index}`]} mon={feed.foeTeam[v.index]} showNumbers={false} ability={abilityShown(foe, v)} revealed={revealedAbility(v)} onInspect={i => setInspect({ side: foe, index: i })} />)}
        {view.me.map((v, i) => v && v.fx !== 'gone' && <InfoBox key={'mi' + i + ':' + v.index} side="me" slot={i} v={v} boosts={field.boosts[`${me}:${v.index}`]} mon={feed.team[v.index]} ability={abilityShown(me, v)} showNumbers onInspect={i => setInspect({ side: me, index: i })} />)}
      </div>
      <div className="info-strip me">
        {view.me.map((v, i) => v && v.fx !== 'gone' && <InfoBox key={'sm' + i + ':' + v.index} side="me" slot={i} v={v} boosts={field.boosts[`${me}:${v.index}`]} mon={feed.team[v.index]} ability={abilityShown(me, v)} showNumbers onInspect={i => setInspect({ side: me, index: i })} />)}
      </div>

      {showLog && (
        <Modal title="배틀 로그" onClose={() => setShowLog(false)}>
          <div ref={logToEnd} className="col battle-log" style={{ gap: 2, maxHeight: '60vh', overflowY: 'auto', fontSize: 13 }}>
            {log.current.length ? log.current.map((t, i) => <span key={i}>{t}</span>) : <span className="muted">아직 기록이 없어요.</span>}
          </div>
        </Modal>
      )}
      {inspect && (() => {
        const mine = inspect.side === me;
        const mon = (mine ? feed.team : feed.foeTeam)[inspect.index];
        const v = view[mine ? 'me' : 'foe'].find(x => x?.index === inspect.index);
        if (!mon || !v) return null;
        // The forme on the field (Mega, Zen Mode...; not a Transform's target) and its types now.
        const forme = species(v.species).baseSpecies === species(mon.species).baseSpecies ? v.species : undefined;
        return <MonStatus noTera={feed.noTera} mon={mon} side={inspect.side} index={inspect.index} mine={mine} field={field} tera={v.tera} forme={forme} types={typesNow({ ...v, tera: null })} ability={abilityShown(inspect.side, v)} seen={mine ? undefined : memo[inspect.index]} hp={mine ? [Math.max(0, v.hp), v.maxhp] : undefined} randomAbility={feed.randomAbilities} onClose={() => setInspect(null)} />;
      })()}
      <div className="dock">
        <div className="box msg" onClick={() => skipRef.current?.()} role="status" aria-live="polite">
          {message}
          {busy && <span className="more">▼</span>}
        </div>
        <div className="box">
          {phase === 'command' && (
            <div className="cmds" data-numkeys>
              <button className="btn primary" onClick={() => { sfx('select'); setPhase('fight'); }}>싸운다</button>
              <button className="btn" disabled={feed.canForfeit && !feed.bag} title={feed.canForfeit && !feed.bag ? '이 배틀에서는 가방을 쓸 수 없어요.' : undefined} onClick={() => { sfx('select'); setPhase('bag'); }}>가방</button>
              <button className="btn" onClick={() => { sfx('select'); setPhase('party'); }}>포켓몬</button>
              {feed.wild || !feed.canForfeit
                ? <button className="btn" disabled={!feed.wild} onClick={() => send({ kind: 'flee' })}>도망친다</button>
                : <button className="btn" onClick={() => { sfx('select'); setPhase('forfeit'); }}>항복</button>}
              {chosen.length > 0 && feed.undo && <button className="btn small dark undo-btn" onClick={undoChoice}><Kbd k="Esc" />↩ {name(view.me[chosen[chosen.length - 1]!]?.index ?? -1)} 다시 고르기</button>}
            </div>
          )}
          {phase === 'fight' && act && (
            <div className="col" style={{ gap: 6 }}>
              <div className="cmds" data-numkeys>
                {act.moves.map((m, i) => {
                  const { mv, zName, maxName } = shownMove(i);
                  // Dynamaxing turns every move into a Max Move, so "not twice in a row" (Gigaton Hammer) and the like
                  // no longer apply: the Max Move's own flag decides, as the simulator does once Dynamaxed.
                  const maxOff = maxName && gimmick === 'dynamax' ? act.maxMoves?.maxMoves[i] : undefined;
                  const disabled = (maxOff ? !!maxOff.disabled : !!m.disabled) || m.pp <= 0 || (gimmick === 'zmove' && !zName);
                  // The type it will have when used (Tera Blast, Weather Ball, Judgment, Pixilate...).
                  const mvType = view.me[slot!] ? moveTypeOf(mv.id, calcSide(view.me[slot!]!, true, teraNow(view.me[slot!]!)), calcOpts()).type : mv.type;
                  const eff = settings.showEffectiveness !== false && mv.category !== 'Status' ? (view.me[slot!] ? effectiveness(mv.id, calcSide(view.me[slot!]!, true, teraNow(view.me[slot!]!)), foesAlive.map(([v]) => calcSide(v!, false)), calcOpts()) : null) : null;
                  const dmg = settings.showDamage !== false && mv.category !== 'Status' ? foesAlive.map(([v]) => {
                    const e = preview(i, v!);
                    return e ? `${Math.round(e.min * 100)}~${Math.round(e.max * 100)}% ${koLabel(e)}` : null;
                  }).filter(Boolean).join(' · ') : '';
                  return (
                    <button key={m.id + i} className="btn movebtn" data-tip={moveTip(mv.id, shownPower(i), zName || maxName ? m.id : undefined)} disabled={disabled} onClick={() => pickMove(i)} onMouseEnter={() => hlMove(i)} onMouseLeave={() => hlMove(null)} onFocus={() => hlMove(i)} onBlur={() => hlMove(null)}>
                      <span>{koMove(mv.id)}</span>
                      <span className="meta"><TypeBadge type={mvType === '???' || mvType === 'Stellar' ? mv.type : mvType} />{mv.category === 'Status' && <span className="mv-cat">변화</span>}{eff && <span className={'eff ' + eff.cls}>{eff.label}</span>}<span className="num">PP {m.pp}/{m.maxpp}</span></span>
                      {dmg && <span className="dmg">{dmg}</span>}
                    </button>
                  );
                })}
              </div>
              <div className="gimmicks">
                {act.canMegaEvo && <button className={'gimmick' + (gimmick === 'mega' ? ' on' : '')} onClick={() => setGimmick(gimmick === 'mega' ? undefined : 'mega')}><Kbd k="G" />메가진화</button>}
                {act.canUltraBurst && <button className={'gimmick' + (gimmick === 'ultra' ? ' on' : '')} onClick={() => setGimmick(gimmick === 'ultra' ? undefined : 'ultra')}><Kbd k="G" />울트라버스트</button>}
                {act.canZMove && <button className={'gimmick' + (gimmick === 'zmove' ? ' on' : '')} onClick={() => setGimmick(gimmick === 'zmove' ? undefined : 'zmove')}><Kbd k="G" />Z기술</button>}
                {act.canDynamax && <button className={'gimmick' + (gimmick === 'dynamax' ? ' on' : '')} onClick={() => setGimmick(gimmick === 'dynamax' ? undefined : 'dynamax')}><Kbd k="G" />다이맥스</button>}
                {act.canTerastallize && <button className={'gimmick' + (gimmick === 'terastallize' ? ' on' : '')} onClick={() => setGimmick(gimmick === 'terastallize' ? undefined : 'terastallize')}><Kbd k="G" />테라스탈 ({koType(act.canTerastallize)})</button>}
                <button className="btn small dark" onClick={() => setPhase('command')}><Kbd k="I" />뒤로</button>
              </div>
            </div>
          )}
          {phase === 'forfeit' && (
            <div className="col" style={{ gap: 8 }}>
              <span style={{ fontSize: 13 }}>{feed.forfeitNote ?? '정말 항복할까? 이 전투는 진 것으로 처리되고 연승이 끝나요.'}</span>
              <div className="row" data-numkeys>
                <button className="btn primary" onClick={() => send({ kind: 'flee' })}>항복한다</button>
                <button className="btn" data-esc onClick={() => setPhase('command')}>계속 싸운다</button>
              </div>
            </div>
          )}
          {phase === 'allyWarn' && allyWarn && (
            <div className="col" style={{ gap: 8 }}>
              <span style={{ fontSize: 13, color: '#d8453b' }}><b>⚠ {allyWarn.spread ? eun(koMove(shownMove(allyWarn.i).mv.id)) : eul(koMove(shownMove(allyWarn.i).mv.id))}</b> {allyWarn.spread ? '같은 편 포켓몬도 맞혀요.' : '같은 편 포켓몬에게 써요.'} 정말 쓸까?</span>
              <div className="row" data-numkeys>
                <button className="btn primary" onClick={() => send({ kind: 'move', slot: allyWarn.i, gimmick, target: allyWarn.target })}>쓴다</button>
                <button className="btn" data-esc onClick={() => setPhase('fight')}>다른 기술 고르기</button>
              </div>
              <span className="muted" style={{ fontSize: 11 }}>이 경고는 설정에서 끌 수 있어요.</span>
            </div>
          )}
          {phase === 'target' && (
            <div className="col" style={{ gap: 6 }}>
              <span style={{ fontSize: 13 }}>{eul(koMove(act?.moves[pendingMove ?? 0]?.id ?? ''))} 누구에게 쓸까?</span>
              <div className="targets" data-numkeys>
                {pendingMove !== null && act && targetsFor(pendingMove).map(o => {
                  const mon = (o.who === 'foe' ? feed.foeTeam : feed.team)[o.v.index];
                  const e = o.who === 'foe' ? preview(pendingMove, o.v) : null;
                  return (
                    <button key={o.target} className={'target-card ' + o.who} onClick={() => aim(pendingMove, o.target)} onMouseEnter={() => hlTarget(o.target)} onMouseLeave={() => hlTarget(null)} onFocus={() => hlTarget(o.target)} onBlur={() => hlTarget(null)} onTouchStart={() => hlTarget(o.target)}>
                      <Sprite species={o.v.species} form={fieldKey(o.v.species, mon?.species)} size={48} shiny={mon?.shiny} />
                      <span className="col" style={{ gap: 2, alignItems: 'flex-start' }}>
                        <b style={{ fontSize: 13 }}>{koSpecies(o.v.species)}</b>
                        <span style={{ fontSize: 11 }}>{o.who === 'foe' ? '상대' : o.who === 'ally' ? '같은 편' : '자신'} · HP {Math.round((o.v.hp / o.v.maxhp) * 100)}%</span>
                        {e && <span className="dmg" style={{ fontSize: 11, color: '#ffe08a' }}>{Math.round(e.min * 100)}~{Math.round(e.max * 100)}% {koLabel(e)}</span>}
                      </span>
                    </button>
                  );
                })}
              </div>
              <button className="btn small dark" onClick={() => setPhase('fight')}><Kbd k="Esc" />뒤로</button>
            </div>
          )}
          {phase === 'bag' && (
            <div className="col pick-list bag-list" data-numkeys style={{ gap: 6 }}>
              {bagItems.length === 0 && <p className="muted">쓸 수 있는 도구가 없어요.</p>}
              {bagItems.map(([k, n]) => (
                <button key={k} className="btn small" style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'space-between' }} onClick={() => {
                  if (itemDef(k).kind === 'ball') send({ kind: 'ball', key: k, target: foesAlive[0]?.[1] !== undefined ? view.foe[foesAlive[0][1]]!.index : undefined });
                  else { sfx('select'); setPendingItem(k); setPhase('bagTarget'); }
                }}>
                  <span className="row tip" data-tip={itemDesc(k)} style={{ gap: 6 }}><ItemIcon id={k} />{itemName(k)}</span>
                  <span className="row" style={{ gap: 6 }}><span className="num">×{n}</span><span role="button" className={'bag-fav' + (fav.includes(k) ? ' on' : '')} title={fav.includes(k) ? '즐겨찾기 해제' : '즐겨찾기 (맨 위에 보여요)'} aria-label="즐겨찾기" onClick={e => { e.stopPropagation(); toggleFav(k); }}>{fav.includes(k) ? '★' : '☆'}</span></span>
                </button>
              ))}
              <button className="btn small dark" onClick={() => setPhase('command')}><Kbd k="I" />뒤로</button>
            </div>
          )}
          {(phase === 'party' || phase === 'bagTarget') && (
            <div className="col pick-list" data-numkeys style={{ gap: 4 }}>
              {team.map(t => {
                const m = feed.team[t.index];
                // canUse judges by the Mon objects, whose HP is only written back after the battle: when the live request
                // has none of your own left to send in, your partner's are yours to send.
                // (A forced send-out with none of yours left to send would otherwise offer nothing and stall the battle.)
                const mineLeft = !req?.forceSwitch || team.some(x => !x.fainted && !x.active && !!feed.team[x.index] && (!feed.canUse || feed.canUse(feed.team[x.index]!)));
                if (!m || (feed.canUse && !feed.canUse(m) && mineLeft)) return null;
                const def = pendingItem ? itemDef(pendingItem) : null;
                let disabled: boolean;
                if (phase === 'bagTarget') disabled = def?.kind === 'revive' ? !t.fainted || ('inSlot' in t && !!t.inSlot) : t.fainted; // a fainted one still in its (empty) slot cannot come back
                else if (req?.revive) disabled = !t.fainted;   // Revival Blessing: pick a fainted Pokemon to bring back
                else disabled = t.fainted || t.active || ('chosen' in t && !!t.chosen) || (!req?.forceSwitch && !!act?.trapped);   // chosen: the other slot sends it in
                return (
                  <button key={m.uid} className={'btn small' + (disabled ? ' off' : '')} aria-disabled={disabled} style={{ display: 'flex', gap: 8, alignItems: 'center', opacity: disabled ? 0.55 : undefined, WebkitTouchCallout: 'none', userSelect: 'none' }} {...holdHandlers(() => setSheet({ m, hp: [t.hp, t.maxhp] }))} onClick={() => {
                    if (heldClick() || disabled) return;
                    if (phase === 'bagTarget') { const it = pendingItem!; setPendingItem(null); send({ kind: 'item', key: it, target: t.index }); }
                    else send({ kind: 'switch', to: req!.team.findIndex(x => x.index === t.index) });
                  }}>
                    <Sprite species={m.species} size={32} shiny={m.shiny} />
                    <span className="grow" style={{ textAlign: 'left' }}>{koSpecies(m.species)} Lv.{m.level}{t.active ? ' (전투 중)' : ''}</span>
                    <StatusTag status={t.fainted ? 'fnt' : t.status || null} />
                    <span className="num" style={{ fontSize: 11 }}>{t.hp}/{t.maxhp}</span>
                    <span role="button" className="chip" title="자세히" style={{ cursor: 'pointer', padding: '2px 8px' }} onClick={e => { e.stopPropagation(); setSheet({ m, hp: [t.hp, t.maxhp] }); }}>정보</span>
                  </button>
                );
              })}
              {!req?.forceSwitch && <button className="btn small dark" onClick={() => { setPendingItem(null); setPhase(phase === 'bagTarget' ? 'bag' : 'command'); }}>뒤로</button>}
            </div>
          )}
          {sheet && <MonSheet mon={sheet.m} hp={sheet.hp} noTera={feed.noTera} onClose={() => setSheet(null)} />}
          {phase === 'end' && <EndFallback onRetry={() => ended.current && finish(ended.current)} error={endError} />}
          {summary && <VictorySummary summary={summary.s} team={feed.team} rewards={summary.rewards} onContinue={summary.done} />}
          {phase === 'idle' && <p className="muted" style={{ fontSize: 12 }}>{busy ? '메시지를 누르면 빨리 넘어가요.' : '기다리는 중...'}</p>}
        </div>
      </div>
    </div>
  );
}

/** Shown after the battle ends; offers a manual "continue" if the next screen did not open. */
function EndFallback({ onRetry, error }: { onRetry: () => void; error: boolean }) {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setLate(true), 2500);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="col" style={{ gap: 6 }}>
      <p className="muted" style={{ fontSize: 12 }}>배틀 종료</p>
      {(late || error) && <button className="btn primary" onClick={onRetry}>계속</button>}
    </div>
  );
}

/** Types to hand the damage preview when they are not the forme's own (Soak, Protean, Transform...). */
const changedTypes = (v: SlotView) => (v.types || v.addType ? typesNow({ ...v, tera: null }) : undefined);

/** A forme the Pokemon changed into that has one ability of its own (Mega, Primal, Zen Mode, Blade Forme...): that one. */
function formeAbility(v: SlotView, mon?: Mon): string | undefined {
  if (!mon) return undefined;
  const f = species(v.species), base = species(mon.species);
  if (f.id === base.id || f.baseSpecies !== base.baseSpecies) return undefined;
  const abs = [...new Set(Object.values(f.abilities))];
  return abs.length === 1 ? Dex.abilities.get(abs[0]).id : undefined;
}

/** The ability a foe is known to have: revealed in battle, or the only one its species can have. */
function knownAbility(f: SlotView, known: Record<number, string>, guess = true): string | undefined {
  if (known[f.index]) return known[f.index];
  // Random sets (운빨 대전) can have any ability: only what has shown itself counts.
  if (!guess) return undefined;
  const abs = [...new Set(Object.values(species(f.species).abilities))];
  return abs.length === 1 ? Dex.abilities.get(abs[0]).id : undefined;
}

/** Damage multiplier of a move against the foes on the field, as it will be used: its type then (Weather Ball, Tera Blast,
 *  -ate abilities...), Freeze-Dry, Flying Press, Thousand Arrows, Scrappy, the foes' types and known abilities (calc.ts). */
function effectiveness(moveId: string, me: CalcSide, foes: CalcSide[], opts: CalcOpts): { label: string; cls: string } | null {
  if (!foes.length) return null;
  const mults = foes.map(f => moveEffectiveness(moveId, me, f, opts));
  const fmt = (x: number) => (x === 0 ? '×0' : x === 0.25 ? '×¼' : x === 0.5 ? '×½' : x === 0.125 ? '×⅛' : `×${+x.toFixed(2)}`);
  const label = [...new Set(mults)].map(fmt).join('/');
  const best = Math.max(...mults);
  const cls = best === 0 ? 'none' : best >= 2 ? 'super' : best < 1 ? 'weak' : 'normal';
  return { label, cls };
}

/** HP speed: how long a full bar takes to drain (ms), from the setting. */
const HP_MS = { slow: 2400, normal: 1200, fast: 500, instant: 0 } as const;

/** Count a number toward its target over time, like the HP bar in the games. */
function useDrain(target: number, max: number): number {
  const speed = getState().settings.hpSpeed ?? 'normal';
  const [shown, setShown] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const full = HP_MS[speed] / battleSpeed();
    const start = from.current;
    if (!full || start === target) { from.current = target; setShown(target); return; }
    const dur = Math.max(150 / battleSpeed(), (Math.abs(target - start) / Math.max(1, max)) * full);
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / dur);
      const val = Math.round(start + (target - start) * k);
      from.current = val;
      setShown(val);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, max, speed]);
  return shown;
}

function InfoBox({ side, slot, v, mon, showNumbers, ability, revealed, boosts, onInspect }: { side: 'foe' | 'me'; slot: number; v: SlotView; mon?: Mon; showNumbers: boolean; ability?: string; revealed?: string; boosts?: Record<string, number>; onInspect?: (index: number) => void }) {
  const hp = useDrain(Math.max(0, v.hp), v.maxhp);
  if (!mon) return null;
  const ab = ability ?? (side === 'me' ? mon.ability : undefined);
  return (
    <div className={`infobox ${side} s${slot}`} data-tip={ab ? `특성 ${abilityTip(ab)}` : undefined} role="button" tabIndex={0} onClick={() => onInspect?.(v.index)}>
      {/* The level never shrinks or wraps away: a revealed ability's tag, then the name, give way ("…", the whole in the tip);
          a narrow box (doubles on a phone) puts the types and the tag on a second line (battle.css). */}
      <div className="ib-top">
        <span className="nm">{mon.nickname ?? koSpecies(species(mon.species).baseSpecies)}{mon.gender === 'M' ? ' ♂' : mon.gender === 'F' ? ' ♀' : ''}</span>
        <span className="types">{(v.tera ? [v.tera] : typesNow(v)).map(t => <TypeIcon key={t} type={t} scale={1.25} />)}</span>
        {side === 'foe' && revealed && <span className="ib-ab" title={`드러난 특성: ${koAbility(revealed)}`}>{koAbility(revealed)}</span>}
        <span className="lv">Lv.{mon.level}</span>
      </div>
      <div className="row" style={{ gap: 4, flexWrap: 'nowrap' }}>
        <span style={{ fontSize: 10, fontWeight: 700, color: '#d18c1d' }}>HP</span>
        <div className="grow hp-wrap"><HpBar hp={hp} max={v.maxhp} /></div>
        <StatusTag status={hp <= 0 ? 'fnt' : v.status} />
      </div>
      {showNumbers && <div className="num" style={{ textAlign: 'right', fontSize: 11 }}>{hp}/{v.maxhp}</div>}
      <BoostBadges boosts={boosts} />
      {showNumbers && <ExpBar mon={mon} />}
      {v.tera && <div style={{ fontSize: 10 }}>테라스탈 · 원래 타입 {typesNow({ ...v, tera: null }).map(koType).join('/')}</div>}
    </div>
  );
}
