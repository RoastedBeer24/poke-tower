import { Kbd } from '../components/Kbd';
import { Synergy } from '../components/Synergy';
import { Hint } from '../components/Hint';
import { useMemo, useState } from 'react';
import { useApp, go, toast } from '../store';
import { effectOn } from '../../game/corner';
import { updateSlot } from '../save';
import { DEFAULT_OPTIONS, newRun, PARTY_MAX, withRng } from '../../game/run';
import { initAugments, startPicks, SOLO } from '../../game/augments/run';
import type { RunOptions, Mon, StarterPref, Stats, StatId } from '../../game/types';
import { STAT_IDS } from '../../game/types';
import { species, koSpecies, koMove, koAbility, koNature, koType, relearnable, eggMoves, Dex, NATURES, toID, moveTip, abilityTip } from '../../game/dex';
import { starterCost, ascensionDef } from '../../game/meta';
import { createMon, autoEvs, MAX_EV_TOTAL, MAX_EV_STAT } from '../../game/mon';
import { Sprite } from '../components/Sprite';
import { TypeBadge } from '../components/bits';
import { sfx, playCry } from '../audio';
import { Rng } from '../../game/rng';

let pendingOptions: RunOptions = DEFAULT_OPTIONS;
export const setPendingOptions = (o: RunOptions) => (pendingOptions = o);

const GENS = [[1, 151], [152, 251], [252, 386], [387, 493], [494, 649], [650, 721], [722, 809], [810, 905], [906, 1025]];
const STARTER_LEVEL = 5;
const STAT_KO: Record<StatId, string> = { hp: 'HP', atk: '공격', def: '방어', spa: '특공', spd: '특방', spe: '스피드' };

export function Starter() {
  return (
    <StarterPicker
      options={pendingOptions}
      onBack={() => go('setup')}
      onPick={mons => {
        const run = newRun(pendingOptions, mons);
        if (effectOn('devon')) { run.money += 500; toast('[데봉코퍼레이션 호황] 등반 자금 +500원!'); }
        updateSlot(slot => {
          // 탑의 고대 층: with 아스달's gate sealed (chapter 4), a plain solo climb goes on past the champion.
          if (!run.options.augments && slot.meta.asdal?.flags?.includes('ch4')) run.options.ancient = true;
          if (run.options.augments) {
            initAugments(run, [SOLO]);
            withRng(run, rng => startPicks(rng, run));
          }
          slot.run = run;
          for (const m of mons) if (!slot.meta.seen.includes(m.species)) slot.meta.seen.push(m.species);
        });
        go('map');
      }}
    />
  );
}

/** Default settings for a starter: the last ones used, or sensible ones. */
function prefFor(id: string, prefs: Record<string, StarterPref> | undefined): StarterPref {
  const saved = prefs?.[id];
  const s = species(id);
  const abilities = Object.entries(s.abilities).filter(([k]) => k !== 'H').map(([, v]) => toID(v as string));
  const learnable = relearnable(id, STARTER_LEVEL);
  if (saved) return { ...saved, evs: { ...saved.evs } };
  return { nature: 'hardy', ability: abilities[0], moves: learnable.slice(-4), tera: s.types[0], evs: autoEvs(id) };
}

/** PokeRogue-style picker: choose several starters whose costs fit the budget. */
export function StarterPicker({ options, onPick, onBack }: { options: RunOptions; onPick: (m: Mon[]) => void; onBack: () => void }) {
  const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]?.meta : null));
  const [gen, setGen] = useState(0);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [team, setTeam] = useState<{ id: string; pref: StarterPref }[]>([]);
  const asc = ascensionDef(options.ascension);
  const budget = asc.budget;
  const used = team.reduce((s, t) => s + starterCost(t.id), 0);
  const list = useMemo(() => {
    const all = [...(meta?.starters ?? [])].sort((a, b) => species(a).num - species(b).num);
    return all.filter(id => {
      const n = species(id).num;
      if (gen && (n < GENS[gen - 1][0] || n > GENS[gen - 1][1])) return false;
      return !q || koSpecies(id).includes(q);
    });
  }, [meta, gen, q]);
  if (!meta) return null;

  function start() {
    const rng = new Rng();
    const mons = team.map(({ id, pref }) => {
      const m = createMon(id, { level: STARTER_LEVEL, rng, moves: pref.moves, nature: pref.nature, ability: pref.ability, evs: { ...pref.evs } });
      m.teraType = pref.tera;
      return m;
    });
    updateSlot(s => {
      s.meta.starterPrefs = { ...(s.meta.starterPrefs ?? {}) };
      for (const t of team) s.meta.starterPrefs[t.id] = t.pref;
    });
    sfx('confirm');
    onPick(mons);
  }

  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="spread"><h1>스타팅 포켓몬</h1><button className="btn" onClick={onBack}><Kbd k="Esc" />돌아가기</button></div>
      <Hint id="starter" />
      <div className="box col" style={{ gap: 8 }}>
        <div className="spread">
          <b>파티 ({team.length}/{PARTY_MAX})</b>
          <span className="num" style={{ color: used > budget ? 'var(--bad)' : undefined }}>코스트 {used} / {budget}</span>
        </div>
        <div className="row" style={{ minHeight: 64 }}>
          {team.length === 0 && <span className="muted" style={{ fontSize: 12 }}>아래에서 포켓몬을 눌러 파티에 넣으세요. 코스트 합이 {budget} 이하면 여러 마리를 데려갈 수 있어요.</span>}
          {team.map(t => (
            <button key={t.id} className="card" style={{ width: 84, alignItems: 'center' }} onClick={() => setOpen(t.id)}>
              <Sprite species={t.id} size={48} />
              <span style={{ fontSize: 11 }}>{koSpecies(t.id)}</span>
            </button>
          ))}
        </div>
        <Synergy mons={team.map(({ id, pref }) => ({ species: id, ability: pref.ability, moves: pref.moves.map(m => ({ id: m, pp: 1 })) }) as unknown as Mon)} />
        <button className="btn primary" disabled={!team.length || used > budget} onClick={start}>이 파티로 시작</button>
      </div>
      <div className="row">
        <div className="tabs">
          <button className={'tab' + (gen === 0 ? ' on' : '')} onClick={() => setGen(0)}>전체</button>
          {GENS.map((_, i) => <button key={i} className={'tab' + (gen === i + 1 ? ' on' : '')} onClick={() => setGen(i + 1)}>{i + 1}세대</button>)}
        </div>
        <input id="starter-search" type="text" placeholder="이름 검색" value={q} onChange={e => setQ(e.target.value)} style={{ maxWidth: 180 }} />
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(104px, 1fr))' }}>
        {list.map(id => {
          const cost = starterCost(id);
          const inTeam = team.some(t => t.id === id);
          const off = !inTeam && (used + cost > budget || team.length >= PARTY_MAX || (asc.maxStarterCost !== null && cost > asc.maxStarterCost));
          return (
            <button key={id} className={'card' + (inTeam ? ' sel' : '') + (off ? ' off' : '')} onClick={() => { sfx('select'); playCry(id); setOpen(id); }}>
              <Sprite species={id} size={72} />
              <span style={{ fontSize: 12, textAlign: 'center' }}>{koSpecies(id)}</span>
              <span className="muted num" style={{ fontSize: 11, textAlign: 'center' }}>코스트 {cost}{meta.eggMoves.includes(id) ? ' · 알기술' : ''}{meta.starterPrefs?.[id] ? ' · 기록' : ''}</span>
            </button>
          );
        })}
      </div>
      {open && (
        <StarterDetail
          key={open}
          id={open}
          pref={team.find(t => t.id === open)?.pref ?? prefFor(open, meta.starterPrefs)}
          eggUnlocked={meta.eggMoves.includes(open)}
          inTeam={team.some(t => t.id === open)}
          canAdd={used + starterCost(open) <= budget && team.length < PARTY_MAX}
          onClose={() => setOpen(null)}
          onSave={pref => {
            setTeam(t => (t.some(x => x.id === open) ? t.map(x => (x.id === open ? { id: open, pref } : x)) : [...t, { id: open, pref }]));
            setOpen(null);
          }}
          onRemove={() => {
            setTeam(t => t.filter(x => x.id !== open));
            setOpen(null);
          }}
        />
      )}
    </div>
  );
}

function StarterDetail({ id, pref, eggUnlocked, inTeam, canAdd, onClose, onSave, onRemove }: { id: string; pref: StarterPref; eggUnlocked: boolean; inTeam: boolean; canAdd: boolean; onClose: () => void; onSave: (p: StarterPref) => void; onRemove: () => void }) {
  const s = species(id);
  const abilities = Object.entries(s.abilities).filter(([k]) => k !== 'H').map(([, v]) => toID(v as string));
  const learnable = relearnable(id, STARTER_LEVEL);
  const eggs = eggUnlocked ? eggMoves(id) : [];
  const [p, setP] = useState<StarterPref>(pref);
  const toggle = (m: string) => setP(x => ({ ...x, moves: x.moves.includes(m) ? x.moves.filter(y => y !== m) : x.moves.length < 4 ? [...x.moves, m] : x.moves }));
  const evTotal = STAT_IDS.reduce((a, k) => a + p.evs[k], 0);
  const setEv = (st: StatId, v: number) => setP(x => {
    const others = STAT_IDS.reduce((a, k) => a + (k === st ? 0 : x.evs[k]), 0);
    const evs: Stats = { ...x.evs, [st]: Math.max(0, Math.min(MAX_EV_STAT, v, MAX_EV_TOTAL - others)) };
    return { ...x, evs };
  });

  return (
    <div className="overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal box col" style={{ gap: 12 }}>
        <div className="row" style={{ gap: 16 }}>
          <Sprite species={id} size={112} />
          <div className="col" style={{ gap: 4 }}>
            <h2>{koSpecies(id)} <span className="muted" style={{ fontSize: 13 }}>코스트 {starterCost(id)}</span></h2>
            <div className="row">{s.types.map(t => <TypeBadge key={t} type={t} />)}</div>
            <span className="muted num" style={{ fontSize: 12 }}>
              HP {s.baseStats.hp} · 공 {s.baseStats.atk} · 방 {s.baseStats.def} · 특공 {s.baseStats.spa} · 특방 {s.baseStats.spd} · 스피드 {s.baseStats.spe}
            </span>
          </div>
        </div>
        <div className="row" style={{ alignItems: 'flex-start' }}>
          <label className="field grow">성격
            <select id="st-nature" value={p.nature} onChange={e => setP({ ...p, nature: e.target.value })}>
              {NATURES.map(n => {
                const d = Dex.natures.get(n);
                return <option key={n} value={n}>{koNature(n)}{d.plus ? ` (+${STAT_KO[d.plus]} −${STAT_KO[d.minus!]})` : ''}</option>;
              })}
            </select>
          </label>
          <label className="field grow">특성
            <select id="st-ability" value={p.ability} onChange={e => setP({ ...p, ability: e.target.value })}>
              {abilities.map(a => <option key={a} value={a}>{koAbility(a)}</option>)}
            </select>
            <span className="muted" style={{ fontSize: 11 }}>{abilityTip(p.ability)}</span>
          </label>
          <label className="field grow">테라스탈 타입
            <select id="st-tera" value={p.tera} onChange={e => setP({ ...p, tera: e.target.value })}>
              {s.types.map(t => <option key={t} value={t}>{koType(t)}</option>)}
            </select>
          </label>
        </div>
        <div className="col" style={{ gap: 6 }}>
          <span style={{ fontSize: 13 }}>기술 ({p.moves.length}/4)</span>
          <div className="row">
            {[...new Set([...learnable, ...eggs])].map(m => {
              const mv = Dex.moves.get(m);
              const on = p.moves.includes(m);
              return (
                <button key={m} className={'btn small' + (on ? ' primary' : '')} data-tip={moveTip(m)} onClick={() => toggle(m)} aria-pressed={on}>
                  {koMove(m)} <TypeBadge type={mv.category === 'Status' ? 'Status' : mv.type} />
                  {eggs.includes(m) && !learnable.includes(m) ? ' (알)' : ''}
                </button>
              );
            })}
          </div>
        </div>
        <div className="col" style={{ gap: 4 }}>
          <span className="num" style={{ fontSize: 13 }}>노력치 (남은 {MAX_EV_TOTAL - evTotal})</span>
          {STAT_IDS.map(st => (
            <label key={st} className="row" style={{ flexWrap: 'nowrap', fontSize: 12 }}>
              <span style={{ width: 52 }}>{STAT_KO[st]}</span>
              <input id={`st-ev-${st}`} type="range" min={0} max={252} step={4} value={p.evs[st]} onChange={e => setEv(st, +e.target.value)} />
              <span className="num" style={{ width: 30, textAlign: 'right' }}>{p.evs[st]}</span>
            </label>
          ))}
        </div>
        <div className="row">
          {inTeam ? (
            <>
              <button className="btn primary" disabled={!p.moves.length} onClick={() => onSave(p)}>저장</button>
              <button className="btn dark" onClick={onRemove}>파티에서 빼기</button>
            </>
          ) : (
            <button className="btn primary" disabled={!p.moves.length || !canAdd} onClick={() => onSave(p)}>{canAdd ? '파티에 넣기' : '코스트가 부족해요'}</button>
          )}
          <button className="btn" onClick={onClose}><Kbd k="Esc" />닫기</button>
        </div>
      </div>
    </div>
  );
}
