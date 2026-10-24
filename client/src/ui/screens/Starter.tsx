import { useMemo, useState } from 'react';
import { useApp, go } from '../store';
import { updateSlot } from '../save';
import { DEFAULT_OPTIONS, newRun } from '../../game/run';
import type { RunOptions, Mon } from '../../game/types';
import { species, koSpecies, koMove, koAbility, koNature, koType, relearnable, eggMoves, Dex, NATURES, toID } from '../../game/dex';
import { starterCost, ascensionDef } from '../../game/meta';
import { createMon } from '../../game/mon';
import { Sprite } from '../components/Sprite';
import { TypeBadge } from '../components/bits';
import { sfx, playCry } from '../audio';
import { Rng } from '../../game/rng';

let pendingOptions: RunOptions = DEFAULT_OPTIONS;
export const setPendingOptions = (o: RunOptions) => (pendingOptions = o);

const GENS = [[1, 151], [152, 251], [252, 386], [387, 493], [494, 649], [650, 721], [722, 809], [810, 905], [906, 1025]];
const STARTER_LEVEL = 5;

export function Starter() {
  return (
    <StarterPicker
      options={pendingOptions}
      onBack={() => go('setup')}
      onPick={mon => {
        const run = newRun(pendingOptions, mon);
        updateSlot(slot => {
          slot.run = run;
          if (!slot.meta.seen.includes(mon.species)) slot.meta.seen.push(mon.species);
        });
        go('map');
      }}
    />
  );
}

export function StarterPicker({ options, onPick, onBack }: { options: RunOptions; onPick: (m: Mon) => void; onBack: () => void }) {
  const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]?.meta : null));
  const [gen, setGen] = useState(0);
  const [q, setQ] = useState('');
  const [pick, setPick] = useState<string | null>(null);
  const maxCost = ascensionDef(options.ascension).maxStarterCost;
  const list = useMemo(() => {
    const all = [...(meta?.starters ?? [])].sort((a, b) => species(a).num - species(b).num);
    return all.filter(id => {
      const n = species(id).num;
      if (gen && (n < GENS[gen - 1][0] || n > GENS[gen - 1][1])) return false;
      return !q || koSpecies(id).includes(q);
    });
  }, [meta, gen, q]);
  if (!meta) return null;

  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="spread"><h1>스타팅 포켓몬</h1><button className="btn" onClick={onBack}>돌아가기</button></div>
      <div className="row">
        <div className="tabs">
          <button className={'tab' + (gen === 0 ? ' on' : '')} onClick={() => setGen(0)}>전체</button>
          {GENS.map((_, i) => <button key={i} className={'tab' + (gen === i + 1 ? ' on' : '')} onClick={() => setGen(i + 1)}>{i + 1}세대</button>)}
        </div>
        <input id="starter-search" type="text" placeholder="이름 검색" value={q} onChange={e => setQ(e.target.value)} style={{ maxWidth: 180 }} />
        {maxCost !== null && <span className="chip">코스트 {maxCost} 이하</span>}
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(104px, 1fr))' }}>
        {list.map(id => {
          const cost = starterCost(id);
          const off = maxCost !== null && cost > maxCost;
          return (
            <button key={id} className={'card' + (pick === id ? ' sel' : '') + (off ? ' off' : '')} disabled={off} onClick={() => { sfx('select'); playCry(id); setPick(id); }}>
              <Sprite species={id} size={72} />
              <span style={{ fontSize: 12, textAlign: 'center' }}>{koSpecies(id)}</span>
              <span className="muted num" style={{ fontSize: 11, textAlign: 'center' }}>코스트 {cost}{meta.eggMoves.includes(id) ? ' · 알기술' : ''}</span>
            </button>
          );
        })}
      </div>
      {pick && <StarterDetail id={pick} eggUnlocked={meta.eggMoves.includes(pick)} onClose={() => setPick(null)} onPick={onPick} />}
    </div>
  );
}

function StarterDetail({ id, eggUnlocked, onClose, onPick }: { id: string; eggUnlocked: boolean; onClose: () => void; onPick: (m: Mon) => void }) {
  const s = species(id);
  const abilities = Object.entries(s.abilities).filter(([k]) => k !== 'H').map(([, v]) => toID(v as string));
  const learnable = relearnable(id, STARTER_LEVEL);
  const eggs = eggUnlocked ? eggMoves(id) : [];
  const [nature, setNature] = useState('hardy');
  const [ability, setAbility] = useState(abilities[0]);
  const [moves, setMoves] = useState<string[]>(learnable.slice(-4));
  const [tera, setTera] = useState(s.types[0]);
  const toggle = (m: string) => setMoves(ms => (ms.includes(m) ? ms.filter(x => x !== m) : ms.length < 4 ? [...ms, m] : ms));

  function start() {
    const rng = new Rng();
    const mon = createMon(id, { level: STARTER_LEVEL, rng, moves, nature, ability });
    mon.teraType = tera;
    sfx('confirm');
    onPick(mon);
  }

  return (
    <div className="overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal box col" style={{ gap: 12 }}>
        <div className="row" style={{ gap: 16 }}>
          <Sprite species={id} size={120} />
          <div className="col" style={{ gap: 4 }}>
            <h2>{koSpecies(id)}</h2>
            <div className="row">{s.types.map(t => <TypeBadge key={t} type={t} />)}</div>
            <span className="muted num" style={{ fontSize: 12 }}>
              HP {s.baseStats.hp} · 공 {s.baseStats.atk} · 방 {s.baseStats.def} · 특공 {s.baseStats.spa} · 특방 {s.baseStats.spd} · 스피드 {s.baseStats.spe}
            </span>
          </div>
        </div>
        <div className="row" style={{ alignItems: 'flex-start' }}>
          <label className="field grow">성격
            <select id="st-nature" value={nature} onChange={e => setNature(e.target.value)}>
              {NATURES.map(n => {
                const d = Dex.natures.get(n);
                return <option key={n} value={n}>{koNature(n)}{d.plus ? ` (+${STAT[d.plus]} −${STAT[d.minus!]})` : ''}</option>;
              })}
            </select>
          </label>
          <label className="field grow">특성
            <select id="st-ability" value={ability} onChange={e => setAbility(e.target.value)}>
              {abilities.map(a => <option key={a} value={a}>{koAbility(a)}</option>)}
            </select>
          </label>
          <label className="field grow">테라스탈 타입
            <select id="st-tera" value={tera} onChange={e => setTera(e.target.value)}>
              {s.types.map(t => <option key={t} value={t}>{koType(t)}</option>)}
            </select>
          </label>
        </div>
        <div className="col" style={{ gap: 6 }}>
          <span style={{ fontSize: 13 }}>기술 ({moves.length}/4)</span>
          <div className="row">
            {[...learnable, ...eggs].map(m => {
              const mv = Dex.moves.get(m);
              const on = moves.includes(m);
              return (
                <button key={m} className={'btn small' + (on ? ' primary' : '')} onClick={() => toggle(m)} aria-pressed={on}>
                  {koMove(m)} <span className={`type t-${mv.category === 'Status' ? 'Status' : mv.type}`} style={{ minWidth: 0 }}>{mv.category === 'Status' ? '변화' : mv.basePower}</span>
                  {eggs.includes(m) && !learnable.includes(m) ? ' (알)' : ''}
                </button>
              );
            })}
          </div>
        </div>
        <div className="row">
          <button className="btn primary" disabled={!moves.length} onClick={start}>이 포켓몬으로 시작</button>
          <button className="btn" onClick={onClose}>다시 고르기</button>
        </div>
      </div>
    </div>
  );
}
const STAT: Record<string, string> = { atk: '공격', def: '방어', spa: '특공', spd: '특방', spe: '스피드' };
