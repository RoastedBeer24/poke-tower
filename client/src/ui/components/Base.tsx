// 비밀기지 decorating (the PC in your base) and the 구슬 상인 (지하대동굴): spheres for dolls, cushions and held
// items. Rules: game/base.ts; your layout goes up with your trainer card so others can visit (TownLobby).
import { useEffect, useState } from 'react';
import { useApp, toast } from '../store';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { Modal } from './bits';
import { DECOR, TRADE_ITEMS, decor, spare, placeDecor, removeDecor, buyDecor, buyItem, MAX_DECOR, type BaseSave } from '../../game/base';
import { SPHERES, type Sphere } from '../../game/dig';
import { eul } from '../../game/battle/josa';

const useMeta = () => useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null))!;
const CHARS = import.meta.env.BASE_URL + 'town/chars/';
const MAP = import.meta.env.BASE_URL + 'region/asdal/base';
const costText = (c: Partial<Record<Sphere, number>>) => Object.entries(c).map(([k, n]) => `${SPHERES[k as Sphere].name} ${n}`).join(' · ');
const Doll = ({ id, size = 32 }: { id: string; size?: number }) => {
  const big = decor(id)?.big;
  return <span style={{ display: 'inline-block', width: size, height: size, background: `url(${CHARS}${id}.png) 0 0 / ${(big ? 9 : 9) * size}px ${size}px no-repeat`, imageRendering: 'pixelated', flexShrink: 0 }} />;
};

export function Trader({ onClose }: { onClose: () => void }) {
  const meta = useMeta();
  const [tab, setTab] = useState<'decor' | 'items'>('decor');
  const sp = meta.asdal?.dig?.spheres ?? {};
  return (
    <Modal title="구슬 상인" onClose={onClose}>
      <div className="col" style={{ gap: 8 }}>
        <span style={{ fontSize: 13 }}>가진 구슬: {(Object.keys(SPHERES) as Sphere[]).map(k => `${SPHERES[k].name} ${sp[k] ?? 0}`).join(' · ')}</span>
        <div className="row" style={{ gap: 6 }}>
          <button className={`btn small${tab === 'decor' ? ' primary' : ''}`} onClick={() => setTab('decor')}>기지 장식</button>
          <button className={`btn small${tab === 'items' ? ' primary' : ''}`} onClick={() => setTab('items')}>지닌 물건</button>
        </div>
        <div className="col" style={{ gap: 4, maxHeight: 360, overflow: 'auto' }}>
          {tab === 'decor' && DECOR.map(d => (
            <div key={d.id} className="row" style={{ gap: 8, alignItems: 'center' }}>
              <Doll id={d.id} />
              <span className="grow">{d.name} <span className="muted" style={{ fontSize: 12 }}>{costText(d.cost)}</span></span>
              <button className="btn small" onClick={() => {
                let ok = false;
                updateSlot(s => { ok = buyDecor(s.meta, d.id); });
                if (ok) { sfx('buy'); toast(`${eul(d.name)} 받았다! 비밀기지의 PC에서 꾸밀 수 있다.`); } else toast('구슬이 모자라요.');
              }}>바꾸기</button>
            </div>
          ))}
          {tab === 'items' && TRADE_ITEMS.map(it => (
            <div key={it.id} className="row" style={{ gap: 8, alignItems: 'center' }}>
              <span className="grow">{it.name} <span className="muted" style={{ fontSize: 12 }}>{costText(it.cost)}</span></span>
              <button className="btn small" onClick={() => {
                let ok = false;
                updateSlot(s => { ok = buyItem(s.meta, it.id); });
                if (ok) { sfx('buy'); toast(`${eul(it.name)} 받았다! (가방 · BP 상점의 지닌 물건으로 들어갔다)`); } else toast('구슬이 모자라요.');
              }}>바꾸기</button>
            </div>
          ))}
        </div>
      </div>
    </Modal>
  );
}

/** Decorate: pick a decoration you own, then a floor tile; tap a placed one to put it away. */
export function BaseEditor({ onClose, onSaved }: { onClose: () => void; onSaved: (b: BaseSave) => void }) {
  const meta = useMeta();
  const b: BaseSave = meta.asdal?.base ?? { items: [], owned: {} };
  const [pick, setPick] = useState<string | null>(null);
  const [walk, setWalk] = useState<string[] | null>(null);
  useEffect(() => { fetch(MAP + '.json').then(r => r.json()).then(j => setWalk(j.walk), () => undefined); }, []);
  const owned = Object.keys(b.owned).filter(id => b.owned[id] > 0);
  const Z = 2;
  return (
    <Modal title="비밀기지 꾸미기" onClose={() => { onSaved(b); onClose(); }}>
      <div className="col" style={{ gap: 8 }}>
        <span className="muted" style={{ fontSize: 13 }}>장식을 고르고 바닥을 누르면 놓입니다 (최대 {MAX_DECOR}개). 놓인 장식을 누르면 치웁니다. 꾸민 기지는 트레이너 카드와 함께 공개되어 다른 사람이 놀러 올 수 있어요.</span>
        <div style={{ position: 'relative', width: 14 * 16 * Z, height: 9 * 16 * Z, maxWidth: '100%', background: `url(${MAP}_below.png) 0 0 / ${14 * 16 * Z}px ${9 * 16 * Z}px`, imageRendering: 'pixelated', alignSelf: 'center' }}
          onClick={e => {
            const r = e.currentTarget.getBoundingClientRect();
            const x = Math.floor((e.clientX - r.left) / (16 * Z)), y = Math.floor((e.clientY - r.top) / (16 * Z));
            const at = b.items.findIndex(i => i.x === x && i.y === y);
            if (at >= 0) { updateSlot(s => removeDecor(s.meta, at)); sfx('select'); return; }
            if (!pick || walk?.[y]?.[x] !== '1' || (x <= 1 && y >= 6)) return;   // not on walls or in the doorway
            let ok = false;
            updateSlot(s => { ok = placeDecor(s.meta, pick, x, y); });
            if (ok) sfx('confirm'); else toast('더 놓을 수 없어요.');
          }}>
          {b.items.map((it, i) => (
            <span key={i} style={{ position: 'absolute', left: it.x * 16 * Z + (decor(it.id)?.big ? -8 * Z : 0), top: it.y * 16 * Z + (decor(it.id)?.big ? -16 * Z : 0) }}><Doll id={it.id} size={(decor(it.id)?.big ? 32 : 16) * Z} /></span>
          ))}
        </div>
        <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
          {owned.length ? owned.map(id => (
            <button key={id} className={`btn small${pick === id ? ' primary' : ''}`} disabled={spare(b, id) <= 0} onClick={() => setPick(id)} style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
              <Doll id={id} size={24} />{decor(id)?.name} ×{spare(b, id)}
            </button>
          )) : <span className="muted">아직 장식이 없다. 지하대동굴의 구슬 상인에게서 구슬로 바꿀 수 있다.</span>}
        </div>
      </div>
    </Modal>
  );
}
