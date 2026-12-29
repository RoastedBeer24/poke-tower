// The one picture of 포켓몬 파티: the canvases, the Stage (stage.ts) and its clock. Whatever is on (the board, a minigame) hands in a Scene with `usePartyScene`; it stays one drawing context from the first screen to the last.
import { createContext, useContext, useLayoutEffect, useRef, useState } from 'react';
import type { Base } from '../../../game/games/party/core';
import { Stage, type View } from './stage';
export interface Scene { view: View; mons: string[]; names: string[]; me: number; score?: (s: Base) => number[]; /** goes on by dt seconds and says what is to be drawn; frac = how far it is between two ticks */ tick: (dt: number, st: Stage) => { s: Base; frac: number }; /** once it is drawn */ after?: (st: Stage, s: Base) => void; /** goes on in a hidden tab (a match with friends) */ live?: boolean }
interface Ctx { set: (s: Scene | null) => void; stage: () => Stage | null; box: () => HTMLDivElement | null }
const C = createContext<Ctx>({ set: () => undefined, stage: () => null, box: () => null });
export const useParty = () => useContext(C);
/** shows a scene as long as whoever asks is there; a new object = a new scene (keep it in a useMemo) */
export function usePartyScene(s: Scene | null) { const c = useContext(C); useLayoutEffect(() => { if (!s) return; c.set(s); return () => c.set(null); }, [c, s]); return c; }
export function PartyCanvas({ children }: { children: React.ReactNode }) {
  const cv = useRef<HTMLCanvasElement>(null), top = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null), stage = useRef<Stage | null>(null), scene = useRef<Scene | null>(null), [bad, setBad] = useState('');
  const ctx = useRef<Ctx>({ stage: () => stage.current, box: () => box.current, set: s => { scene.current = s; if (!s || !stage.current) return; try { stage.current.set(s.view, s.mons, s.names, s.me); stage.current.score = s.score ?? null; } catch (e) { console.error(e); setBad('무대를 불러오지 못했어요. 나갔다가 다시 들어와 주세요.'); } } });
  useLayoutEffect(() => {
    let st: Stage; try { st = stage.current = new Stage(cv.current!, top.current!); } catch (e) { console.error(e); setBad('이 기기에서는 3D 화면을 그릴 수 없어서 파티를 할 수 없어요.'); return; }
    if (scene.current) ctx.current.set(scene.current); let raf = 0, was = performance.now(); const size = () => { const b = box.current; if (b) st.fit(b.clientWidth, b.clientHeight); }; size(); const ro = new ResizeObserver(size); ro.observe(box.current!);
    const lost = (e: Event) => { e.preventDefault(); setBad('화면이 끊겼어요. 나갔다가 다시 들어와 주세요.'); }, el = cv.current!; el.addEventListener('webglcontextlost', lost);
    const loop = (t: number) => { raf = requestAnimationFrame(loop); const dt = Math.min(0.1, (t - was) / 1000); was = t; const q = scene.current; if (!q || st.view !== q.view) return; try { const { s, frac } = q.tick(dt, st); st.frame(s, dt, frac); q.after?.(st, s); } catch (e) { console.error(e); cancelAnimationFrame(raf); setBad('화면을 그리다가 문제가 생겼어요. 나갔다가 다시 들어와 주세요.'); } };
    raf = requestAnimationFrame(loop); /* a hidden tab gets no frames: with friends the clock goes on all the same */ let hid = performance.now(); const iv = setInterval(() => { const t = performance.now(), dt = Math.min(1.2, (t - hid) / 1000); hid = t; const q = scene.current; if (!document.hidden || !q?.live) return; was = t; for (let u = dt; u > 0.001; u -= 0.1) q.tick(Math.min(0.1, u), st); }, 250);
    return () => { cancelAnimationFrame(raf); clearInterval(iv); ro.disconnect(); el.removeEventListener('webglcontextlost', lost); st.free(); stage.current = null; };
  }, []);
  return <C.Provider value={ctx.current}><div className="pt-stage" ref={box}><canvas ref={cv} className="pt-cv" /><canvas ref={top} className="pt-cv top" />{children}{bad && <div className="pt-cover"><b>{bad}</b></div>}</div></C.Provider>;
}
