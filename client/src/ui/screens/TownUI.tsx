// On-screen controls (draggable joystick + Switch-style XYAB, touch screens only), the dialogue box and the X / Y menus
// for the lobby town. Every input source (touch, keyboard, gamepad) ends up as the same
// "buttons": up/down/left/right for menus, A, B, X, Y.
import { heroBust, type Hero } from '../avatars';
import { Fragment, useEffect, useRef, useState } from 'react';
import { TrainerSprite } from '../components/Sprite';
import { createPortal } from 'react-dom';
import { useBackdrop } from '../components/bits';
import { getState, setState, useApp } from '../store';
import { sfx } from '../audio';
import { actionOf, keyOf, type KeyAction } from '../keymap';
import { Kbd } from '../components/Kbd';
import { pressBack } from '../keys';

export type Btn = 'A' | 'B' | 'X' | 'Y' | 'up' | 'down' | 'left' | 'right';
export interface Choice { label: string; run: () => void; disabled?: boolean; note?: string }
export interface Talk {
  name: string;
  text: string; // pages are split by a blank line
  choices?: Choice[];
  portrait?: string; // trainer sprite, or 'npc:<name>' for a real bust (public/portraits/npc)
  gfx?: string; // overworld sprite, enlarged, when there is no trainer sprite
  then?: () => void; // run once the box is closed (a trainer's challenge -> the battle)
}
/** badge: a dot (true) or a count (number > 0) on the entry; the caller leaves it off when 설정 turns badges off. */
/** A row of the X / Y menu. `sub` = a submenu opened in place (B goes back); `group` = a section header shown above
 *  the first row of each group. A row with `sub` needs no `run`. */
export interface MenuItem { id: string; label: string; icon: string; note?: string; run?: () => void; badge?: boolean | number; sub?: MenuItem[]; group?: string; /** its PC shortcut, shown beside the label */ key?: KeyAction }
/** A submenu's badge: the sum (or any) of its rows'. */
export const subBadge = (l: MenuItem[]): number | boolean | undefined => {
  let n = 0, dot = false;
  for (const i of l) { if (typeof i.badge === 'number') n += i.badge; else if (i.badge) dot = true; }
  return n || dot || undefined;
};

const BASE = import.meta.env.BASE_URL + 'town/';
const CHAR_MS = { slow: 45, normal: 24, fast: 10, instant: 0 } as const;
/** 자동 넘김: how long a typed-out page stays, by its length (about 14 characters a second, scaled by the text speed). */
const AUTO_SCALE = { slow: 1.3, normal: 1, fast: 0.8, instant: 0.8 } as const;
export const autoPageMs = (text: string, speed: keyof typeof AUTO_SCALE = 'normal') => Math.min(9000, Math.round((1200 + [...text].length * 70) * (AUTO_SCALE[speed] ?? 1)));

/** Splits text into pages: blank lines, then about three lines' worth of characters. */
function pages(text: string): string[] {
  const out: string[] = [];
  for (const block of text.split(/\n\s*\n/)) {
    let rest = block.trim();
    while (rest.length > 90) {
      const cut = Math.max(rest.lastIndexOf(' ', 90), rest.lastIndexOf('\n', 90), 60);
      out.push(rest.slice(0, cut).trim());
      rest = rest.slice(cut).trim();
    }
    if (rest) out.push(rest);
  }
  return out.length ? out : [''];
}

function GfxPortrait({ gfx }: { gfx: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const hero = /^hero_([mf])$/.exec(gfx)?.[1] as Hero | undefined;
  useEffect(() => {
    const draw = (im: HTMLImageElement, hg: boolean) => {
      const c = ref.current;
      if (!c) return;
      const g = c.getContext('2d')!;
      g.imageSmoothingEnabled = false;
      g.clearRect(0, 0, c.width, c.height);
      if (hg) g.drawImage(im, 0, 0, 32, 32, -32, 0, 160, 160);   // HGSS sheet: the first (standing, facing down) frame
      else g.drawImage(im, 0, 0, 16, im.naturalHeight, 8, 0, 80, im.naturalHeight * 5);
    };
    // The HGSS version of the class if there is one (tools/town/hgss.py), else the Emerald sprite.
    const im = new Image();
    im.onload = () => draw(im, true);
    im.onerror = () => { const e = new Image(); e.onload = () => draw(e, false); e.src = BASE + 'chars/' + gfx + '.png'; };
    im.src = BASE + 'chars/hg/' + gfx + '.png';
  }, [gfx]);
  if (hero) return <img src={heroBust(hero)} alt="" style={{ width: 124, height: 124, objectFit: 'contain' }} />;
  return <canvas ref={ref} width={96} height={160} style={{ width: 72, height: 120, imageRendering: 'pixelated' }} />;
}

const CANCEL = new Set(['그만두기', '그만둔다', '물러선다', '나중에', '괜찮아요', '고마워요']);
/** Dialogue box: types the text out, A finishes / turns the page, then shows the choices. */
export function Dialogue({ talk, onClose, bind }: { talk: Talk; onClose: () => void; bind: (h: ((b: Btn) => void) | null) => void }) {
  const list = pages(talk.text);
  const [page, setPage] = useState(0);
  const [shown, setShown] = useState(0);
  const [cursor, setCursor] = useState(0);
  const choiceBox = useRef<HTMLDivElement>(null);
  useEffect(() => { (choiceBox.current?.querySelectorAll('button')[cursor] as HTMLElement | undefined)?.scrollIntoView({ block: 'nearest' }); }, [cursor]);
  const full = list[page];
  const done = shown >= full.length;
  const last = page === list.length - 1;
  // The box always ends with its own cancel row; a list that ends in a do-nothing choice (그만두기, 물러선다...)
  // lends that row its label instead of showing two.
  const all = talk.choices ?? [];
  const tail = all.length > 1 && CANCEL.has(all[all.length - 1].label) ? all[all.length - 1].label : null;
  const choices = tail ? all.slice(0, -1) : all;
  const cancel = tail ?? '그만두기';
  useEffect(() => {
    setShown(0);
    const ms = CHAR_MS[getState().settings.textSpeed] ?? 24;
    if (!ms) { setShown(full.length); return; }
    const t = setInterval(() => setShown(n => { if (n >= full.length) { clearInterval(t); return n; } return n + 1; }), ms);
    return () => clearInterval(t);
  }, [page, full]);
  const choose = (i: number) => {
    const c = choices[i];
    if (!c || c.disabled) return;
    sfx('confirm');
    onClose();
    c.run();
  };
  const handler = (b: Btn) => {
    if (b === 'A') {
      if (!done) return setShown(full.length);
      if (!last) { sfx('select'); return setPage(p => p + 1); }
      if (choices.length && cursor === choices.length) { sfx('select'); return onClose(); }
      if (choices.length) return choose(cursor);
      return onClose();
    }
    if (b === 'B') {
      if (!done) return setShown(full.length);
      if (!last) return setPage(p => p + 1);
      sfx('select');
      return onClose();
    }
    if (done && last && choices.length && (b === 'up' || b === 'down')) {
      sfx('select');
      const n = choices.length + 1; // the last row is 그만두기; disabled rows are skipped
      setCursor(c => { let k = c; for (let i = 0; i < n; i++) { k = (k + (b === 'up' ? -1 : 1) + n) % n; if (k === choices.length || !choices[k].disabled) break; } return k; });
    }
  };
  useEffect(() => { bind(handler); return () => bind(null); });
  // 자동 넘김 (설정 or the box's 자동 button): a finished page turns by itself after a time that grows with its length.
  // Never picks a choice for you.
  const auto = useApp(st => !!st.settings.talkAuto);
  const handlerRef = useRef(handler);
  handlerRef.current = handler;
  useEffect(() => {
    if (!auto || !done || (last && choices.length)) return;
    const t = setTimeout(() => handlerRef.current('A'), autoPageMs(full, getState().settings.textSpeed));
    return () => clearTimeout(t);
  }, [auto, done, page, last, choices.length, full]);
  const toggleAuto = (e: React.MouseEvent) => { e.stopPropagation(); sfx('select'); setState({ settings: { ...getState().settings, talkAuto: !auto } }); };
  // With choices on screen only the choice buttons choose: a stray press elsewhere must never pick one.
  const picking = done && last && choices.length > 0;
  const back = useBackdrop(() => { if (!picking) handler('A'); });
  return (
    <div className="town-talk" role="dialog" {...back}>
      {done && last && choices.length > 0 && (
        <div className="town-choices" role="menu" ref={choiceBox}>
          {choices.map((c, i) => (
            <button key={c.label} role="menuitem" className={i === cursor ? 'on' : ''} disabled={c.disabled} onClick={() => choose(i)} onPointerEnter={() => setCursor(i)}>
              <span className="cur">{i === cursor ? '▶' : ''}</span>{c.label}{c.note && <small>{c.note}</small>}
            </button>
          ))}
          <button className={cursor === choices.length ? 'on' : ''} onClick={onClose} onPointerEnter={() => setCursor(choices.length)}><span className="cur">{cursor === choices.length ? '▶' : ''}</span>{cancel}</button>
        </div>
      )}
      <div className="town-talk-box" onClick={() => { if (!picking) handler('A'); }}>
        <button type="button" className={'town-auto' + (auto ? ' on' : '')} aria-pressed={auto} title="대화 자동 넘김" onClick={toggleAuto}>자동{auto ? ' ▶' : ''}</button>
        {(talk.portrait || talk.gfx) && (
          <div className="town-portrait">
            <div className="town-portrait-frame">{talk.portrait?.startsWith('npc:') ? <img src={`${import.meta.env.BASE_URL}portraits/npc/${talk.portrait.slice(4)}.png`} alt="" style={{ width: 124, height: 124, objectFit: 'contain' }} /> : talk.portrait ? <TrainerSprite sprite={talk.portrait} size={124} still bust /> : <GfxPortrait gfx={talk.gfx!} />}</div>
            <span>{talk.name}</span>
          </div>
        )}
        <div className="town-talk-body">
          {!(talk.portrait || talk.gfx) && talk.name && <b className="town-talk-name">{talk.name}</b>}
          <p>{full.slice(0, shown)}</p>
          {done && (!last || !choices.length) && <span className="town-more">▼</span>}
        </div>
      </div>
    </div>
  );
}

/** X menu / Y menu: a list on the right like the games' start menu. Rows with `sub` open a submenu in place. */
export function TownMenu({ title, items, onClose, bind }: { title: string; items: MenuItem[]; onClose: () => void; bind: (h: ((b: Btn) => void) | null) => void }) {
  const [path, setPath] = useState<{ item: MenuItem; cursor: number }[]>([]); // open submenus, with the parent's cursor
  const [cursor, setCursor] = useState(0);
  const top = path.length ? path[path.length - 1].item : null;
  const list = top ? top.sub! : items;
  const back = () => { sfx('select'); const p = path[path.length - 1]; setPath(path.slice(0, -1)); setCursor(p.cursor); };
  const pick = (i: number) => {
    const it = list[i];
    if (!it) return;
    if (it.sub) { sfx('confirm'); setPath([...path, { item: it, cursor: i }]); setCursor(0); return; }
    sfx('confirm'); onClose(); it.run?.();
  };
  const handler = (b: Btn) => {
    if (b === 'up' || b === 'down') { sfx('select'); setCursor(c => (c + (b === 'up' ? -1 : 1) + list.length) % list.length); }
    else if (b === 'A') pick(cursor);
    else if (b === 'B' && path.length) back();
    else if (b === 'B' || b === 'X' || b === 'Y') { sfx('select'); onClose(); }
  };
  useEffect(() => { bind(handler); return () => bind(null); });
  // The list scrolls with the cursor (long menus on small screens).
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { (box.current?.querySelectorAll('button[role=menuitem]')[cursor] as HTMLElement | undefined)?.scrollIntoView({ block: 'nearest' }); }, [cursor, path.length]);
  const badgeOf = (it: MenuItem) => (it.sub ? subBadge(it.sub) : it.badge);
  return (
    <div className="town-menu-wrap">
      <div className="town-menu" role="menu" ref={box}>
        <b className="town-menu-title">{top ? `${title} › ${top.label}` : title}</b>
        {list.map((it, i) => {
          const badge = badgeOf(it);
          return (
            <Fragment key={it.id + ':' + i}>
              {it.group && it.group !== list[i - 1]?.group && <span className="town-menu-group">{it.group}</span>}
              <button role="menuitem" data-sub={it.sub ? '' : undefined} className={i === cursor ? 'on' : ''} onClick={() => pick(i)} onPointerEnter={() => setCursor(i)}>
                <span className="cur">{i === cursor ? '▶' : ''}</span>
                <span className="ico">{it.icon}</span>
                <span className="lab"><span>{it.key && <Kbd act={it.key} />}{it.label}</span>{it.note && <small>{it.note}</small>}</span>
                {typeof badge === 'number' ? badge > 0 && <i className="count">{badge > 9 ? '9+' : badge}</i> : badge && <i className="dot" />}
                {it.sub && <span className="more">›</span>}
              </button>
            </Fragment>
          );
        })}
        {path.length ? <button className="back" onClick={back}><span className="cur" /><span className="ico">←</span><span className="lab">뒤로</span></button>
          : <button onClick={onClose}><span className="cur" /><span className="ico">✕</span><span className="lab">닫기</span></button>}
      </div>
    </div>
  );
}

/** On-screen controls are for touch screens only (PC uses WASD + UIOP and the mouse). */
export const touchPad = () => typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches && getState().settings.townPad !== 'off';

// "Move the controls" mode. Town listens; a request made while the town isn't mounted waits for it.
let editListener: ((on: boolean) => void) | null = null;
let editPending = false;
export const editPad = (on: boolean) => { if (editListener) editListener(on); else editPending = on; };
export function useEditPad(): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(() => { const p = editPending; editPending = false; return p; });
  useEffect(() => { editListener = setOn; return () => { if (editListener === setOn) editListener = null; }; }, []);
  return [on, setOn];
}

const STICK = 120, PAD = 148;
type At = { x: number; y: number };
/** Default spots: the bottom corners of the screen, under the map. */
const defaultAt = (which: 'stick' | 'btn'): At => {
  const w = window.innerWidth, h = window.innerHeight;
  return which === 'stick' ? { x: (16 + STICK / 2) / w, y: (h - 28 - STICK / 2) / h } : { x: (w - 12 - PAD / 2) / w, y: (h - 20 - PAD / 2) / h };
};
const toPx = (at: At, size: number) => {
  const w = window.innerWidth, h = window.innerHeight;
  const cx = Math.max(size / 2, Math.min(w - size / 2, at.x * w)), cy = Math.max(size / 2, Math.min(h - size / 2, at.y * h));
  return { left: cx - size / 2, top: cy - size / 2 };
};

/** Drag handle used in edit mode: moves the element and saves where it was dropped. */
function useDrag(which: 'stick' | 'btn', size: number, editing: boolean) {
  const settings = useApp(s => s.settings);
  const saved = which === 'stick' ? settings.townStickAt : settings.townBtnAt;
  const [, redraw] = useState(0);
  useEffect(() => { const r = () => redraw(n => n + 1); window.addEventListener('resize', r); return () => window.removeEventListener('resize', r); }, []);
  const [live, setLive] = useState<At | null>(null);
  const at = live ?? saved ?? defaultAt(which);
  const grab = useRef<{ dx: number; dy: number } | null>(null);
  const handlers = editing ? {
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault(); e.stopPropagation();
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
      const w = window.innerWidth, h = window.innerHeight;
      grab.current = { dx: e.clientX - at.x * w, dy: e.clientY - at.y * h };
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (!grab.current) return;
      setLive({ x: (e.clientX - grab.current.dx) / window.innerWidth, y: (e.clientY - grab.current.dy) / window.innerHeight });
    },
    onPointerUp: () => {
      if (!grab.current) return;
      grab.current = null;
      if (live) setState({ settings: { ...getState().settings, [which === 'stick' ? 'townStickAt' : 'townBtnAt']: live } });
      setLive(null);
    },
  } : {};
  return { style: { position: 'fixed' as const, ...toPx(at, size) }, handlers };
}

/** Joystick + XYAB, fixed to the screen (by default in the empty space under the map).
 *  `editing` turns them into drag handles. */
export function Controls({ onStick, onButton, badgeY, badgeX, hintA, running, editing = false, onDoneEditing }: { onStick: (v: { x: number; y: number } | null) => void; onButton: (b: Btn, down: boolean) => void; badgeY?: boolean; /** X menu: something waits there */ badgeX?: boolean; /** something to talk to / check in front: the A button glows */ hintA?: boolean; running?: boolean; editing?: boolean; onDoneEditing?: () => void }) {
  const base = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState<{ x: number; y: number } | null>(null);
  const stick = useDrag('stick', STICK, editing);
  const pad = useDrag('btn', PAD, editing);
  const R = 46;
  const move = (e: React.PointerEvent) => {
    const r = base.current!.getBoundingClientRect();
    let x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2);
    const d = Math.hypot(x, y);
    if (d > R) { x = (x / d) * R; y = (y / d) * R; }
    setKnob({ x, y });
    onStick({ x: x / R, y: y / R });
  };
  const end = () => { setKnob(null); onStick(null); };
  const btn = (b: Btn) => (editing ? {} : {
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); (e.target as Element).setPointerCapture?.(e.pointerId); navigator.vibrate?.(6); onButton(b, true); },
    onPointerUp: () => onButton(b, false),
    onPointerCancel: () => onButton(b, false),
  });
  return createPortal(
    <>
      <div className={'stick' + (editing ? ' editing' : '')} style={stick.style} ref={base}
        {...(editing ? stick.handlers : {
          onPointerDown: (e: React.PointerEvent) => { try { (e.target as Element).setPointerCapture(e.pointerId); } catch { /* already released */ } move(e); },
          onPointerMove: (e: React.PointerEvent) => { if (knob) move(e); },
          onPointerUp: end, onPointerCancel: end,
        })}>
        <div className="knob" style={{ transform: `translate(${knob?.x ?? 0}px, ${knob?.y ?? 0}px)` }} />
      </div>
      <div className={'xyab' + (editing ? ' editing' : '')} style={pad.style} {...pad.handlers}>
        <button className="b-x" {...btn('X')}>X{badgeX && <i className="dot" />}</button>
        <button className="b-y" {...btn('Y')}>Y{badgeY && <i className="dot" />}</button>
        <button className={'b-a' + (hintA ? ' cue' : '')} {...btn('A')}>A</button>
        <button className={'b-b' + (running ? ' on' : '')} {...btn('B')}>B</button>
      </div>
      {editing && (
        <div className="pad-edit-bar">
          <span>조이스틱과 버튼을 끌어서 옮기세요</span>
          <button className="btn small" onClick={() => setState({ settings: { ...getState().settings, townStickAt: undefined, townBtnAt: undefined } })}>기본 위치</button>
          <button className="btn small primary" onClick={onDoneEditing}>완료</button>
        </div>
      )}
    </>,
    document.body,
  );
}

const FIXED_BTN: Record<string, Btn> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'A', Escape: 'B' };
const pcKey = (k: string): Btn | undefined => {
  const a = actionOf(k);
  return a && a !== 'run' && a !== 'item' && a !== 'gimmick' && a !== 'log' && a !== 'speed' && a !== 'wide' && a !== 'bag' && a !== 'map' && a !== 'bike' && a !== 'phone' && a !== 'card' ? a : FIXED_BTN[k];
};

/** Keys for ordinary screens (e.g. the TP shop): WASD / arrows move focus between buttons, A (U) presses the focused one,
 *  B (I) goes back. No touch pad on these screens (owner's call): a phone taps the buttons themselves. */
export function PadNav({ onBack }: { onBack: () => void }) {
  const held = useRef<{ x: number; y: number } | null>(null);
  const press = (b: Btn) => {
    if (b === 'B') { sfx('select'); onBack(); return; }
    if (b === 'A') { const el = document.activeElement as HTMLElement | null; if (el && el !== document.body) { el.click(); } else focusMove('down'); return; }
    if (b === 'up' || b === 'down' || b === 'left' || b === 'right') focusMove(b);
  };
  const pressRef = useRef(press);
  pressRef.current = press;
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t?.tagName === 'INPUT' || t?.tagName === 'TEXTAREA' || t?.tagName === 'SELECT') return;
      const b = pcKey(keyOf(e));
      if (!b) return;
      // A window over the screen: Esc / B close it (keys.ts), not the screen; arrows move within it.
      if (b === 'B' && document.querySelector('.overlay')) { if (keyOf(e) !== 'Escape') pressBack(); return; } // Esc itself goes to keys.ts
      e.preventDefault();
      pressRef.current(b);
    };
    window.addEventListener('keydown', down);
    // The stick moves focus at once when pushed, then (held) repeats, faster the longer it is held.
    let last: Btn | null = null, next = 0, n = 0;
    const t = setInterval(() => {
      const v = held.current;
      const d: Btn | null = !v || Math.hypot(v.x, v.y) < 0.5 ? null : Math.abs(v.x) > Math.abs(v.y) ? (v.x > 0 ? 'right' : 'left') : v.y > 0 ? 'down' : 'up';
      const now = performance.now();
      if (d && d !== last) { pressRef.current(d); next = now + 380; n = 0; }
      else if (d && now >= next) { pressRef.current(d); next = now + Math.max(90, 170 - n++ * 10); }
      last = d;
    }, 30);
    return () => { window.removeEventListener('keydown', down); clearInterval(t); };
  }, []);
  return null;
}

/** Moves focus to the nearest enabled button / input in a direction (simple spatial navigation). */
export function focusMove(dir: 'up' | 'down' | 'left' | 'right') {
  const top = [...document.querySelectorAll<HTMLElement>('.overlay')].filter(o => o.getClientRects().length > 0).pop(); // fixed: no offsetParent
  const els = [...(top ?? document).querySelectorAll<HTMLElement>('button:not([disabled]), [role=button], a[href]')]
    .filter(el => el.offsetParent !== null && !el.closest('.xyab, .stick, .pad-edit-bar'));
  if (!els.length) return;
  const cur = document.activeElement as HTMLElement | null;
  if (!cur || !els.includes(cur)) { els[0].focus(); els[0].scrollIntoView({ block: 'nearest' }); return; }
  const a = cur.getBoundingClientRect();
  const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
  let best: HTMLElement | null = null, bestScore = Infinity;
  for (const el of els) {
    if (el === cur) continue;
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const dx = x - ax, dy = y - ay;
    const along = dir === 'down' ? dy : dir === 'up' ? -dy : dir === 'right' ? dx : -dx;
    const across = dir === 'up' || dir === 'down' ? Math.abs(dx) : Math.abs(dy);
    if (along <= 4) continue;
    const score = along + across * 2;
    if (score < bestScore) { bestScore = score; best = el; }
  }
  if (best) { sfx('select'); best.focus(); best.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
}
