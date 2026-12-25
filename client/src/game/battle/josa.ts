// Korean particle selection based on whether the last syllable has a final consonant.
function hasBatchim(word: string): boolean {
  const ch = word.trim().replace(/[)\]」』!?.\s]+$/, '').slice(-1);
  const code = ch.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 !== 0;
  return /[013678lmnr]$/i.test(ch);
}
export const eun = (w: string) => w + (hasBatchim(w) ? '은' : '는');
export const iga = (w: string) => w + (hasBatchim(w) ? '이' : '가');
export const eul = (w: string) => w + (hasBatchim(w) ? '을' : '를');
export const gwa = (w: string) => w + (hasBatchim(w) ? '과' : '와');
/** 로 after a vowel or ㄹ (incl. 1, 7, 8 = 일, 칠, 팔), else 으로. */
export const ro = (w: string) => {
  const ch = w.trim().replace(/[)\]」』!?.\s]+$/, '').slice(-1);
  const code = ch.charCodeAt(0);
  const rieul = code >= 0xac00 && code <= 0xd7a3 ? (code - 0xac00) % 28 === 8 : /[178lr]$/i.test(ch);
  return w + (!hasBatchim(w) || rieul ? '로' : '으로');
};
/** Copula: 스이쿤이다 / 라티오스다. */
export const ida = (w: string) => w + (hasBatchim(w) ? '이다' : '다');
/** Polite copula: 릴링이에요 / 라티오스예요. */
export const ieyo = (w: string) => w + (hasBatchim(w) ? '이에요' : '예요');
