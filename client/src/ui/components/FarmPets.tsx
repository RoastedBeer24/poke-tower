// 마이 하우스 창의 포켓몬 일손 · 농장 일지 (owner's picks H2, H3, H9): what each type does (game/farmPets.ts), the 자동 수확
// switches, the log and the 서리꾼 수첩 (game/farmLog.ts).
import { useEffect, useMemo, useState } from 'react';
import type { Meta } from '../../game/types';
import { useApp } from '../store';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { Sprite } from './Sprite';
import { koSpecies } from '../../game/dex';
import { today } from '../../game/tp';
import { CROPS, CROP_IDS, DECOR, FARM, GOOD_NAME, farmTeam, farmWeather, petsOf, type HomeSave, goodIcon, homeOf, dayOf, DAY, type CropId, type GoodId } from '../../game/home';
import { FARM_ABILITIES, JOBS, JOB_CAP, JOB_TYPES } from '../../game/farmPets';
import { LOG_ICON, logText, logsOf, type FarmLog } from '../../game/farmLog';
import { THIEVES } from '../../game/thief';
import { petName } from '../../game/farmPets';
import { asksNow, askText, ASK_HOW, bestOf, bondLevel, bondOf, BOND_KO, BOWL, bowlCrops, bowlFull, bowlPlaced, COMFORT_KO, comfortOf, fillBowl, KEEP_AT, likedBy, likesOf, pairsOf, stateOf, STATE_KO, TOYS } from '../../game/farmLife';
import { eul, ro } from '../../game/battle/josa';
import { toast } from '../store';

const homeCopy = (meta: Meta) => homeOf(structuredClone({ home: meta.home }) as Meta);
const goodName = (g: string) => GOOD_NAME[g as GoodId] ?? g;

/** Every type's job, who does it now and how much it does. */
export function JobBoard() {
  const meta = useApp(s => s.slots[s.slot!]!.meta);
  const team = farmTeam(meta), abs = Object.entries(team.ab);
  return (
    <div className="col" style={{ gap: 6 }}>
      <b>일손 <span className="muted" style={{ fontSize: 12 }}>타입마다 하는 일이 달라요. 타입이 둘이면 두 일을 모두 해요. 한 가지 일에는 {JOB_CAP}마리까지 셈해요.</span></b>
      <div className="farm-jobs">
        {JOB_TYPES.map(t => {
          const j = JOBS[t], who = team.who[t] ?? [], n = team.n[t] ?? 0;
          return (
            <div key={t} className={'farm-job' + (n ? ' on' : '')}>
              <span className="farm-job-icon" aria-hidden>{j.icon}</span>
              <span className="grow">
                <b>{j.ko} · {j.name}</b>{who.length > 0 && <span className="farm-job-who"> {who.map(w => w.name).join(', ')}</span>}
                <span className="farm-job-what">{j.what(n || 1)}{n ? '' : ' (한 마리일 때)'}</span>
              </span>
            </div>
          );
        })}
      </div>
      {abs.length > 0 && (
        <div className="card" style={{ padding: 8, fontSize: 12 }}>
          <b>특성이 하는 일</b>
          {abs.map(([a, who]) => <div key={a}>{FARM_ABILITIES[a]!.ko} ({who!.map(w => w.name).join(', ')}): {FARM_ABILITIES[a]!.what}</div>)}
        </div>
      )}
      <AutoHarvest />
    </div>
  );
}

/** 에스퍼 자동 수확: on / off, crops left alone, replanting from the shed. */
function AutoHarvest() {
  const meta = useApp(s => s.slots[s.slot!]!.meta);
  const h = homeCopy(meta), a = h.auto ?? {}, [open, setOpen] = useState(false);
  if (!farmTeam(meta).n.Psychic && !h.auto) return null;
  const set = (f: (x: NonNullable<typeof h.auto>) => void) => { updateSlot(s => { f((homeOf(s.meta).auto ??= {})); }); sfx('select'); };
  const kinds = [...new Set([...Object.values(h.field).map(p => p.c).filter((c): c is CropId => !!c), ...(a.skip ?? [])])].sort((x, y) => CROP_IDS.indexOf(x) - CROP_IDS.indexOf(y));
  return (
    <div className="card col" style={{ padding: 8, gap: 6, fontSize: 13 }}>
      <label className="row" style={{ gap: 8 }}><input type="checkbox" checked={!a.off} onChange={e => set(x => { if (e.target.checked) delete x.off; else x.off = 1; })} /><span><b>자동 수확</b> <span className="muted" style={{ fontSize: 12 }}>에스퍼 포켓몬이 익은 작물을 창고에 넣어요. 농사 경험은 절반만 얻고, 창고가 가득 차면 멈춰요.</span></span></label>
      <label className="row" style={{ gap: 8 }}><input type="checkbox" checked={!!a.replant} disabled={!!a.off} onChange={e => set(x => { if (e.target.checked) x.replant = 1; else delete x.replant; })} /><span><b>다시 심기</b> <span className="muted" style={{ fontSize: 12 }}>거둔 자리에 창고에 있는 같은 씨앗을 심어요. (가방의 씨앗은 쓰지 않아요)</span></span></label>
      <button type="button" className="btn small" style={{ alignSelf: 'flex-start' }} aria-expanded={open} onClick={() => setOpen(o => !o)}>직접 거둘 작물 고르기{a.skip?.length ? ` (${a.skip.length})` : ''}</button>
      {open && <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        {!kinds.length && <span className="muted">밭에 심은 작물이 없어요.</span>}
        {kinds.map(c => { const on = !!a.skip?.includes(c); return (
          <button key={c} type="button" className={'btn small' + (on ? ' primary' : '')} aria-pressed={on} onClick={() => set(x => { x.skip = on ? (x.skip ?? []).filter(y => y !== c) : [...(x.skip ?? []), c]; })}>
            <img src={goodIcon(c)} alt="" width={16} height={16} style={{ imageRendering: 'pixelated', verticalAlign: 'middle' }} /> {CROPS[c].name}{on ? ' 직접 거두기' : ''}
          </button>
        ); })}
      </div>}
    </div>
  );
}

/** What was done since `since`, in one line ('' = nothing). */
export function awayText(list: FarmLog[]): string {
  let water = 0, weed = 0, chase = 0;
  const picks = new Map<string, number>();
  for (const e of list) {
    if (e.k === 'water') water += e.n ?? 0;
    else if (e.k === 'weed') weed += e.n ?? 0;
    else if (e.k === 'chase') chase++;
    else if (e.k === 'pick' || (e.k === 'line' && e.v === 'pick')) picks.set(e.g!, (picks.get(e.g!) ?? 0) + (e.n ?? 0));
  }
  return [water && `물 준 밭 ${water}칸`, ...[...picks].slice(0, 4).map(([g, n]) => `${goodName(g)} ${n}개 수확`), picks.size > 4 && `그 밖의 작물 ${picks.size - 4}가지`, weed && `잡초 ${weed}포기`, chase && '서리꾼을 쫓아냄'].filter(Boolean).join(' · ');
}
const dayLabel = (d: number) => { const k = today() - d, x = new Date(d * DAY); return k === 0 ? '오늘' : k === 1 ? '어제' : `${x.getUTCMonth() + 1}월 ${x.getUTCDate()}일`; };
const clock = (t: number) => { const d = new Date(t); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

/** The 일지 tab. */
export function LogTab() {
  const meta = useApp(s => s.slots[s.slot!]!.meta);
  const h = homeCopy(meta), list = logsOf(h);
  const [since] = useState(h.logSeen ?? 0);   // what was new when the tab opened stays marked
  useEffect(() => { updateSlot(s => { homeOf(s.meta).logSeen = Date.now(); }); }, []);
  const days = useMemo(() => { const m = new Map<number, FarmLog[]>(); for (const e of list) { const d = dayOf(e.t); m.set(d, [...(m.get(d) ?? []), e]); } return [...m]; }, [list]);
  const away = awayText(list.filter(e => e.t > since)), dex = h.thiefDex ?? {};
  return (
    <div className="col" style={{ gap: 10 }}>
      {away && <div className="card" style={{ padding: 8, fontSize: 13 }}><b>자리를 비운 동안</b><div>{away}</div></div>}
      <div className="farm-log">
        {!list.length && <span className="muted">아직 적힌 일이 없어요. 농장에 포켓몬을 데려오면 한 일이 여기에 적혀요.</span>}
        {days.map(([d, es]) => (
          <section key={d}>
            <b>{dayLabel(d)}</b>
            {es.map(e => { const t = logText(e, goodName); return t ? <div key={e.id} className={'farm-log-row' + (e.t > since ? ' new' : '')}><span aria-hidden>{LOG_ICON[e.k]}</span><span className="muted farm-log-time">{clock(e.t)}</span><span className="grow">{t}</span></div> : null; })}
          </section>
        ))}
      </div>
      <b>서리꾼 수첩 <span className="muted" style={{ fontSize: 12 }}>({Object.keys(dex).length}/{THIEVES.length})</span></b>
      <div className="farm-thieves">
        {THIEVES.map(sp => { const e = dex[sp]; return (
          <div key={sp} className={'farm-thief' + (e ? '' : ' unseen')}>
            <span className="farm-thief-pic"><Sprite species={sp} size={48} /></span>
            <b>{e ? koSpecies(sp) : '???'}</b>
            <span className="muted">{e ? `찾아온 밤 ${e.n} · 쫓아냄 ${e.c ?? 0}${e.k ? ` · 포획 ${e.k}` : ''}` : '아직 못 봤어요'}</span>
          </div>
        ); })}
      </div>
    </div>
  );
}

/** How the farm Pokemon are doing (game/farmLife.ts): what each is up to, 편안함 and what it still wants, its best friend, today's wish. */
export function PetLife() {
  const meta = useApp(s => s.slots[s.slot!]!.meta);
  const h = homeCopy(meta), pets = petsOf({ home: h, storage: meta.storage } as Meta), now = Date.now(), wx = farmWeather(h, now), asks = asksNow(h, now);
  if (!pets.length) return null;
  const pairs = pairsOf(pets).map(([a, b]) => ({ a, b, n: bondOf(h, a, b) })).filter(p => bondLevel(p.n) !== 'shy').sort((x, y) => y.n - x.n);
  return (
    <div className="col" style={{ gap: 6 }}>
      <b>생활</b>
      <div className="farm-life">
        {pets.map(m => {
          const c = comfortOf(h, m), best = bestOf(h, m, pets), ask = asks.find(a => a.uid === m.uid), n = h.askDone?.[m.uid] ?? 0;
          return (
            <div key={m.uid} className="farm-life-card">
              <Sprite species={m.species} size={48} shiny={m.shiny} />
              <div className="col grow" style={{ gap: 2, minWidth: 0 }}>
                <span><b>{petName(m)}</b> <span className="muted">{STATE_KO[stateOf(m, now, wx)]}</span></span>
                <span>{COMFORT_KO[c]} <span aria-label={`편안함 ${c}/3`}>{'♥'.repeat(c)}{'♡'.repeat(3 - c)}</span></span>
                {likesOf(m).map((l, k) => { const on = l.ids.find(i => h.placed.some(p => p.map === FARM && p.id === i)); return on
                  ? <span key={k}>✓ {DECOR[on]!.name} 곁을 좋아한다</span>
                  : <span key={k} className="muted" title={l.ids.map(i => DECOR[i]?.name).join(', ')}>· {l.want} ({l.ids.slice(0, 2).map(i => DECOR[i]?.name).join(', ')}{l.ids.length > 2 ? ' 등' : ''})</span>; })}
                {best && <span>💞 {petName(best.with)} · {BOND_KO[best.level]}</span>}
                {ask && <span className="farm-ask">{ask.done ? '✓ 오늘의 부탁을 들어줬어요.' : <>💬 {askText(meta, ask)}. <span className="muted">{ASK_HOW[ask.k]}.</span></>}</span>}
                {n > 0 && <span className="muted">들어준 부탁 {n}{n < KEEP_AT ? ` (${KEEP_AT}번이면 추억 액자)` : ' · 추억 액자를 받았어요'}</span>}
              </div>
            </div>
          );
        })}
      </div>
      {pairs.length > 0 && <span style={{ fontSize: 12 }}>{pairs.map(p => `${petName(p.a)} · ${petName(p.b)} ${BOND_KO[bondLevel(p.n)]}`).join(' / ')}</span>}
      <span className="muted" style={{ fontSize: 12 }}>좋아하는 가구를 농장에 놓으면 편안해져서 선물을 더 자주 가져와요. 함께 지내고 함께 놀수록 사이가 좋아지고, 단짝과 지내는 포켓몬은 일을 10% 더 해요.</span>
      <Bowl h={h} pets={pets.length} />
    </div>
  );
}
/** 먹이통: one crop for each Pokemon there, once a day. */
function Bowl({ h, pets }: { h: HomeSave; pets: number }) {
  const full = bowlFull(h), list = bowlCrops(h);
  return (
    <div className="card col" style={{ padding: 8, gap: 6, fontSize: 13 }}>
      <span><b>먹이통</b> <span className="muted" style={{ fontSize: 12 }}>작물 {pets}개(한 마리에 하나)로 채우면 그날 모두 일을 10% 더 해요.</span></span>
      {!bowlPlaced(h) ? <span className="muted">꾸미기 탭의 「놀이 가구」에서 {eul(DECOR[BOWL]!.name)} 사서 농장에 놓으면 쓸 수 있어요.</span>
        : full ? <span>오늘은 {ro(GOOD_NAME[h.bowl!.g])} 배불리 먹었어요.</span>
          : !list.length ? <span className="muted">한 가지 작물이 {pets}개 이상 있어야 해요.</span>
            : <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>{list.map(c => (
              <button key={c} type="button" className="btn small" onClick={() => {
                let why = '';
                updateSlot(s => { why = fillBowl(s.meta, c); });
                if (why) { sfx('error'); toast(why); } else { sfx('confirm'); toast(`먹이통에 ${GOOD_NAME[c]} ${pets}개를 담았어요. 오늘은 모두 힘이 넘쳐요!`); }
              }}><img src={goodIcon(c)} alt="" width={16} height={16} style={{ imageRendering: 'pixelated', verticalAlign: 'middle' }} /> {GOOD_NAME[c]}</button>
            ))}</div>}
    </div>
  );
}
/** 꾸미기: which farm Pokemon like a piece, and what a toy is for. */
export function DecorLikes({ id }: { id: string }) {
  const meta = useApp(s => s.slots[s.slot!]!.meta);
  const who = likedBy(petsOf({ home: homeCopy(meta), storage: meta.storage } as Meta), id), toy = TOYS[id];
  return <>
    {toy && <span className="muted" style={{ fontSize: 11 }}>🎾 {toy.note}</span>}
    {who.length > 0 && <span style={{ fontSize: 11 }}>💗 {who.map(petName).join(', ')}</span>}
  </>;
}
