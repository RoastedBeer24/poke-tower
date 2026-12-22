// 고유 요소 도감: a reference book of everything unique to this game and the originals it changed (game/uniqueDex.ts).
// Every entry is open from the start; one gets a ✓ once it was seen in battle (meta.uniqueSeen) or a box Pokemon has it.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTab } from '../remember';
import { useApp, go } from '../store';
import { Kbd } from '../components/Kbd';
import { Sprite } from '../components/Sprite';
import { TypeBadge, ItemIcon } from '../components/bits';
import { Dex, TYPES, koType, koSpecies, koMove, koMoveDesc, koAbility, koAbilityDesc, koItem, moveType, species } from '../../game/dex';
import { maxPP } from '../../game/mon';
import { iga } from '../../game/battle/josa';
import {
  uniqueDex, ownedKeys, isSeen, UTABS, TAB_KO, STAT_KO, CAT_KO,
  type UTab, type UEntry, type MoveEntry, type AbilityEntry, type MegaEntry, type RegionEntry, type ChangedEntry, type LuckEntry,
} from '../../game/uniqueDex';
import { arena } from '../assets';
import '../uniqueDex.css';

const STATS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'] as const;

function useNarrow() {
  const q = '(max-width: 720px)';
  const [n, setN] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const on = () => setN(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return n;
}

export function UniqueDex() {
  const slot = useApp(s => (s.slot !== null ? s.slots[s.slot] : null));
  const book = useMemo(() => uniqueDex(), []);
  const [tab, setTab] = useTab<UTab>('uniquedex', 'move', v => (UTABS as string[]).includes(v));
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [origin, setOrigin] = useState('');
  const [selId, setSelId] = useState<string | null>(null);
  const [detail, setDetail] = useState(false); // phone: the detail is open over the list
  const narrow = useNarrow();
  const listRef = useRef<HTMLDivElement>(null);

  const seen = useMemo(() => {
    const s = new Set(slot?.meta.uniqueSeen ?? []);
    if (slot) for (const k of ownedKeys(slot.meta)) s.add(k);
    return s;
  }, [slot]);
  const entries: UEntry[] = book[tab];
  const origins = useMemo(() => [...new Set(entries.map(e => e.origin))], [entries]);
  const types = useMemo(() => TYPES.filter(t => entries.some(e => e.types.includes(t))), [entries]);
  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return entries.filter(e => (!type || e.types.includes(type)) && (!origin || e.origin === origin) && (!needle || e.search.includes(needle)));
  }, [entries, q, type, origin]);
  const sel = list.find(e => e.id === selId) ?? (narrow ? undefined : list[0]);

  const pickTab = (t: UTab) => { setTab(t); setType(''); setOrigin(''); setSelId(null); setDetail(false); };
  const open = (e: UEntry) => {
    setSelId(e.id);
    setDetail(true);
    if (narrow) requestAnimationFrame(() => document.querySelector('.udx-detail')?.scrollIntoView({ block: 'start' }));
  };

  // Keyboard: ↑↓ move through the list, ←→ change the tab (not while typing).
  useEffect(() => {
    const on = (ev: KeyboardEvent) => {
      const t = ev.target as HTMLElement;
      if (t?.tagName === 'INPUT' || t?.tagName === 'SELECT' || t?.tagName === 'TEXTAREA' || ev.ctrlKey || ev.altKey || ev.metaKey) return;
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        if (!list.length) return;
        ev.preventDefault();
        const i = sel ? list.indexOf(sel) : -1;
        const next = list[Math.max(0, Math.min(list.length - 1, i + (ev.key === 'ArrowDown' ? 1 : -1)))];
        setSelId(next.id);
        listRef.current?.querySelector<HTMLElement>(`[data-id="${CSS.escape(next.id)}"]`)?.scrollIntoView({ block: 'nearest' });
      } else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') {
        ev.preventDefault();
        const i = UTABS.indexOf(tab);
        pickTab(UTABS[(i + (ev.key === 'ArrowRight' ? 1 : UTABS.length - 1)) % UTABS.length]);
      } else if (ev.key === 'Enter' && sel && narrow) setDetail(true);
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  });

  if (!slot) return null;
  const count = (t: UTab) => (book[t] as UEntry[]).filter(e => isSeen(e, seen)).length;
  const showDetail = narrow ? detail && !!sel : true;
  const showList = !narrow || !showDetail;

  return (
    <div className="col udx" style={{ gap: 10 }}>
      <div className="spread">
        <h1>고유 요소 도감</h1>
        <button className="btn" onClick={() => go('lobby')}><Kbd k="Esc" />돌아가기</button>
      </div>
      <p className="muted" style={{ fontSize: 12 }}>포켓몬 타워에만 있는 것과 원작에서 바뀐 것을 모았어요. 모두 처음부터 볼 수 있고, 배틀에서 보거나 박스의 포켓몬이 가진 것에는 ✓가 붙어요.</p>
      <div className="tabs udx-tabs">
        {UTABS.map(t => (
          <button key={t} className={'tab' + (tab === t ? ' on' : '')} onClick={() => pickTab(t)}>
            {TAB_KO[t]} <span className="num udx-count">✓{count(t)}/{book[t].length}</span>
          </button>
        ))}
      </div>
      <div className="row udx-filters">
        <input type="text" placeholder="이름·효과·포켓몬 검색" value={q} onChange={e => { setQ(e.target.value); setSelId(null); }} />
        {types.length > 1 && (
          <select value={type} onChange={e => { setType(e.target.value); setSelId(null); }} aria-label="타입">
            <option value="">모든 타입</option>
            {types.map(t => <option key={t} value={t}>{koType(t)}</option>)}
          </select>
        )}
        {origins.length > 1 && (
          <select value={origin} onChange={e => { setOrigin(e.target.value); setSelId(null); }} aria-label="출처">
            <option value="">모든 출처</option>
            {origins.map(o => <option key={o} value={o}>{o}</option>)}
          </select>
        )}
        <span className="muted num" style={{ fontSize: 12 }}>{list.length}개</span>
      </div>
      <div className={'udx-body' + (narrow ? ' narrow' : '')}>
        {showList && (
          <div className="udx-list" ref={listRef}>
            {list.map(e => (
              <button key={e.id} data-id={e.id} className={'udx-item' + (sel?.id === e.id ? ' sel' : '')} onClick={() => open(e)}>
                <span className={'udx-mark' + (isSeen(e, seen) ? ' on' : '')}>{isSeen(e, seen) ? '✓' : '·'}</span>
                <span className="udx-name">{e.name}</span>
                <span className="udx-sub">{e.tab === 'changed' || e.tab === 'luck' ? (e as ChangedEntry | LuckEntry).kind : e.types.slice(0, 2).map(t => <TypeBadge key={t} type={t} />)}</span>
              </button>
            ))}
            {!list.length && <p className="muted" style={{ padding: 8 }}>조건에 맞는 항목이 없어요.</p>}
          </div>
        )}
        {showDetail && (
          <div className="udx-detail frame">
            {narrow && <button className="btn small" data-esc onClick={() => setDetail(false)}><Kbd k="Esc" />목록으로</button>}
            {sel ? <Detail e={sel} seen={isSeen(sel, seen)} /> : <p className="muted">항목을 고르세요.</p>}
          </div>
        )}
      </div>
    </div>
  );
}

function Head({ e, seen, children }: { e: UEntry; seen: boolean; children?: React.ReactNode }) {
  return (
    <div className="col" style={{ gap: 4 }}>
      <div className="row" style={{ gap: 6 }}>
        <h2>{e.name}</h2>
        {e.types.slice(0, e.tab === 'ability' ? 0 : 2).map(t => <TypeBadge key={t} type={t} />)}
      </div>
      <div className="row" style={{ gap: 6 }}>
        <span className="chip">{e.origin}</span>
        <span className={'chip' + (seen ? ' udx-seen' : '')}>{seen ? '✓ 본 적 있음' : '아직 못 봄'}</span>
        {children}
      </div>
    </div>
  );
}

function Detail({ e, seen }: { e: UEntry; seen: boolean }) {
  switch (e.tab) {
    case 'move': return <MoveDetail e={e} seen={seen} />;
    case 'ability': return <AbilityDetail e={e} seen={seen} />;
    case 'mega': return <MegaDetail e={e} seen={seen} />;
    case 'region': return <RegionDetail e={e} seen={seen} />;
    case 'changed': return <ChangedDetail e={e} seen={seen} />;
    case 'luck': return <LuckDetail e={e} seen={seen} />;
  }
}

function MonChips({ mons }: { mons: string[] }) {
  return <div className="udx-mons">{mons.map(m => <span key={m} className="chip">{koSpecies(m)}</span>)}</div>;
}

function MoveDetail({ e, seen }: { e: MoveEntry; seen: boolean }) {
  const mv = Dex.moves.get(e.move);
  const user = e.learners.flatMap(l => l.mons).find(m => species(m).exists) ?? 'smeargle';
  return (
    <div className="col" style={{ gap: 10 }}>
      <Head e={e} seen={seen} />
      <div className="udx-facts">
        <span><b>분류</b> {CAT_KO[mv.category]}</span>
        <span><b>위력</b> {mv.basePower || '-'}</span>
        <span><b>명중</b> {mv.accuracy === true ? '-' : mv.accuracy}</span>
        <span><b>PP</b> {maxPP(e.move)}</span>
        {mv.priority !== 0 && <span><b>우선도</b> {mv.priority > 0 ? `+${mv.priority}` : mv.priority}</span>}
      </div>
      <p>{e.desc}</p>
      {e.note && <p className="muted">{e.note}</p>}
      <MovePreview move={e.move} user={user} key={e.move} />
      <h3>배우는 포켓몬</h3>
      {e.learners.length ? e.learners.map(l => (
        <div key={l.how} className="col" style={{ gap: 4 }}>
          <span className="muted" style={{ fontSize: 12 }}>{l.how}</span>
          <MonChips mons={l.mons} />
        </div>
      )) : <p className="muted">배워서 쓰는 기술이 아니에요.</p>}
    </div>
  );
}

/** The move's animation on a small stage (battleAnim.ts, loaded when first played). */
function MovePreview({ move, user }: { move: string; user: string }) {
  const stage = useRef<HTMLDivElement>(null);
  const me = useRef<HTMLDivElement>(null);
  const foe = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState(false);
  const self = Dex.moves.get(move).target === 'self' || Dex.moves.get(move).target === 'allySide';
  const play = async () => {
    setShown(true);
    setBusy(true);
    await new Promise(r => setTimeout(r, 60));
    try {
      const { playMoveAnim, fallbackAnim } = await import('../battleAnim');
      const mv = Dex.moves.get(move);
      if (stage.current && me.current) await playMoveAnim(stage.current, me.current, self ? null : foe.current, mv.name, fallbackAnim(moveType(move), mv.category));
    } catch { /* no animation: nothing to show */ }
    setBusy(false);
  };
  return (
    <div className="col" style={{ gap: 6 }}>
      <button className="btn small" style={{ alignSelf: 'flex-start' }} disabled={busy} onClick={() => void play()}>▶ 기술 연출 보기</button>
      {shown && (
        <div className="udx-stage" ref={stage} style={{ backgroundImage: `url(${arena('plains').bg})` }}>
          <div className="udx-foe" ref={foe}><Sprite species="wobbuffet" size={72} /></div>
          <div className="udx-me" ref={me}><Sprite species={user} back size={84} /></div>
        </div>
      )}
    </div>
  );
}

function AbilityDetail({ e, seen }: { e: AbilityEntry; seen: boolean }) {
  return (
    <div className="col" style={{ gap: 10 }}>
      <Head e={e} seen={seen} />
      <p>{e.desc}</p>
      <h3>가진 포켓몬</h3>
      {e.holders.length ? (
        <div className="udx-sprites">
          {e.holders.map(m => <div key={m} className="udx-sprite"><Sprite species={m} size={64} /><span>{koSpecies(m)}</span></div>)}
        </div>
      ) : <p className="muted">특성으로 가진 포켓몬이 없어요.</p>}
    </div>
  );
}

function StatTable({ now, before, labels }: { now: Record<string, number>; before?: Record<string, number>; labels: [string, string] }) {
  const sum = (s: Record<string, number>) => STATS.reduce((a, k) => a + s[k], 0);
  const row = (label: string, a: number, b?: number) => (
    <tr key={label}>
      <th>{label}</th>
      {before && <td className="num muted">{b}</td>}
      <td className="num"><b>{a}</b></td>
      {before && b !== undefined && <td className={'num ' + (a > b ? 'udx-up' : a < b ? 'udx-down' : 'muted')}>{a === b ? '' : a > b ? `+${a - b}` : a - b}</td>}
    </tr>
  );
  return (
    <table className="udx-stats">
      {before && <thead><tr><th /><th>{labels[0]}</th><th>{labels[1]}</th><th /></tr></thead>}
      <tbody>
        {STATS.map(k => row(STAT_KO[k], now[k], before?.[k]))}
        {row('합계', sum(now), before ? sum(before) : undefined)}
      </tbody>
    </table>
  );
}

function MegaDetail({ e, seen }: { e: MegaEntry; seen: boolean }) {
  const s = species(e.mon), b = species(e.base);
  return (
    <div className="col" style={{ gap: 10 }}>
      <Head e={e} seen={seen} />
      <div className="udx-pair">
        <div className="udx-sprite"><Sprite species={e.base} size={96} /><span>{koSpecies(e.base)}</span></div>
        <span className="udx-arrow">→</span>
        <div className="udx-sprite"><Sprite species={e.mon} size={120} /><span>{e.name}</span></div>
      </div>
      {e.note && <p>{e.note}</p>}
      <div className="udx-facts">
        <span><b>타입</b> {b.types.join() === s.types.join() ? s.types.map(koType).join('·') : `${b.types.map(koType).join('·')} → ${s.types.map(koType).join('·')}`}</span>
        {e.stone && <span className="row" style={{ gap: 4 }}><b>메가스톤</b> <ItemIcon id={e.stone} size={20} /> {koItem(e.stone)}</span>}
      </div>
      <div className="col" style={{ gap: 2 }}>
        <b>특성: {koAbility(e.ability)}</b>
        <span style={{ fontSize: 13 }}>{e.desc}</span>
      </div>
      <StatTable now={s.baseStats as unknown as Record<string, number>} before={b.baseStats as unknown as Record<string, number>} labels={['원래', '메가']} />
    </div>
  );
}

function RegionDetail({ e, seen }: { e: RegionEntry; seen: boolean }) {
  const s = species(e.mon), b = species(e.base);
  return (
    <div className="col" style={{ gap: 10 }}>
      <Head e={e} seen={seen} />
      <div className="udx-pair">
        <div className="udx-sprite"><Sprite species={e.base} size={96} /><span>{koSpecies(e.base)}</span></div>
        <span className="udx-arrow">→</span>
        <div className="udx-sprite"><Sprite species={e.mon} size={120} /><span>{e.name}</span></div>
      </div>
      {e.lore && <p className="udx-lore">{e.lore}</p>}
      <div className="udx-facts">
        <span><b>타입</b> {b.types.map(koType).join('·')} → {s.types.map(koType).join('·')}</span>
        {e.evo && <span><b>진화</b> {e.evo}</span>}
      </div>
      <h3>특성</h3>
      {e.abilities.map(a => (
        <div key={a.slot} className="col" style={{ gap: 0 }}>
          <span><span className="muted" style={{ fontSize: 12 }}>{a.slot}</span> <b>{koAbility(a.id)}</b></span>
          <span style={{ fontSize: 13 }}>{koAbilityDesc(a.id)}</span>
        </div>
      ))}
      {!!e.signature.length && <h3>전용 기술</h3>}
      {e.signature.map(m => (
        <div key={m} className="col" style={{ gap: 0 }}>
          <span className="row" style={{ gap: 6 }}><TypeBadge type={moveType(m)} /><b>{koMove(m)}</b></span>
          <span style={{ fontSize: 13 }}>{koMoveDesc(m)}</span>
        </div>
      ))}
      <h3>종족값</h3>
      <StatTable now={s.baseStats as unknown as Record<string, number>} before={b.baseStats as unknown as Record<string, number>} labels={['원종', '포모나']} />
      {!!e.drop.length && <p className="muted" style={{ fontSize: 12 }}>{iga(koSpecies(e.base))} 배우지만 이 모습은 배우지 못하는 기술: {e.drop.map(koMove).join(', ')}</p>}
    </div>
  );
}

function ChangedDetail({ e, seen }: { e: ChangedEntry; seen: boolean }) {
  return (
    <div className="col" style={{ gap: 10 }}>
      <Head e={e} seen={seen}><span className="chip">{e.kind}</span></Head>
      {e.mon && <div className="udx-sprite" style={{ alignSelf: 'flex-start' }}><Sprite species={e.mon} size={96} /></div>}
      {e.desc && <p className="muted" style={{ fontSize: 13 }}>{e.desc}</p>}
      <div className="udx-rows">
        {e.rows.map((r, i) => (
          <div key={i} className="udx-row">
            <span className="udx-label">{r.label}</span>
            <span className="udx-before">{r.before}</span>
            <span className="udx-arrow">→</span>
            <span className="udx-after">{r.after}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function LuckDetail({ e, seen }: { e: LuckEntry; seen: boolean }) {
  return (
    <div className="col" style={{ gap: 10 }}>
      <Head e={e} seen={seen}><span className="chip">{e.kind}</span></Head>
      {e.kind === '도구' && <ItemIcon id={e.id.slice(2)} size={32} />}
      <div className="col" style={{ gap: 2 }}>
        <span className="muted" style={{ fontSize: 12 }}>원래 효과</span>
        <span>{e.before || '-'}</span>
      </div>
      <div className="col" style={{ gap: 2 }}>
        <span className="muted" style={{ fontSize: 12 }}>완전 운빨 대전에서</span>
        <span className="udx-after">{e.after}</span>
      </div>
    </div>
  );
}
