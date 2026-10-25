// On-screen controls (fixed joystick + Switch-style XYAB), the dialogue box and the X / Y menus
// for the lobby town. Every input source (touch, keyboard, gamepad) ends up as the same
// "buttons": up/down/left/right for menus, A, B, X, Y.
import { useEffect, useRef, useState } from 'react';
import { TrainerSprite } from '../components/Sprite';
import { getState } from '../store';
import { sfx } from '../audio';

export type Btn = 'A' | 'B' | 'X' | 'Y' | 'up' | 'down' | 'left' | 'right';
export interface Choice { label: string; run: () => void; disabled?: boolean; note?: string }
export interface Talk {
  name: string;
  text: string; // pages are split by a blank line
  choices?: Choice[];
  portrait?: string; // trainer sprite
  gfx?: string; // overworld sprite, enlarged, when there is no trainer sprite
}
export interface MenuItem { id: string; label: string; icon: string; note?: string; run: () => void; badge?: boolean }

const BASE = import.meta.env.BASE_URL + 'town/';
const CHAR_MS = { slow: 45, normal: 24, fast: 10 } as const;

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
  useEffect(() => {
    const im = new Image();
    im.src = BASE + 'chars/' + gfx + '.png';
    im.onload = () => {
      const c = ref.current;
      if (!c) return;
      const g = c.getContext('2d')!;
      g.imageSmoothingEnabled = false;
      g.clearRect(0, 0, c.width, c.height);
      g.drawImage(im, 0, 0, 16, im.naturalHeight, 8, 0, 80, im.naturalHeight * 5);
    };
  }, [gfx]);
  return <canvas ref={ref} width={96} height={160} style={{ width: 72, height: 120, imageRendering: 'pixelated' }} />;
}

/** Dialogue box: types the text out, A finishes / turns the page, then shows the choices. */
export function Dialogue({ talk, onClose, bind }: { talk: Talk; onClose: () => void; bind: (h: ((b: Btn) => void) | null) => void }) {
  const list = pages(talk.text);
  const [page, setPage] = useState(0);
  const [shown, setShown] = useState(0);
  const [cursor, setCursor] = useState(0);
  const full = list[page];
  const done = shown >= full.length;
  const last = page === list.length - 1;
  const choices = talk.choices ?? [];
  useEffect(() => {
    setShown(0);
    const ms = CHAR_MS[getState().settings.textSpeed] ?? 24;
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
      setCursor(c => (c + (b === 'up' ? -1 : 1) + choices.length) % choices.length);
    }
  };
  useEffect(() => { bind(handler); return () => bind(null); });
  return (
    <div className="town-talk" role="dialog" onClick={e => { if (e.target === e.currentTarget) handler('A'); }}>
      {done && last && choices.length > 0 && (
        <div className="town-choices" role="menu">
          {choices.map((c, i) => (
            <button key={c.label} role="menuitem" className={i === cursor ? 'on' : ''} disabled={c.disabled} onClick={() => choose(i)} onPointerEnter={() => setCursor(i)}>
              <span className="cur">{i === cursor ? '▶' : ''}</span>{c.label}{c.note && <small>{c.note}</small>}
            </button>
          ))}
          <button className={cursor === -1 ? 'on' : ''} onClick={onClose}><span className="cur" />그만두기</button>
        </div>
      )}
      <div className="town-talk-box" onClick={() => handler('A')}>
        {(talk.portrait || talk.gfx) && (
          <div className="town-portrait">
            <div className="town-portrait-frame">{talk.portrait ? <TrainerSprite sprite={talk.portrait} size={124} still /> : <GfxPortrait gfx={talk.gfx!} />}</div>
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

/** X menu / Y menu: a list on the right like the games' start menu. */
export function TownMenu({ title, items, onClose, bind }: { title: string; items: MenuItem[]; onClose: () => void; bind: (h: ((b: Btn) => void) | null) => void }) {
  const [cursor, setCursor] = useState(0);
  const pick = (i: number) => { sfx('confirm'); onClose(); items[i].run(); };
  const handler = (b: Btn) => {
    if (b === 'up' || b === 'down') { sfx('select'); setCursor(c => (c + (b === 'up' ? -1 : 1) + items.length) % items.length); }
    else if (b === 'A') pick(cursor);
    else if (b === 'B' || b === 'X' || b === 'Y') { sfx('select'); onClose(); }
  };
  useEffect(() => { bind(handler); return () => bind(null); });
  return (
    <div className="town-menu-wrap" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="town-menu" role="menu">
        <b className="town-menu-title">{title}</b>
        {items.map((it, i) => (
          <button key={it.id} role="menuitem" className={i === cursor ? 'on' : ''} onClick={() => pick(i)} onPointerEnter={() => setCursor(i)}>
            <span className="cur">{i === cursor ? '▶' : ''}</span>
            <span className="ico">{it.icon}</span>
            <span className="lab">{it.label}{it.note && <small>{it.note}</small>}</span>
            {it.badge && <i className="dot" />}
          </button>
        ))}
        <button onClick={onClose}><span className="cur" /><span className="ico">✕</span><span className="lab">닫기</span></button>
      </div>
    </div>
  );
}

/** Fixed joystick + XYAB. `stick` gets a vector in -1..1 (or null when released). */
export function Controls({ onStick, onButton, side, lift, badgeY }: { onStick: (v: { x: number; y: number } | null) => void; onButton: (b: Btn, down: boolean) => void; side: 'left' | 'right'; lift: number; badgeY?: boolean }) {
  const base = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState<{ x: number; y: number } | null>(null);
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
  const btn = (b: Btn) => ({
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); (e.target as Element).setPointerCapture?.(e.pointerId); onButton(b, true); },
    onPointerUp: () => onButton(b, false),
    onPointerCancel: () => onButton(b, false),
  });
  return (
    <>
      <div className={'stick ' + side} style={{ bottom: 18 + lift }} ref={base}
        onPointerDown={e => { (e.target as Element).setPointerCapture(e.pointerId); move(e); }}
        onPointerMove={e => { if (knob) move(e); }} onPointerUp={end} onPointerCancel={end}>
        <div className="knob" style={{ transform: `translate(${knob?.x ?? 0}px, ${knob?.y ?? 0}px)` }} />
      </div>
      <div className={'xyab ' + (side === 'left' ? 'right' : 'left')} style={{ bottom: 14 + lift }}>
        <button className="b-x" {...btn('X')}>X</button>
        <button className="b-y" {...btn('Y')}>Y{badgeY && <i className="dot" />}</button>
        <button className="b-a" {...btn('A')}>A</button>
        <button className="b-b" {...btn('B')}>B</button>
      </div>
    </>
  );
}
