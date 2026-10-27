import { describe, expect, it } from 'vitest';
import { LETTERS, PIECES, carve, knownLetters, lettersOf, formOf } from '../src/game/oldScript';

describe('아스달 옛글', () => {
  it('the 해독표 pieces cover every letter once, each with its own Unown form', () => {
    expect([...PIECES.join('')].sort()).toEqual([...LETTERS].sort());
    expect(new Set([...LETTERS].map(formOf)).size).toBe(LETTERS.length);
  });
  it('splits syllables into basic letters (double and compound ones into their parts)', () => {
    expect(lettersOf('왕')).toEqual(['ㅇ', 'ㅗ', 'ㅏ', 'ㅇ']);
    expect(lettersOf('깨')).toEqual(['ㄱ', 'ㄱ', 'ㅏ', 'ㅣ']);
    expect(lettersOf('!')).toBeNull();
  });
  it('reads a syllable only when all its letters are known', () => {
    const none = carve('바위', knownLetters([]));
    expect(none.map(s => s.read)).toEqual(['··', '···']);
    const all = carve('바위', knownLetters(PIECES.map((_, i) => `glyph:${i + 1}`)));
    expect(all.map(s => s.read).join('')).toBe('바위');
  });
});
