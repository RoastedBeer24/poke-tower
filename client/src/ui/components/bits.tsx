import { Kbd } from './Kbd';
import { useWinSize } from '../remember';
import { koType } from '../../game/dex';
import { STATUS_KO } from '../../game/battle/text';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { Mon } from '../../game/types';
import { expForLevel } from '../../game/dex';
import { itemSrcs } from '../assets';
import { HOWTO, type HowToId } from '../../game/games/howto';
import { askOpen, askYes } from '../ask';
import { RichList } from './RichText';
import type { RichGame } from '../richText';
/** the three games whose explanations get the effect texts' emphasis (ui/richText.ts) */
const RICH_HOWTO: Partial<Record<HowToId, RichGame>> = { tcg: 'tc', defense: 'td', auto: 'ab', maze: 'mz', maze2: 'mz' };

export function TypeBadge({ type }: { type: string }) {
  return <span className={`type t-${type}`}>{type === 'Status' ? '변화' : koType(type)}</span>;
}

export function HpBar({ hp, max, width }: { hp: number; max: number; width?: number | string }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (hp / max) * 100)) : 0;
  const cls = pct <= 20 ? 'low' : pct <= 50 ? 'mid' : '';
  // Dropping into yellow or red: the bar flashes once.
  const prev = useRef(cls);
  const [flash, setFlash] = useState(false);
  useEffect(() => {
    const rank = (c: string) => (c === 'low' ? 2 : c === 'mid' ? 1 : 0);
    const worse = rank(cls) > rank(prev.current);
    prev.current = cls;
    if (!worse) return;
    setFlash(true);
    const t = setTimeout(() => setFlash(false), 650);
    return () => clearTimeout(t);
  }, [cls]);
  return (
    <div className={'hp ' + cls + (flash ? ' drop' : '')} style={{ width }} role="meter" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <i style={{ width: pct + '%' }} />
    </div>
  );
}

export function StatusTag({ status }: { status?: string | null }) {
  if (!status) return null;
  return <span className={`status st-${status}`}>{status === 'fnt' ? '기절' : STATUS_KO[status] ?? status}</span>;
}

export function ItemIcon({ id, size = 24 }: { id: string; size?: number }) {
  const srcs = itemSrcs(id);
  const [i, setI] = useState(0);
  if (i >= srcs.length) {
    // Generic bag icon when no sprite exists.
    return <span className="item-blank" style={{ width: size, height: size }} aria-hidden="true" />;
  }
  return <img key={srcs[i]} src={srcs[i]} alt="" width={size} height={size} className="px" style={{ objectFit: 'contain' }} onError={() => setI(i + 1)} />;
}

/**
 * Props for a backdrop that closes (or acts) when it is clicked. Only a press that also STARTED on the backdrop counts:
 * on phones the touch pad's A / X fires on pointerdown and opens a window, and the click the browser sends when the
 * finger lifts lands on that new window's backdrop. That click used to close the window at once.
 */
export function useBackdrop(fn: (() => void) | undefined) {
  const down = useRef(false);
  return {
    onPointerDown: (e: React.PointerEvent) => { down.current = e.target === e.currentTarget; },
    onClick: (e: React.MouseEvent) => { const ok = down.current && e.target === e.currentTarget; down.current = false; if (ok) fn?.(); },
  };
}

/** A window. It closes only with its 닫기 button (or Esc, which presses it), never by a press outside it (owner's call:
 *  outside presses kept cancelling games). No onClose = no way out until the content offers one (a minigame in progress). */
/** A window, or only its contents when `bare` (inside another window's tab: 통합 도감). */
export function MaybeModal({ bare, children, ...p }: { bare?: boolean; children: React.ReactNode; onClose?: () => void; title?: string; className?: string; help?: HowToId }) {
  return bare ? <>{children}</> : <Modal {...p}>{children}</Modal>;
}
/** 옆에 고정 (owner's pick 19, 2026-12): a phone app standing beside the town instead of over it (SmartRotom.tsx). Windows it opens are ordinary ones again. */
export const PinCtx = createContext<{ pinned: boolean; toggle: () => void; home?: () => void; close?: () => void } | null>(null);
/** This window stands in the narrow panel beside the town. */
const PinnedCtx = createContext(false);
export const usePinned = () => { const c = useContext(PinCtx), inside = useContext(PinnedCtx); return !!c?.pinned || inside; };
/** While a window's code is still on its way (a slow line, the first time): words after a moment, taking no press. */
export const Opening = () => <div className="toast opening" role="status">여는 중…</div>;

/** 「그만두기」: the one way out of a round in play, where 닫기 stands otherwise. `text` = what is kept and what is lost, asked before `on`. */
export interface Quit { text: string; on: () => void }
export function Modal({ children, onClose, title, className, help, quit }: { children: React.ReactNode; onClose?: () => void; title?: string; className?: string; help?: HowToId; quit?: Quit }) {
  // (asked, then done with the round as it stands at that moment: nothing if it ended meanwhile)
  const leave = useRef(quit); leave.current = quit;
  const askQuit = async () => { const q = leave.current; if (q && await askYes(q.text, { yes: '그만두기', no: '계속하기' })) leave.current?.on(); };
  // 「설명」: the game's explanation (game/games/howto.ts) in a window over this one; it opens by itself the first time
  const [howOpen, setHowOpen] = useState(() => !!help && !seenHowTo(help));
  const closeHow = () => { setHowOpen(false); if (help) markHowTo(help); };
  // Wide windows (PC) can be resized from their corner, and keep the size the player gave them (ui/remember.ts).
  const wide = !!className?.split(' ').includes('wide');
  const pin = useContext(PinCtx);
  const box = useWinSize(wide && title && !pin?.pinned ? title : undefined);
  if (pin?.pinned) return (
    <aside className="rotom-dock box" aria-label={title} onClick={e => { (e.target as HTMLElement).closest('button')?.blur(); }}>
      <div className="spread modal-head">
        <h2>{title}</h2>
        <div className="row" style={{ gap: 4 }}>
          {help && <button className="btn small" title="설명" onClick={() => setHowOpen(true)}>❓</button>}
          {pin.home && <button className="btn small" title="다른 앱" onClick={pin.home}>☰</button>}
          <button className="btn small" title="다시 창으로 열기" onClick={pin.toggle}>창으로</button>
          <button className="btn small" title="고정한 창 치우기" onClick={pin.close}>✕</button>
        </div>
      </div>
      <PinCtx.Provider value={null}><PinnedCtx.Provider value>{children}</PinnedCtx.Provider></PinCtx.Provider>
      {help && howOpen && <HowTo id={help} title={title} onClose={closeHow} />}
    </aside>
  );
  return (
    <div className="overlay">
      <div ref={box} className={'modal box' + (className ? ' ' + className : '')}>
        {(title || onClose || help || quit) && (
          <div className="spread modal-head">
            <h2>{title}</h2>
            <div className="row" style={{ gap: 6 }}>
              {pin && <button className="btn small" title="마을 옆에 띄워 둔 채 걸어 다녀요" onClick={pin.toggle}>📌 옆에 고정</button>}
              {help && <button className="btn small" onClick={e => { e.currentTarget.blur(); setHowOpen(true); }}>❓ 설명</button>}
              {onClose ? <button className="btn small" onClick={onClose}><Kbd k="Esc" />닫기</button> : quit && <button className="btn small quit" data-esc onClick={e => { e.currentTarget.blur(); void askQuit(); }}><Kbd k="Esc" />그만두기</button>}
            </div>
          </div>
        )}
        <PinCtx.Provider value={null}>{children}</PinCtx.Provider>
      </div>
      {help && howOpen && <HowTo id={help} title={title} onClose={closeHow} />}
    </div>
  );
}
const howKey = (id: HowToId) => 'pt:howto:' + id;
export function seenHowTo(id: HowToId): boolean {
  try { return /[?&]e2e/.test(location.search) || !!localStorage.getItem(howKey(id)); } catch { return true; }
}
export function markHowTo(id: HowToId) { try { localStorage.setItem(howKey(id), '1'); } catch { /* private mode */ } }

// While an explanation is open the game behind it gets no keys (its own handlers sit on window too): this listener is
// added when this module loads, before any game's, so it runs first. Space / Enter / U close the explanation; Esc goes
// on to keys.ts, which presses its 닫기.
const howOpen: (() => void)[] = [];
/** An explanation is open: real-time games hold still meanwhile. */
let held = 0;
/** Hold the real-time games still (the cover that asks to turn the phone); returns what lets go. */
export const hold = () => { held++; return () => { held--; }; };
export const howtoOpen = () => howOpen.length > 0 || held > 0 || askOpen();   // or a 확인 창 (ui/ask.tsx): the same hold
if (typeof window !== 'undefined') {
  const stop = (e: KeyboardEvent) => {
    const top = howOpen[howOpen.length - 1];
    if (!top || e.key === 'Escape' || e.type === 'keyup') return; // keyups go through: a key held when it opened isn't left down
    e.stopImmediatePropagation(); e.preventDefault();
    if (e.type === 'keydown' && !e.repeat && [' ', 'Enter', 'u', 'U'].includes(e.key)) top();
  };
  window.addEventListener('keydown', stop, true);
  window.addEventListener('keyup', stop, true);
}

/** A game's explanation (game/games/howto.ts), as a window of its own. */
export function HowTo({ id, title, onClose }: { id: HowToId; title?: string; onClose: () => void }) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const f = () => close.current();
    howOpen.push(f);
    return () => { const i = howOpen.indexOf(f); if (i >= 0) howOpen.splice(i, 1); };
  }, []);
  return (
    <div className="overlay">
      <div className="modal box howto">
        <div className="spread" style={{ marginBottom: 8 }}>
          <h2>{title ? `${title} — 설명` : '설명'}</h2>
          <button className="btn small" data-esc onClick={onClose}><Kbd k="Esc" />닫기</button>
        </div>
        <div className="howto-body">
          {HOWTO[id].map(sec => (
            <section key={sec.h}>
              <h3>{sec.h}</h3>
              <ul>{RICH_HOWTO[id] ? <RichList lines={sec.lines} g={RICH_HOWTO[id]!} /> : sec.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
            </section>
          ))}
        </div>
        <button className="btn primary" style={{ marginTop: 10, width: '100%' }} onClick={onClose}>알겠어요</button>
      </div>
    </div>
  );
}

export const won = (n: number) => n.toLocaleString('ko-KR') + '원';

export function ExpBar({ mon, width }: { mon: Mon; width?: number | string }) {
  const cur = expForLevel(mon.species, mon.level);
  const next = expForLevel(mon.species, mon.level + 1);
  const pct = mon.level >= 100 ? 100 : Math.max(0, Math.min(100, ((mon.exp - cur) / Math.max(1, next - cur)) * 100));
  return (
    <div className="exp" style={{ width }} role="meter" aria-label="경험치" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <i style={{ width: pct + '%' }} />
    </div>
  );
}
