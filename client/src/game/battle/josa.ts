// Korean particle selection based on whether the last syllable has a final consonant.
function hasBatchim(word: string): boolean {
  const ch = word.trim().replace(/[)\]!?.\s]+$/, '').slice(-1);
  const code = ch.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 !== 0;
  return /[013678lmnr]$/i.test(ch);
}
export const eun = (w: string) => w + (hasBatchim(w) ? '은' : '는');
export const iga = (w: string) => w + (hasBatchim(w) ? '이' : '가');
export const eul = (w: string) => w + (hasBatchim(w) ? '을' : '를');
export const gwa = (w: string) => w + (hasBatchim(w) ? '과' : '와');
export const ro = (w: string) => {
  const ch = w.slice(-1).charCodeAt(0);
  const jong = ch >= 0xac00 && ch <= 0xd7a3 ? (ch - 0xac00) % 28 : 0;
  return w + (jong === 0 || jong === 8 ? '로' : '으로');
};
