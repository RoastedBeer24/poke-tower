// 샌드위치 만들기 (game/sandwich.ts): pick a recipe, the farm's goods go in, one meal power is on for 30 minutes outdoors.
import { Modal } from './bits';
import { Kbd } from './Kbd';
import { useMeta } from './games/frame';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { toast } from '../store';
import { homeOf, haveGood, goodIcon, GOOD_NAME, type GoodId } from '../../game/home';
import { SANDWICHES, POWER, MEAL_MIN, canMake, makeSandwich, mealNow, mealLeftText } from '../../game/sandwich';

export function SandwichWindow({ onClose }: { onClose: () => void }) {
  const meta = useMeta();
  const on = mealNow(meta);
  const h = homeOf(structuredClone(meta));
  const make = (id: string, name: string) => {
    if (on && !confirm(`지금의 ${POWER[on.p].name}(${mealLeftText(on)})는 사라집니다. ${name}를 만들까요?`)) return;
    let ok = false;
    updateSlot(s => { ok = makeSandwich(s.meta, id); });
    if (ok) { sfx('confirm'); toast(`냠냠! ${POWER[SANDWICHES.find(d => d.id === id)!.power].name}가 ${MEAL_MIN}분 동안 이어진다.`); }
    else sfx('error');
  };
  return (
    <Modal title="🥪 샌드위치" className="wide" help="sandwich" onClose={onClose}>
      <div className="col" style={{ gap: 10 }}>
        <div className="box" style={{ fontSize: 13 }}>
          {on ? <>지금: <b>{POWER[on.p].icon} {POWER[on.p].name}</b> · {mealLeftText(on)}<br /><span className="muted">{POWER[on.p].desc}</span></>
            : <>밭에서 거둔 재료로 샌드위치를 만들어 먹으면 {MEAL_MIN}분 동안 야외에서 식사 파워가 생겨요. 한 번에 하나만 이어져요.</>}
        </div>
        <div className="pc-grid2" data-numkeys>
          {SANDWICHES.map((d, i) => {
            const ok = canMake(meta, d), pw = POWER[d.power];
            return (
              <div key={d.id} className="box col" style={{ gap: 6 }}>
                <div className="spread"><b>{d.name}</b><span className="chip">{pw.icon} {pw.name}</span></div>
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
                <button className="btn primary" disabled={!ok} onClick={() => make(d.id, d.name)}><Kbd k={String(i + 1)} />만들어 먹기</button>
              </div>
            );
          })}
        </div>
      </div>
    </Modal>
  );
}
