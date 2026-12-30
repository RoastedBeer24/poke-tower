// 포켓몬 카드 게임: ready-made decks: one a type everybody has from the start, and the twelve of the 도전. 20 cards, two of a name at most (tests/tcg.test.ts checks every one).
import type { En } from './cards';
import { energiesOf } from './engine';
export interface Deck { id: string; name: string; cards: string[]; en: En[] }
/** 'charizard*2 t:potion*2': how a list is written here */
const list = (s: string) => s.split(' ').flatMap(w => { const [id, n] = w.split('*'); return Array.from({ length: Number(n ?? 1) }, () => id!); });
const deck = (id: string, name: string, s: string): Deck => { const cards = list(s); return { id, name, cards, en: energiesOf(cards) }; };
const KIT = 't:pokeball*2 t:potion*2 t:oak*2';
export const BASE_DECKS: Deck[] = [
  deck('b:G', '푸른 숲', `bulbasaur*2 ivysaur*2 venusaur*2 paras*2 parasect*2 tropius heracross ${KIT} t:erika t:leftovers`), deck('b:R', '타오르는 불꽃', `charmander*2 charmeleon*2 charizard*2 growlithe*2 arcanine*2 torkoal*2 ${KIT} t:blaine t:xattack`),
  deck('b:W', '밀려오는 물결', `squirtle*2 wartortle*2 blastoise*2 magikarp*2 gyarados*2 lapras*2 ${KIT} t:misty t:xdefense`), deck('b:L', '번쩍이는 번개', `pichu*2 pikachu*2 raichu*2 electabuzz*2 electivire*2 rotom*2 ${KIT} t:surge t:xspeed`),
  deck('b:P', '신비한 마음', `ralts*2 kirlia*2 gardevoir*2 misdreavus*2 mismagius*2 mimikyu*2 ${KIT} t:sabrina t:xspeed`), deck('b:F', '단단한 대지', `geodude*2 graveler*2 golem*2 riolu*2 lucario*2 hitmonchan*2 ${KIT} t:brock t:xattack`),
  deck('b:D', '깊은 밤', `zubat*2 golbat*2 crobat*2 sneasel*2 weavile*2 absol*2 ${KIT} t:koga t:xattack`), deck('b:M', '강철의 몸', `aron*2 lairon*2 aggron*2 bronzor*2 bronzong*2 skarmory*2 ${KIT} t:brock t:floatstone`),
  deck('b:N', '용의 꿈', `gible*2 gabite*2 garchomp*2 riolu*2 lucario*2 sableye*2 ${KIT} t:xspeed t:leftovers`), deck('b:C', '넓은 하늘', `starly*2 staravia*2 staraptor*2 teddiursa*2 ursaring*2 kangaskhan*2 ${KIT} t:xspeed t:xattack`),
];
/** The 도전: who plays it (a portrait of public/portraits/npc), how well (1-3), what the first win pays. */
export interface Rival { id: string; who: string; name: string; face: string; lv: 1 | 2 | 3; tp: number; packs: number; deck: Deck; say: string }
const rival = (id: string, name: string, face: string, lv: Rival['lv'], tp: number, packs: number, title: string, say: string, s: string): Rival => ({ id, who: name, name: title, face, lv, tp, packs, say, deck: deck(`r:${id}`, title, s) });
const PRO = 't:pokeball*2 t:oak*2';
export const RIVALS: Rival[] = [
  rival('kid', '반바지 꼬마', 'youngster', 1, 800, 1, '처음 만든 덱', '내가 좋아하는 카드만 모았어!', `pidgey*2 pidgeotto*2 pidgeot*2 meowth*2 persian*2 farfetchd*2 tauros*2 t:pokeball*2 t:potion*2 t:xspeed*2`),
  rival('lass', '짧은치마', 'lass', 1, 900, 1, '귀여운 게 최고', '귀엽다고 얕보면 큰코다쳐!', `togepi*2 togetic*2 togekiss*2 clefairy*2 clefable*2 ralts*2 kirlia*2 t:pokeball*2 t:potion*2 t:fullheal*2`),
  rival('hiker', '등산가', 'hiker', 1, 1000, 1, '바위산', '바위처럼 단단한 덱이라네!', `rhyhorn*2 rhydon*2 rhyperior*2 onix*2 cubone*2 marowak*2 t:pokeball*2 t:oak*2 t:potion*2 t:xdefense*2`),
  rival('lab', '연구원', 'scientist', 2, 1200, 1, '자력 실험', '실험 결과를 보여 드리죠.', `magnemite*2 magneton*2 magnezone*2 voltorb*2 electrode*2 porygon porygon2 ${PRO} t:greatball*2 t:potion*2`),
  rival('brock', '웅', 'brock', 2, 1400, 1, '회색시티의 바위', '내 단단한 의지를 보여 주지!', `geodude*2 graveler*2 golem*2 sandshrew*2 sandslash*2 onix ${PRO} t:brock*2 t:rockyhelmet t:potion*2`),
  rival('misty', '이슬', 'misty', 2, 1600, 2, '블루시티의 물결', '내 물 포켓몬들의 흐름을 막을 수 있겠어?', `staryu*2 starmie*2 froakie*2 frogadier*2 greninja*2 lapras ${PRO} t:misty*2 t:xspeed t:potion*2`),
  rival('surge', '마티스', 'surge', 2, 1800, 2, '갈색시티의 번개', '전쟁터에서 나를 지켜 준 전기 맛 좀 봐라!', `shinx*2 luxio*2 luxray*2 electabuzz*2 electivire*2 zapdos ${PRO} t:surge*2 t:xattack t:rarecandy*2`),
  rival('erika', '민화', 'erika', 2, 2000, 2, '무지개시티의 꽃밭', '어머, 꽃향기에 취해 버리셨나요?', `oddish*2 gloom*2 vileplume*2 treecko*2 grovyle*2 sceptile*2 ${PRO} t:erika*2 t:leftovers t:rarecandy`),
  rival('sabrina', '초련', 'sabrina', 3, 2400, 2, '노랑시티의 예지', '네가 낼 카드는 이미 보였어.', `abra*2 kadabra*2 alakazam*2 misdreavus*2 mismagius*2 mewtwo*2 ${PRO} t:sabrina*2 t:rarecandy t:lifeorb`),
  rival('giovanni', '비주기', 'giovanni', 3, 2800, 3, '로켓단의 야망', '이 카드들이 곧 세계가 될 것이다.', `gible*2 gabite*2 garchomp*2 sandshrew*2 sandslash*2 darkrai groudon ${PRO} t:giovanni t:rarecandy*2 t:focussash`),
  rival('lance', '목호', 'lance', 3, 3400, 3, '용의 피', '성스러운 드래곤의 힘을 보여 주마!', `dratini*2 dragonair*2 dragonite*2 magikarp*2 gyarados*2 zapdos*2 ${PRO} t:rarecandy t:surge t:giovanni t:lifeorb`),
  rival('red', '레드', 'red', 3, 4500, 4, '정상', '…….', `pichu*2 pikachu*2 raichu*2 zapdos*2 raikou*2 ${PRO} t:giovanni*2 t:surge*2 t:lifeorb t:rockyhelmet`),
];
