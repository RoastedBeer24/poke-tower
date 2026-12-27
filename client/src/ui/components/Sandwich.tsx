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
import { SANDWICHES, POWER, MEAL_TYPES, MEAL_MIN, DISH_KIND, dishKind, canMake, cookDish, knowsDish, mealLost, mealsNow, mealLeftText, type Cooked, type DishKind, type MealSave, type SandwichDef } from '../../game/sandwich';
import { CHEF_STEPS, POFFIN_NAMES, chefProgress, chefTune } from '../../game/chef';
import { MENU } from '../../game/games/cafe';
import { levelUpText } from '../../game/skills';
import { ProfBar, SkillWindow } from './SkillWindow';
import { askYes } from '../ask';

const KINDS: DishKind[] = ['sandwich', 'curry', 'picnic'];
type Tab = DishKind | 'dex';
const mealName = (m: MealSave) => `${m.t ? `${koType(m.t)} ` : ''}${POWER[m.p].name}`;
const KIND_ICON: Record<DishKind, string> = { sandwich: '🥪', curry: '🍛', picnic: '🧺' };

export function SandwichWindow({ onClose }: { onClose: () => void }) {
  const meta = useMeta();
  const on = mealsNow(meta), tune = chefTune(meta), dex = chefProgress(meta);
  const [skills, setSkills] = useState(false);
  const h = homeOf(structuredClone(meta));
  const [tab, setTab] = useTab<Tab>('cook', 'sandwich', v => v === 'dex' || (KINDS as string[]).includes(v));
  const [picking, setPicking] = useState<SandwichDef | null>(null);   // 열매 카레: which type
  const make = async (d: SandwichDef, type?: string) => {
    const lost = mealLost(meta, d, Date.now(), type);
    if (lost && !(await askYes(lost.p === d.power && lost.t === type ? `지금의 ${mealName(lost)}(${mealLeftText(lost)}) 시간은 새로 시작해요. ${eul(d.name)} 만들까요?` : `지금의 ${mealName(lost)}(${mealLeftText(lost)})는 사라집니다. ${eul(d.name)} 만들까요?`))) return;
    let r = null as Cooked | null;
    updateSlot(s => { r = cookDish(s.meta, d.id, Date.now(), type); });
    if (r) {
      const c = r as Cooked;
      sfx(c.lv ? 'level' : 'confirm');
      toast(`냠냠! ${iga(mealName({ p: d.power, until: 0, t: type }))} ${c.min}분 동안 이어진다.${c.bread ? ` (집에서 구운 빵 +${c.bread}분)` : ''}${c.saved.length ? ` 재료를 아꼈다: ${[...new Set(c.saved)].map(g => GOOD_NAME[g]).join(', ')}` : ''}`);
      if (c.first) toast(`요리 도감에 ${eul(d.name)} 적었다!`);
      if (c.lv) toast(levelUpText('chef', c.lv));
    } else sfx('error');
    setPicking(null);
  };
  const list = SANDWICHES.filter(d => dishKind(d) === tab);
  return (
    <Modal title="🍳 요리" className="wide" help="sandwich" onClose={onClose}>
      <div className="col" style={{ gap: 10 }}>
        <div className="box" style={{ fontSize: 13 }}>
          {on.length ? on.map(m => <div key={m.p + (m.t ?? '')}>지금: <b>{POWER[m.p].icon} {mealName(m)}</b> · {mealLeftText(m)} <span className="muted">{POWER[m.p].desc}</span></div>)
            : <>재료로 요리를 만들어 먹으면 한동안 야외에서 식사 파워가 생겨요. 한 번에 하나만 이어져요. 라이스와 카레파우더는 원예 노점에서, 훈제토막은 낚시로 얻어요.</>}
        </div>
        <div className="row" style={{ gap: 6 }}>
          {KINDS.map(k => <button key={k} className={`btn${tab === k ? ' primary' : ''}`} onClick={() => setTab(k)}>{KIND_ICON[k]} {DISH_KIND[k]}</button>)}
          <button className={`btn${tab === 'dex' ? ' primary' : ''}`} onClick={() => setTab('dex')}>📖 요리 도감 {dex.made}/{dex.total}</button>
        </div>
        <div className="spread" style={{ gap: 8, flexWrap: 'wrap' }}><ProfBar prof="chef" /><button className="btn small" onClick={() => setSkills(true)}>요리사 기술</button></div>
        {tab === 'dex' ? <ChefDex /> : <div className="pc-grid2" data-numkeys>
          {list.map((d, i) => {
            const known = knowsDish(meta, d), ok = known && canMake(meta, d), pw = POWER[d.power];
            if (!known) return <div key={d.id} className="box col" style={{ gap: 4, opacity: 0.65 }}><b>🔒 새 요리</b><span className="muted" style={{ fontSize: 12 }}>요리사 기술 「새 요리법」 {d.rank}단계를 배우면 만들 수 있어요. ({pw.icon} {pw.name} · {(d.min ?? MEAL_MIN)}분)</span></div>;
            return (
              <div key={d.id} className="box col" style={{ gap: 6 }}>
                <div className="spread"><b>{d.name}</b><span className="chip">{pw.icon} {pw.name} · {(d.min ?? MEAL_MIN) + tune.minutes}분</span></div>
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
        </div>}
      </div>
      {skills && <SkillWindow prof="chef" onClose={() => setSkills(false)} />}
      {picking && (
        <Modal title="어떤 타입으로 할까요?" onClose={() => setPicking(null)}>
          <div className="col" style={{ gap: 8 }}>
            <span className="muted" style={{ fontSize: 13 }}>고른 타입의 야생 포켓몬이 {(picking.min ?? MEAL_MIN) + tune.minutes}분 동안 6배 잘 나타나요.</span>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              {MEAL_TYPES.map(t => <button key={t} className="btn" onClick={() => make(picking, t)}><TypeBadge type={t} /></button>)}
            </div>
          </div>
        </Modal>
      )}
    </Modal>
  );
}

/** 요리 도감: every dish, café menu and poffin, with how many were made; rewards at each quarter come to the inbox. */
function ChefDex() {
  const meta = useMeta(), d = meta.chef?.dex ?? {}, p = chefProgress(meta);
  const page = (title: string, rows: [string, string][]) => (
    <div className="col" style={{ gap: 6 }}>
      <b style={{ fontSize: 13 }}>{title} <span className="muted">{rows.filter(([id]) => d[id]).length}/{rows.length}</span></b>
      <div className="chef-dex">{rows.map(([id, name]) => <span key={id} className={'chef-page' + (d[id] ? ' on' : '')}>{d[id] ? <>{name} <small>{d[id]!.toLocaleString()}번</small></> : '???'}</span>)}</div>
    </div>
  );
  return (
    <div className="col" style={{ gap: 12 }}>
      <span className="muted" style={{ fontSize: 12 }}>만든 요리, 카페에서 낸 메뉴, 구운 포핀이 적혀요. 보상은 알림함으로 와요: {CHEF_STEPS.map(([k, tp]) => `${k * 100}% ${tp.toLocaleString()} TP${p.made >= Math.ceil(p.total * k) ? ' ✓' : ''}`).join(' · ')}</span>
      {KINDS.map(k => <div key={k}>{page(DISH_KIND[k], SANDWICHES.filter(x => dishKind(x) === k).map(x => [`cook:${x.id}`, x.name]))}</div>)}
      {page('카페 메뉴', MENU.map(x => [`cafe:${x.id}`, x.name]))}
      {page('포핀', POFFIN_NAMES.map(n => [`poffin:${n}`, n]))}
    </div>
  );
}
