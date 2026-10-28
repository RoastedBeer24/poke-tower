// 아스달 shop (paid in 원) and the adventure bag (heal your party with potions, see your balls).
import { useState } from 'react';
import { useApp, toast } from '../store';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { Modal, ItemIcon, HpBar } from './bits';
import { Sprite } from './Sprite';
import { SHOP, buy, bagOf, money, won, BERRIES, itemName } from '../../game/asdalBag';
import { calcStats } from '../../game/mon';
import { koSpecies } from '../../game/dex';
import { eun } from '../../game/battle/josa';
import type { Meta } from '../../game/types';

const useMeta = () => useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null))!;
const badges = (m: Meta) => m.asdal?.badges ?? [];

export function AsdalShop({ onClose }: { onClose: () => void }) {
  const meta = useMeta();
  const [n, setN] = useState<Record<string, number>>({});
  const bag = meta.asdal?.bag ?? {};
  return (
    <Modal title="모험 물품" onClose={onClose}>
      <div className="col" style={{ gap: 8 }}>
        <b>가진 돈 {won(money(meta))}</b>
        {SHOP.filter(it => !it.need || badges(meta).includes(it.need)).map(it => {
          const k = n[it.id] ?? 1;
          return (
            <div key={it.id} className="row" style={{ gap: 8, justifyContent: 'flex-start', flexWrap: 'wrap' }}>
              <ItemIcon id={it.id} size={28} />
              <div className="col" style={{ gap: 0, minWidth: 0, flex: '1 1 180px' }}>
                <span>{it.name} <span className="muted" style={{ fontSize: 12 }}>{won(it.price)} · 가방에 {bag[it.id] ?? 0}개</span></span>
                <span className="muted" style={{ fontSize: 11 }}>{it.desc}</span>
              </div>
              <div className="row" style={{ gap: 6, marginLeft: 'auto', flexWrap: 'nowrap' }}>
              <div className="tabs">{[1, 5, 10].map(c => <button key={c} className={'tab' + (k === c ? ' on' : '')} onClick={() => setN({ ...n, [it.id]: c })}>×{c}</button>)}</div>
              <button className="btn small primary" disabled={money(meta) < it.price * k} onClick={() => {
                let ok = false;
                updateSlot(s => { ok = buy(s.meta, it.id, k); });
                if (ok) { sfx('buy'); toast(`${it.name} ${k}개를 샀다.`); } else toast('돈이 모자라요.');
              }}>{won(it.price * k)}</button>
              </div>
            </div>
          );
        })}
        <span className="muted" style={{ fontSize: 11 }}>모험 물품은 원으로 사요. 원은 트레이너와의 승부, 스토리 진행으로 얻어요.</span>
      </div>
    </Modal>
  );
}

const HEAL: Record<string, number> = { potion: 20, superpotion: 60 };
export function AsdalBag({ onClose }: { onClose: () => void }) {
  const meta = useMeta();
  const [use, setUse] = useState<string | null>(null);
  const bag = meta.asdal?.bag ?? {};
  const party = (meta.storage?.mons ?? []).slice(0, 6);
  const items = [...SHOP, ...BERRIES].filter(it => (bag[it.id] ?? 0) > 0);
  const apply = (uid: string) => {
    const id = use!;
    let msg = '';
    updateSlot(s => {
      const b = bagOf(s.meta), m = s.meta.storage?.mons.find(x => x.uid === uid);
      if (!m || !(b[id] > 0)) return;
      const max = calcStats(m).hp, name = m.nickname ?? koSpecies(m.species);
      if (HEAL[id]) {
        if (m.hp <= 0 || m.hp >= max) { msg = '지금은 써도 효과가 없다.'; return; }
        const before = m.hp; m.hp = Math.min(max, m.hp + HEAL[id]); msg = `${eun(name)} HP가 ${m.hp - before} 회복되었다.`;
      } else if (BERRIES.some(b => b.id === id)) {
        const b = BERRIES.find(x => x.id === id)!;
        if (m.hp <= 0) { msg = '기절한 포켓몬에게는 쓸 수 없다.'; return; }
        if (b.cures) {
          if (!m.status || !b.cures.includes(m.status)) { msg = '지금은 써도 효과가 없다.'; return; }
          m.status = undefined; msg = `${eun(name)} 건강한 상태가 되었다.`;
        } else {
          if (m.hp >= max) { msg = '지금은 써도 효과가 없다.'; return; }
          const before = m.hp; m.hp = Math.min(max, m.hp + (b.heal ?? Math.floor((max * (b.healPct ?? 0)) / 100))); msg = `${eun(name)} HP가 ${m.hp - before} 회복되었다.`;
        }
      } else if (id === 'fullheal') {
        if (!m.status || m.hp <= 0) { msg = '지금은 써도 효과가 없다.'; return; }
        m.status = undefined; msg = `${eun(name)} 건강한 상태가 되었다.`;
      } else { msg = '여기서는 쓸 수 없다.'; return; }
      b[id]--;
    });
    if (msg) toast(msg);
    sfx('heal');
    setUse(null);
  };
  return (
    <Modal title="모험 가방" onClose={onClose}>
      <div className="col" style={{ gap: 8 }}>
        <b>가진 돈 {won(money(meta))} · 배지 {badges(meta).length}개</b>
        {!items.length && <span className="muted">가방이 비어 있다.</span>}
        {!use && items.map(it => (
          <button key={it.id} className="btn" style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'flex-start' }} onClick={() => setUse(it.id)}>
            <ItemIcon id={it.id} size={24} /> {it.name} <span className="muted">×{bag[it.id]}</span>
          </button>
        ))}
        {use && (
          <div className="col" style={{ gap: 6 }}>
            <span>누구에게 쓸까? ({itemName(use)})</span>
            {party.map(m => (
              <button key={m.uid} className="btn" style={{ display: 'flex', gap: 8, alignItems: 'center' }} onClick={() => apply(m.uid)}>
                <Sprite species={m.species} size={32} shiny={m.shiny} />
                <span style={{ minWidth: 80, textAlign: 'left' }}>{m.nickname ?? koSpecies(m.species)} Lv.{m.level}</span>
                <span className="grow"><HpBar hp={m.hp} max={calcStats(m).hp} /></span>
              </button>
            ))}
            <button className="btn small" onClick={() => setUse(null)}>뒤로</button>
          </div>
        )}
      </div>
    </Modal>
  );
}
