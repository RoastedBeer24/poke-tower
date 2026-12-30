// 깊은 갱도: what its window, its screen and the friends' room share: who comes along, the oil, a list of finds.
import { useMemo, useState } from 'react';
import type { Meta, Mon } from '../../../game/types';
import { BOTTLE, BOTTLE_TP, buyOil, crewOf, CREW, JAR, JOBS, jobsOf, LAMP, shaftOf, TRICKS, trickOf, type Find } from '../../../game/shaft';
import { ORES } from '../../../game/forge';
import { homeOf, haveGood, takeGood } from '../../../game/home';
import { koAbility, koItem, koSpecies } from '../../../game/dex';
import { storageOf } from '../../../game/storage';
import { updateSlot } from '../../save';
import { sfx } from '../../audio';
import { toast } from '../../store';
import { ItemIcon, Modal } from '../bits';
import { ORE_PIC, Pic } from '../orePic';
import { GIcon } from '../RichText';
import { Sprite } from '../Sprite';
import { TeamPresets } from '../TeamPresets';
import { canBuy, QtyGo, QtyInput } from '../QtyInput';
import './shaft.css';

export const findName = (f: string) => (f.startsWith('item:') ? koItem(f.slice(5)) : ORES[f as never]?.['name'] ?? f);
export function FindIcon({ f, size = 24 }: { f: string; size?: number }) { return f.startsWith('item:') ? <ItemIcon id={f.slice(5)} size={size} /> : <Pic k={ORE_PIC[f as never]} scale={size / 24} />; }
export function FindList({ got }: { got: Partial<Record<Find, number>> }) { const l = Object.entries(got).filter(([, n]) => n); return l.length ? <div className="sh-finds">{l.map(([f, n]) => <span key={f} className="chip"><FindIcon f={f} /> {findName(f)} ×{n}</span>)}</div> : <p className="muted">찾은 것이 없어요.</p>; }

/** What a Pokemon does down there: its jobs by type, its trick by ability. */
export function MonJobs({ m }: { m: Mon }) { const k = trickOf(m); return <span className="sh-jobs">{jobsOf(m).map(j => <span key={j} title={JOBS[j].text}><GIcon id={`sh_${j}`} /> {JOBS[j].name}</span>)}{k && <em title={TRICKS[k].text}>{koAbility(m.ability)}</em>}</span>; }
export function CrewPick({ meta, team, set }: { meta: Meta; team: string[]; set: (l: string[]) => void }) {
  const [open, setOpen] = useState(false), box = storageOf(meta).mons, mons = team.map(u => box.find(m => m.uid === u)).filter((m): m is Mon => !!m), crew = useMemo(() => crewOf(mons), [team.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = (u: string) => { sfx('select'); set(team.includes(u) ? team.filter(x => x !== u) : [...team.slice(-(CREW - 1)), u]); };
  return <div className="col" style={{ gap: 6 }}>
    <div className="spread"><b>함께 갈 포켓몬 {mons.length} / {CREW}</b><button className="btn small" disabled={!box.length} onClick={() => setOpen(true)}>{box.length ? '고르기' : '박스가 비어 있어요'}</button></div>
    <div className="sh-crew">{mons.map(m => <button key={m.uid} onClick={() => setOpen(true)}><Sprite species={m.species} shiny={m.shiny} size={56} /><b>{m.nickname || koSpecies(m.species)}</b><MonJobs m={m} /></button>)}{!mons.length && <p className="muted" style={{ fontSize: 13 }}>포켓몬 없이도 내려갈 수 있지만, 바위를 깨고 기름을 아껴 줄 포켓몬이 있으면 훨씬 깊이 가요. 우두머리와의 배틀도 함께 온 포켓몬이 해요.</p>}</div>
    {Object.entries(crew.tricks).map(([k, who]) => <small key={k} className="sh-trick">✦ {who}: {TRICKS[k as keyof typeof TRICKS].text}</small>)}
    {open && <Modal title="함께 갈 포켓몬" className="wide" onClose={() => setOpen(false)}>
      <p className="muted" style={{ fontSize: 12 }}>셋까지 골라요. 타입은 맡는 일, 특성은 특별한 도움이에요. {Object.values(JOBS).map(j => `${j.name}: ${j.text}`).join(' · ')}</p>
      <TeamPresets picked={team} size={CREW} onLoad={set} />
      <div className="sh-box">{[...box].sort((a, b) => Number(!!trickOf(b)) - Number(!!trickOf(a)) || jobsOf(b).length - jobsOf(a).length).map(m => <button key={m.uid} className={team.includes(m.uid) ? 'on' : ''} aria-pressed={team.includes(m.uid)} onClick={() => toggle(m.uid)}><Sprite species={m.species} shiny={m.shiny} size={52} /><small>{m.nickname || koSpecies(m.species)}</small><MonJobs m={m} /></button>)}</div>
    </Modal>}
  </div>;
}
/** The lamp's oil: how much goes along, buying more, a jar of 호박기름 poured in. */
export function OilPick({ meta, n, set }: { meta: Meta; n: number; set: (n: number) => void }) {
  const s = shaftOf(meta), have = s.oil ?? 0, most = Math.floor(Math.min(LAMP, have) / BOTTLE), jars = meta.farm ? haveGood(homeOf(meta), 'pumpkinoil') : 0;
  return <div className="col" style={{ gap: 6 }}>
    <div className="spread"><b><GIcon id="sh_oil" size={20} /> 등불 기름 {Math.floor(have / BOTTLE)}병{have % BOTTLE ? ` + ${have % BOTTLE}방울` : ''}</b><span className="row" style={{ gap: 6 }} data-qty>등불에 {most ? <QtyInput value={Math.min(n, most)} set={set} max={most} unit="병" /> : <b>0병</b>}</span></div>
    <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
      <QtyGo max={canBuy(meta.tp ?? 0, BOTTLE_TP, 99)} label={k => `기름 사기 (${(BOTTLE_TP * k).toLocaleString()} TP)`} disabled={k => (meta.tp ?? 0) < BOTTLE_TP * k} onGo={k => { let ok = false; updateSlot(q => { ok = buyOil(q.meta, k); }); sfx(ok ? 'confirm' : 'error'); if (ok) set(Math.min(LAMP / BOTTLE, Math.floor(((shaftOf(meta).oil ?? 0)) / BOTTLE))); }} />
      {jars > 0 && <button className="btn small" onClick={() => { updateSlot(q => { if (takeGood(homeOf(q.meta), 'pumpkinoil', 1)) { const o = shaftOf(q.meta); o.oil = (o.oil ?? 0) + JAR; } }); sfx('confirm'); toast(`호박기름을 부었다. 기름이 ${JAR / BOTTLE}병 늘었다!`); set(LAMP / BOTTLE); }}><GIcon id="sh_jar" size={18} /> 호박기름 붓기 (+{JAR / BOTTLE}병, {jars}개 있음)</button>}
    </div>
  </div>;
}
