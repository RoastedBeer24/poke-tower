// 아스달 옛글: the ancient script on ruin walls. Every basic Hangul letter is carved as one Unown form
// (public/glyph, tools/town/glyphs.py), syllable by syllable. Which form is which letter you learn from the
// pieces of the 해독표 (decoding table) people around the region give you (flags `glyph:<n>`).
// In map text, ⟪...⟫ marks words written in the old script.

const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
const JONG = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
/** Double and compound letters are carved as their parts. */
const SPLIT: Record<string, string> = {
  ㄲ: 'ㄱㄱ', ㄸ: 'ㄷㄷ', ㅃ: 'ㅂㅂ', ㅆ: 'ㅅㅅ', ㅉ: 'ㅈㅈ', ㄳ: 'ㄱㅅ', ㄵ: 'ㄴㅈ', ㄶ: 'ㄴㅎ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ', ㄼ: 'ㄹㅂ', ㄽ: 'ㄹㅅ', ㄾ: 'ㄹㅌ', ㄿ: 'ㄹㅍ', ㅀ: 'ㄹㅎ', ㅄ: 'ㅂㅅ',
  ㅐ: 'ㅏㅣ', ㅒ: 'ㅑㅣ', ㅔ: 'ㅓㅣ', ㅖ: 'ㅕㅣ', ㅘ: 'ㅗㅏ', ㅙ: 'ㅗㅏㅣ', ㅚ: 'ㅗㅣ', ㅝ: 'ㅜㅓ', ㅞ: 'ㅜㅓㅣ', ㅟ: 'ㅜㅣ', ㅢ: 'ㅡㅣ',
};
export const LETTERS = 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣ';
/** The cipher: letter i is carved as Unown form KEY[i]. */
const KEY = 'qmdxhaorwjcvzktgnylepbsf';
/** The 해독표, in six pieces of four letters (piece n -> flag glyph:n). */
export const PIECES = ['ㅇㅏㄴㅣ', 'ㄱㅗㄹㅡ', 'ㅅㅓㅁㅜ', 'ㄷㅕㅂㅈ', 'ㅎㅑㅊㅌ', 'ㅋㅍㅛㅠ'];

export const formOf = (letter: string) => KEY[LETTERS.indexOf(letter)];

/** A syllable's carved letters (basic letters only), or null for anything that isn't Hangul. */
export function lettersOf(ch: string): string[] | null {
  const c = ch.charCodeAt(0) - 0xac00;
  if (c < 0 || c > 11171) return null;
  const parts = CHO[Math.floor(c / 588)] + JUNG[Math.floor((c % 588) / 28)] + JONG[c % 28];
  return [...parts].flatMap(p => [...(SPLIT[p] ?? p)]);
}

/** Letters you can read, from the 해독표 pieces you hold. */
export function knownLetters(flags: string[]): Set<string> {
  const out = new Set<string>();
  PIECES.forEach((p, i) => { if (flags.includes(`glyph:${i + 1}`)) for (const l of p) out.add(l); });
  return out;
}

export interface Carved { text: string; forms: string[]; read: string }
/** The words as carved syllables: forms to draw, and what you can read of each (the syllable, or ·-gaps). */
export function carve(text: string, known: Set<string>): Carved[] {
  return [...text].map(ch => {
    const ls = lettersOf(ch);
    if (!ls) return { text: ch, forms: [], read: ch };
    const all = ls.every(l => known.has(l));
    return { text: ch, forms: ls.map(formOf), read: all ? ch : ls.map(l => (known.has(l) ? l : '·')).join('') };
  });
}

/** Split text into plain parts and ⟪old script⟫ parts. */
export function scriptParts(text: string): { old: boolean; text: string }[] {
  return text.split(/(⟪[^⟫]*⟫)/).filter(Boolean).map(t => (t.startsWith('⟪') ? { old: true, text: t.slice(1, -1) } : { old: false, text: t }));
}
