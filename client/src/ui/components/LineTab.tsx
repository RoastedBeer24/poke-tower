// 자동 설비 tab of the 마이 하우스 window (game/autoFarm.ts): the units fitted, the coal, and what each does.
import { useState } from 'react';
import { useApp, toast } from '../store';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { QtyInput } from './QtyInput';
import { AGEABLE, CASKS, CROPS, CROP_IDS, GOOD_NAME, PRODUCT_IDS, RECIPES, goodIcon, homeOf, productShown, type CropId, type GoodId, type ProductId } from '../../game/home';
import { COAL_HOURS, PICKS, UNITS, UNIT_IDS, addCoal, lineOf, lineRuns, setLine, unitN, type LineSave } from '../../game/autoFarm';
import { mushLevel } from '../../game/mushroom';
import type { Meta } from '../../game/types';

const BASE = import.meta.env.BASE_URL;
const px = { imageRendering: 'pixelated', verticalAlign: 'middle', flex: 'none' } as const;
const Pic = ({ g, size = 18 }: { g: GoodId; size?: number }) => <img src={goodIcon(g)} alt="" width={size} height={size} style={px} />;

export function LineTab({ openForge }: { openForge?: () => void }) {
  const meta = useApp(s => s.slots[s.slot!]!.meta);
  const h = homeOf(structuredClone({ home: meta.home }) as Meta), l = lineOf(h), coal = meta.works?.forge?.ore?.coal ?? 0, fuel = l.fuel ?? 0;
  const [n, setN] = useState(5), [pick, setPick] = useState('');
  const set = (f: (x: LineSave) => void) => { updateSlot(s => setLine(s.meta, f)); sfx('select'); };
  const any = UNIT_IDS.some(u => unitN(h, u) > 0);
  const has = (u: (typeof UNIT_IDS)[number]) => unitN(h, u) > 0;
  const crops = [...new Set([...Object.values(h.field).map(p => p.c).filter((c): c is CropId => !!c), ...(l.skip ?? [])])].sort((a, b) => CROP_IDS.indexOf(a) - CROP_IDS.indexOf(b));
  const cook = l.cook ?? [], options = PRODUCT_IDS.filter(p => productShown(p) && (!RECIPES[p].mill || h.mill)).flatMap(p => RECIPES[p].from.map(g => ({ p, g, k: `${p}:${g}` }))).filter(o => !cook.some(c => c.p === o.p && c.g === o.g));
  const chain: [string, string, boolean][] = [['harvester', '수확', has('harvester')], ['feeder', '가공', has('feeder')], ['casker', '숙성', has('casker')], ['chest', '창고', true]];
  return (
    <div className="col" style={{ gap: 10, fontSize: 13 }}>
      <div className="line-chain" aria-label="설비가 이어진 순서">
        {chain.map(([u, name, on], i) => <span key={u} className="row" style={{ gap: 8, alignItems: 'center' }}>{i > 0 && <span aria-hidden>➜</span>}<span className={'line-node' + (on ? ' on' : '')}><img src={`${BASE}home/items/${u === 'chest' ? 'store' : `unit_${u}`}.png`} alt="" width={28} height={28} style={px} />{name}<small>{u === 'chest' ? '' : on ? '자동' : '손으로'}</small></span></span>)}
      </div>
      <div className="card col" style={{ padding: 10, gap: 8 }}>
        <div className="row wrap" style={{ gap: 8, alignItems: 'center' }}>
          <b>석탄 {fuel}시간분</b>
          <span className="muted" style={{ fontSize: 12 }}>석탄 하나로 {COAL_HOURS}시간 일해요. 할 일이 없는 시간에는 줄지 않아요. 게임을 꺼 둬도 움직여요.</span>
        </div>
        <div className="row wrap" style={{ gap: 8, alignItems: 'center' }}>
          {coal > 0 ? <><QtyInput value={Math.min(n, coal)} set={setN} max={coal} unit="개" /><button className="btn small primary" disabled={!any} onClick={() => {
            const k = Math.min(n, coal); let ok = false;
            updateSlot(s => { ok = addCoal(s.meta, k); });
            if (ok) { sfx('confirm'); toast(`석탄 ${k}개를 넣었어요. (${k * COAL_HOURS}시간분)`); } else sfx('error');
          }}>석탄 넣기</button><span className="muted" style={{ fontSize: 12 }}>가진 석탄 {coal}개</span></> : <span className="muted">가진 석탄이 없어요. 지하 발굴장에서 캐거나 광석 노점에서 사요.</span>}
          {any && <label className="row" style={{ gap: 6, marginLeft: 'auto' }}><input type="checkbox" checked={!l.off} onChange={e => set(x => { if (e.target.checked) delete x.off; else x.off = 1; })} /><b>{l.off ? '멈춤' : lineRuns(h) ? '돌아가는 중' : fuel ? '켜짐' : '석탄 없음'}</b></label>}
        </div>
      </div>
      <div className="farm-life">
        {UNIT_IDS.map(u => { const k = unitN(h, u); return (
          <div key={u} className="farm-life-card" style={{ opacity: k ? 1 : 0.65 }}>
            <img src={`${BASE}home/items/unit_${u}.png`} alt="" width={32} height={32} style={px} />
            <div className="col grow" style={{ gap: 2 }}><b>{UNITS[u].name} <span className="muted">{k}/{UNITS[u].max}</span></b><span className="muted">{UNITS[u].what}</span></div>
          </div>
        ); })}
      </div>
      <div className="row wrap" style={{ gap: 8, alignItems: 'center' }}><span className="muted" style={{ fontSize: 12 }}>설비는 사설 대장간의 「대장일」에서 두드려 만들고, 만들면 바로 농장에 달려요.</span>{openForge && <button className="btn small" onClick={openForge}>사설 대장간으로</button>}</div>
      {has('harvester') && <section className="card col" style={{ padding: 10, gap: 8 }}>
        <b>자동 수확기 <span className="muted" style={{ fontWeight: 400 }}>한 시간에 {unitN(h, 'harvester') * PICKS}칸, 비싼 작물부터</span></b>
        <label className="row" style={{ gap: 8 }}><input type="checkbox" checked={!!l.replant} onChange={e => set(x => { if (e.target.checked) x.replant = 1; else delete x.replant; })} /><span>거둔 자리에 창고의 같은 씨앗 다시 심기</span></label>
        <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}><span className="muted">직접 거둘 작물</span>
          {!crops.length && <span className="muted">밭에 심은 작물이 없어요.</span>}
          {crops.map(c => { const on = !!l.skip?.includes(c); return <button key={c} type="button" className={'btn small' + (on ? ' primary' : '')} aria-pressed={on} onClick={() => set(x => { x.skip = on ? (x.skip ?? []).filter(y => y !== c) : [...(x.skip ?? []), c]; })}><Pic g={c} size={16} /> {CROPS[c].name}</button>; })}
        </div>
      </section>}
      {has('feeder') && <section className="card col" style={{ padding: 10, gap: 8 }}>
        <b>가공 연결관 <span className="muted" style={{ fontWeight: 400 }}>위에 있는 것부터 만들어요</span></b>
        {!cook.length && <span className="muted">만들 것을 골라 주세요.</span>}
        {cook.map((c, i) => <div key={c.p + c.g} className="row" style={{ gap: 8, alignItems: 'center' }}><span>{i + 1}.</span><Pic g={c.g} /><span className="grow">{GOOD_NAME[c.g]} {RECIPES[c.p].n}개 ➜ <Pic g={c.p} /> {GOOD_NAME[c.p]}</span>
          <button className="btn small" disabled={!i} aria-label="위로" onClick={() => set(x => { const a = [...(x.cook ?? [])]; [a[i - 1], a[i]] = [a[i]!, a[i - 1]!]; x.cook = a; })}>▲</button>
          <button className="btn small ghost" onClick={() => set(x => { x.cook = (x.cook ?? []).filter((_, k) => k !== i); })}>빼기</button></div>)}
        <div className="row wrap" style={{ gap: 8 }}>
          <select value={pick} onChange={e => setPick(e.target.value)} aria-label="가공할 것" style={{ width: 'auto', maxWidth: 320 }}><option value="">만들 것 고르기</option>{options.map(o => <option key={o.k} value={o.k}>{GOOD_NAME[o.p]} ({GOOD_NAME[o.g]} {RECIPES[o.p].n}개)</option>)}</select>
          <button className="btn small primary" disabled={!options.some(o => o.k === pick)} onClick={() => { const [p, g] = pick.split(':') as [ProductId, GoodId]; set(x => { x.cook = [...(x.cook ?? []), { p, g }]; }); setPick(''); }}>더하기</button>
        </div>
      </section>}
      {has('casker') && <section className="card col" style={{ padding: 10, gap: 8 }}>
        <b>숙성 연결관 <span className="muted" style={{ fontWeight: 400 }}>숙성통 {h.casks ?? 0}개 · 한 통에 {CASKS.hold}개</span></b>
        {!h.casks && <span className="muted">숙성통이 없어요. 「집」 탭에서 살 수 있어요.</span>}
        <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}><span className="muted">채울 것</span>
          {(Object.keys(AGEABLE) as GoodId[]).map(g => { const at = (l.age ?? []).indexOf(g), on = at >= 0; return <button key={g} type="button" className={'btn small' + (on ? ' primary' : '')} aria-pressed={on} onClick={() => set(x => { x.age = on ? (x.age ?? []).filter(y => y !== g) : [...(x.age ?? []), g]; })}><Pic g={g} size={16} /> {on ? `${at + 1}. ` : ''}{GOOD_NAME[g]}</button>; })}
        </div>
        <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}><span className="muted">꺼낼 때</span>
          {([[1, '은별이 되면'], [2, '금별이 되면']] as const).map(([k, t]) => <button key={k} type="button" className={'btn small' + ((l.star ?? 2) === k ? ' primary' : '')} aria-pressed={(l.star ?? 2) === k} onClick={() => set(x => { x.star = k; })}>{t}</button>)}
        </div>
      </section>}
      {(has('feeder') || has('casker')) && <div className="row wrap" style={{ gap: 8, alignItems: 'center' }}><span>창고에 늘 남겨 둘 개수</span><QtyInput value={l.keep ?? 0} set={v => { if (v !== (l.keep ?? 0)) updateSlot(s => setLine(s.meta, x => { x.keep = v; })); }} min={0} max={500} unit="개" maxButton={false} /><span className="muted" style={{ fontSize: 12 }}>종류마다 이만큼은 쓰지 않아요. 별이 붙은 것도 쓰지 않아요.</span></div>}
      {has('mister') && <section className="card col" style={{ padding: 10, gap: 8 }}>
        <b>자동 분무기</b>
        {!mushLevel(h) ? <span className="muted">버섯 재배장을 지어야 쓸 수 있어요.</span> : <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}><span className="muted">맞출 습도</span>
          {([[0, '끄기'], [50, '50% (작은버섯)'], [70, '70% (큰버섯)'], [86, '86% (향기버섯)']] as const).map(([v, t]) => <button key={v} type="button" className={'btn small' + ((l.hum ?? 0) === v ? ' primary' : '')} aria-pressed={(l.hum ?? 0) === v} onClick={() => set(x => { if (v) x.hum = v; else delete x.hum; })}>{t}</button>)}
        </div>}
      </section>}
    </div>
  );
}
