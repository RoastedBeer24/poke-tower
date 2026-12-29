// 관리 모드's first page: the farm at a glance, and what to look at next.
import { useMemo } from 'react';
import { SEASON_KO, dayOf, seasonAt, weatherOfDay } from '../../game/home';
import { capOf, crewMax, linesOf, openZones, zoneName } from '../../game/farm/build';
import { cropOf, eventOf, lineAt } from '../../game/farm/engine';
import { crewBox, farmRanks, ownCrew } from '../../game/farm/farm';
import { RAID_AT, RAID_LEVEL, raidOn } from '../../game/farm/raid';
import { RaidCard } from './Raid';
import { countAll } from '../../game/farm/goods';
import { farmRows, logText, nextTrip } from '../../game/farm/notes';
import { profLevelStart, profNextAt, levelIn } from '../../game/skills';
import { CROPS } from '../../game/home';
import { tpText } from '../../game/tp';
import { Bar, GoodPic, Head, MonPic, clockText, durText, monName, useFarmNow, type Page } from './kit';
import { doing } from './CrewPage';

const EV = { dry: ['🔥 가뭄', '물이 빨리 말라요. 물 주기를 먼저 시키면 좋아요.'], storm: ['🌪️ 폭풍이 지나간 날', '밭갈이가 더뎌요. 대신 나무가 더 나와요.'], rich: ['✨ 풍년', '거둘 때 하나 더 나오기 쉬워요.'] } as const, WX = { rain: '☔ 비', snow: '❄ 눈' } as const;
export function HomePage({ go }: { go: (p: Page) => void }) {
  const { meta, f } = useFarmNow(), now = Date.now(), day = dayOf(now), sk = farmRanks(meta), lv = levelIn(meta, 'farm'), a = profLevelStart('farm', f.xp), b = profNextAt('farm', f.xp), nx = nextTrip(now), box = crewBox(meta), rd = dayOf(now - RAID_AT * 3600_000), raid = raidOn(rd) && lv >= RAID_LEVEL;
  const rows = useMemo(() => farmRows(meta, now), [meta, f.act, f.hour]); // eslint-disable-line react-hooks/exhaustive-deps
  const today = f.days[f.days.length - 1], tp = today?.d === dayOf(f.t) ? today.tp : 0;
  return (
    <div className="fm-two">
      <div className="col" style={{ gap: 12 }}>
        <div className="fm-card fm-lv"><Head t={<>농사 레벨 {lv}</>} sub={b ? `다음 레벨까지 ${Math.ceil(b - f.xp).toLocaleString()} 경험치` : '최고 레벨이에요'}><button className="btn small" onClick={() => go('build')}>건물 · 기술</button></Head><Bar v={b ? (f.xp - a) / (b - a) : 1} tone="good" />
          <div className="fm-nums"><span><small>오늘 수입</small><b className="num">{tpText(tp)}</b></span><span><small>다음 출하</small><b>{nx.name} {clockText(nx.at)}</b><em>{durText(nx.at - now)} 뒤</em></span><span><small>농사 창고</small><b className="num">{countAll(f.farm)} / {capOf(f, 'farm')}</b></span><span><small>출하 창고</small><b className="num">{countAll(f.ship)} / {capOf(f, 'ship')}</b></span></div></div>
        <div className="fm-card"><Head t="밭" sub="구역을 누르면 라인마다 무엇을 어떻게 기를지 정해요."><button className="btn small primary" onClick={() => go('field')}>밭 설정</button></Head>
          <div className="fm-mini">{openZones(f).map(z => <button key={z} type="button" onClick={() => go('field')}><b>{zoneName(z)}</b>{Array.from({ length: linesOf(f, z) }, (_, l) => { const L = lineAt(f.cfg, z, l), c = L.c[0] && cropOf(f, L.c[0]), cs = f.cells[z]?.slice(l * 6, l * 6 + 6) ?? []; return <span key={l}>{c ? <GoodPic g={c} size={18} /> : <i className="none" />}<em>{c ? CROPS[c].name : '비어 있음'}{L.c.length > 1 ? ` 외 ${L.c.length - 1}` : ''}</em><i className="dots">{Array.from({ length: 6 }, (_, i) => <i key={i} className={`c${cs[i]?.s ?? 0}`} />)}</i></span>; })}</button>)}</div></div>
        <div className="fm-card"><Head t="최근 소식"><button className="btn small" onClick={() => go('log')}>일지</button></Head><div className="fm-log">{[...f.log].reverse().slice(0, 6).map((l, i) => <p key={i} className={`k-${l.k}`}><time className="num">{clockText(l.t)}</time>{logText(f, l)}</p>)}{!f.log.length && <p className="muted">아직 적힌 일이 없어요.</p>}</div></div>
      </div>
      <div className="col" style={{ gap: 12 }}>
        {raid && <RaidCard d={rd} />}
        <div className="fm-card"><Head t="할 일" />{rows.map(r => <button key={r.id} type="button" className={`fm-todo ${r.group}`} onClick={() => go(r.page)}><i>{r.icon}</i><span className="grow"><b>{r.name}</b><small>{r.text}</small></span>›</button>)}{!rows.length && <p>지금 챙길 일이 없어요.</p>}</div>
        <div className="fm-card"><Head t={`일꾼 ${ownCrew(f).length} / ${crewMax(f, sk)}`}><button className="btn small" onClick={() => go('crew')}>일꾼</button></Head>{f.crew.map(w => { const m = box.get(w.u); return m ? <div key={w.u} className="fm-hand"><MonPic sp={m.species} size={28} /><span>{monName(m)}</span><small className="muted grow">{doing(f, w, now)}</small></div> : null; })}</div>
        <div className="fm-card"><Head t="일주일 예보" sub={`지금은 ${SEASON_KO[seasonAt()]}이에요.`} /><div className="fm-week">{Array.from({ length: 7 }, (_, i) => { const w = weatherOfDay(day + i), e = eventOf(day + i), r = lv >= RAID_LEVEL && raidOn(day + i), d = new Date(now + i * 86_400_000); return <span key={i} className={i ? '' : 'now'} title={e ? EV[e][1] : undefined}><small>{i ? `${d.getMonth() + 1}/${d.getDate()}` : '오늘'}</small><b>{w ? WX[w] : '☀️ 맑음'}</b>{e && <em>{EV[e][0]}</em>}{r && <em>👣 서리꾼</em>}</span>; })}</div></div>
      </div>
    </div>
  );
}
