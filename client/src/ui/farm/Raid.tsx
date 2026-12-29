// 서리꾼 무리 (game/farm/raid.ts): the card that says one is coming tonight, and driving it off by hand (the tower defense's field, game/farm/raidBattle.ts).
import { Suspense, lazy, useState } from 'react';
import { dayOf } from '../../game/home';
import { farmOf, run } from '../../game/farm/farm';
import { LOOT, RAID_AT, raidNeed, raidOver, raidSize } from '../../game/farm/raid';
import { currentSlot, toast } from '../store';
import { sfx } from '../audio';
import { Bar, Head, act, useFarmNow } from './kit';

const RaidWindow = lazy(() => import('./RaidWindow').then(m => ({ default: m.RaidWindow })));
const SIZE = ['', '작은', '제법 큰', '아주 큰'];
export function RaidCard({ d }: { d: number }) {
  const { meta, f } = useFarmNow(), [open, setOpen] = useState(false), size = raidSize(f), need = raidNeed(f), done = f.raid?.d === d ? f.raid : null, l = LOOT(size);
  const end = (won: boolean | null) => {
    setOpen(false); if (won === null) return;
    const ok = act(m => { run(m); const x = farmOf(m), now = Date.now(); if (x.raid?.d === d || dayOf(now - RAID_AT * 3600_000) !== d) return '싸우는 사이에 서리꾼 무리가 이미 다녀갔어요.'; raidOver(x, d, won, now, 'hand'); x.act = Math.max(x.act ?? 0, x.t); }, undefined, 'confirm');
    if (ok) { sfx(won ? 'level' : 'select'); const g = farmOf(currentSlot().meta).log; const n = g[g.length - 1]?.n ?? 0; toast(won ? `서리꾼 무리를 막아 냈어요! 나무 ${n}개와 돌을 얻었어요.` : `무리를 막지 못했어요.${n ? ` 다 자란 작물 ${n}칸을 잃었어요.` : ''}`); }
  };
  return (
    <div className="fm-card">
      <Head t="👣 서리꾼 무리" sub={done ? (done.won ? '막아 냈어요. 오늘 밤은 안심이에요.' : '이미 다녀갔어요.') : `${SIZE[size]} 무리가 새벽 ${RAID_AT}시에 밭을 노리고 와요.`}>{!done && <button className="btn small primary" onClick={() => { sfx('confirm'); setOpen(true); }}>직접 막기</button>}</Head>
      {!done && <><p className="muted">밤에 순찰하는 일꾼이 많을수록 알아서 막아 낼 확률이 높아요. 막으면 나무 {l.wood}개와 돌 {l.stone}개를 얻고, 직접 막으면 절반을 더 얻어요. 지면 다 자란 작물을 최대 {2 + 2 * size}칸 잃어요.</p>
        <div className="fm-row"><span className="fm-l">순찰</span><Bar v={Math.min(1, f.guard / need)} tone={f.guard >= need * 0.7 ? 'good' : 'warn'} /></div></>}
      {open && <Suspense fallback={null}><RaidWindow meta={meta} d={d} onEnd={end} /></Suspense>}
    </div>
  );
}
