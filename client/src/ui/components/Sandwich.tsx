// 요리 (game/sandwich.ts): sandwiches, curries and picnic dishes. Pick a recipe, the farm's goods / fishing's 훈제토막 /
// the stall's 라이스 and 카레파우더 go in, one meal power is on for a while outdoors (one at a time).
import { useState } from 'react';
import { Modal, TypeBadge } from './bits';
import { Kbd } from './Kbd';
import { useMeta } from './games/frame';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { toast } from '../store';
import { useTab } from '../remember';
import { koType } from '../../game/dex';
import { iga, eul } from '../../game/battle/josa';
import { homeOf, haveGood, goodIcon, GOOD_NAME, type GoodId } from '../../game/home';
import { SANDWICHES, POWER, MEAL_MIN, MEAL_TYPES, DISH_KIND, dishKind, canMake, makeSandwich, breadBonus, mealNow, mealLeftText, type DishKind, type SandwichDef } from '../../game/sandwich';

const KINDS: DishKind[] = ['sandwich', 'curry', 'picnic'];
const KIND_ICON: Record<DishKind, string> = { sandwich: '🥪', curry: '🍛', picnic: '🧺' };

export function SandwichWindow({ onClose }: { onClose: () => void }) {
  const meta = useMeta();
  const on = mealNow(meta);
  const h = homeOf(structuredClone(meta));
  const [tab, setTab] = useTab<DishKind>('cook', 'sandwich', v => (KINDS as string[]).includes(v));
  const [picking, setPicking] = useState<SandwichDef | null>(null);   // 열매 카레: which type
  const make = (d: SandwichDef, type?: string) => {
    if (on && !confirm(`지금의 ${POWER[on.p].name}(${mealLeftText(on)})는 사라집니다. ${eul(d.name)} 만들까요?`)) return;
    let ok = false;
    let bread = 0;
    updateSlot(s => { bread = dishKind(d) === 'sandwich' ? breadBonus(s.meta) : 0; ok = makeSandwich(s.meta, d.id, Date.now(), type); });
    if (ok) { sfx('confirm'); toast(`냠냠! ${iga(type ? `${koType(type)} ${POWER[d.power].name}` : POWER[d.power].name)} ${(d.min ?? MEAL_MIN) + bread}분 동안 이어진다.${bread ? ` (집에서 구운 빵 +${bread}분)` : ''}`); }
    else sfx('error');
    setPicking(null);
  };
  const list = SANDWICHES.filter(d => dishKind(d) === tab);
  return (
    <Modal title="🍳 요리" className="wide" help="sandwich" onClose={onClose}>
      <div className="col" style={{ gap: 10 }}>
        <div className="box" style={{ fontSize: 13 }}>
          {on ? <>지금: <b>{POWER[on.p].icon} {on.t ? `${koType(on.t)} ` : ''}{POWER[on.p].name}</b> · {mealLeftText(on)}<br /><span className="muted">{POWER[on.p].desc}</span></>
            : <>재료로 요리를 만들어 먹으면 한동안 야외에서 식사 파워가 생겨요. 한 번에 하나만 이어져요. 라이스와 카레파우더는 원예 노점에서, 훈제토막은 낚시로 얻어요.</>}
        </div>
        <div className="row" style={{ gap: 6 }}>
          {KINDS.map(k => <button key={k} className={`btn${tab === k ? ' primary' : ''}`} onClick={() => setTab(k)}>{KIND_ICON[k]} {DISH_KIND[k]}</button>)}
        </div>
        <div className="pc-grid2" data-numkeys>
          {list.map((d, i) => {
            const ok = canMake(meta, d), pw = POWER[d.power];
            return (
              <div key={d.id} className="box col" style={{ gap: 6 }}>
                <div className="spread"><b>{d.name}</b><span className="chip">{pw.icon} {pw.name} · {d.min ?? MEAL_MIN}분</span></div>
                <span className="muted" style={{ fontSize: 12 }}>{pw.desc}</span>
                <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                  {Object.entries(d.needs).map(([g, n]) => {
                    const have = haveGood(h, g as GoodId);
                    return (
                      <span key={g} className="row" style={{ gap: 3, fontSize: 12, color: have >= (n ?? 0) ? undefined : '#e8574a' }}>
                        <img src={goodIcon(g as GoodId)} alt="" width={22} height={22} style={{ imageRendering: 'pixelated' }} />
                        {GOOD_NAME[g as GoodId]} {have}/{n}
                      </span>
                    );
                  })}
                </div>
                <button className="btn primary" data-num disabled={!ok} onClick={() => (d.power === 'type' ? setPicking(d) : make(d))}><Kbd k={String(i + 1)} />만들어 먹기</button>
              </div>
            );
          })}
        </div>
      </div>
      {picking && (
        <Modal title="어떤 타입으로 할까요?" onClose={() => setPicking(null)}>
          <div className="col" style={{ gap: 8 }}>
            <span className="muted" style={{ fontSize: 13 }}>고른 타입의 야생 포켓몬이 {picking.min ?? MEAL_MIN}분 동안 6배 잘 나타나요.</span>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              {MEAL_TYPES.map(t => <button key={t} className="btn" onClick={() => make(picking, t)}><TypeBadge type={t} /></button>)}
            </div>
          </div>
        </Modal>
      )}
    </Modal>
  );
}
