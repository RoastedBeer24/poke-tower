// 시공의 미궁: the pieces of its windows: what an offer, a door, a move and a hero say, the choice cards, the build at a glance.
import { Rich, GIcon } from '../RichText';
import { ZONES } from '../../../game/games/maze/foes';
import { ItemIcon } from '../bits';
import { TYPE_COLOR } from '../../battleAnim';
import { monIcon7, monStaticNum } from '../../assets';
import { offerIcon } from './scene';
import { koItem, koMove, koSpecies, koType, species } from '../../../game/dex';
import { BOONS, boonIds, FUSIONS, GEM, heroLine, ITEMS, MAX_LV, RARES, type GemType } from '../../../game/games/maze/boons';
import { basicK, mmove, WAY_KO, type MMove } from '../../../game/games/maze/moves';
import { moreKo } from '../../../game/games/maze/moves2';
import { cdOf, UP_SECS, type Hero } from '../../../game/games/maze/engine';
import { TRIALS } from '../../../game/games/maze/devs';
import { needsSlot, POW, resonances, slotsFor, UP_MAX, type Gate, type Offer, type PRun, type Run } from '../../../game/games/maze/run';

export const monPic = (sp: string) => { const n = species(sp).num; return n <= 809 ? monIcon7(n) : monStaticNum(n); };
export const SLOT_KO = ['기본 공격', '둘째 기술', '셋째 기술', '넷째 기술'];
export const typesHeld = (p: PRun) => new Set(Object.keys(p.gems).map(id => BOONS[id]!.type));
const AIL = { brn: '화상', psn: '독', par: '마비', chill: '냉기', slow: '둔화', seed: '씨앗' } as const, UP = { atk: '공격', def: '방어', spe: '스피드' } as const;
const boosts = (b: NonNullable<MMove['self']>) => (Object.keys(b) as (keyof typeof UP)[]).filter(k => b[k]).map(k => `${UP[k]} ${b[k]! > 0 ? '↑' : '↓'}${Math.abs(b[k]!) > 1 ? Math.abs(b[k]!) : ''}`).join(' ');
/** The quick attack counts as what it is there: weaker, no waiting. */
export function moveLine(m: MMove, slot: number, p?: PRun): string {
  const pow = p ? POW[p.stage]! * (1 + (p.ups[slot] ?? 0) * 0.22) : 1, n = Math.round(m.dmg * pow * (slot === 0 ? basicK(m) : 1));
  return [WAY_KO[m.way], m.bp ? `피해 ${n}${m.n > 1 ? ` (${m.n}번에 나눠)` : ''}` : '', slot === 0 ? '기다림 없음' : `${m.cd}초`].filter(Boolean).join(' · ');
}
export const moveExtra = (m: MMove) => [m.heal ? `HP ${Math.round(m.heal * 100)}% 회복` : '', m.guard ? `${m.guard}초 동안 모든 공격을 막음` : '', m.ail ? `${AIL[m.ail]}${m.ailP < 1 ? ` ${Math.round(m.ailP * 100)}%` : ''}` : '', m.self ? `${UP_SECS}초 동안 자신의 ${boosts(m.self)}` : '', m.foe ? `적의 ${boosts(m.foe)}` : '', m.drain ? '준 피해만큼 조금 회복' : '', m.crit ? '급소에 잘 맞음' : '', m.recoil ? '반동으로 조금 다침' : '', ...(m.x ? moreKo(m) : [])].filter(Boolean).join(' · ');
export const TypeTag = ({ t }: { t: string }) => <span className="mz-type" style={{ background: TYPE_COLOR[t] ?? '#777' }}>{koType(t)}</span>;

export function gateKo(g: Gate): string {
  if (g.zone !== undefined) return ZONES[g.zone]!.ko; if (g.kind === 'boss') return '구역의 우두머리'; if (g.kind === 'final') return '시공의 끝'; if (g.kind === 'shop') return '상점'; if (g.kind === 'event') return '알 수 없는 방'; if (g.kind === 'rest') return '쉼터';
  const s = g.prize === 'gem' ? `${GEM[g.t!].ko} 주얼` : ({ move: '새 기술', item: '지닌 도구', up: '기술 강화', hp: '최대 HP', coin: '코인', heal: 'HP 회복' } as Record<string, string>)[g.prize ?? ''] ?? '전투'; return g.kind === 'elite' ? `정예 · ${s}` : g.kind === 'trial' && g.trial ? `${TRIALS[g.trial].ko} · ${s}` : s;
}
export function offerText(o: Offer, p: PRun): { name: string; tag: string; desc: string; note?: string; type?: string } {
  switch (o.k) {
    case 'boon': {
      const b = BOONS[o.id]!, have = p.gems[o.id] ?? 0, to = Math.min(MAX_LV, Math.max(o.lv, have ? have + 1 : 0)), n = boonIds(b.type).filter(id => p.gems[id]).length + (have ? 0 : 1), held = typesHeld(p);
      const fus = held.has(b.type) ? [] : Object.values(FUSIONS).filter(f => (f.a === b.type && held.has(f.b)) || (f.b === b.type && held.has(f.a))).map(f => f.ko);
      return { name: b.ko, tag: have ? `${GEM[b.type].ko} 주얼 · Lv.${have} → ${to}` : `새 ${GEM[b.type].ko} 주얼 · Lv.${to}`, desc: b.desc(b.n[to - 1]!), type: GEM[b.type].type, note: n >= 3 && !have ? (n === 3 ? `공명! ${GEM[b.type].res}` : undefined) : n < 3 ? `${GEM[b.type].ko} 공명 ${n}/3${fus.length ? ` · 합체 가능: ${fus.join(', ')}` : ''}` : undefined };
    }
    case 'fus': { const f = FUSIONS[o.id]!; return { name: f.ko, tag: `합체 · ${GEM[f.a].ko} + ${GEM[f.b].ko}`, desc: f.desc, type: GEM[f.a].type }; }
    case 'rare': { const x = RARES[o.id]!; return { name: x.ko, tag: '희귀 주얼 · 한 판에 하나', desc: x.desc, note: '고르면 이번 판에서는 다른 희귀 주얼이 나오지 않아요' }; }
    case 'move': { const m = mmove(o.id)!; return { name: koMove(o.id), tag: `${koType(m.type)} · ${m.bp ? (m.phys ? '물리' : '특수') : '변화'}`, desc: moveLine(m, 1, { ...p, ups: [0, 0, 0, 0] }), note: [moveExtra(m), m.quick ? '기본 공격으로도 쓸 수 있음' : ''].filter(Boolean).join(' · ') || undefined, type: m.type }; }
    case 'item': return { name: koItem(o.id), tag: '지닌 도구', desc: ITEMS[o.id]!.ko };
    case 'up': { const id = p.moves[o.slot]!, u = p.ups[o.slot]!; return { name: `${koMove(id)} +${u + 1}`, tag: SLOT_KO[o.slot]!, desc: `이 기술의 피해가 커지고 다시 쓰기까지의 시간이 짧아진다 (${u + 1}/${UP_MAX})`, type: mmove(id)!.type }; }
    case 'hp': return { name: '튼튼한 몸', tag: '최대 HP', desc: `최대 HP가 ${o.n} 늘어난다` };
    case 'coin': return { name: '코인 주머니', tag: '코인', desc: `코인 ${o.n}개를 얻는다` };
    case 'heal': return { name: '달콤한 휴식', tag: '회복', desc: `HP를 최대 HP의 ${o.n}%만큼 회복한다` };
  }
}
export function OfferPic({ o, p, size = 40 }: { o: Offer; p: PRun; size?: number }) { return <ItemIcon id={o.k === 'up' ? `tm:${p.moves[o.slot]}` : offerIcon(o)} size={size} />; }

/** Three cards; a move then asks for its place. */
export function OfferCards({ p, onPick, slot, setSlot }: { p: PRun; onPick: (n: number, slot?: number) => void; /** the move waiting for its place */ slot: number | null; setSlot: (n: number | null) => void }) {
  const o = slot === null ? null : p.offers[slot];
  if (o?.k === 'move') return <div className="mz-cards" data-numkeys>{[0, 1, 2, 3].map(k => { const ok = slotsFor(p, o.id).includes(k), old = p.moves[k], m = old ? mmove(old) : null; return (
    <button key={k} className="mz-card" disabled={!ok} style={{ ['--c' as string]: m ? TYPE_COLOR[m.type] : '#8a8098' }} onClick={() => onPick(slot!, k)}><small>{SLOT_KO[k]}</small><b>{old ? koMove(old) : '비어 있음'}{p.ups[k] ? ` +${p.ups[k]}` : ''}</b><span>{!ok ? (k ? '앞자리부터 채워요' : '가벼운 기술만 들어가요') : old ? `이 기술을 잊는다${p.ups[k] ? ' (강화는 한 단계만 줄어 이어진다)' : ''}` : '여기에 배운다'}</span>{ok && k === 0 && <em><Rich t={moveLine(mmove(o.id)!, 0, p)} g="mz" /></em>}</button>); })}</div>;
  return <div className="mz-cards" data-numkeys>{p.offers.map((x, i) => { const t = offerText(x, p); return (
    <button key={i} className={'mz-card' + (x.k === 'fus' || x.k === 'rare' ? ' fus' : '')} style={{ ['--c' as string]: t.type ? TYPE_COLOR[t.type] : '#c8a04a' }} onClick={() => (needsSlot(x) ? setSlot(i) : onPick(i))}><OfferPic o={x} p={p} /><small>{t.tag}</small><b>{t.name}</b><span><Rich t={t.desc} g="mz" lines /></span>{t.note && <em><Rich t={t.note} g="mz" /></em>}</button>); })}</div>;
}

/** Everything gathered so far. */
export function BuildSheet({ p, h }: { p: PRun; h?: Hero }) {
  const L = heroLine(p.line), res = resonances(p), by = new Map<GemType, string[]>(); for (const id of Object.keys(p.gems)) by.set(BOONS[id]!.type, [...(by.get(BOONS[id]!.type) ?? []), id]);
  return <div className="mz-build">
    <div className="mz-bh"><img src={monPic(p.sp)} alt="" /><div><b>{koSpecies(p.sp)}</b> {species(p.sp).types.map(t => <TypeTag key={t} t={t} />)}<p>HP {Math.ceil(h?.hp ?? p.hp)} / {p.max} · 특성 효과: <Rich t={L.ab} g="mz" /></p></div></div>
    <h4>기술</h4>{p.moves.map((id, k) => { const m = id ? mmove(id) : null; return <div key={k} className="mz-li"><small>{SLOT_KO[k]}</small>{m ? <><TypeTag t={m.type} /><b>{koMove(id!)}{p.ups[k] ? ` +${p.ups[k]}` : ''}</b><span><Rich t={moveLine(k && h ? { ...m, cd: Math.round(cdOf(h, k) * 10) / 10 } : m, k, p) + (moveExtra(m) ? ` · ${moveExtra(m)}` : '')} g="mz" /></span></> : <span>비어 있음 · 「새 기술」 문에서 배울 수 있어요</span>}</div>; })}
    <h4><GIcon id="cat_gem" size={16} /> 주얼</h4>{!by.size && <p>아직 없어요.</p>}{[...by].map(([t, l]) => <div key={t}><div className="mz-li"><ItemIcon id={`${GEM[t].type.toLowerCase()}gem`} size={20} /><b>{GEM[t].ko} {Math.min(3, l.length)}/3</b><span className={res.includes(t) ? 'on' : ''}>{res.includes(t) ? '공명 중: ' : '공명하면: '}<Rich t={GEM[t].res} g="mz" /></span></div>{l.map(id => <div key={id} className="mz-li sub"><b>{BOONS[id]!.ko} Lv.{p.gems[id]}</b><span><Rich t={BOONS[id]!.desc(BOONS[id]!.n[p.gems[id]! - 1]!)} g="mz" /></span></div>)}</div>)}
    {p.rare && RARES[p.rare] && <><h4><GIcon id="cat_rare" size={16} /> 희귀 주얼</h4><div className="mz-li"><ItemIcon id={RARES[p.rare].icon} size={22} /><b>{RARES[p.rare].ko}</b><span><Rich t={RARES[p.rare].desc} g="mz" lines /></span></div></>}
    {p.fus.length > 0 && <><h4><GIcon id="cat_fusion" size={16} /> 합체</h4>{p.fus.map(f => <div key={f} className="mz-li"><GIcon id="cat_fusion" size={20} /><b>{FUSIONS[f]!.ko}</b><span><Rich t={FUSIONS[f]!.desc} g="mz" /></span></div>)}</>}
    <h4><GIcon id="cat_item" size={16} /> 지닌 도구</h4>{!p.items.some(i => ITEMS[i]) && <p>아직 없어요.</p>}{p.items.filter(i => ITEMS[i]).map(i => <div key={i} className="mz-li"><ItemIcon id={i} size={22} /><b>{koItem(i)}</b><span><Rich t={ITEMS[i]!.ko} g="mz" /></span></div>)}
  </div>;
}
export const clock = (t: number) => `${Math.floor(t / 60)}분 ${String(Math.floor(t % 60)).padStart(2, '0')}초`;
export type { Run };
