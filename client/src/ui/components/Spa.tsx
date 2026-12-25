// 화산 온천 (owner's pick 13, game/spa.ts): who is soaking, how far each has come today, and the box to choose from.
import { useEffect, useState } from 'react';
import { Modal } from './bits';
import { Sprite } from './Sprite';
import { useMeta } from './games/frame';
import { updateSlot } from '../save';
import { sfx, playCry } from '../audio';
import { toast } from '../store';
import { mini } from '../miniFx';
import { petName } from '../../game/farmPets';
import { iga, eul } from '../../game/battle/josa';
import { heartsOf } from '../../game/refresh';
import { MOOD_KO, SPA_DAY, SPA_MAP, SPA_SLOTS, SPA_STEP, bathers, moodOf, spaBlock, spaFull, spaGain, spaIn, spaLeft, spaLine, spaOut } from '../../game/spa';
import { spotPos, townFx } from '../screens/Town';

export function SpaWindow({ onClose }: { onClose: () => void }) {
  const meta = useMeta(), bs = bathers(meta);
  const [, tick] = useState(0);
  const [q, setQ] = useState('');
  useEffect(() => { const t = setInterval(() => tick(n => n + 1), 10_000); return () => clearInterval(t); }, []);
  const out = (uid: string, name: string, sp: string) => {
    const at = spotPos(`spa:${uid}`);
    let r: ReturnType<typeof spaOut> = null;
    updateSlot(s => { r = spaOut(s.meta, uid); });
    const d = r as ReturnType<typeof spaOut>;
    if (!d) return;
    playCry(sp); mini.sound('splash');
    if (at) townFx(SPA_MAP, at.x, at.y, d.newHeart ? 'spa_heart' : 'spa_ripple', 0, 0.4);
    toast(d.gain ? `${iga(name)} 개운한 얼굴로 나왔다! 친밀도가 ${d.gain} 올랐다.${d.newHeart ? ' ♥ 하트가 하나 늘었다!' : ''}${d.ribbon ? ` ${eul(d.ribbon)} 받았다!` : ''}` : `${iga(name)} 물기를 털고 나왔다.`);
  };
  const can = (meta.storage?.mons ?? []).filter(m => m.trialDay === undefined && !bs.some(b => b.mon.uid === m.uid) && (!q || petName(m).includes(q.trim())));
  return (
    <Modal title="♨️ 화산 온천" className="wide" help="spa" onClose={onClose}>
      <div className="col" style={{ gap: 10 }}>
        <span className="muted" style={{ fontSize: 13 }}>박스 포켓몬을 {SPA_SLOTS}마리까지 담가 둘 수 있어요. {SPA_STEP / 60_000}분마다 친밀도가 1씩, 한 마리가 하루에 {SPA_DAY}까지 올라요. 떠나 있어도 시간은 흘러요.</span>
        <div className="pc-grid2">
          {Array.from({ length: SPA_SLOTS }, (_, i) => {
            const b = bs[i];
            if (!b) return <div key={i} className="box muted" style={{ display: 'grid', placeItems: 'center', minHeight: 84 }}>빈자리</div>;
            const g = spaGain(meta, b.mon.uid), full = spaFull(meta, b.mon.uid);
            return (
              <div key={b.mon.uid} className="box row" style={{ gap: 10 }}>
                <Sprite species={b.mon.species} size={64} shiny={b.mon.shiny} />
                <div className="col grow" style={{ gap: 3, minWidth: 0 }}>
                  <b>{petName(b.mon)} <span className="muted" style={{ fontSize: 12 }}>{MOOD_KO[moodOf(b.mon.species)]} · {'♥'.repeat(heartsOf(b.mon.friendship)) || '♡'}</span></b>
                  <span style={{ fontSize: 12 }}>{spaLine(b.mon.species)}</span>
                  <span style={{ fontSize: 12, color: full ? '#3aa655' : undefined }}>{full ? `푹 쉬었어요 (친밀도 +${g})` : `친밀도 +${g} · 오늘 더 오를 수 있는 만큼 ${spaLeft(meta, b.mon.uid) - g}`}</span>
                </div>
                <button className={`btn small${full ? ' primary' : ''}`} onClick={() => out(b.mon.uid, petName(b.mon), b.mon.species)}>데리고 나오기</button>
              </div>
            );
          })}
        </div>
        <div className="spread"><b style={{ fontSize: 13 }}>담글 포켓몬</b><input type="text" value={q} onChange={e => setQ(e.target.value)} placeholder="이름으로 찾기" aria-label="이름으로 찾기" style={{ width: 160 }} /></div>
        {!can.length && <span className="muted">담글 수 있는 포켓몬이 없어요.</span>}
        <div className="home-pets">
          {can.map(m => {
            const why = spaBlock(meta, m.uid), left = spaLeft(meta, m.uid);
            return (
              <button key={m.uid} type="button" className="home-pet" disabled={!!why} title={why || petName(m)} style={why ? { opacity: 0.45 } : undefined} onClick={() => {
                let ok = false;
                updateSlot(s => { ok = spaIn(s.meta, m.uid); });
                if (!ok) { sfx('error'); toast(why); return; }
                playCry(m.species); mini.sound('splash');
                toast(`${petName(m)}: ${spaLine(m.species)}`);
              }}>
                <Sprite species={m.species} size={40} shiny={m.shiny} />
                <span>{petName(m)}</span>
                <span className="muted">{(m.friendship ?? 70) >= 255 ? '친밀도 최대' : left ? `오늘 +${left}` : '오늘은 끝'}</span>
              </button>
            );
          })}
        </div>
      </div>
    </Modal>
  );
}
