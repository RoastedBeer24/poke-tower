// Every Poke Ball of the main series: stored Pokemon can be moved into any of them for TP, and the
// ball decides the send-out sparks in battle.
export interface BallDef { id: string; ko: string; price: number; fx: string[] }
const B = (id: string, ko: string, price: number, fx: string[]): BallDef => ({ id, ko, price, fx });
export const BALLS: BallDef[] = [
  B('pokeball', '몬스터볼', 100, ['#ff5a5a', '#ffffff']),
  B('greatball', '수퍼볼', 300, ['#4aa8ff', '#bfe3ff']),
  B('ultraball', '하이퍼볼', 500, ['#ffd84a', '#ffffff']),
  B('premierball', '프레미어볼', 500, ['#ff4040', '#ffffff']),
  B('safariball', '사파리볼', 1500, ['#8fc85a', '#f0e070']),
  B('sportball', '콘페볼', 1500, ['#ff9a3a', '#ffffff']),
  B('levelball', '레벨볼', 1500, ['#ffcc33', '#ff5a3a']),
  B('lureball', '루어볼', 1500, ['#3ab0ff', '#ff5a5a']),
  B('moonball', '문볼', 1500, ['#ffe680', '#8aa0ff']),
  B('friendball', '프렌드볼', 1500, ['#5ad070', '#ff6060']),
  B('loveball', '러브러브볼', 1500, ['#ff8ac8', '#ffffff']),
  B('heavyball', '헤비볼', 1500, ['#a0a8b8', '#5a80c0']),
  B('fastball', '스피드볼', 1500, ['#ffd040', '#ff6040']),
  B('repeatball', '리피트볼', 1500, ['#ff7a3a', '#ffe05a']),
  B('timerball', '타이머볼', 1500, ['#ff6060', '#ffffff']),
  B('nestball', '네스트볼', 1500, ['#8ad05a', '#f0e070']),
  B('netball', '넷트볼', 1500, ['#40c8d0', '#ffffff']),
  B('diveball', '다이브볼', 1500, ['#40a0ff', '#a0e0ff']),
  B('luxuryball', '럭셔리볼', 1500, ['#ffb43a', '#fff0a0']),
  B('healball', '힐볼', 1500, ['#ff9ad0', '#ffffff']),
  B('quickball', '퀵볼', 1500, ['#40a0ff', '#ffe05a']),
  B('duskball', '다크볼', 1500, ['#40e070', '#305030']),
  B('cherishball', '프레셔스볼', 3000, ['#ff3050', '#ffd040']),
  B('dreamball', '드림볼', 3000, ['#ff9ae0', '#c0a0ff']),
  B('beastball', '울트라볼', 3000, ['#60a0ff', '#ffe05a']),
  B('parkball', '파크볼', 3000, ['#ffd040', '#40a0ff']),
  B('strangeball', '스트레인지볼', 3000, ['#c8a0ff', '#ffffff']),
  B('masterball', '마스터볼', 3000, ['#c060ff', '#ff8ad8']),
];
export const ballDef = (id?: string) => BALLS.find(b => b.id === id) ?? BALLS[0];
/** Item icon of a ball (PokeAPI names: "dusk-ball"). */
/** Battle sprite sheet (16x48: closed, opening, open) from pokeemerald-expansion (tools/balls.py). */
export const ballSheet = (id: string) => `${import.meta.env.BASE_URL}balls/${id}.png`;
export const ballIcon = (id: string) => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/${id.replace(/ball$/, '-ball')}.png`;
