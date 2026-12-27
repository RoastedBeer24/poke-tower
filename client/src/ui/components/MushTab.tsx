// 버섯 재배장 tab of the 마이 하우스 window (game/mushroom.ts): the room's humidity, its logs, the spores and who looks after them.
import { useEffect, useState } from 'react';
import { useApp, toast } from '../store';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { Sprite } from './Sprite';
import { CROPS, GOOD_NAME, farmLevel, goodIcon, homeOf, tick, timeText, weatherAt, type GoodId } from '../../game/home';
import {
  DRY_HOUR, FLUSHES, KEEPERS, MIST, MUSHROOM_HOUSES, NEAR, SHROOMS, SHROOM_IDS, SPORE_CHANCE, WET_HOUR, buyMush, dropLog, growthAt, humidity, keeperOf, keepersOf, logReady, logsIn, mist, mushLevel, mushReady,
  needMs, noteMush, pickLog, plantLog, seedsOf, setKeepers, shroomOdds, sporeLog, type Picked, type SporeId,
} from '../../game/mushroom';
import { petName } from '../../game/farmPets';
import { eul, iga } from '../../game/battle/josa';
import { tpText } from '../../game/tp';
import type { Meta } from '../../game/types';
import { askYes } from '../ask';

const Pic = ({ g, size = 24 }: { g: GoodId; size?: number }) => <img src={goodIcon(g)} alt="" width={size} height={size} style={{ imageRendering: 'pixelated', verticalAlign: 'middle', flex: 'none' }} />;
const pct = (x: number) => `${Math.round(x * 100)}%`;
/** Pick log i (or every ready one) into the shed, with the words for it. */
export function pickNow(i?: number): boolean {
  const got: Picked[] = [];
  updateSlot(s => {
    const now = Date.now();
    tick(s.meta, now);
    const n = logsIn(homeOf(s.meta)).length;
    for (let k = 0; k < n; k++) if (i === undefined || k === i) { const p = pickLog(s.meta, k); if (p) got.push(p); }
    if (got.length) noteMush(homeOf(s.meta), got.reduce((a, p) => a + p.n, 0), now);
  });
  if (!got.length) { sfx('error'); toast('아직 딸 버섯이 없어요.'); return false; }
  sfx('confirm');
  const sum = new Map<string, number>();
  for (const p of got) { const k = `${p.star === 2 ? '★금별 ' : p.star ? '★은별 ' : ''}${GOOD_NAME[p.g]}`; sum.set(k, (sum.get(k) ?? 0) + p.n); }
  toast(`${eul([...sum].map(([k, n]) => `${k} ${n}개`).join(', '))} 따서 창고에 넣었어요.`);
  const sp = got.filter(p => p.spore);
  if (sp.length) toast(`버섯지기가 ${sp.map(p => eul(GOOD_NAME[p.spore!])).join(', ')} 남겼어요!`);
  const over = got.filter(p => p.over).length;
  if (over) toast(`원목 ${over}개가 수명을 다했어요. 새 씨앗을 심어 주세요.`);
  if (got.some(p => p.lvUp)) toast('농사 레벨이 올랐어요!');
  return true;
}

export function MushTab({ onPlace }: { onPlace?: (id: 'mush') => void }) {
  const meta = useApp(s => s.slots[s.slot!]!.meta);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 20_000); return () => clearInterval(t); }, []);
  const m0 = structuredClone({ home: meta.home, storage: meta.storage, skills: meta.skills }) as Meta;
  tick(m0, now);
  const h = homeOf(m0), lv = mushLevel(h), next = MUSHROOM_HOUSES[lv + 1], logs = logsIn(h), w = humidity(h), ready = mushReady(h), keep = keepersOf(m0), wet = weatherAt(now) !== null;
  const spores = (['shroomspore', 'foongspore'] as SporeId[]).filter(s => (h.goods[s] ?? 0) > 0);
  const act = (f: (m: Meta) => string, done?: string) => {
    let why = '';
    updateSlot(s => { why = f(s.meta); });
    setNow(Date.now());
    if (why) { sfx('error'); toast(why); } else { sfx('confirm'); if (done) toast(done); }
  };
  const build = next && (
    <div className="row" style={{ gap: 8, alignItems: 'center' }}>
      <div className="col grow" style={{ gap: 0 }}>
        <b>{lv ? `${next.name}으로 늘리기` : '버섯 재배장 짓기'}</b>
        <span className="muted" style={{ fontSize: 12 }}>햇빛이 들지 않는 건물이에요. 원목 {next.logs}개에 버섯을 길러요.</span>
      </div>
      {farmLevel(h.xp) < next.level ? <span className="muted" style={{ fontSize: 12 }}>농사 레벨 {next.level}</span>
        : <button className="btn small primary" disabled={(meta.tp ?? 0) < next.price} onClick={async () => {
          if (!(await askYes(`${tpText(next.price)}를 내고 버섯 재배장을 ${lv ? '늘릴' : '지을'}까요?`))) return;
          let ok = false;
          updateSlot(s => { ok = buyMush(s.meta).ok; });
          if (!ok) { sfx('error'); return; }
          sfx('buy'); toast(lv ? '버섯 재배장을 늘렸어요!' : '버섯 재배장을 지었어요! 세울 자리를 골라 주세요.');
          if (!lv) onPlace?.('mush');
        }}>{tpText(next.price)}</button>}
    </div>
  );
  if (!lv) return (
    <div className="col" style={{ gap: 8 }}>
      {build}
      <span className="muted" style={{ fontSize: 12 }}>물도 계절도 필요 없는 대신 습도를 맞춰야 해요. 버섯마다 좋아하는 습도가 다르고, 원목 하나에 씨앗을 심으면 {FLUSHES}번까지 따요. 파라스 · 버섯꼬 · 깜놀버슬 같은 포켓몬을 버섯지기로 두면 별이 잘 붙고 포자도 얻어요.</span>
    </div>
  );
  const can = (meta.storage?.mons ?? []).filter(m => !m.trialDay && keeperOf(m) && !keep.some(x => x.uid === m.uid));
  const [sv, gd] = shroomOdds(h, keep.length);
  return (
    <div className="col" style={{ gap: 10 }}>
      <div className="row wrap" style={{ gap: 8, alignItems: 'center' }}>
        <b>{MUSHROOM_HOUSES[lv]!.name}</b>
        <button className="btn small primary" disabled={!ready} onClick={() => { pickNow(); setNow(Date.now()); }}>모두 따기{ready ? ` (${ready})` : ''}</button>
      </div>
      <div className="card col" style={{ padding: 10, gap: 8, fontSize: 13 }}>
        <div className="row wrap" style={{ gap: 8, alignItems: 'center' }}>
          <b>습도 {Math.round(w)}%</b>
          <button className="btn small" disabled={w >= 100} onClick={() => { updateSlot(s => { mist(s.meta, true); }); sfx('select'); setNow(Date.now()); }}>분무 +{MIST}</button>
          <button className="btn small" disabled={w <= 0} onClick={() => { updateSlot(s => { mist(s.meta, false); }); sfx('select'); setNow(Date.now()); }}>환기 -{MIST}</button>
          <span className="muted" style={{ fontSize: 12 }}>한 시간에 약 {wet ? WET_HOUR : DRY_HOUR}%씩 말라요{wet ? ' (오늘은 비나 눈이 와서 천천히)' : ''}.</span>
        </div>
        <div className="hum-chart" role="img" aria-label={`지금 습도 ${Math.round(w)}%`}>
          {SHROOM_IDS.map(c => { const [a, b] = SHROOMS[c].band, g = growthAt(c, w); return (
            <div key={c} className="hum-row">
              <span className="hum-name"><Pic g={c} size={18} /> {CROPS[c].name}</span>
              <span className="hum-bar"><i className="near" style={{ left: `${Math.max(0, a - NEAR)}%`, right: `${Math.max(0, 100 - b - NEAR)}%` }} /><i className="band" style={{ left: `${a}%`, right: `${100 - b}%` }} /><i className="now" style={{ left: `${w}%` }} /></span>
              <span className="hum-say" style={{ color: g === 1 ? 'var(--good, #2e9e5b)' : g ? 'var(--warn, #b7791f)' : 'var(--bad, #c0392b)' }}>{g === 1 ? '잘 자라요' : g ? '느리게 자라요' : w < a ? '너무 건조해요' : '너무 습해요'}</span>
            </div>
          ); })}
        </div>
      </div>
      <div className="farm-life">
        {logs.map((l, i) => l ? (
          <div key={i} className="farm-life-card">
            <Pic g={l.c} size={36} />
            <div className="col grow" style={{ gap: 4, minWidth: 0 }}>
              <b>{CROPS[l.c].name} <span className="muted" style={{ fontWeight: 400 }}>{l.n + 1}번째 / {FLUSHES}번</span>{l.sp ? ' ✨' : ''}</b>
              <span className="hum-bar" style={{ height: 8 }}><i className="band" style={{ left: 0, right: `${100 - Math.min(100, l.g / needMs(l.c) * 100)}%` }} /></span>
              <span className={logReady(l) ? '' : 'muted'}>{logReady(l) ? '다 자랐어요!' : growthAt(l.c, w) ? `약 ${timeText((needMs(l.c) - l.g) / growthAt(l.c, w))} 뒤` : '습도가 맞지 않아 멈췄어요'}</span>
              <div className="row wrap" style={{ gap: 6 }}>
                {logReady(l) && <button className="btn small primary" onClick={() => { pickNow(i); setNow(Date.now()); }}>따기</button>}
                {!l.sp && spores.map(s => <button key={s} className="btn small" title="다음에 따는 버섯이 금별이 되고 하나 더 나와요" onClick={() => act(m => sporeLog(m, i, s), '포자를 뿌렸어요. 다음 버섯은 금별이 돼요!')}><Pic g={s} size={16} /> 뿌리기</button>)}
                <button className="btn small ghost" onClick={async () => { if ((await askYes('이 원목의 버섯을 걷어 낼까요? 씨앗은 돌아오지 않아요.'))) act(m => { dropLog(m, i); return ''; }); }}>걷어 내기</button>
              </div>
            </div>
          </div>
        ) : (
          <div key={i} className="farm-life-card">
            <div className="col grow" style={{ gap: 4 }}>
              <span className="muted">빈 원목</span>
              <div className="row wrap" style={{ gap: 6 }}>
                {SHROOM_IDS.map(c => { const k = seedsOf(h, c), low = farmLevel(h.xp) < CROPS[c].level; return (
                  <button key={c} className="btn small" disabled={!k || low} title={low ? `농사 레벨 ${CROPS[c].level}부터` : `${SHROOMS[c].hours}시간마다 ${SHROOMS[c].n}개`} onClick={() => act(m => plantLog(m, i, c), `${iga(CROPS[c].name)} 자라기 시작했어요.`)}><Pic g={c} size={16} /> {CROPS[c].name} ({k})</button>
                ); })}
              </div>
            </div>
          </div>
        ))}
      </div>
      <span className="muted" style={{ fontSize: 12 }}>괄호 안은 가진 씨앗이에요. 버섯 씨앗은 원예 노점이나 「씨앗」 탭에서 사요. 버섯을 딸 때 은별 {pct(sv)} · 금별 {pct(gd)}.{spores.length ? ` 포자: ${spores.map(s => `${GOOD_NAME[s]} ${h.goods[s]}개`).join(', ')}` : ''}</span>
      <b style={{ fontSize: 13 }}>버섯지기 ({keep.length}/{KEEPERS})</b>
      <span className="muted" style={{ fontSize: 12 }}>한 마리마다 은별 +10%, 금별 +5%. 버섯을 딸 때마다 {pct(SPORE_CHANCE)} 확률로 포자를 남겨요. 포자는 팔거나, 원목에 뿌려 다음 버섯을 금별로 만들 수 있어요.</span>
      <div className="home-pets">
        {keep.map(m => <button key={m.uid} type="button" className="home-pet on" title="눌러서 내보내기" onClick={() => act(x => setKeepers(x, keep.filter(k => k.uid !== m.uid).map(k => k.uid)))}><Sprite species={m.species} size={40} shiny={m.shiny} /><span>{petName(m)}</span><span>돌보는 중</span></button>)}
        {can.map(m => <button key={m.uid} type="button" className="home-pet" onClick={() => act(x => setKeepers(x, [...keep.map(k => k.uid), m.uid]))}><Sprite species={m.species} size={40} shiny={m.shiny} /><span>{petName(m)}</span><span>{h.pets.includes(m.uid) ? '농장' : ''}</span></button>)}
      </div>
      {!keep.length && !can.length && <span className="muted" style={{ fontSize: 12 }}>파라스 · 버섯꼬 · 깜놀버슬 · 자마슈 · 들눈해 계열과 브루트본넷이 할 수 있어요. 박스에 아직 없어요.</span>}
      {build}
    </div>
  );
}
