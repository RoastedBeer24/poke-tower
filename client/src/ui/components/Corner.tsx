// Game Corner: the slot machine and the 포켓 증권 stock board (rules in game/corner.ts).
import { useEffect, useRef, useState } from 'react';
import { useApp, toast } from '../store';
import { updateSlot } from '../save';
import { checkAchievements, TITLES } from '../../game/meta';
import { won, money, addMoney } from '../../game/asdalBag';
import { sfx } from '../audio';
import { Modal, ItemIcon } from './bits';
import { REEL, spin, payout, spinsToday, marketEffects, eventOf, BETS, today, COMPANIES, price, buyPrice, sellPrice, news, tickNow, TICK_MS, MAX_SHARES, type Reel } from '../../game/corner';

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
  const [bet, setBet] = useState<number>(1);
  const [reels, setReels] = useState<Reel[]>(['seven', 'seven', 'seven']);
  const [rolling, setRolling] = useState<boolean[]>([false, false, false]);
  const [msg, setMsg] = useState('BP를 걸고 레버를 당기자!');
  const timer = useRef<ReturnType<typeof setInterval>>();
  useEffect(() => () => clearInterval(timer.current), []);
  const go = () => {
    if (rolling.some(Boolean)) return;
    if (used >= spinsToday()) return setMsg('오늘은 더 돌릴 수 없어요. 내일 또 오세요!');
    if (meta.bp < bet) return setMsg('BP가 모자라요.');
    const result = spin();
    updateSlot(s => { s.meta.bp -= bet; (s.meta.corner ??= {}).spins = (s.meta.corner.spins ?? 0) + 1; s.meta.slots = { day: today(), spins: (s.meta.slots?.day === today() ? s.meta.slots.spins : 0) + 1 }; });
    sfx('select');
    setRolling([true, true, true]);
    setMsg('...');
    let n = 0;
    clearInterval(timer.current);
    timer.current = setInterval(() => {
      n++;
      const stop = [n > 10, n > 16, n > 22];
      setReels(r => r.map((_x, i) => (stop[i] ? result[i] : REEL[Math.floor(Math.random() * REEL.length)])));
      setRolling(stop.map(x => !x));
      if (n === 11 || n === 17) sfx('confirm');
      if (n > 22) {
        clearInterval(timer.current);
        const win = payout(result) * bet;
        if (win) {
          updateSlot(s => { s.meta.bp += win; if (result[0] === 'seven' && payout(result) >= 100) (s.meta.corner ??= {}).jackpots = (s.meta.corner.jackpots ?? 0) + 1; for (const id of checkAchievements(s.meta)) setTimeout(() => toast(`업적 달성: ${TITLES[id]}`)); });
          sfx(payout(result) >= 15 ? 'shiny' : 'buy');
          setMsg(payout(result) >= 30 ? `대박! ${win} BP를 얻었다!` : `${win} BP를 얻었다!`);
        } else setMsg('꽝… 다시 도전!');
      }
    }, 70);
  };
  return (
    <Modal title="슬롯머신" onClose={onClose}>
      <div className="col" style={{ gap: 10, alignItems: 'center' }}>
        <div className="slot-reels">{reels.map((r, i) => <div key={i} className={'slot-reel' + (rolling[i] ? ' spin' : '')}><Symbol s={r} /></div>)}</div>
        <b>{msg}</b>
        <div className="row">
          <span>건 BP</span>
          <div className="tabs">{BETS.map(b => <button key={b} className={'tab' + (bet === b ? ' on' : '')} onClick={() => setBet(b)}>{b}</button>)}</div>
          <button className="btn primary" data-numkeys onClick={go} disabled={rolling.some(Boolean)}>레버 당기기</button>
        </div>
        <span className="muted" style={{ fontSize: 12 }}>BP {meta.bp} · 오늘 남은 횟수 {spinsToday() - used}/{spinsToday()}</span>
        <span className="muted" style={{ fontSize: 11, textAlign: 'center' }}>배당: 7 7 7 ×100 · BAR ×30 · 피카츄 ×15 · 마릴 ×8 · 뚜벅쵸 ×5 · 버치열매 ×4<br />왼쪽부터 버치열매 2개 ×5 · 1개 ×2</span>
      </div>
    </Modal>
  );
}

function Spark({ pts }: { pts: number[] }) {
  const max = Math.max(...pts), min = Math.min(...pts), w = 120, hgt = 32;
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${(i / (pts.length - 1)) * w},${hgt - ((p - min) / Math.max(1, max - min)) * hgt}`).join(' ');
  const up = pts[pts.length - 1] >= pts[0];
  return <svg width={w} height={hgt} viewBox={`0 0 ${w} ${hgt}`} aria-hidden="true"><path d={d} fill="none" stroke={up ? '#e0524a' : '#3d7be0'} strokeWidth={2} /></svg>;
}

export function StockBoard({ onClose }: { onClose: () => void }) {
  const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null))!;
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const tick = tickNow(now);
  const left = Math.ceil(((tick + 1) * TICK_MS - now) / 1000);
  const held = meta.stocks ?? {};
  const value = COMPANIES.reduce((n, c) => n + (held[c.id]?.qty ?? 0) * sellPrice(c, tick), 0);
  const cost = COMPANIES.reduce((n, c) => n + (held[c.id]?.cost ?? 0), 0);
  const trade = (id: string, n: number) => {
    const c = COMPANIES.find(x => x.id === id)!;
    const h = held[id] ?? { qty: 0, cost: 0 };
    if (n > 0) {
      n = Math.min(n, MAX_SHARES - h.qty);
      const pay = buyPrice(c, tick) * n;
      if (n <= 0) return toast(`한 회사의 주식은 ${MAX_SHARES}주까지 가질 수 있어요.`);
      if (pay > money(meta)) return toast('돈이 모자라요.');
      updateSlot(s => { const x = ((s.meta.stocks ??= {})[id] ??= { qty: 0, cost: 0 }); addMoney(s.meta, -pay); x.qty += n; x.cost += pay; });
      sfx('buy');
    } else {
      const k = Math.min(-n, h.qty);
      if (!k) return;
      const get = sellPrice(c, tick) * k;
      updateSlot(s => { const x = s.meta.stocks![id]; addMoney(s.meta, get); const paid = Math.round(x.cost * (k / x.qty)); (s.meta.corner ??= {}).profit = (s.meta.corner.profit ?? 0) + get - paid; x.cost -= paid; x.qty -= k; if (!x.qty) delete s.meta.stocks![id]; for (const id of checkAchievements(s.meta)) setTimeout(() => toast(`업적 달성: ${TITLES[id]}`)); });
      sfx('confirm');
    }
  };
  return (
    <Modal title="포켓 증권" onClose={onClose}>
      <div className="col" style={{ gap: 8, fontSize: 13 }}>
        <div className="spread"><span>가진 돈 {won(money(meta))} · 평가액 {won(value)}{cost ? <span style={{ color: value >= cost ? '#e0524a' : '#3d7be0' }}> ({value >= cost ? '+' : ''}{(value - cost).toLocaleString()})</span> : null}</span><span className="muted">다음 시세까지 {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</span></div>
        {COMPANIES.map(c => {
          const p = price(c, tick), prev = price(c, tick - 1), h = held[c.id];
          const pts = Array.from({ length: 36 }, (_, i) => price(c, tick - 35 + i));
          return (
            <div key={c.id} className="box col" style={{ gap: 4, padding: 8 }}>
              <div className="spread">
                <div className="col" style={{ gap: 0 }}><b>{c.name}</b><span className="muted" style={{ fontSize: 11 }}>{c.desc}</span></div>
                <Spark pts={pts} />
                <div className="col" style={{ gap: 0, alignItems: 'flex-end' }}><b>{won(p)}</b><span style={{ fontSize: 11, color: p > prev ? '#e0524a' : p < prev ? '#3d7be0' : undefined }}>{p > prev ? '▲' : p < prev ? '▼' : '-'} {Math.abs(p - prev).toLocaleString()}</span></div>
              </div>
              <span className={eventOf(c, tick) ? '' : 'muted'} style={{ fontSize: 11, fontWeight: eventOf(c, tick) ? 700 : undefined, color: eventOf(c, tick) ? (eventOf(c, tick)!.up ? '#e0524a' : '#3d7be0') : undefined }}>📰 {news(c, tick)}</span>
              <div className="row" style={{ gap: 4 }}>
                <span style={{ flex: 1, fontSize: 12 }}>{h ? `${h.qty}주 보유 · 평균 ${won(Math.round(h.cost / h.qty))}` : '보유 없음'}</span>
                <button className="btn small" onClick={() => trade(c.id, 1)}>사기 ({buyPrice(c, tick).toLocaleString()})</button>
                <button className="btn small" onClick={() => trade(c.id, 10)}>×10</button>
                <button className="btn small" disabled={!h} onClick={() => trade(c.id, -1)}>팔기</button>
                <button className="btn small" disabled={!h} onClick={() => trade(c.id, -(h?.qty ?? 0))}>전부</button>
              </div>
            </div>
          );
        })}
        <div className="box col" style={{ gap: 2, padding: 8 }}>
          <b style={{ fontSize: 12 }}>시장 효과</b>
          {marketEffects(tick).map(e => <span key={e.id} style={{ fontSize: 11, opacity: e.on ? 1 : 0.45 }}>{e.on ? '● ' : '○ '}{e.cond} → {e.text}</span>)}
        </div>
        <span className="muted" style={{ fontSize: 11 }}>시세는 10분마다 바뀌고 모든 트레이너에게 같아요. 살 때는 수수료가 붙어요.</span>
      </div>
    </Modal>
  );
}
