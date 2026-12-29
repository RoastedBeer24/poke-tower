// 관리 모드 「일꾼」: who works here, what each is doing now, what it is good at and how it is set; choosing them out of the box. Also the 축사's Pokemon (BarnPage).
import { useMemo, useState } from 'react';
import { GOOD_NAME } from '../../game/home';
import { BUILDS, barnMax, crewMax, openZones, zoneName, lvOf } from '../../game/farm/build';
import { crewBox, farmRanks, FODDER, makeFodder, ownCrew, produceOf, setBarn, setCrew } from '../../game/farm/farm';
import { countKey, lotGood, lotGrade } from '../../game/farm/goods';
import { JOBS, JOB_IDS, bestJobs, skillsOf, worksAtNight } from '../../game/farm/work';
import type { CrewCfg, FarmSave, Job, Worker } from '../../game/farm/types';
import type { Mon } from '../../game/types';
import { boxSearchMatch } from '../../game/storage';
import { koAbility, koSpecies, species } from '../../game/dex';
import { TypeBadge } from '../components/bits';
import { QtyGo } from '../components/QtyInput';
import { Bar, GoodPic, Head, JOB_ICON, JobTag, MonPic, Pick, Row, act, durText, monName, setCfg, useFarmNow } from './kit';

/** What a worker is at, in words. */
export function doing(_: FarmSave, w: Worker, now = Date.now()): string {
  const k = w.k, at = k.z ? zoneName(k.z) : k.b ? BUILDS[k.b].name : '';
  if (k.j === 'sleep') return '잠자는 중'; if (k.j === 'eat') return '밥 먹는 중'; if (k.j === 'idle') return '할 일을 기다리는 중';
  const go = now < k.m ? '(가는 중)' : '';
  if (k.j === 'carry' && k.g) return `${GOOD_NAME[lotGood(k.g)]}${lotGrade(k.g) ? '★' : ''} ${k.q ?? ''}개 나르기 ${go}`;
  return `${at ? `${at}에서 ` : ''}${JOBS[k.j].ko} ${go}`;
}
const WHY = ['', '직접 시킨 일', '맡은 곳의 일', '먼저 하기로 한 일', '급한 일', '가까이 있는 일'];

export function CrewPage({ at: first }: { at?: string }) {
  const { meta, f } = useFarmNow(), sk = farmRanks(meta), max = crewMax(f, sk), box = crewBox(meta), now = Date.now();
  const [at, setAt] = useState<string | null>(first ?? null), [pick, setPick] = useState(!f.crew.length), sel = f.crew.find(w => w.u === at) ?? f.crew[0];
  const have = JOB_IDS.map(j => ({ j, n: Math.max(0, ...f.crew.map(w => { const m = box.get(w.u); return m && !f.cfg.crew[w.u]?.off?.includes(j) ? skillsOf(m)[j] : 0; })) }));
  return (
    <div className="fm-two">
      <div className="col" style={{ gap: 12 }}>
        <div className="fm-card">
          <Head t={`일꾼 ${ownCrew(f).length} / ${max}`} sub={lvOf(f, 'dorm') < 3 ? '포켓몬 숙소를 지으면 두 마리씩 더 배치할 수 있어요.' : '숙소를 모두 지었어요.'}><button className="btn small primary" onClick={() => setPick(!pick)}>{pick ? '고르기 닫기' : '일꾼 고르기'}</button></Head>
          <div className="fm-crew">
            {f.crew.map(w => { const m = box.get(w.u); if (!m) return null; return (
              <button key={w.u} type="button" className={sel === w && !pick ? 'on' : ''} onClick={() => { setAt(w.u); setPick(false); }}>
                <MonPic sp={m.species} size={42} /><span className="grow"><b>{monName(m)}{f.guests?.some(g => g.u === w.u) ? <em className="fm-guest">{f.guests.find(g => g.u === w.u)!.from}님의 일손</em> : null}</b><small>{doing(f, w, now)}</small><Bar v={w.e / 100} tone={w.e < 25 ? 'bad' : w.e < 50 ? 'warn' : 'good'} /></span>
                <span className="fm-best">{bestJobs(skillsOf(m)).map(j => <i key={j} title={JOBS[j].ko}>{JOB_ICON[j]}</i>)}</span>
              </button>); })}
            {!f.crew.length && <p className="muted">아직 일꾼이 없어요. 박스의 포켓몬을 배치하면 바로 일을 시작해요.</p>}
          </div>
        </div>
        <div className="fm-card"><Head t="일마다 가장 잘하는 단계" sub="빈 칸이 많은 일은 느리게 해요." /><div className="fm-have">{have.map(x => <JobTag key={x.j} j={x.j} step={x.n} dim={!x.n} />)}</div></div>
      </div>
      {pick ? <PickCrew max={max} /> : sel && box.get(sel.u) ? <OneWorker key={sel.u} w={sel} m={box.get(sel.u)!} /> : <div />}
    </div>
  );
}
function OneWorker({ w, m }: { w: Worker; m: Mon }) {
  const { f } = useFarmNow(), s = skillsOf(m), c: CrewCfg = f.cfg.crew[w.u] ?? {}, now = Date.now();
  const set = (p: Partial<CrewCfg>) => setCfg(x => { const n = { ...x.crew[w.u], ...p }; for (const k of Object.keys(n) as (keyof CrewCfg)[]) if (n[k] === undefined || (Array.isArray(n[k]) && !(n[k] as unknown[]).length)) delete n[k]; x.crew[w.u] = n; });
  const flip = <T,>(l: T[] | undefined, v: T) => (l?.includes(v) ? l.filter(x => x !== v) : [...(l ?? []), v]);
  const today = f.days[f.days.length - 1]?.min[w.u] ?? 0, night = worksAtNight(m, c.shift);
  return (
    <div className="fm-card">
      <Head t={<><MonPic sp={m.species} size={48} /> {monName(m)}</>} sub={<>{species(m.species).types.map(t => <TypeBadge key={t} type={t} />)} {koAbility(m.ability)} · {night ? '🌙 밤에 일해요' : '☀️ 낮에 일해요'}</>}><button className="btn small" onClick={() => act(x => setCrew(x, ownCrew(f).filter(y => y.u !== w.u).map(y => y.u)), `${monName(m)}의 일을 끝냈어요.`)}>쉬게 하기</button></Head>
      <p><b>{doing(f, w, now)}</b> {w.k.e > now && w.k.j !== 'idle' && <span className="muted">{durText(w.k.e - now)} 뒤 끝나요{w.k.w ? ` · ${WHY[w.k.w]}` : ''}</span>}</p>
      <Row l="기운"><Bar v={w.e / 100} tone={w.e < 25 ? 'bad' : w.e < 50 ? 'warn' : 'good'} /><span className="muted num">{Math.round(w.e)} · 오늘 {durText(today * 60_000)} 일했어요</span></Row>
      <Row l="일하는 때"><Pick v={c.shift ?? 'auto'} set={v => set({ shift: v === 'auto' ? undefined : v })} list={[['auto', '타고난 대로'], ['day', '낮'], ['night', '밤']]} /></Row>
      <Row l="하는 일" tip="누를 때마다 보통, 먼저, 안 함으로 바뀌어요. 먼저 할 일은 누른 차례대로 해요."><span className="fm-jobs">{[...JOB_IDS].sort((a, b) => s[b] - s[a]).map(j => { const first = (c.order ?? []).indexOf(j), off = c.off?.includes(j); return (
        <button key={j} type="button" className={first >= 0 ? 'first' : off ? 'off' : s[j] ? '' : 'weak'} title={JOBS[j].what} onClick={() => (first >= 0 ? set({ order: c.order!.filter(x => x !== j), off: [...(c.off ?? []), j] }) : off ? set({ off: c.off!.filter(x => x !== j) }) : set({ order: [...(c.order ?? []), j] }))}>{first >= 0 && <em>{first + 1}</em>}{JOB_ICON[j]} {JOBS[j].ko}<b className={`st${s[j]}`}>{'●'.repeat(s[j])}</b></button>); })}</span></Row>
      <Row l="맡는 구역" tip="고르지 않으면 어디서나 일해요."><span className="fm-grades">{openZones(f).map(z => <button key={z} type="button" className={c.z?.includes(z) ? 'on' : ''} aria-pressed={!!c.z?.includes(z)} onClick={() => set({ z: flip(c.z, z) })}>{zoneName(z)}</button>)}</span></Row>
      <Row l="맡는 건물"><span className="fm-grades">{(['kitchen', 'mill', 'barn', 'compost', 'smithy', 'power', 'farm', 'ship'] as const).filter(b => lvOf(f, b)).map(b => <button key={b} type="button" className={c.b?.includes(b) ? 'on' : ''} aria-pressed={!!c.b?.includes(b)} onClick={() => set({ b: flip(c.b, b) })}>{BUILDS[b].name}</button>)}</span></Row>
      {!!Object.keys(c).length && <button className="btn small" onClick={() => setCfg(x => { delete x.crew[w.u]; })}>처음 설정으로</button>}
    </div>
  );
}
/** Out of the box: sorted by a job, searched by anything the box search knows. */
function PickCrew({ max }: { max: number }) {
  const { meta, f } = useFarmNow(), [job, setJob] = useState<Job | 'all'>('all'), [q, setQ] = useState(''), [many, setMany] = useState(40), on = new Set(ownCrew(f).map(w => w.u));
  const all = useMemo(() => (meta.storage?.mons ?? []).filter(m => !m.trialDay).map(m => ({ m, s: skillsOf(m) })), [meta.storage?.mons.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const total = (s: Record<Job, number>) => JOB_IDS.reduce((a, j) => a + s[j] * s[j], 0);
  const list = all.filter(x => (job === 'all' || x.s[job] > 0) && (!q || boxSearchMatch(x.m, q.trim().split(/\s+/)))).sort((a, b) => Number(on.has(b.m.uid)) - Number(on.has(a.m.uid)) || (job === 'all' ? total(b.s) - total(a.s) : b.s[job] - a.s[job] || total(b.s) - total(a.s)));
  const flip = (u: string) => act(m => setCrew(m, on.has(u) ? [...on].filter(x => x !== u) : [...on, u]));
  return (
    <div className="fm-card">
      <Head t="박스에서 고르기" sub={`${on.size} / ${max}마리. 타입, 특성, 배운 기술에 따라 잘하는 일이 달라요.`}><input className="fm-find" value={q} onChange={e => setQ(e.target.value)} placeholder="이름, 타입, 특성" /></Head>
      <span className="fm-grades">{(['all', ...JOB_IDS] as const).map(j => <button key={j} type="button" className={job === j ? 'on' : ''} aria-pressed={job === j} onClick={() => { setJob(j); setMany(40); }}>{j === 'all' ? '전체' : `${JOB_ICON[j]} ${JOBS[j].ko}`}</button>)}</span>
      <div className="fm-box">
        {list.slice(0, many).map(({ m, s }) => { const b = f.barn.some(x => x.u === m.uid); return (
          <button key={m.uid} type="button" className={on.has(m.uid) ? 'on' : ''} aria-pressed={on.has(m.uid)} onClick={() => flip(m.uid)} title={`${koSpecies(m.species)} · ${koAbility(m.ability)}`}>
            <MonPic sp={m.species} size={38} /><b>{monName(m)}</b><span>{bestJobs(s, 4).map(j => <i key={j} title={JOBS[j].ko}>{JOB_ICON[j]}{s[j]}</i>)}</span>{b && <small>축사</small>}{f.lent?.u === m.uid && <small>친구 농장</small>}
          </button>); })}
        {!list.length && <p className="muted">맞는 포켓몬이 없어요.</p>}
      </div>
      {list.length > many && <button className="btn small" onClick={() => setMany(many + 60)}>더 보기 ({list.length - many})</button>}
    </div>
  );
}
export function BarnPage() {
  const { meta, f } = useFarmNow(), max = barnMax(f), on = new Set(f.barn.map(b => b.u)), can = (meta.storage?.mons ?? []).filter(m => !m.trialDay && produceOf(m)), wheat = countKey(f.farm, 'wheat');
  if (!max) return <div className="fm-card"><Head t="축사" sub="아직 축사가 없어요. 「건물」에서 지으면 꿀, 우유, 럭키알, 양털을 주는 포켓몬이 살 수 있어요." /></div>;
  return (
    <div className="fm-two">
      <div className="fm-card">
        <Head t={`축사 ${f.barn.length} / ${max}`} sub="날마다 하나씩 내놓아요. 돌보기를 잘하는 일꾼이 거두어 창고로 옮겨요." />
        <div className="fm-box">{can.map(m => <button key={m.uid} type="button" className={on.has(m.uid) ? 'on' : ''} aria-pressed={on.has(m.uid)} onClick={() => act(x => setBarn(x, on.has(m.uid) ? [...on].filter(u => u !== m.uid) : [...on, m.uid]))}><MonPic sp={m.species} size={38} /><b>{monName(m)}</b><span><GoodPic g={produceOf(m)!} size={18} /> {GOOD_NAME[produceOf(m)!]}</span></button>)}</div>
        {!can.length && <p className="muted">밀탱크(우유), 핑복 · 럭키 · 해피너스(럭키알), 메리프 · 우르 · 소미안(양털), 세꿀버리 · 비퀸(꿀)처럼 생산물을 주는 포켓몬이 박스에 있으면 들일 수 있어요.</p>}
      </div>
      <div className="fm-card"><Head t="사료" sub="사료를 먹은 날에는 별 등급이 잘 나와요. 밀 하나로 세 끼를 만들어요." /><p><b className="num">{f.fodder}끼</b> 남았어요. 밀 {wheat}개</p>{wheat > 0 && <QtyGo max={wheat} label={n => `밀 ${n}개로 ${n * FODDER}끼 만들기`} onGo={n => act(m => makeFodder(m.farm!, n))} />}</div>
    </div>
  );
}
