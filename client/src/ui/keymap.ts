// PC key bindings (설정 → 키 바꾸기). Arrows, Space/Enter (A) and Esc/Backspace (B) always work too.
import { getState } from './store';

import { NEW_FARM } from '../game/farm/flag';
export type KeyAction = 'up' | 'down' | 'left' | 'right' | 'A' | 'B' | 'X' | 'Y' | 'run' | 'item' | 'gimmick' | 'log' | 'speed' | 'wide' | 'bag' | 'map' | 'bike' | 'phone' | 'card';

export const KEY_ACTIONS: [KeyAction, string][] = [
  ['up', '위로'], ['down', '아래로'], ['left', '왼쪽으로'], ['right', '오른쪽으로'],
  ['A', 'A (결정, 말 걸기)'], ['B', 'B (취소, 뒤로)'], ['X', 'X (메뉴)'], ['Y', 'Y (통신)'], ['run', '달리기'], ['item', '등록한 도구'],
  ['gimmick', '전투: 기믹 켜기'], ['log', '전투: 기록 보기'], ['speed', '전투: 속도'],
  ['wide', '마이 하우스: 여러 칸 쓰기'], ['bag', NEW_FARM ? '마이 하우스: 관리 모드' : '마이 하우스: 가방 · 창고'], ['map', '야외: 전체 지도'], ['bike', '야외: 자전거 타기 · 내리기'],
  ['phone', '스마트로토무 열기 · 닫기'], ['card', '트레이너 카드 열기 · 닫기'],
];

export const DEFAULT_KEYS: Record<KeyAction, string> = {
  up: 'w', down: 's', left: 'a', right: 'd', A: 'u', B: 'i', X: 'o', Y: 'p', run: 'Shift', item: 'r', gimmick: 'g', log: 'l', speed: 'f', wide: 'q', bag: 'e', map: 'm', bike: 'b', phone: 'k', card: 'j',
};

/** Keys no binding may take: they keep their fixed meaning everywhere. */
export const FIXED_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Enter', 'Escape', 'Backspace', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'Tab'];

/** A key event's key as bindings store it (letters in lower case). */
export const keyOf = (e: KeyboardEvent) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);

export function keyFor(a: KeyAction): string {
  return getState().settings.keys?.[a] ?? DEFAULT_KEYS[a];
}

/** How a key reads on a key-cap. */
export function keyName(k: string): string {
  if (k === ' ') return 'Space';
  return k.length === 1 ? k.toUpperCase() : k;
}

/** The bound action for a key, if any. */
export function actionOf(k: string): KeyAction | undefined {
  return (Object.keys(DEFAULT_KEYS) as KeyAction[]).find(a => keyFor(a) === k);
}
