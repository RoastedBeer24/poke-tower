// 포켓 증권 board: market list by sector, funds, news, and the account (holdings, shorts, reserved orders, profit
// history, 증권 업적). Rules and prices in game/market.ts; everything here is in TP.
import { useEffect, useMemo, useState } from 'react';
import { useTab } from '../remember';
import { useApp, toast } from '../store';
import { updateSlot } from '../save';
import { checkAchievements, achievementText } from '../../game/meta';
import { tpText, tpOf } from '../../game/tp';
import { sfx } from '../audio';
import { Modal } from './bits';
import {
  COMPANIES, FUNDS, SECTORS, assetOf, price, buyPrice, sellPrice, series, tickNow, TICK_MS, TICKS_PER_DAY,
  newsFeed, schedule, moveNews, marketEffects, holdings, invested, portfolioValue, coverValue, todayProfit, kstDay,
  buy, sell, short, cover, placeOrder, cancelOrder, settle, needsSettle, MARKET_ACH, rewardText, calmness, sectorName,
  BUY_FEE, SELL_TAX, FUND_FEE, SHORT_FEE, COVER_FEE, BORROW_PER_DAY,
  type Company, type NewsItem, type TradeResult, type SectorId,
} from '../../game/market';
import type { Meta } from '../../game/types';

type Tab = 'list' | 'funds' | 'news' | 'account';
const UP = 'var(--mk-up)', DOWN = 'var(--mk-down)';
const toneColor = (d: number) => (d > 0 ? UP : d < 0 ? DOWN : undefined);
const pct = (a: number, b: number) => (b ? ((a - b) / b) * 100 : 0);
const signed = (n: number, digits = 1) => `${n > 0 ? '+' : ''}${n.toFixed(digits)}%`;
const signedWon = (n: number) => `${n > 0 ? '+' : n < 0 ? '-' : ''}${Math.abs(Math.round(n)).toLocaleString()} TP`;

function Spark({ pts, w = 64, h = 24 }: { pts: number[]; w?: number; h?: number }) {
  const max = Math.max(...pts), min = Math.min(...pts);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${((i / (pts.length - 1)) * w).toFixed(1)},${(h - 2 - ((p - min) / Math.max(1, max - min)) * (h - 4)).toFixed(1)}`).join(' ');
  return <svg className="mk-spark" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true"><path d={d} fill="none" stroke={pts[pts.length - 1] >= pts[0] ? UP : DOWN} strokeWidth={1.6} /></svg>;
}

const RANGES = [
  { id: '6h', name: '6시간', n: 37, step: 1, label: (i: number) => `${(36 - i) * 10}분 전` },
  { id: '1d', name: '하루', n: 49, step: 3, label: (i: number) => `${((48 - i) * 0.5).toFixed(1)}시간 전` },
  { id: '1w', name: '일주일', n: 57, step: 18, label: (i: number) => `${((56 - i) * 3 / 24).toFixed(1)}일 전` },
] as const;
type RangeId = (typeof RANGES)[number]['id'];

function Chart({ c, tick, range, avg }: { c: Company; tick: number; range: RangeId; avg?: number }) {
  const r = RANGES.find(x => x.id === range)!;
  const pts = useMemo(() => series(c, tick, r.n, r.step), [c, tick, r]);
  const W = 320, H = 130, PAD = 4;
  const lo = Math.min(...pts, avg ?? Infinity), hi = Math.max(...pts, avg ?? -Infinity);
  const y = (p: number) => PAD + (1 - (p - lo) / Math.max(1, hi - lo)) * (H - PAD * 2);
  const x = (i: number) => (i / (pts.length - 1)) * W;
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p).toFixed(1)}`).join(' ');
  const up = pts[pts.length - 1]! >= pts[0]!;
  const [hover, setHover] = useState<number | null>(null);
  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    const b = e.currentTarget.getBoundingClientRect();
    setHover(Math.max(0, Math.min(pts.length - 1, Math.round(((e.clientX - b.left) / b.width) * (pts.length - 1)))));
  };
  return (
    <div className="mk-chart">
      <div className="mk-chart-top">
        <span>최고 {tpText(hi)}</span>
        <span>{hover !== null ? `${r.label(hover)}: ${tpText(pts[hover]!)}` : `최저 ${tpText(lo)}`}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`${c.name} ${r.name} 시세`}
        onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setHover(null)}>
        <defs>
          <linearGradient id={`mkg-${c.id}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor={up ? '#d2382f' : '#2f6fd0'} stopOpacity={0.25} />
            <stop offset="1" stopColor={up ? '#d2382f' : '#2f6fd0'} stopOpacity={0} />
          </linearGradient>
        </defs>
        <path d={`${line} L${W},${H} L0,${H} Z`} fill={`url(#mkg-${c.id})`} />
        {avg !== undefined && <line x1={0} x2={W} y1={y(avg)} y2={y(avg)} stroke="#8a8068" strokeDasharray="4 3" strokeWidth={1} vectorEffect="non-scaling-stroke" />}
        <path d={line} fill="none" stroke={up ? UP : DOWN} strokeWidth={2} vectorEffect="non-scaling-stroke" />
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={0} y2={H} stroke="#4a4436" strokeWidth={1} vectorEffect="non-scaling-stroke" />}
      </svg>
      {avg !== undefined && <span className="mk-chart-note">점선 = 내 평균 매입가</span>}
    </div>
  );
}

function NewsLine({ n, onOpen }: { n: NewsItem; onOpen?: (id: string) => void }) {
  const one = n.ids.length === 1 && onOpen;
  return (
    <button type="button" className={`mk-news ${n.tone}`} disabled={!one} onClick={() => one && onOpen!(n.ids[0]!)}>
      <span className="mk-tag">{n.tag}</span>
      <span className="mk-news-text">{n.icon} {n.text}</span>
    </button>
  );
}

function Stepper({ value, set, min = 1, max, step = 1, fmt }: { value: number; set: (n: number) => void; min?: number; max: number; step?: number; fmt?: (n: number) => string }) {
  return (
    <div className="mk-stepper">
      <button type="button" className="btn small" disabled={value <= min} onClick={() => set(Math.max(min, value - step))} aria-label="줄이기">−</button>
      <b className="num">{fmt ? fmt(value) : value}</b>
      <button type="button" className="btn small" disabled={value >= max} onClick={() => set(Math.min(max, value + step))} aria-label="늘리기">+</button>
    </div>
  );
}

/** One stock's page: chart, news, trading, short selling and a reserved order. */
function Detail({ c, meta, tick, act, onBack }: { c: Company; meta: Meta; tick: number; act: (f: (m: Meta) => TradeResult, sound?: 'buy' | 'confirm') => void; onBack: () => void }) {
  const [range, setRange] = useState<RangeId>('1d');
  const [qty, setQty] = useState(1);
  const [mode, setMode] = useState<'trade' | 'order'>('trade');
  const p = price(c, tick), prev = price(c, tick - 1), day = price(c, tick - TICKS_PER_DAY);
  const bp = buyPrice(c, tick), sp = sellPrice(c, tick);
  const h = holdings(meta)[c.id], s = meta.market?.shorts?.[c.id], order = meta.market?.orders?.find(o => o.id === c.id);
  const [side, setSide] = useState<'buy' | 'sell'>(h ? 'sell' : 'buy');
  const [limit, setLimit] = useState(() => Math.round(p * (h ? 1.05 : 0.95)));
  const news = newsFeed(tick).filter(n => n.ids.includes(c.id));
  const canBuy = Math.max(1, Math.floor(tpOf(meta) / bp));
  const maxQty = Math.max(1, Math.max(canBuy, h?.qty ?? 0, s?.qty ?? 0));
  const n = Math.min(qty, maxQty);
  const feeText = c.fund ? `수수료 ${FUND_FEE * 100}%` : `사기 수수료 ${BUY_FEE * 100}% · 팔 때 세금 ${SELL_TAX * 100}%`;
  const stepL = Math.max(1, Math.round(p * 0.01));
  return (
    <div className="col mk-detail" style={{ gap: 8 }}>
      <div className="spread">
        <button type="button" className="btn small" onClick={onBack}>← 목록</button>
        <span className="mk-sector">{sectorName(c.sector)}{c.fund ? ' · 펀드' : ''}</span>
      </div>
      <div className="mk-title">
        <div className="grow">
          <h3>{c.name}</h3>
          <span className="muted" style={{ fontSize: 12 }}>{c.desc}</span>
        </div>
        <div className="mk-price-big">
          <b className="num">{tpText(p)}</b>
          <span className="num" style={{ color: toneColor(p - prev) }}>{p > prev ? '▲' : p < prev ? '▼' : '-'}{Math.abs(p - prev).toLocaleString()} · 하루 {signed(pct(p, day))}</span>
        </div>
      </div>
      <div className="tabs" role="tablist">{RANGES.map(r => <button key={r.id} type="button" role="tab" aria-selected={range === r.id} className={'tab' + (range === r.id ? ' on' : '')} onClick={() => setRange(r.id)}>{r.name}</button>)}</div>
      <Chart c={c} tick={tick} range={range} avg={h ? h.cost / h.qty : undefined} />
      <div className="mk-facts">
        <span>사는 값 <b>{tpText(bp)}</b></span>
        <span>파는 값 <b>{tpText(sp)}</b></span>
        <span>{c.yield ? <>배당 하루 <b>{(c.yield * 100).toFixed(2)}%</b></> : '배당 없음'}</span>
        <span>{calmness(c)}</span>
      </div>
      <div className="col mk-newslist" style={{ gap: 4 }}>
        {news.map(x => <NewsLine key={x.key} n={x} />)}
        <span className="muted" style={{ fontSize: 11 }}>📈 {moveNews(c, tick)}</span>
      </div>
      {(h || s) && (
        <div className="mk-pos">
          {h && <div className="spread"><span>보유 {h.qty}주 · 평균 {tpText(Math.round(h.cost / h.qty))}</span><b style={{ color: toneColor(sp * h.qty - h.cost) }}>{signedWon(sp * h.qty - h.cost)}</b></div>}
          {s && <div className="spread"><span>공매도 {s.qty}주 · 판 값 {tpText(Math.round(s.entry / s.qty))}</span><b style={{ color: toneColor(coverValue(s, p, s.qty, tick) - s.paid) }}>{signedWon(coverValue(s, p, s.qty, tick) - s.paid)}</b></div>}
        </div>
      )}
      <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={mode === 'trade'} className={'tab' + (mode === 'trade' ? ' on' : '')} onClick={() => setMode('trade')}>바로 거래</button>
        <button type="button" role="tab" aria-selected={mode === 'order'} className={'tab' + (mode === 'order' ? ' on' : '')} onClick={() => setMode('order')}>예약 주문{order ? ' ●' : ''}</button>
      </div>
      {mode === 'trade' ? (
        <div className="mk-trade">
          <div className="mk-qty">
            <span>수량</span>
            <Stepper value={n} set={setQty} max={maxQty} fmt={v => `${v}주`} />
            <div className="mk-quick">
              {[1, 10].map(v => <button key={v} type="button" className="btn small" onClick={() => setQty(v)}>{v}</button>)}
              <button type="button" className="btn small" onClick={() => setQty(maxQty)}>최대</button>
            </div>
          </div>
          <div className="mk-actions">
            <button type="button" className="btn primary" onClick={() => { if (bp * n >= 5000 && !confirm(`${tpText(bp * n)}로 ${n}주를 살까요?`)) return; act(m => buy(m, c.id, n, tick), 'buy'); }}>사기<small>{tpText(bp * n)}</small></button>
            <button type="button" className="btn" disabled={!h} onClick={() => act(m => sell(m, c.id, n, tick))}>팔기<small>{h ? tpText(sp * Math.min(n, h.qty)) : '보유 없음'}</small></button>
            {!c.fund && <button type="button" className="btn dark" onClick={() => { const col = Math.ceil(p * n * (1 + SHORT_FEE)); if (col >= 5000 && !confirm(`담보 ${tpText(col)}를 맡기고 ${n}주를 공매도할까요?`)) return; act(m => short(m, c.id, n, tick), 'buy'); }}>공매도<small>담보 {tpText(Math.ceil(p * n * (1 + SHORT_FEE)))}</small></button>}
            {!c.fund && <button type="button" className="btn dark" disabled={!s} onClick={() => act(m => cover(m, c.id, n, tick))}>갚기<small>{s ? tpText(coverValue(s, p, Math.min(n, s.qty), tick)) : '공매도 없음'}</small></button>}
          </div>
          <span className="muted mk-fine">{feeText}{c.fund ? ' · 펀드는 공매도할 수 없어요.' : ` · 공매도: 값이 떨어지면 벌고 오르면 잃어요. 담보 수수료 ${SHORT_FEE * 100}%, 갚을 때 ${COVER_FEE * 100}%, 빌린 값 하루 ${(BORROW_PER_DAY * 100).toFixed(2)}%. 두 배로 오르면 담보를 모두 잃어요.`}</span>
        </div>
      ) : order ? (
        <div className="mk-trade">
          <span>{order.side === 'buy' ? `사는 값이 ${tpText(order.limit)} 이하가 되면 ${order.qty}주를 산다.` : `파는 값이 ${tpText(order.limit)} 이상이 되면 ${order.qty}주를 판다.`}</span>
          <span className="muted mk-fine">남은 기한 {Math.max(0, Math.ceil((order.placed + 3 * TICKS_PER_DAY - tick) / 6))}시간{order.escrow ? ` · 맡긴 돈 ${tpText(order.escrow)}` : ''}</span>
          <button type="button" className="btn" onClick={() => act(m => cancelOrder(m, c.id), 'confirm')}>예약 취소</button>
        </div>
      ) : (
        <div className="mk-trade">
          <div className="tabs">
            <button type="button" className={'tab' + (side === 'buy' ? ' on' : '')} onClick={() => { setSide('buy'); setLimit(Math.round(p * 0.95)); }}>싸지면 사기</button>
            <button type="button" className={'tab' + (side === 'sell' ? ' on' : '')} disabled={!h} onClick={() => { setSide('sell'); setLimit(Math.round(p * 1.05)); }}>오르면 팔기</button>
          </div>
          <div className="mk-qty">
            <span>{side === 'buy' ? '사는 값' : '파는 값'}</span>
            <Stepper value={limit} set={setLimit} min={1} max={p * 3} step={stepL} fmt={v => `${v.toLocaleString()} TP`} />
            <span className="num" style={{ fontSize: 11, color: toneColor(limit - p) }}>지금보다 {signed(pct(limit, side === 'buy' ? bp : sp))}</span>
          </div>
          <div className="mk-qty">
            <span>수량</span>
            <Stepper value={n} set={setQty} max={side === 'sell' ? Math.max(1, h?.qty ?? 1) : canBuy} fmt={v => `${v}주`} />
          </div>
          <button type="button" className="btn primary" disabled={side === 'sell' && !h} onClick={() => { if (side === 'buy' && limit * n >= 5000 && !confirm(`${tpText(limit * n)}를 맡기고 예약을 걸까요?`)) return; act(m => placeOrder(m, c.id, side, limit, side === 'sell' ? Math.min(n, h?.qty ?? 0) : n, tick), 'confirm'); }}>
            예약 걸기{side === 'buy' ? ` (${tpText(limit * n)} 맡김)` : ''}
          </button>
          <span className="muted mk-fine">자리를 비운 동안에도 10분마다 시세를 확인해 체결해요. 기한은 3일, 종목마다 하나씩.</span>
        </div>
      )}
    </div>
  );
}

function Row({ c, tick, meta, flagged, onOpen }: { c: Company; tick: number; meta: Meta; flagged?: NewsItem; onOpen: () => void }) {
  const p = price(c, tick), day = price(c, tick - TICKS_PER_DAY);
  const h = holdings(meta)[c.id], s = meta.market?.shorts?.[c.id];
  const pts = useMemo(() => series(c, tick, 49, 3), [c, tick]);
  return (
    <button type="button" className="mk-row" onClick={onOpen}>
      <span className="mk-row-name">
        <b>{c.name}{flagged && <i className={`mk-dot ${flagged.tone}`} title={flagged.text} />}</b>
        <small>{sectorName(c.sector)}{c.yield ? ` · 배당 ${(c.yield * 100).toFixed(2)}%` : ''}{h ? ` · ${h.qty}주` : ''}{s ? ` · 공매도 ${s.qty}주` : ''}</small>
      </span>
      <Spark pts={pts} />
      <span className="mk-row-price">
        <b className="num">{p.toLocaleString()}</b>
        <small className="num" style={{ color: toneColor(p - day) }}>{signed(pct(p, day))}</small>
      </span>
    </button>
  );
}

function Account({ meta, tick, open, act }: { meta: Meta; tick: number; open: (id: string) => void; act: (f: (m: Meta) => TradeResult, sound?: 'buy' | 'confirm') => void }) {
  const held = Object.entries(holdings(meta)).filter(([id]) => assetOf(id));
  const shorts = Object.entries(meta.market?.shorts ?? {}).filter(([id]) => assetOf(id));
  const orders = meta.market?.orders ?? [];
  const value = portfolioValue(meta, tick);
  const cost = held.reduce((n, [, x]) => n + x.cost, 0) + shorts.reduce((n, [, s]) => n + s.paid, 0);
  const used = invested(meta);
  const today = kstDay(tick);
  const days = Array.from({ length: 14 }, (_, i) => { const d = today - 13 + i; return [d, meta.market?.days?.find(x => x[0] === d)?.[1] ?? 0] as const; });
  const big = Math.max(1, ...days.map(([, v]) => Math.abs(v)));
  const ach = meta.market?.ach ?? [];
  return (
    <div className="col" style={{ gap: 10 }}>
      <div className="mk-summary">
        <div><small>평가액</small><b className="num">{tpText(value)}</b></div>
        <div><small>투자 원금</small><b className="num">{tpText(cost)}</b></div>
        <div><small>평가손익</small><b className="num" style={{ color: toneColor(value - cost) }}>{signedWon(value - cost)}</b></div>
      </div>
      <div className="col" style={{ gap: 2 }}>
        <div className="spread" style={{ fontSize: 12 }}><span>시장에 넣은 돈</span><span className="num">{tpText(used)}</span></div>
        <span className="muted mk-fine">산 주식의 원금, 공매도 담보, 예약 주문에 맡긴 돈을 합친 값이에요. 투자 한도는 없어요.</span>
      </div>
      <h3>가진 종목</h3>
      {!held.length && !shorts.length && <span className="muted">아직 가진 종목이 없어요. 시세 탭에서 회사를 눌러 사 보세요.</span>}
      {held.map(([id, x]) => {
        const c = assetOf(id)!, v = sellPrice(c, tick) * x.qty;
        return (
          <button key={id} type="button" className="mk-row" onClick={() => open(id)}>
            <span className="mk-row-name"><b>{c.name}</b><small>{x.qty}주 · 평균 {tpText(Math.round(x.cost / x.qty))}</small></span>
            <span className="mk-row-price"><b className="num">{tpText(v)}</b><small className="num" style={{ color: toneColor(v - x.cost) }}>{signedWon(v - x.cost)} ({signed(pct(v, x.cost))})</small></span>
          </button>
        );
      })}
      {shorts.map(([id, s]) => {
        const c = assetOf(id)!, v = coverValue(s, price(c, tick), s.qty, tick);
        return (
          <button key={id} type="button" className="mk-row short" onClick={() => open(id)}>
            <span className="mk-row-name"><b>{c.name} <span className="mk-tag">공매도</span></b><small>{s.qty}주 · 판 값 {tpText(Math.round(s.entry / s.qty))}</small></span>
            <span className="mk-row-price"><b className="num">{tpText(v)}</b><small className="num" style={{ color: toneColor(v - s.paid) }}>{signedWon(v - s.paid)}</small></span>
          </button>
        );
      })}
      {orders.length > 0 && <h3>예약 주문</h3>}
      {orders.map(o => (
        <div key={o.id} className="mk-row static">
          <span className="mk-row-name"><b>{assetOf(o.id)?.name ?? o.id}</b><small>{o.side === 'buy' ? `${tpText(o.limit)} 이하에 ${o.qty}주 사기` : `${tpText(o.limit)} 이상에 ${o.qty}주 팔기`}</small></span>
          <button type="button" className="btn small" onClick={() => act(m => cancelOrder(m, o.id), 'confirm')}>취소</button>
        </div>
      ))}
      <h3>수익 기록</h3>
      <div className="mk-days" role="img" aria-label="최근 14일 실현 수익">
        {days.map(([d, v]) => (
          <div key={d} className="mk-day" title={signedWon(v)}>
            <span className="hi">{v > 0 && <i className="up" style={{ height: `${Math.max(4, (v / big) * 100)}%` }} />}</span>
            <span className="lo">{v < 0 && <i className="down" style={{ height: `${Math.max(4, (-v / big) * 100)}%` }} />}</span>
          </div>
        ))}
      </div>
      <div className="mk-days-axis"><span>2주 전</span><span>오늘</span></div>
      <div className="mk-facts">
        <span>오늘 <b style={{ color: toneColor(todayProfit(meta, tick)) }}>{signedWon(todayProfit(meta, tick))}</b></span>
        <span>누적 실현 <b style={{ color: toneColor(meta.corner?.profit ?? 0) }}>{signedWon(meta.corner?.profit ?? 0)}</b></span>
        <span>받은 배당 <b>{tpText(meta.market?.div ?? 0)}</b></span>
        <span>낸 수수료 <b>{tpText(Math.round(meta.market?.fees ?? 0))}</b></span>
        <span>거래 <b>{meta.market?.trades ?? 0}번</b></span>
        <span>최고 한 방 <b>{tpText(meta.market?.best ?? 0)}</b></span>
      </div>
      <h3>증권 업적</h3>
      <div className="col" style={{ gap: 4 }}>
        {MARKET_ACH.map(a => (
          <div key={a.id} className={'mk-ach' + (ach.includes(a.id) ? ' done' : '')}>
            <span className="mk-ach-tick">{ach.includes(a.id) ? '✓' : ''}</span>
            <span className="grow"><b>{a.name}</b><small>{a.desc}</small></span>
            <span className="mk-ach-prize">{rewardText(a)}</span>
          </div>
        ))}
      </div>
      <h3>시장 효과</h3>
      <div className="col" style={{ gap: 2 }}>
        {marketEffects(tick).map(e => <span key={e.id} style={{ fontSize: 12, opacity: e.on ? 1 : 0.5 }}>{e.on ? '● ' : '○ '}{e.cond} → {e.text}</span>)}
      </div>
    </div>
  );
}

export function StockBoard({ onClose }: { onClose: () => void }) {
  const slot = useApp(s => (s.slot !== null ? s.slots[s.slot]! : null))!;
  const meta = slot.meta;
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const tick = tickNow(now);
  const left = Math.ceil(((tick + 1) * TICK_MS - now) / 1000);
  const [tab, setTab] = useTab<Tab>('market', 'list', v => ['list', 'funds', 'news', 'account'].includes(v));
  const [sector, setSector] = useState<SectorId | 'all' | 'mine'>('all');
  const [sel, setSel] = useState<string | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const feed = useMemo(() => newsFeed(tick), [tick]);

  const show = (msgs: string[]) => { if (!msgs.length) return; setLog(l => [...msgs, ...l].slice(0, 6)); toast(msgs[0]!); };
  // Fill reserved orders and pay dividends that came due while the board was closed (and each new tick while open).
  useEffect(() => {
    if (!needsSettle(meta, tick)) return;
    let msgs: string[] = [];
    updateSlot(s => { msgs = settle(s.meta, tick); });
    show(msgs);
  }, [tick]); // eslint-disable-line react-hooks/exhaustive-deps

  const act = (f: (m: Meta) => TradeResult, sound: 'buy' | 'confirm' = 'confirm') => {
    let r: TradeResult = { ok: false, msg: '', notes: [] };
    let got: string[] = [];
    updateSlot(s => { r = f(s.meta); if (r.ok) got = checkAchievements(s.meta); });
    if (!r.ok) { sfx('error'); toast(r.msg); return; }
    sfx(sound);
    show([r.msg, ...r.notes, ...(got.length ? [achievementText(got)] : [])]);
  };

  const value = portfolioValue(meta, tick);
  const cost = Object.values(holdings(meta)).reduce((n, x) => n + x.cost, 0) + Object.values(meta.market?.shorts ?? {}).reduce((n, s) => n + s.paid, 0);
  const flagOf = (id: string) => feed.find(n => n.ids.length <= 3 && n.ids.includes(id) && n.tag !== '광장') ?? feed.find(n => n.ids.length <= 3 && n.ids.includes(id));
  const selected = sel ? assetOf(sel) : null;
  const list = COMPANIES.filter(c => sector === 'all' || (sector === 'mine' ? holdings(meta)[c.id] || meta.market?.shorts?.[c.id] : c.sector === sector));
  const allIdx = price(FUNDS.find(f => f.id === 'fund:all')!, tick), allDay = price(FUNDS.find(f => f.id === 'fund:all')!, tick - TICKS_PER_DAY);

  return (
    <Modal title="포켓 증권" onClose={onClose} help="market">
      <div className="col mk" style={{ gap: 8 }}>
        <div className="mk-head">
          <span>가진 돈 <b className="num">{tpText(tpOf(meta))}</b></span>
          <span>평가액 <b className="num">{tpText(value)}</b>{cost ? <small className="num" style={{ color: toneColor(value - cost) }}> {signedWon(value - cost)}</small> : null}</span>
          <span className="muted">종합지수 <b className="num" style={{ color: toneColor(allIdx - allDay) }}>{allIdx.toLocaleString()}</b> · 다음 시세 {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</span>
        </div>
        {log.length > 0 && (
          <div className="mk-log" role="status">
            {log.slice(0, 3).map((m, i) => <span key={i} style={{ opacity: i ? 0.6 : 1 }}>{m}</span>)}
            <button type="button" className="btn small" onClick={() => setLog([])} aria-label="알림 지우기">✕</button>
          </div>
        )}
        {selected ? (
          <Detail key={selected.id} c={selected} meta={meta} tick={tick} act={act} onBack={() => setSel(null)} />
        ) : (
          <>
            <div className="tabs mk-tabs" role="tablist">
              {([['list', '시세'], ['funds', '펀드'], ['news', `뉴스${feed.some(n => n.tag === '특보' || n.tag === '제보') ? ' ●' : ''}`], ['account', '내 계좌']] as const).map(([id, name]) => (
                <button key={id} type="button" role="tab" aria-selected={tab === id} className={'tab' + (tab === id ? ' on' : '')} onClick={() => setTab(id)}>{name}</button>
              ))}
            </div>
            {tab === 'list' && (
              <>
                <div className="mk-chips">
                  {([['all', '전체'], ['mine', '보유'], ...SECTORS.map(s => [s.id, `${s.icon} ${s.name}`])] as [SectorId | 'all' | 'mine', string][]).map(([id, name]) => (
                    <button key={id} type="button" className={'mk-chip' + (sector === id ? ' on' : '')} onClick={() => setSector(id)}>{name}</button>
                  ))}
                </div>
                {list.map(c => <Row key={c.id} c={c} tick={tick} meta={meta} flagged={flagOf(c.id)} onOpen={() => setSel(c.id)} />)}
                {!list.length && <span className="muted">가진 종목이 없어요.</span>}
              </>
            )}
            {tab === 'funds' && (
              <>
                <span className="muted mk-fine">펀드 한 주는 그 업종 회사들의 평균을 따라가요(모두 기준가일 때 100 TP). 수수료 {FUND_FEE * 100}%로 싸고 덜 흔들리지만, 공매도는 안 돼요.</span>
                {FUNDS.map(c => <Row key={c.id} c={c} tick={tick} meta={meta} onOpen={() => setSel(c.id)} />)}
              </>
            )}
            {tab === 'news' && (
              <div className="col" style={{ gap: 6 }}>
                {feed.map(n => <NewsLine key={n.key} n={n} onOpen={setSel} />)}
                <span className="muted mk-fine">특보는 6시간쯤 이어지고, 나오기 30분 전쯤 소문이 돌아요. 소문은 셋 중 둘 정도만 맞아요. 광장 소식은 한국 시간을 따라요.</span>
                <h3>다가오는 일정</h3>
                {schedule(tick).map((x, i) => <div key={i} className="mk-sched"><b>{x.when}</b><span>{x.text}</span></div>)}
              </div>
            )}
            {tab === 'account' && <Account meta={meta} tick={tick} open={setSel} act={act} />}
            <span className="muted mk-fine">시세는 10분마다 바뀌고 모든 트레이너에게 같아요. 거래는 TP로 해요.</span>
          </>
        )}
      </div>
    </Modal>
  );
}
