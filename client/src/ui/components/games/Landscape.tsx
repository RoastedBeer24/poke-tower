// Games that are played with the phone held sideways (owner's call, 2026-12: 타워 디펜스, 오토배틀). On a phone the game's window
// fills the screen, asks for the whole screen and turns it sideways (Android); where the page may not turn it (iPhone), a cover
// asks the player to. While the cover is up the game holds still.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { hold } from '../bits';

type Turn = { lock?: (o: string) => Promise<void>; unlock?: () => void };
const turn = (): Turn | undefined => (screen as unknown as { orientation?: Turn }).orientation;
const look = () => (typeof matchMedia === 'undefined' || !matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) >= 600 ? 'no' : innerWidth > innerHeight ? 'land' : 'tall');
const watch = (f: () => void) => { window.addEventListener('resize', f); window.addEventListener('orientationchange', f); return () => { window.removeEventListener('resize', f); window.removeEventListener('orientationchange', f); }; };
/** 'no' = not a phone (nothing changes), else how it is held. */
export const useHeld = (): 'no' | 'land' | 'tall' => useSyncExternalStore(watch, look, () => 'no');

const whole = async () => { try { if (!document.fullscreenElement && !matchMedia('(display-mode: fullscreen)').matches) await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); } catch { /* not allowed here */ } };
/** Take the whole screen and turn it; only works right after a press, and not everywhere. */
async function sideways(): Promise<boolean> {
  await whole();
  try { const t = turn(); if (!t?.lock) return false; await t.lock('landscape'); return true; } catch { return false; }
}

/** While it is open a phone's whole screen, held either way (시공의 미궁). */
export function useWhole(on: boolean) {
  useEffect(() => { if (!on || look() === 'no' || document.fullscreenElement) return; void whole(); return () => { if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined); }; }, [on]);
}

/** While the game's window is open: turned sideways, and back again as it closes. */
export function useSideways(on: boolean): 'no' | 'land' | 'tall' {
  const held = useHeld(), phone = on && held !== 'no';
  useEffect(() => {
    if (!phone) return; const had = !!document.fullscreenElement; void sideways();
    return () => { try { turn()?.unlock?.(); } catch { /* nothing was locked */ } if (!had && document.fullscreenElement) void document.exitFullscreen().catch(() => undefined); };
  }, [phone]);
  return on ? held : 'no';
}

/** Over the window while the phone is upright. */
export function TurnCover({ name, onClose }: { name: string; onClose?: () => void }) {
  const [no, setNo] = useState(false); useEffect(() => hold(), []);
  return <div className="turn-cover">
    <i className="turn-phone" aria-hidden />
    <b>{name}: 가로 화면으로 하는 게임이에요</b>
    <span>{no ? '이 휴대폰에서는 자동으로 돌릴 수 없어요. 화면 회전 잠금을 풀고 휴대폰을 옆으로 돌려 주세요.' : '휴대폰을 옆으로 돌리거나 아래 버튼을 눌러 주세요. 돌리는 동안 게임은 멈춰 있어요.'}</span>
    <button className="btn primary" onClick={() => void sideways().finally(() => setTimeout(() => setNo(true), 900))}>가로 화면으로 하기</button>
    {onClose && <button className="btn" onClick={onClose}>닫기</button>}
  </div>;
}
