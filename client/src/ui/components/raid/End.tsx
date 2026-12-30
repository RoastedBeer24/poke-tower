// 레이드: the window when a raid is over: what each of the four did, what it paid (settled once, as the window opens: game/raid/reward.ts) and, after a win, the way to the catch.
import { createPortal } from 'react-dom';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { updateSlot } from '../../save';
import { useMeta } from '../games/frame';
import { sfx } from '../../audio';
import { ScoreTable } from './Score';
import { tellCleared } from '../../raidSync';
import { claimOf, settleRaid, type RaidPay } from '../../../game/raid/reward';
import { deedOf } from '../../../game/raid/score';
import type { RaidResult } from '../../../game/raid/room';
import type { Raid } from '../../../game/raid/fight';
import { raidName } from '../../../game/raid/second';
import { STONE_TP } from '../../../game/raid/reward';
import type { Den } from '../../../game/raid/dens';
import { lootText } from '../../../game/townLife';
import { itemName } from '../../../game/items';
import { eul, iga } from '../../../game/battle/josa';
import type { WildPlace } from '../../../game/townLife';
const CatchGame = lazy(() => import('../CatchGame').then(m => ({ default: m.CatchGame })));

/** The catch chance kept in the save, thrown now (also from town after a reload). */
export function RaidCatch({ onClose }: { onClose: () => void }) {
  const meta = useMeta(), [c] = useState(() => claimOf(meta));
  return c ? createPortal(<Suspense fallback={null}><CatchGame raid id={c.id} sp={c.sp} shiny={!!c.shiny} place={c.place as WildPlace} w={Math.floor(c.at / 60_000)} onClose={onClose} /></Suspense>, document.body) : null;
}
const Paid = ({ pay }: { pay: RaidPay }) => <div className="rd-pay"><span><b>{pay.tp.toLocaleString()}</b> TP</span>{pay.stone && <span className="rd-stone">{pay.stone.had ? <>이미 가진 {itemName(pay.stone.id)} 대신 <b>{STONE_TP.toLocaleString()}</b> TP</> : <>{eul(itemName(pay.stone.id))} 손에 넣었다!</>}</span>}{pay.pieces > 0 && <span>스카우트 티켓 조각 <b>{pay.pieces}</b></span>}{pay.loot.map((l, i) => <span key={i}>{lootText(l)}</span>)}</div>;
/** (online) A raid that ended while this page was away: its pay, taken as it is seen. */
export function RaidLate({ den, r, me }: { den: Den; r: RaidResult; me: string }) {
  const done = useRef<RaidPay | null>(null), [pay] = useState(() => { if (!done.current) updateSlot(s => { done.current = settleRaid(s.meta, den, { win: r.win, t: r.t, deed: r.deeds[me]!, shiny: r.shiny, friends: Object.keys(r.deeds).length - 1, key: r.match }); }); return done.current!; });
  useEffect(() => { if (r.win) tellCleared(den.id); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="box col" style={{ gap: 8 }}><span>자리를 비운 사이에 {raidName(den.sp)} 레이드가 끝났어요. {r.win ? '모두 함께 이겼어요!' : '이번에는 이기지 못했어요.'}</span><Paid pay={pay} /></div>;
}
export const lostWhy = (g: Raid) => (g.t > 479 ? '제한 시간 안에 쓰러뜨리지 못했다.' : '모두의 포켓몬이 쓰러졌다.');
export function RaidEnd({ g, me, den, shiny, runKey, friends, children }: { g: Raid; me: number; den: Den; shiny: boolean; /** names this raid in the save */ runKey: string; friends: number; /** the buttons after everything is taken */ children: React.ReactNode }) {
  const meta = useMeta(), win = g.over === 'win', done = useRef<RaidPay | null>(null), [open, setOpen] = useState(false);
  const [pay] = useState(() => { if (!done.current) updateSlot(s => { done.current = settleRaid(s.meta, den, { win, t: g.t, deed: deedOf(g, g.crew[me]!), shiny, friends, key: runKey }); }); return done.current!; });
  useEffect(() => { if (win) tellCleared(den.id); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const claim = claimOf(meta), rec = meta.raid?.won?.[den.sp];
  return (
    <div className="rd-end box col">
      <h2>{win ? `${iga(raidName(den.sp))} 힘을 다했다!` : '레이드 실패'}</h2>
      <p>{win ? <>{Math.floor(g.t / 60)}분 {Math.floor(g.t % 60)}초 만에 이겼다!{pay.first ? ' 이 포켓몬에게 거둔 첫 승리다.' : pay.best ? ' 최고 기록이다!' : ''}{rec && !pay.first ? <span className="muted"> ({rec.n}번째 승리)</span> : null}</> : lostWhy(g)}</p>
      <ScoreTable g={g} me={me} catching={win} />
      <Paid pay={pay} />
      <div className="row" data-numkeys>
        {claim ? <button className="btn primary" onClick={() => { sfx('confirm'); setOpen(true); }}>포획하러 가기</button> : children}
      </div>
      {open && <RaidCatch onClose={() => setOpen(false)} />}
    </div>
  );
}
