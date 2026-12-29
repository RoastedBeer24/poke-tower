// 관리 모드 pieces every page shares: reading the farm, changing it (one way in, with its sound and its 되돌리기), pictures of crops, goods and Pokemon.
import type { ReactNode } from 'react';
import { useApp, toast } from '../store';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { askYes } from '../ask';
import { monIcon7, monStaticNum } from '../assets';
import { koSpecies, species } from '../../game/dex';
import { CROPS, goodIcon, type CropId, type GoodId } from '../../game/home';
import { tpText } from '../../game/tp';
import type { Meta, Mon } from '../../game/types';
import { cropOf, varOf } from '../../game/farm/engine';
import { changed, farmOf, type Did } from '../../game/farm/farm';
import { GRADE_NAME, freshRange, lotGood, lotGrade } from '../../game/farm/goods';
import { applyCfg, cleanOrder, remember, type Order } from '../../game/farm/orders';
import { JOBS } from '../../game/farm/work';
import type { FarmCfg, FarmSave, Job, LotKey, SeedId, Store } from '../../game/farm/types';

export type Page = 'home' | 'field' | 'store' | 'crew' | 'craft' | 'barn' | 'breed' | 'build' | 'rules' | 'advice' | 'decor' | 'log' | 'friend' | 'more';

export const useMeta = (): Meta => useApp(s => s.slots[s.slot!]!.meta);
/** The farm as it is now, read anew at every draw (the save is changed in place). */
export function useFarmNow(): { meta: Meta; f: FarmSave } { const meta = useMeta(); return { meta, f: farmOf(meta) }; }

/** One change of the farm: says why not, else plays its sound. */
export function act(f: (m: Meta) => Did | string | void, done?: string, sound: 'select' | 'confirm' | 'buy' = 'select'): boolean {
  let why = '';
  updateSlot(s => { const r = f(s.meta); why = !r ? '' : typeof r === 'string' ? r : r.ok ? '' : r.why; });
  if (why) { sfx('error'); toast(why); return false; }
  sfx(sound); if (done) toast(done); return true;
}
/** A change of the settings: noted for 되돌리기 first. */
export const setCfg = (f: (c: FarmCfg, farm: FarmSave) => void, done?: string) => act(m => { const x = farmOf(m); remember(x); f(x.cfg, x); changed(x); }, done);
/** The same by an order (the checks the 상담 goes through). */
export const setBy = (o: Order, done?: string) => act(m => { const r = cleanOrder(m, o); if ('why' in r) return r.why; const x = farmOf(m); remember(x); x.cfg = applyCfg(x.cfg, r.ok); changed(x); }, done);
export const buy = async (what: string, tp: number, f: (m: Meta) => Did, done: string, ask = true) => { if (ask && !(await askYes(`${tpText(tp)}를 내고 ${what}`))) return false; return act(f, done, 'buy'); };

const PX = { imageRendering: 'pixelated' as const, flex: 'none' as const };
export const GoodPic = ({ g, size = 26 }: { g: GoodId; size?: number }) => <img src={goodIcon(g)} alt="" width={size} height={size} style={{ ...PX, objectFit: 'contain' }} />;
/** A crop or one of my varieties. */
export const SeedPic = ({ f, s, size = 26 }: { f: FarmSave; s: SeedId; size?: number }) => { const c = cropOf(f, s); return c ? <span className={'fm-seed' + (varOf(f, s) ? ' prism' : '')}><GoodPic g={c} size={size} /></span> : null; };
export const monIcon = (sp: string) => { const n = species(sp).num; return n <= 809 ? monIcon7(n) : monStaticNum(n); };
export const MonPic = ({ sp, size = 34 }: { sp: string; size?: number }) => <img src={monIcon(sp)} alt="" width={size} height={size * 0.8} style={{ ...PX, objectFit: 'contain' }} />;
export const monName = (m: Pick<Mon, 'nickname' | 'species'>) => m.nickname || koSpecies(m.species);
export const Star = ({ s }: { s: number }) => (s ? <span className={`fm-star s${s}`}>★{GRADE_NAME[s]}</span> : null);
export const JOB_ICON: Record<Job, string> = { till: '⛏️', sow: '🌱', water: '💧', pick: '🧺', carry: '📦', fire: '🔥', craft: '🔧', care: '🤲', gather: '🪓', cool: '❄️', mix: '⚗️', power: '⚡', patrol: '🛡️' };
export const JobTag = ({ j, step, dim }: { j: Job; step?: number; dim?: boolean }) => <span className={'fm-job' + (dim ? ' dim' : '')} title={JOBS[j].what}>{JOB_ICON[j]} {JOBS[j].ko}{step !== undefined && <b className={`st${step}`}>{'●'.repeat(step)}{'○'.repeat(Math.max(0, 4 - step))}</b>}</span>;
export const Bar = ({ v, tone = '' }: { v: number; tone?: string }) => <span className={`fm-bar ${tone}`}><i style={{ width: `${Math.max(0, Math.min(100, v * 100))}%` }} /></span>;
export const Head = ({ t, sub, children }: { t: ReactNode; sub?: ReactNode; children?: ReactNode }) => <div className="fm-head"><div className="grow"><h3>{t}</h3>{sub && <span className="muted">{sub}</span>}</div>{children}</div>;
/** Choices side by side, one on. */
export function Pick<T extends string | number>({ v, list, set, small }: { v: T; list: readonly (readonly [T, string, string?])[]; set: (v: T) => void; small?: boolean }) {
  return <span className={'fm-pick' + (small ? ' small' : '')} role="radiogroup">{list.map(([k, l, tip]) => <button key={String(k)} type="button" role="radio" aria-checked={k === v} className={k === v ? 'on' : ''} title={tip} onClick={() => k !== v && set(k)}>{l}</button>)}</span>;
}
export const Row = ({ l, tip, children }: { l: string; tip?: string; children: ReactNode }) => <div className="fm-row"><span className="fm-l" title={tip}>{l}{tip && <i>?</i>}</span><div className="fm-r">{children}</div></div>;
export const lotLabel = (k: LotKey) => ({ g: lotGood(k), s: lotGrade(k) });
/** The freshness of what lies in a store: [the least fresh, the freshest]. */
export const freshOfLot = (s: Store, k: LotKey) => freshRange(s, k);
export const isCrop = (g: string): g is CropId => g in CROPS;
export const clockText = (t: number) => { const d = new Date(t); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
export const dayText = (d: number) => { const t = new Date(d * 86_400_000 + new Date().getTimezoneOffset() * 60_000); return `${t.getMonth() + 1}월 ${t.getDate()}일`; };
export const durText = (ms: number) => { const m = Math.max(1, Math.ceil(ms / 60_000)); return m >= 1440 ? `${Math.floor(m / 1440)}일 ${Math.floor((m % 1440) / 60)}시간` : m >= 60 ? `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ''}` : `${m}분`; };
