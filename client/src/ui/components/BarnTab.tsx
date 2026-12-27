// 축사 tab of the 마이 하우스 window (game/barn.ts): build / enlarge it, who lives there and what each left, the fodder made of
// wheat, and the box Pokemon that could move in.
import { useState } from 'react';
import { useApp, toast } from '../store';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { Sprite } from './Sprite';
import { QtyInput } from './QtyInput';
import { GOOD_NAME, farmLevel, goodIcon, haveGood, homeOf, tick, type AnimalGood } from '../../game/home';
import { BARNS, FODDER_PER_WHEAT, barnLevel, barnMons, barnReady, barnSlots, brushBarn, buyBarn, gatherBarn, makeFodder, produceOf, setBarn, starOddsOf } from '../../game/barn';
import { petName } from '../../game/farmPets';
import { eul, iga } from '../../game/battle/josa';
import { tpText, today } from '../../game/tp';
import type { Meta } from '../../game/types';
import { askYes } from '../ask';

const Good = ({ g, size = 20 }: { g: AnimalGood; size?: number }) => <img src={goodIcon(g)} alt="" width={size} height={size} style={{ imageRendering: 'pixelated', verticalAlign: 'middle' }} />;
const qText = (q: readonly [number, number, number]) => [q[0] ? `${q[0]}개` : '', q[1] ? `★은별 ${q[1]}개` : '', q[2] ? `★금별 ${q[2]}개` : ''].filter(Boolean).join(' · ');
/** Gather everything (or one's), with the words for it; false when there was nothing. */
export function gatherNow(uid?: string): boolean {
  let got: ReturnType<typeof gatherBarn> = [];
  updateSlot(s => { tick(s.meta); got = gatherBarn(s.meta, uid); });
  if (!got.length) { sfx('error'); toast('아직 거둘 것이 없어요. 하루에 하나씩 내놓아요.'); return false; }
  sfx('confirm');
  toast(`${got.map(([g, ...q]) => `${GOOD_NAME[g]} ${qText(q)}`).join(', ')}를 거둬 창고에 넣었어요.`);
  return true;
}
export function brushNow(uid?: string): number {
  let n = 0;
  updateSlot(s => { n = brushBarn(s.meta, uid); });
  if (n) { sfx('confirm'); toast(uid ? '기분 좋은 얼굴이다. (친밀도가 올랐다)' : `${n}마리를 쓰다듬어 주었어요. (친밀도가 올랐다)`); } else { sfx('select'); toast('오늘은 이미 쓰다듬어 주었어요.'); }
  return n;
}

export function BarnTab({ onPlace }: { onPlace?: (id: 'barn') => void }) {
  const meta = useApp(s => s.slots[s.slot!]!.meta);
  const m0 = structuredClone({ home: meta.home, storage: meta.storage }) as Meta;
  const h = homeOf(m0), lv = barnLevel(h), next = BARNS[lv + 1], here = barnMons(m0), slots = barnSlots(h), wheat = haveGood(h, 'wheat'), ready = barnReady(h);
  const [n, setN] = useState(1);
  const can = (meta.storage?.mons ?? []).filter(m => !m.trialDay && produceOf(m) && !here.some(x => x.uid === m.uid));
  const move = (uids: string[]) => {
    let why = '';
    updateSlot(s => { why = setBarn(s.meta, uids); });
    if (why) { sfx('error'); toast(why); } else sfx('select');
  };
  const build = next && (
    <div className="row" style={{ gap: 8, alignItems: 'center' }}>
      <div className="col grow" style={{ gap: 0 }}>
        <b>{lv ? `${next.name}로 늘리기` : '축사 짓기'}</b>
        <span className="muted" style={{ fontSize: 12 }}>생산물을 내는 포켓몬을 {next.slots}마리까지 들일 수 있어요. 농장에 풀어 둔 6마리와는 따로 세요.</span>
      </div>
      {farmLevel(h.xp) < next.level ? <span className="muted" style={{ fontSize: 12 }}>농사 레벨 {next.level}</span>
        : <button className="btn small primary" disabled={(meta.tp ?? 0) < next.price} onClick={async () => {
          if (!(await askYes(`${tpText(next.price)}를 내고 ${lv ? '축사를 늘릴' : '축사를 지을'}까요?`))) return;
          let ok = false;
          updateSlot(s => { ok = buyBarn(s.meta).ok; });
          if (!ok) { sfx('error'); return; }
          sfx('buy'); toast(lv ? '축사를 늘렸어요!' : '축사를 지었어요! 세울 자리를 골라 주세요.');
          if (!lv) onPlace?.('barn');
        }}>{tpText(next.price)}</button>}
    </div>
  );
  if (!lv) return (
    <div className="col" style={{ gap: 8 }}>
      {build}
      <span className="muted" style={{ fontSize: 12 }}>밀탱크(우유) · 핑복, 럭키, 해피너스(럭키알) · 메리프, 우르, 배우르, 소미안, 엘풍(양털) · 세꿀버리, 비퀸, 꿀모으기 특성(꿀)이 살 수 있어요. 날마다 생산물을 하나씩 내놓고, 밀로 만든 사료를 먹으면 은별 · 금별이 나와요.</span>
    </div>
  );
  return (
    <div className="col" style={{ gap: 10 }}>
      <div className="row wrap" style={{ gap: 8, alignItems: 'center' }}>
        <b>{BARNS[lv]!.name} <span className="muted">({here.length}/{slots})</span></b>
        <button className="btn small primary" disabled={!ready} onClick={() => gatherNow()}>모두 거두기{ready ? ` (${ready})` : ''}</button>
        <button className="btn small" disabled={!here.length} onClick={() => brushNow()}>모두 쓰다듬기</button>
      </div>
      {!here.length && <span className="muted">아직 아무도 살지 않아요. 아래에서 들일 포켓몬을 고르세요.</span>}
      <div className="farm-life">
        {here.map(m => {
          const o = h.barnOut?.[m.uid], [sv, gd] = starOddsOf(m), g = produceOf(m)!;
          return (
            <div key={m.uid} className="farm-life-card">
              <Sprite species={m.species} size={48} shiny={m.shiny} />
              <div className="col grow" style={{ gap: 2, minWidth: 0 }}>
                <b>{petName(m)}</b>
                <span><Good g={g} /> {o ? qText(o.q) : <span className="muted">내일 {eul(GOOD_NAME[g])} 내놓아요</span>}</span>
                <span className="muted">친밀도 {m.friendship ?? 70} · 사료를 먹으면 은별 {Math.round(sv * 100)}% · 금별 {Math.round(gd * 100)}%</span>
                <div className="row wrap" style={{ gap: 6 }}>
                  {o && <button className="btn small" onClick={() => gatherNow(m.uid)}>거두기</button>}
                  <button className="btn small" disabled={h.petDay[m.uid] === today()} onClick={() => brushNow(m.uid)}>쓰다듬기</button>
                  <button className="btn small ghost" onClick={() => move(here.filter(x => x.uid !== m.uid).map(x => x.uid))}>내보내기</button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <div className="card col" style={{ padding: 8, gap: 6, fontSize: 13 }}>
        <span><b>사료통</b> {h.fodder ?? 0}끼 남음{here.length > 0 && (h.fodder ?? 0) > 0 ? ` (약 ${Math.floor((h.fodder ?? 0) / here.length)}일)` : ''} <span className="muted" style={{ fontSize: 12 }}>한 마리가 하루에 한 끼를 먹어요. 사료가 없어도 생산물은 나오지만 별이 붙지 않아요.</span></span>
        {wheat > 0 ? (
          <div className="row wrap" style={{ gap: 8, alignItems: 'center' }}>
            <span>밀</span><QtyInput value={Math.min(n, wheat)} set={setN} max={wheat} unit="개" />
            <button className="btn small primary" onClick={() => {
              const k = Math.min(n, wheat);
              let why = '';
              updateSlot(s => { why = makeFodder(s.meta, k); });
              if (why) { sfx('error'); toast(why); } else { sfx('confirm'); toast(`밀 ${k}개로 사료 ${k * FODDER_PER_WHEAT}끼를 만들었어요.`); }
            }}>사료 만들기 ({Math.min(n, wheat) * FODDER_PER_WHEAT}끼)</button>
          </div>
        ) : <span className="muted">농장에서 기른 밀 하나로 사료 {FODDER_PER_WHEAT}끼를 만들 수 있어요. 지금은 밀이 없어요.</span>}
      </div>
      <b style={{ fontSize: 13 }}>들일 수 있는 포켓몬</b>
      {!can.length && <span className="muted" style={{ fontSize: 12 }}>박스에 생산물을 내는 포켓몬이 더 없어요. 야외에서 잡거나 스카우트로 데려올 수 있어요. (스마트로토무의 「포켓몬 찾기」로 사는 곳을 찾아보세요)</span>}
      <div className="home-pets">
        {can.map(m => (
          <button key={m.uid} type="button" className="home-pet" title={`${petName(m)}: ${GOOD_NAME[produceOf(m)!]}`} onClick={() => {
            if (here.length >= slots) { sfx('error'); toast(`축사에는 ${slots}마리까지 들어가요.`); return; }
            move([...here.map(x => x.uid), m.uid]);
          }}>
            <Sprite species={m.species} size={40} shiny={m.shiny} />
            <span>{petName(m)}</span>
            <span><Good g={produceOf(m)!} size={16} />{h.pets.includes(m.uid) ? ' 농장' : ''}</span>
          </button>
        ))}
      </div>
      {can.some(m => h.pets.includes(m.uid)) && <span className="muted" style={{ fontSize: 12 }}>「농장」이 붙은 포켓몬을 들이면 농장에서 축사로 옮겨 가요.</span>}
      {build}
    </div>
  );
}
export const barnLine = (name: string) => `${iga(name)} 축사 앞에서 풀을 뜯고 있다.`;
