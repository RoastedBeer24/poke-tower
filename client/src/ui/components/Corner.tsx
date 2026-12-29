// Game Corner: the slot machine (rules in game/corner.ts). The 포켓 증권 board is in ./Market.tsx.
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { addTp } from '../../game/tp';
import { addGp, roundGp } from '../../game/games/gp';
import { noteUse } from '../../game/stats';
import { useApp } from '../store';
import { updateSlot } from '../save';
import { checkAchievements } from '../../game/meta';
import { sfx } from '../audio';
import { Modal, ItemIcon } from './bits';
import { mini, buzz, useFxOverlay } from '../miniFx';
import { useCardTable } from './games/cardTable';
import { SPUN, STOPS } from '../../game/games/machineMotion';
import { REEL, spin, payout, spinsToday, BETS, today, type Reel } from '../../game/corner';
export { StockBoard } from './Market';

/* the machine as a solid thing (from 그래픽 「보통」 up); else the flat reels below */
const SlotStage = lazy(() => import('./games/Slots3d').then(m => ({ default: m.SlotStage })));
const ICON = (n: number) => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-vii/icons/${n}.png`;
function Symbol({ s }: { s: Reel }) {
  if (s === 'seven') return <b className="reel-7">7</b>;
  if (s === 'bar') return <b className="reel-bar">BAR</b>;
  if (s === 'cherry') return <ItemIcon id="cheriberry" size={40} />;
  return <img src={ICON(s === 'pikachu' ? 25 : s === 'marill' ? 183 : 43)} alt="" width={56} height={42} style={{ imageRendering: 'pixelated', objectFit: 'contain' }} />;
}

export function SlotMachine({ onClose }: { onClose: () => void }) {
  const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null))!;
  const used = meta.slots?.day === today() ? meta.slots.spins : 0;
  const [bet, setBet] = useState<number>(BETS[0]);
  const [reels, setReels] = useState<Reel[]>(['seven', 'seven', 'seven']);
  const [rolling, setRolling] = useState<boolean[]>([false, false, false]);
  const [msg, setMsg] = useState('TP를 걸고 레버를 잡아 아래로 당겨 보세요!');
  const timer = useRef<ReturnType<typeof setInterval>>(), waits = useRef<ReturnType<typeof setTimeout>[]>([]), d3 = useCardTable(), [round, setRound] = useState(0), [coins, setCoins] = useState(0), /** the TP shown while the reels turn (the prize is in the save already) */ [held, hold] = useState<number | null>(null);
  useEffect(() => () => { clearInterval(timer.current); waits.current.forEach(clearTimeout); }, []);
  const fx = useFxOverlay(mini);
  const burst = (name: string, k: number) => { const b = fx.box.current; if (b) fx.play(name, b.clientWidth / 2, 50, k); };
  /** false = it can't turn now */
  const go = (): boolean => {
    if (rolling.some(Boolean)) return false;
    const free = used >= spinsToday(); // today's paid spins are used: the machine spins for practice (no bet, no prize)
    if (!free && meta.tp < bet) { setMsg('TP가 모자라요.'); sfx('error'); return false; }
    const result = spin();
    const win = free ? 0 : payout(result) * bet;
    // Bet and prize in one save: closing the window (or reloading) while the reels turn loses nothing (the reels only show it).
    if (!free) updateSlot(s => {
      addTp(s.meta, -bet, 'slots'); addGp(s.meta, roundGp('slots', bet, 0)); (s.meta.corner ??= {}).spins = (s.meta.corner.spins ?? 0) + 1; noteUse(s.meta, 'play:slots'); s.meta.slots = { day: today(), spins: (s.meta.slots?.day === today() ? s.meta.slots.spins : 0) + 1 };
      if (win) { addTp(s.meta, win, 'slots'); if (result[0] === 'seven' && payout(result) >= 100) (s.meta.corner ??= {}).jackpots = (s.meta.corner.jackpots ?? 0) + 1; }
    });
    hold(meta.tp - (free ? 0 : bet)); sfx('select');
    setRolling([true, true, true]);
    setMsg('...');
    /** the reels stand still: only now is anything told */
    const tell = () => {
      hold(null); if (win) updateSlot(x => { checkAchievements(x.meta); });
      if (free) { if (payout(result)) { burst('win', 2.4); mini.sound('coin', 0.5); setMsg(`${payout(result) >= 30 ? '대박! ' : ''}×${payout(result)} 당첨! (연습)`); } else { mini.sound('lose', 0.6); setMsg('꽝… (연습)'); } }
      else if (win) {
        if (payout(result) >= 15) { burst('bigwin', 3); mini.sound('jackpot'); buzz([30, 40, 60]); } else { burst('win', 2.4); mini.sound('coin'); }
        setMsg(payout(result) >= 30 ? `대박! ${win.toLocaleString()} TP를 얻었다!` : `${win.toLocaleString()} TP를 얻었다!`);
      } else { mini.sound('lose', 0.6); setMsg('꽝… 다시 도전!'); }
    };
    if (d3.on) {
      waits.current.forEach(clearTimeout); setReels(result); setCoins(payout(result) ? Math.min(30, 4 + payout(result)) : 0); setRound(r => r + 1);
      const end = d3.still ? 0 : SPUN * 1000; waits.current = [...(d3.still ? [] : STOPS.map(t => setTimeout(() => sfx('confirm'), t * 1000))), setTimeout(() => { setRolling([false, false, false]); tell(); }, end)]; return true;
    }
    let n = 0;
    clearInterval(timer.current);
    timer.current = setInterval(() => {
      n++;
      const stop = [n > 10, n > 16, n > 22];
      setReels(r => r.map((_x, i) => (stop[i] ? result[i] : REEL[Math.floor(Math.random() * REEL.length)])));
      setRolling(stop.map(x => !x));
      if (n === 11 || n === 17) sfx('confirm');
      if (n > 22) { clearInterval(timer.current); tell(); }
    }, 70);
    return true;
  };
  return (
    <Modal title="슬롯머신" onClose={onClose} help="slots">
      <div ref={fx.box} className="col" style={{ gap: 10, alignItems: 'center', position: 'relative' }}>
        {fx.layer}
        {d3.on ? <Suspense fallback={<div className="cz-3d slot" />}><SlotStage round={round} reels={reels} coins={coins} pull={go} idle={!rolling.some(Boolean)} still={d3.still} fail={() => { d3.fail(); waits.current.forEach(clearTimeout); setRolling([false, false, false]); hold(null); }} /></Suspense> : <div className="slot-reels">{reels.map((r, i) => <div key={i} className={'slot-reel' + (rolling[i] ? ' spin' : '')}><Symbol s={r} /></div>)}</div>}
        <b>{msg}</b>
        <div className="row">
          <span>건 TP</span>
          <div className="tabs">{BETS.map(b => <button key={b} className={'tab' + (bet === b ? ' on' : '')} onClick={() => setBet(b)}>{b}</button>)}</div>
          <button className="btn primary" data-numkeys onClick={() => void go()} disabled={rolling.some(Boolean)}>레버 당기기</button>
        </div>
        <span className="muted" style={{ fontSize: 12 }}>{(held ?? meta.tp ?? 0).toLocaleString()} TP · 오늘 {used}번 돌렸어요</span>
        <span className="muted" style={{ fontSize: 11, textAlign: 'center' }}>배당: 7 7 7 ×100 · BAR ×30 · 피카츄 ×15 · 마릴 ×8 · 뚜벅쵸 ×5 · 버치열매 ×4<br />왼쪽부터 버치열매 2개 ×5 · 1개 ×2</span>
      </div>
    </Modal>
  );
}
