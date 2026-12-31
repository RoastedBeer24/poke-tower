// 시공의 미궁 2.0 on the screen: the picture (scene.ts), the hands (keys and mouse), the panels over it. The rules run 60 times a second whatever the picture does.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ItemIcon, howtoOpen } from '../bits';
import { koAbility, koItem, koMove, koSpecies } from '../../../game/dex';
import { Land, STEP } from '../../../game/games/maze2/land';
import { TEST_LAND } from '../../../game/games/maze2/testland';
import { people } from '../../../game/games/maze2/testset';
import { mv, WAY_KO } from '../../../game/games/maze2/moves';
import { orders, think, type Order } from '../../../game/games/maze2/ai';
import { DT, World, type Input, type Mon } from '../../../game/games/maze2/world';
import { askYes } from '../../ask';
import { sfx } from '../../audio';
import { GfxPick } from '../GfxPick';
import { TYPE_CSS } from './look';
import { Maze2Scene } from './scene';
import './maze2.css';

const ORDER: { k: Order; ko: string; say: string }[] = [{ k: 'free', ko: '마음껏', say: '알아서 싸운다' }, { k: 'gather', ko: '모여라', say: '곁에 모인다' }, { k: 'focus', ko: '저 상대를 노려라', say: '노리는 적을 함께 친다' }, { k: 'save', ko: '기술을 아껴라', say: '충전을 남겨 둔다' }];
const WX = { sun: '쾌청', rain: '비', sand: '모래바람', snow: '눈' }, FD = { electric: '일렉트릭필드', grassy: '그래스필드', misty: '미스트필드', psychic: '사이코필드' };
/** what a move of the lead is marked with against whoever is aimed at */
const fitKo = (e: number) => (e === 0 ? ['무효', 'no'] : e > 1 ? ['굉장', 'up'] : e < 1 ? ['별로', 'dn'] : null);
const MOVE_KEYS = ['좌클릭', '우클릭', 'Q', 'E'];

export function Maze2Play({ team, seed, onOut }: { team: number[]; seed: number; onOut: (won: boolean) => void }) {
  const cv = useRef<HTMLCanvasElement>(null), top = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null), W = useRef<World | null>(null), S = useRef<Maze2Scene | null>(null); if (!W.current) { const w = new World(new Land(TEST_LAND), seed); people(w, team); orders[0] = { k: 'free', tid: 0 }; W.current = w; }
  const w = W.current, [load, setLoad] = useState(0), [bad, setBad] = useState(''), [pause, setPause] = useState(false), [, tick] = useState(0), [order, setOrder] = useState(0), paused = useRef(false), byHand = useRef(false); paused.current = pause;
  const held = useRef(new Set<string>()), mouse = useRef({ x: 0, y: 0, on: false }), want = useRef<{ press: number; till: number; roll: number }>({ press: -1, till: 0, roll: 0 }), hold = useRef(-1), aim = useRef({ ax: 0, ay: 0, tid: 0 });
  const lead = () => w.of(w.lead[0]!);
  const swap = useCallback((i: number) => { const m = w.mons.filter(q => q.side === 0)[i]; if (m && w.take(0, m.id)) { sfx('select'); tick(n => n + 1); } }, [w]);
  const next = useCallback(() => { const t = w.mons.filter(q => q.side === 0), i = t.findIndex(q => q.id === w.lead[0]); for (let k = 1; k < t.length; k++) { const m = t[(i + k) % t.length]!; if (!m.down) { if (w.take(0, m.id)) sfx('select'); return; } } }, [w]);
  const say = useCallback((i: number) => { setOrder(i); orders[0] = { k: ORDER[i]!.k, tid: aim.current.tid }; sfx('select'); }, []);
  // ---- the picture and the clock
  useEffect(() => {
    let off = false, raf = 0, last = performance.now(), bank = 0; let s: Maze2Scene; try { s = new Maze2Scene(cv.current!, top.current!); } catch (e) { setBad(String(e)); return; } S.current = s; const size = () => { const r = box.current!.getBoundingClientRect(); s.frame2(box.current!.clientWidth, box.current!.clientHeight); void r; }; size(); const ro = new ResizeObserver(size); ro.observe(box.current!);
    const hands = (): Input => {
      const m = lead(), K = held.current, i: Input = { mx: 0, my: 0, ax: 0, ay: 0, tid: 0, press: -1, roll: false }; if (!m) return i; i.mx = (K.has('KeyD') || K.has('ArrowRight') ? 1 : 0) - (K.has('KeyA') || K.has('ArrowLeft') ? 1 : 0); i.my = (K.has('KeyS') || K.has('ArrowDown') ? 1 : 0) - (K.has('KeyW') || K.has('ArrowUp') ? 1 : 0); const now = performance.now(), q = want.current;
      i.ax = aim.current.ax; i.ay = aim.current.ay; i.tid = aim.current.tid; if (q.press >= 0 && now < q.till) { if (!m.act) { i.press = q.press; q.press = -1; } } else if (hold.current >= 0 && !m.act && m.mv[hold.current]!.n >= 1) i.press = hold.current; if (q.roll > now) { i.roll = true; if (m.wait <= 0 && !m.roll) q.roll = 0; } return i;
    };
    const point = () => { const m = lead(); if (!m) return; const p = mouse.current; let g = p.on ? s.under(p.x, p.y) : { x: m.x + Math.cos(m.a) * 80, y: m.y + Math.sin(m.a) * 80 }; let best: Mon | null = null, bd = p.on ? 30 : 170; for (const f of w.mons) { if (!f.side || f.down || f.hide) continue; const c = p.on ? s.project(f.x, f.y, f.z + f.h * 0.5) : null, d = c ? Math.hypot(c.x - p.x / s.zoom2, c.y - p.y / s.zoom2) - f.r : Math.hypot(f.x - m.x, f.y - m.y); if (d < bd) { bd = d; best = f; } } if (best) g = { x: best.x, y: best.y }; aim.current = { ax: g.x, ay: g.y, tid: best?.id ?? 0 }; if (orders[0]!.k === 'focus' && best) orders[0]!.tid = best.id; };
    void s.ready(w, u => { if (!off) setLoad(u); }, () => off).then(() => { if (off) return; setLoad(1); last = performance.now(); let hud = 0;
      const frame = (now: number) => { if (off) return; raf = requestAnimationFrame(frame); if (byHand.current) { last = now; return; } let dt = Math.min(0.1, (now - last) / 1000); last = now; const still = paused.current || howtoOpen() || w.over; if (s.eff.stop > 0) { s.eff.stop -= dt; dt *= 0.12; } if (!still) { bank += dt; point(); while (bank >= DT) { bank -= DT; w.step(think, [hands()]); if (w.ev.length) { s.eff.play(w.ev); w.ev.length = 0; } } } s.draw(w, still ? (w.over ? dt : 0) : dt, aim.current); if (now > hud) { hud = now + 90; tick(n => n + 1); } };
      raf = requestAnimationFrame(frame);
    }).catch(e => { console.error(e); if (!off) setBad(String(e?.message ?? e)); });
    if (/[?&]e2e/.test(location.search)) (window as unknown as { __ptMaze2: unknown }).__ptMaze2 = { w, s, aim, orders, /** the clock by hand, for pictures of a moment: hold(true), then run(seconds) */ hold: (on: boolean) => { byHand.current = on; }, run: (secs: number, ai = true, hand?: () => Input) => { const n = Math.max(1, Math.round(secs / DT)), step = secs > 2 ? 24 : 4; for (let i = 0; i < n; i++) { const idle: Input = { mx: 0, my: 0, ax: 0, ay: 0, tid: 0, press: -1, roll: false }; w.step(ai ? think : () => idle, [hand?.() ?? idle]); if (w.ev.length) { s.eff.play(w.ev); w.ev.length = 0; } if (i % step === step - 1 || i === n - 1) s.draw(w, DT * ((i % step) + 1), aim.current); } } };
    return () => { off = true; cancelAnimationFrame(raf); ro.disconnect(); s.dispose(); S.current = null; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // ---- hands
  useEffect(() => {
    const press = (i: number) => { want.current.press = i; want.current.till = performance.now() + 260; hold.current = i; }, let_ = (i: number) => { if (hold.current === i) hold.current = -1; };
    const down = (e: KeyboardEvent) => { if (howtoOpen() || e.ctrlKey || e.metaKey || e.altKey) return; const c = e.code, eat = () => { e.preventDefault(); e.stopImmediatePropagation(); }; if (c === 'Escape') { eat(); if (!e.repeat) setPause(p => !p); return; } if (paused.current) return;
      if (/^(Key[WASD]|Arrow\w+)$/.test(c)) { held.current.add(c); eat(); return; } if (e.repeat) { if (/^(Key[QERF]|Space|Shift\w+|Tab|Digit[123])$/.test(c)) eat(); return; } if (c === 'KeyQ') { press(2); eat(); } else if (c === 'KeyE') { press(3); eat(); } else if (c === 'Space' || c === 'ShiftLeft') { want.current.roll = performance.now() + 240; eat(); } else if (c === 'Tab') { next(); eat(); } else if (/^Digit[123]$/.test(c)) { swap(Number(c[5]) - 1); eat(); } else if (c === 'KeyF' || c === 'KeyR') { setOrder(o => { const n = (o + 1) % ORDER.length; orders[0] = { k: ORDER[n]!.k, tid: aim.current.tid }; return n; }); eat(); } };
    const upK = (e: KeyboardEvent) => { held.current.delete(e.code); if (e.code === 'KeyQ') let_(2); if (e.code === 'KeyE') let_(3); }, off = () => { held.current.clear(); hold.current = -1; if (document.hidden) setPause(true); }, el = box.current!;
    const at = (e: PointerEvent) => { const r = el.getBoundingClientRect(), k = el.clientWidth / Math.max(1, r.width); mouse.current = { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k, on: true }; }, pd = (e: PointerEvent) => { at(e); if ((e.target as HTMLElement).closest('button, .m2-panel') || paused.current) return; if (e.button === 0) press(0); else if (e.button === 2) press(1); }, pu = (e: PointerEvent) => { if (e.button === 0) let_(0); else if (e.button === 2) let_(1); }, cm = (e: Event) => e.preventDefault();
    window.addEventListener('keydown', down, true); window.addEventListener('keyup', upK, true); window.addEventListener('blur', off); document.addEventListener('visibilitychange', off); window.addEventListener('pointermove', at); el.addEventListener('pointerdown', pd); window.addEventListener('pointerup', pu); el.addEventListener('contextmenu', cm);
    return () => { window.removeEventListener('keydown', down, true); window.removeEventListener('keyup', upK, true); window.removeEventListener('blur', off); document.removeEventListener('visibilitychange', off); window.removeEventListener('pointermove', at); el.removeEventListener('pointerdown', pd); window.removeEventListener('pointerup', pu); el.removeEventListener('contextmenu', cm); };
  }, [next, swap]);
  const L = lead(), T = w.mons.filter(q => q.side === 0), foe = w.of(aim.current.tid), left = w.mons.filter(q => q.side === 1 && !q.down).length; void STEP;
  const quit = async () => { if (await askYes('시험장에서 나갈까요? 여기서는 받는 것도 잃는 것도 없어요.')) onOut(false); };
  return <div className="m2" ref={box} data-no-back>
    <canvas ref={cv} className="m2-cv" /><canvas ref={top} className="m2-top" />
    {bad ? <div className="m2-mid"><b>입체 화면을 열 수 없어요</b><p>{bad}</p><button className="btn" onClick={() => onOut(false)}>돌아가기</button></div> : load < 1 ? <div className="m2-mid"><b>땅을 만드는 중…</b><div className="m2-load"><i style={{ width: `${load * 100}%` }} /></div></div> : <>
      <div className="m2-team">{T.map((m, i) => { const on = m.id === L?.id, u = m.hp / m.max; return <button key={m.id} className={`m2-mon ${on ? 'on' : ''} ${m.down ? 'down' : ''}`} onClick={() => swap(i)}><img src={`${import.meta.env.BASE_URL}town/follow/${m.sp}.png`} alt="" onError={e => { (e.target as HTMLImageElement).style.visibility = 'hidden'; }} /><span className="m2-num">{i + 1}</span><span className="m2-nm"><b>{koSpecies(m.sp)}</b><small>{koAbility(m.ab)}{m.item && <><ItemIcon id={m.item} />{koItem(m.item)}</>}</small><span className="m2-hp"><i className={u < 0.25 ? 'lo' : u < 0.5 ? 'mi' : ''} style={{ width: `${u * 100}%` }} /></span></span></button>; })}</div>
      <div className="m2-order"><span>지시 (F)</span>{ORDER.map((o, i) => <button key={o.k} className={order === i ? 'on' : ''} title={o.say} onClick={() => say(i)}>{o.ko}</button>)}</div>
      <div className="m2-air">{w.wx && <b className={`wx-${w.wx.k}`}>{WX[w.wx.k]} {Math.ceil(w.wx.till - w.t)}초</b>}{w.fd && <b className={`fd-${w.fd.k}`}>{FD[w.fd.k]} {Math.ceil(w.fd.till - w.t)}초</b>}<span>남은 야생 {left}</span><button onClick={() => setPause(true)}>멈춤 (Esc)</button></div>
      {L && <div className="m2-moves">{L.mv.map((s, i) => { const v = mv(s.id), f = foe && v.cat !== 'z' ? fitKo(w.fit({ ...v, type: w.typeOf(v, L) }, foe)) : null, type = w.typeOf(v, L); return <div key={s.id} className={`m2-mv ${s.n < 1 ? 'out' : ''} ${L.act?.i === i ? 'now' : ''}`} style={{ ['--c' as string]: TYPE_CSS[type] }}><kbd>{MOVE_KEYS[i]}</kbd><b>{koMove(s.id)}</b><small>{WAY_KO[v.way]}{v.pow && v.cat !== 'z' ? ` · 위력 ${v.pow}` : ''}</small><span className="m2-use">{Array.from({ length: v.uses }, (_, k) => <i key={k} className={k < s.n ? 'f' : ''} />)}</span>{s.n < v.uses && <span className="m2-back" style={{ width: `${(s.t / v.back) * 100}%` }} />}{f && <em className={f[1]}>{f[0]}</em>}</div>; })}
        <div className={`m2-roll ${L.wait > 0 ? 'out' : ''}`}><kbd>Space</kbd><b>구르기</b></div></div>}
      {w.over && <div className="m2-mid"><b>모두 쓰러졌다…</b><p>야생 포켓몬 {w.mons.filter(q => q.side === 1 && q.down).length}마리를 쓰러뜨린 뒤였다.</p><button className="btn primary" onClick={() => onOut(false)}>돌아가기</button></div>}
      {!w.over && !left && <div className="m2-mid"><b>시험장의 야생 포켓몬을 모두 이겼다!</b><button className="btn primary" onClick={() => onOut(true)}>돌아가기</button></div>}
      {pause && !w.over && <div className="m2-pause"><div className="m2-panel"><b>멈춤</b><p>WASD 이동 · 마우스로 겨누기 · 왼쪽 / 오른쪽 클릭, Q, E 기술 · Space 구르기 · Tab, 1~3 포켓몬 바꾸기 · F 지시</p><GfxPick /><div className="m2-row"><button className="btn primary" onClick={() => setPause(false)}>계속하기</button><button className="btn" onClick={quit}>그만두기</button></div></div></div>}
    </>}
  </div>;
}
