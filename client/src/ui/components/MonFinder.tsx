// 포켓몬 찾기 (the phone's app, game/monFinder.ts): type a name (초성 too) and see where the Pokemon can be met, whether one is out
// there right now, and call the taxi there.
import { useMemo, useState } from 'react';
import { Modal } from './bits';
import { Sprite } from './Sprite';
import { TypeBadge } from './bits';
import { koSpecies, species } from '../../game/dex';
import { findMons, poolName, whenText, whereIs } from '../../game/monFinder';
import { WILD_PLACE_NAME } from '../../game/townLife';
import { isHomeMap, nodeOf } from '../../game/worldMap';
import { roamLine, roamOf, roamOpen, type Roamer } from '../../game/roam';
import { fareText, taxiBlock, taxiFare } from '../../game/taxi';
import { isNight } from '../../game/daylight';
import { ro } from '../../game/battle/josa';
import { clockText } from '../../game/raid/dens';
import { modeOf } from '../../game/raid/second';
import { monIcon7, monStaticNum } from '../assets';
import { playCry } from '../audio';
import type { WildSeen } from '../screens/useTownLife';
import { sightHint } from './SightDex';

const dayText = (t: number) => { const a = new Date(t), b = new Date(), n = Math.round((new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime() - new Date(b.getFullYear(), b.getMonth(), b.getDate()).getTime()) / 864e5); return n === 0 ? '오늘' : n === 1 ? '내일' : n === 2 ? '모레' : `${a.getMonth() + 1}월 ${a.getDate()}일`; };
import { SizeCompare } from './DexView';
import { canCatch } from '../../game/catch';
import { useMeta } from './games/frame';
import { askYes } from '../ask';

const icon = (sp: string) => { const n = species(sp).num; return n <= 809 ? monIcon7(n) : monStaticNum(n); };
const RECENT = 'pt:finder';
const recentOf = (): string[] => { try { const l = JSON.parse(localStorage.getItem(RECENT) ?? '[]') as unknown; return Array.isArray(l) ? l.filter((x): x is string => typeof x === 'string' && species(x).exists).slice(0, 8) : []; } catch { return []; } };

export function MonFinder({ onClose, here, wild, onTaxi, first }: { /** the Pokemon to show at once (빠른 검색) */ first?: string; onClose: () => void; here: string; wild: WildSeen[]; onTaxi?: (to: string) => void }) {
  const meta = useMeta();
  const [q, setQ] = useState('');
  const [sp, setSp] = useState<string | null>(first ?? null);
  const [recent, setRecent] = useState(recentOf);
  const hits = useMemo(() => findMons(q), [q]);
  const pick = (id: string) => {
    setSp(id);
    const l = [id, ...recent.filter(x => x !== id)].slice(0, 8);
    setRecent(l);
    try { localStorage.setItem(RECENT, JSON.stringify(l)); } catch { /* full or blocked: only this visit */ }
  };
  const w = useMemo(() => (sp ? whereIs(sp) : null), [sp]);
  const s = sp ? species(sp) : null, seen = sp ? meta.sightings?.[sp] : undefined;
  const own = sp ? [...(meta.storage?.mons ?? []), ...(meta.storage?.ranch ?? [])].filter(m => m.species === sp && m.trialDay === undefined).length : 0;
  const Taxi = ({ to }: { to: string }) => {
    if (!onTaxi || !nodeOf(to) || here === to) return here === to ? <span className="muted">📍 지금 여기</span> : null;
    const fare = taxiFare(here, to), why = taxiBlock(meta, here, to, isNight());
    return <button type="button" className="btn small" disabled={!!why} title={why ?? undefined} onClick={async () => { if ((await askYes(`아머까오 택시를 불러 ${ro(nodeOf(to)!.name)} 날아갈까요?\n요금 ${fareText(fare)}`))) onTaxi(to); }}>🚕 {fareText(fare)}</button>;
  };
  const chips = (l: string[]) => (
    <div className="finder-hits" data-numkeys>
      {l.map(id => <button key={id} type="button" className={'btn small' + (sp === id ? ' primary' : '')} onClick={() => pick(id)}><img src={icon(id)} alt="" width={28} height={28} loading="lazy" />{koSpecies(id)}</button>)}
    </div>
  );
  return (
    <Modal title="🔎 포켓몬 찾기" className="wide" onClose={onClose}>
      <div className="col" style={{ gap: 10 }}>
        <input id="finder-q" type="text" autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="포켓몬 이름 (초성도 돼요: ㅍㅋㅊ)" aria-label="포켓몬 이름" onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing && hits[0]) { e.preventDefault(); pick(hits[0]); } }} />
        {q.trim() ? (hits.length ? chips(hits) : <span className="muted">그런 이름의 포켓몬을 찾지 못했어요.</span>)
          : recent.length ? <><span className="muted" style={{ fontSize: 12 }}>최근에 찾은 포켓몬</span>{chips(recent)}</> : <span className="muted" style={{ fontSize: 12 }}>이름을 적으면 어디서, 언제, 어떤 날씨에 만날 수 있는지 알려 줘요.</span>}
        {sp && s && w && (
          <div className="finder-card">
            <div className="col" style={{ gap: 6, alignItems: 'center' }}>
              <Sprite species={sp} size={112} />
              <b>{koSpecies(sp)}</b>
              <div className="row" style={{ gap: 4 }}>{s.types.map(t => <TypeBadge key={t} type={t} />)}</div>
              <button type="button" className="btn small" onClick={() => playCry(sp)}>🔊 울음소리</button>
              <span className="muted" style={{ fontSize: 12, textAlign: 'center' }}>{own ? `박스 · 목장에 ${own}마리` : '아직 데리고 있지 않아요'}<br />{seen?.n ? `목격 ${seen.n}번${seen.c ? ` · 포획 ${seen.c}번` : ''}` : '아직 목격하지 못했어요'}</span>
              <SizeCompare sp={sp} />
            </div>
            <div className="col grow" style={{ gap: 8, minWidth: 0 }}>
              {w.wild.length > 0 && !canCatch(sp) && <span className="muted" style={{ fontSize: 12 }}>야외에서 사진은 찍을 수 있지만, 볼은 다 자란 모습(또는 색이 다른 개체)에게만 던질 수 있어요.</span>}
              {w.wild.map(p => {
                const out = wild.filter(x => x.map === p.place && x.sp === sp);
                return (
                  <div key={p.place} className={'finder-row' + (out.length ? ' out' : '')}>
                    <div className="col grow" style={{ gap: 2, minWidth: 0 }}>
                      <b>{nodeOf(p.place)?.icon} {nodeOf(p.place)?.name ?? WILD_PLACE_NAME[p.place]}{out.length ? ` · 지금 나와 있어요!${out.some(x => x.shiny) ? ' ✨' : ''}${out.some(x => x.alpha) ? ' 우두머리' : ''}` : ''}</b>
                      <span style={{ fontSize: 12, whiteSpace: 'pre-line' }}>{sightHint(p.defs.map(d => ({ ...d, where: [] }))) || '언제든'}{p.defs.some(d => d.fullMoon) ? ' · 보름달 밤에만' : ''}</span>
                      {!out.length && <span className="muted" style={{ fontSize: 12 }}>{whenText(p.next)}</span>}
                    </div>
                    <Taxi to={p.place} />
                  </div>
                );
              })}
              {w.roam && (
                <div className="finder-row">
                  <div className="col grow" style={{ gap: 2 }}>
                    <b>🐾 떠도는 전설의 포켓몬</b>
                    <span style={{ fontSize: 12 }}>{w.roam.map(p => WILD_PLACE_NAME[p]).join(' · ')}</span>
                    <span className="muted" style={{ fontSize: 12 }}>{roamOpen(meta) ? roamLine(meta, sp as Roamer) || (roamOf(meta, sp as Roamer).c ? '이미 잡았어요' : '') : '야생 포켓몬을 더 잡으면 모습을 드러내요.'}</span>
                  </div>
                </div>
              )}
              {w.fish.map(f => (
                <div key={f.pool + (f.boss ?? '')} className="finder-row">
                  <div className="col grow" style={{ gap: 2 }}>
                    <b>🎣 {isHomeMap(f.map) ? '농장' : nodeOf(f.map)?.name} {poolName(f.pool)} 낚시{f.boss ? ` · ${f.boss}` : ''}</b>
                    <span className="muted" style={{ fontSize: 12 }}>{f.rod}부터{f.when ? ` · ${f.when}` : ''} · 낚은 포켓몬은 도감에만 남아요</span>
                  </div>
                  <Taxi to={f.map} />
                </div>
              ))}
              {w.raid !== undefined && <div className="finder-row"><div className="col grow" style={{ gap: 2 }}><b>🔮 레이드</b><span style={{ fontSize: 12 }}>{w.raid ? <>{w.raid.from <= Date.now() ? <b>지금 열려 있어요! {clockText(w.raid.to)}까지</b> : <>다음 레이드 <b>{dayText(w.raid.from)} {clockText(w.raid.from)}</b></>} · {WILD_PLACE_NAME[w.raid.zone]} · {'★'.repeat(w.raid.stars)}{modeOf(w.raid.sp) === 'mega' ? ' 메가 레이드' : modeOf(w.raid.sp) === 'gmax' ? ' 거다이맥스 레이드' : ''}{w.raid.hard ? ' 강적' : ''}</> : '앞으로 일주일 동안은 레이드에 나오지 않아요.'}</span></div></div>}
              {w.scout && <div className="finder-row"><div className="col grow" style={{ gap: 2 }}><b>🎫 스카우트</b><span className="muted" style={{ fontSize: 12 }}>{w.scout === 'pool' ? '타워 로비의 스카우트 후보로 나올 수 있어요. 타입을 지정해 다시 뽑으면 빨리 만나요.' : '타워 로비의 스카우트에 특별한 개체로 아주 드물게 나와요.'}</span></div></div>}
              {w.from && <div className="finder-row"><div className="col grow" style={{ gap: 2 }}><b>⬆ {koSpecies(w.from.sp)}에서 진화</b><span className="muted" style={{ fontSize: 12 }}>{w.from.how}</span></div><button type="button" className="btn small" onClick={() => pick(w.from!.sp)}>{koSpecies(w.from.sp)} 찾기</button></div>}
              {w.thief && <div className="finder-row"><div className="col grow" style={{ gap: 2 }}><b>🌙 밭 서리꾼</b><span className="muted" style={{ fontSize: 12 }}>익은 작물을 노리고 새벽에 농장에 찾아와요. 오전 10시까지 남아 있으면 잡을 수도 있어요.</span></div></div>}
              {!w.wild.length && !w.fish.length && !w.scout && !w.from && !w.roam && !w.thief && w.raid === undefined && <span className="muted">지금은 만날 수 있는 곳이 알려져 있지 않아요.</span>}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
