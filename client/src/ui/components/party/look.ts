// The four seats' colours and shapes, everywhere in the party (tools/pixtown/party/lib.mjs `SEATS` has the same). Never by colour alone: each seat has its own mark.
export const SEAT = [{ c: '#ef5350', d: '#8c1f26', ko: '빨강', mark: '●' }, { c: '#4ea3f2', d: '#1d4f8c', ko: '파랑', mark: '▲' }, { c: '#f7c43c', d: '#8a6008', ko: '노랑', mark: '■' }, { c: '#6fcf57', d: '#2a6f22', ko: '초록', mark: '◆' }] as const;
/** the bubbles: the games' own balloons (public/town/emote_follow.png, two pictures each), by their place there */
export const EMOTES: { i: number; ko: string }[] = [{ i: 0, ko: '기뻐요' }, { i: 6, ko: '좋아요' }, { i: 9, ko: '신나요' }, { i: 7, ko: '깜짝' }, { i: 5, ko: '음...' }, { i: 2, ko: '슬퍼요' }, { i: 3, ko: '너무해요' }, { i: 4, ko: '화나요' }];
