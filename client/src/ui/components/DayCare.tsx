// 해송 키우미집 (talk to the old woman): leave up to two box Pokémon, take them back with the experience they gained,
// pick up eggs; the egg case shows how close each egg is to hatching. Rules: game/daycare.ts.
import { useState } from 'react';
import { useApp, toast } from '../store';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { Modal } from './bits';
import { Sprite } from './Sprite';
import { koSpecies } from '../../game/dex';
import { eul } from '../../game/battle/josa';
import { compatible, leave, takeBack, takeEgg, hatchSteps, EGG_CASE } from '../../game/daycare';
import { levelCap } from '../screens/Wild';

const useMeta = () => useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null))!;
const name = (m: { nickname?: string; species: string }) => m.nickname ?? koSpecies(m.species);

export function DayCare({ onClose }: { onClose: () => void }) {
  const meta = useMeta();
  const [picking, setPicking] = useState(false);
  const d = meta.asdal?.daycare ?? { mons: [], steps: 0 };
  const eggs = meta.asdal?.eggs ?? [];
  const box = meta.storage?.mons ?? [];
  const pair = d.mons.length === 2 ? compatible(d.mons[0], d.mons[1]) : null;
  const mood = pair === null ? '' : pair >= 0.5 ? '두 마리는 사이가 아주 좋아 보인다.' : pair > 0 ? '두 마리는 그럭저럭 사이가 좋아 보인다.' : '두 마리는 서로 관심이 없어 보인다.';
  return (
    <Modal title="해송 키우미집" onClose={onClose}>
      <div className="col" style={{ gap: 10 }}>
        <span className="muted" style={{ fontSize: 13 }}>맡긴 포켓몬은 당신이 걷는 만큼 경험치를 얻습니다 (배지 레벨 상한까지). 사이가 좋은 두 마리라면 가끔 알이 생겨요.</span>
        <b>맡긴 포켓몬 ({d.mons.length}/2)</b>
        {d.mons.map(m => (
          <div key={m.uid} className="row" style={{ gap: 8, alignItems: 'center' }}>
            <Sprite species={m.species} shiny={m.shiny} size={48} />
            <span className="grow">{name(m)} Lv.{m.level} <span className="muted" style={{ fontSize: 12 }}>· 걸음 경험치 +{d.gained?.[m.uid] ?? 0}</span></span>
            <button className="btn small" onClick={() => {
              let r: ReturnType<typeof takeBack> = null;
              updateSlot(s => { r = takeBack(s.meta, m.uid, levelCap(s.meta)); });
              const res = r as ReturnType<typeof takeBack>;
              if (!res) { toast('외부 박스가 가득 찼어요.'); return; }
              sfx('confirm');
              toast(res.levels ? `${eul(name(res.mon))} 찾아왔다. 레벨이 ${res.levels} 올랐다!` : `${eul(name(res.mon))} 찾아왔다.`);
            }}>찾아가기</button>
          </div>
        ))}
        {mood && <span style={{ fontSize: 13 }}>{mood}</span>}
        {d.egg && (
          <button className="btn primary" disabled={eggs.length >= EGG_CASE} onClick={() => {
            let e: ReturnType<typeof takeEgg> = null;
            updateSlot(s => { e = takeEgg(s.meta); });
            if (e) { sfx('level'); toast('키우미집 할머니에게서 알을 받았다! 걸으면 언젠가 태어난다.'); }
          }}>할머니가 찾은 알 받기{eggs.length >= EGG_CASE ? ' (알 상자가 가득 참)' : ''}</button>
        )}
        {d.mons.length < 2 && (picking ? (
          <div className="col" style={{ gap: 4, maxHeight: 280, overflow: 'auto' }}>
            {box.map(m => (
              <button key={m.uid} className="btn small" style={{ justifyContent: 'flex-start', display: 'flex', gap: 8 }} onClick={() => {
                let ok = false;
                updateSlot(s => { ok = leave(s.meta, m.uid); });
                if (ok) { sfx('confirm'); toast(`${eul(name(m))} 맡겼다.`); setPicking(false); }
              }}><Sprite species={m.species} shiny={m.shiny} size={32} />{name(m)} Lv.{m.level}{m.gender === 'M' ? ' ♂' : m.gender === 'F' ? ' ♀' : ''}</button>
            ))}
            <button className="btn small" onClick={() => setPicking(false)}>그만두기</button>
          </div>
        ) : <button className="btn" disabled={!box.length} onClick={() => setPicking(true)}>포켓몬 맡기기</button>)}
        <b>알 상자 ({eggs.length}/{EGG_CASE})</b>
        {eggs.length ? eggs.map((e, i) => {
          const total = hatchSteps(e.species), left = Math.max(0, e.steps);
          const hint = left < total * 0.15 ? '안에서 소리가 난다! 곧 태어날 것 같다.' : left < total * 0.5 ? '가끔 움직이는 것 같다.' : '태어나려면 아직 한참 걸릴 것 같다.';
          return <span key={i} style={{ fontSize: 13 }}>🥚 알 {i + 1} — {hint}</span>;
        }) : <span className="muted" style={{ fontSize: 13 }}>알이 없다.</span>}
      </div>
    </Modal>
  );
}
