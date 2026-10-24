import type { RegionId } from './types';

export interface BossDef {
  name: string; // Korean name
  title: string; // e.g. 체육관 관장
  type: string; // signature type
  sprite: string; // Showdown trainer sprite key
  team: string[]; // late-game roster (Showdown ids); the game evolves / trims by stage
}

export interface RegionDef {
  id: RegionId;
  name: string;
  gen: number;
  leaders: BossDef[]; // 8
  elite4: BossDef[]; // 4
  champion: BossDef;
  npcs: BossDef[]; // elite / event trainers (villains, rivals)
}

const L = (name: string, type: string, sprite: string, team: string[], title = '체육관 관장'): BossDef => ({ name, title, type, sprite, team });
const E = (name: string, type: string, sprite: string, team: string[]) => L(name, type, sprite, team, '사천왕');
const C = (name: string, type: string, sprite: string, team: string[]) => L(name, type, sprite, team, '챔피언');
const N = (name: string, title: string, type: string, sprite: string, team: string[]) => L(name, type, sprite, team, title);

export const REGIONS: Record<RegionId, RegionDef> = {
  kanto: {
    id: 'kanto', name: '관동', gen: 1,
    leaders: [
      L('웅', 'Rock', 'brock', ['onix', 'geodude', 'rhyhorn', 'omanyte', 'kabuto', 'aerodactyl']),
      L('이슬', 'Water', 'misty', ['staryu', 'psyduck', 'goldeen', 'lapras', 'magikarp', 'horsea']),
      L('마티스', 'Electric', 'ltsurge', ['voltorb', 'pichu', 'magnemite', 'elekid', 'eevee', 'electabuzz']),
      L('민화', 'Grass', 'erika', ['tangela', 'bellsprout', 'oddish', 'exeggcute', 'hoppip', 'bulbasaur']),
      L('독수', 'Poison', 'koga', ['koffing', 'grimer', 'venonat', 'zubat', 'nidoranm', 'ekans']),
      L('초련', 'Psychic', 'sabrina', ['abra', 'mrmime', 'drowzee', 'slowpoke', 'smoochum', 'espeon']),
      L('강연', 'Fire', 'blaine', ['growlithe', 'ponyta', 'magby', 'vulpix', 'houndour', 'charmander']),
      L('비주기', 'Ground', 'giovanni', ['rhyhorn', 'diglett', 'nidoranf', 'nidoranm', 'cubone', 'sandshrew']),
    ],
    elite4: [
      E('칸나', 'Ice', 'lorelei', ['dewgong', 'cloyster', 'slowbro', 'jynx', 'lapras']),
      E('시바', 'Fighting', 'bruno', ['onix', 'hitmonchan', 'hitmonlee', 'machamp', 'steelix']),
      E('국화', 'Ghost', 'agatha', ['gengar', 'golbat', 'haunter', 'arbok', 'mismagius']),
      E('목호', 'Dragon', 'lance', ['gyarados', 'dragonite', 'aerodactyl', 'charizard', 'kingdra']),
    ],
    champion: C('그린', 'Normal', 'blue', ['pidgeot', 'alakazam', 'rhyperior', 'gyarados', 'arcanine', 'exeggutor']),
    npcs: [
      N('로켓단 간부', '악의 조직', 'Poison', 'teamrocket', ['arbok', 'weezing', 'raticate', 'golbat', 'persian']),
      N('라이벌 그린', '라이벌', 'Normal', 'blue', ['pidgeotto', 'kadabra', 'rhyhorn', 'growlithe']),
    ],
  },
  johto: {
    id: 'johto', name: '성도', gen: 2,
    leaders: [
      L('비상', 'Flying', 'falkner', ['pidgey', 'hoothoot', 'doduo', 'natu', 'skarmory', 'starly']),
      L('호일', 'Bug', 'bugsy', ['scyther', 'heracross', 'spinarak', 'yanma', 'shuckle', 'pinsir']),
      L('꼭두', 'Normal', 'whitney', ['miltank', 'clefairy', 'jigglypuff', 'teddiursa', 'girafarig', 'sentret']),
      L('유빈', 'Ghost', 'morty', ['gastly', 'misdreavus', 'drifloon', 'duskull', 'sableye', 'shuppet']),
      L('사도', 'Fighting', 'chuck', ['poliwag', 'tyrogue', 'mankey', 'machop', 'heracross', 'makuhita']),
      L('규리', 'Steel', 'jasmine', ['onix', 'magnemite', 'skarmory', 'mareep', 'pineco', 'scyther']),
      L('류옹', 'Ice', 'pryce', ['swinub', 'seel', 'lapras', 'shellder', 'sneasel', 'snover']),
      L('이향', 'Dragon', 'clair', ['horsea', 'dratini', 'magikarp', 'swablu', 'bagon', 'gible']),
    ],
    elite4: [
      E('일목', 'Psychic', 'will', ['xatu', 'jynx', 'exeggutor', 'slowbro', 'bronzong']),
      E('독수', 'Poison', 'koga', ['crobat', 'weezing', 'venomoth', 'ariados', 'drapion']),
      E('시바', 'Fighting', 'bruno', ['machamp', 'hitmonchan', 'hitmonlee', 'steelix', 'hitmontop']),
      E('카렌', 'Dark', 'karen', ['umbreon', 'honchkrow', 'gengar', 'houndoom', 'weavile']),
    ],
    champion: C('목호', 'Dragon', 'lance', ['dragonite', 'gyarados', 'aerodactyl', 'charizard', 'kingdra', 'salamence']),
    npcs: [
      N('로켓단 간부', '악의 조직', 'Dark', 'teamrocket', ['houndoom', 'murkrow', 'weezing', 'arbok', 'golbat']),
      N('라이벌 실버', '라이벌', 'Dark', 'silver', ['sneasel', 'golbat', 'magneton', 'feraligatr']),
    ],
  },
  hoenn: {
    id: 'hoenn', name: '호연', gen: 3,
    leaders: [
      L('원규', 'Rock', 'roxanne', ['nosepass', 'geodude', 'aerodactyl', 'lileep', 'anorith', 'relicanth']),
      L('철구', 'Fighting', 'brawly', ['makuhita', 'machop', 'meditite', 'shroomish', 'tyrogue', 'poliwag']),
      L('암페어', 'Electric', 'wattson', ['magnemite', 'electrike', 'voltorb', 'mareep', 'plusle', 'minun']),
      L('민지', 'Fire', 'flannery', ['torkoal', 'numel', 'slugma', 'houndour', 'vulpix', 'ponyta']),
      L('종길', 'Normal', 'norman', ['slakoth', 'spinda', 'zigzagoon', 'kangaskhan', 'teddiursa', 'whismur']),
      L('은송', 'Flying', 'winona', ['swablu', 'skarmory', 'taillow', 'wingull', 'tropius', 'natu']),
      L('풍&란', 'Psychic', 'tateandliza', ['solrock', 'lunatone', 'baltoy', 'natu', 'beldum', 'ralts']),
      L('아단', 'Water', 'juan', ['horsea', 'barboach', 'corphish', 'spheal', 'feebas', 'carvanha']),
    ],
    elite4: [
      E('혁진', 'Dark', 'sidney', ['mightyena', 'shiftry', 'cacturne', 'crawdaunt', 'absol']),
      E('회연', 'Ghost', 'phoebe', ['dusknoir', 'banette', 'sableye', 'gengar', 'mismagius']),
      E('미혜', 'Ice', 'glacia', ['glalie', 'walrein', 'froslass', 'abomasnow', 'glaceon']),
      E('권수', 'Dragon', 'drake', ['salamence', 'flygon', 'altaria', 'kingdra', 'garchomp']),
    ],
    champion: C('성호', 'Steel', 'steven', ['metagross', 'skarmory', 'aggron', 'claydol', 'cradily', 'armaldo']),
    npcs: [
      N('마그마단 리더 마적', '악의 조직', 'Fire', 'maxie', ['camerupt', 'mightyena', 'crobat', 'houndoom']),
      N('아쿠아단 리더 아강', '악의 조직', 'Water', 'archie', ['sharpedo', 'mightyena', 'crobat', 'walrein']),
    ],
  },
  sinnoh: {
    id: 'sinnoh', name: '신오', gen: 4,
    leaders: [
      L('강석', 'Rock', 'roark', ['cranidos', 'geodude', 'onix', 'nosepass', 'aerodactyl', 'rhyhorn']),
      L('유채', 'Grass', 'gardenia', ['budew', 'cherubi', 'turtwig', 'tangela', 'carnivine', 'eevee']),
      L('자두', 'Fighting', 'maylene', ['riolu', 'meditite', 'machop', 'makuhita', 'croagunk', 'ralts']),
      L('맥실러', 'Water', 'crasherwake', ['buizel', 'magikarp', 'wooper', 'shellos', 'lotad', 'piplup']),
      L('멜리사', 'Ghost', 'fantina', ['misdreavus', 'drifloon', 'gastly', 'spiritomb', 'snorunt', 'duskull']),
      L('동관', 'Steel', 'byron', ['shieldon', 'onix', 'magnemite', 'bronzor', 'scyther', 'aron']),
      L('무청', 'Ice', 'candice', ['snorunt', 'snover', 'swinub', 'sneasel', 'eevee', 'spheal']),
      L('전진', 'Electric', 'volkner', ['elekid', 'shinx', 'pichu', 'eevee', 'magnemite', 'rotom']),
    ],
    elite4: [
      E('충호', 'Bug', 'aaron', ['drapion', 'scizor', 'vespiquen', 'heracross', 'yanmega']),
      E('들국화', 'Ground', 'bertha', ['hippowdon', 'rhyperior', 'gliscor', 'golem', 'quagsire']),
      E('대엽', 'Fire', 'flint', ['infernape', 'magmortar', 'rapidash', 'houndoom', 'flareon']),
      E('오엽', 'Psychic', 'lucian', ['bronzong', 'alakazam', 'gallade', 'espeon', 'mrmime']),
    ],
    champion: C('난천', 'Dragon', 'cynthia', ['garchomp', 'spiritomb', 'lucario', 'roserade', 'milotic', 'togekiss']),
    npcs: [
      N('갤럭시단 보스 태홍', '악의 조직', 'Dark', 'cyrus', ['weavile', 'honchkrow', 'crobat', 'gyarados', 'houndoom']),
      N('갤럭시단 간부 마스', '악의 조직', 'Poison', 'mars', ['purugly', 'bronzong', 'golbat']),
    ],
  },
  unova: {
    id: 'unova', name: '하나', gen: 5,
    leaders: [
      L('덴트', 'Grass', 'cilan', ['pansage', 'petilil', 'cottonee', 'deerling', 'maractus', 'foongus']),
      L('알로에', 'Normal', 'lenora', ['patrat', 'lillipup', 'minccino', 'bouffalant', 'audino', 'rufflet']),
      L('아티', 'Bug', 'burgh', ['sewaddle', 'venipede', 'dwebble', 'karrablast', 'durant', 'joltik']),
      L('카밀레', 'Electric', 'elesa', ['blitzle', 'emolga', 'tynamo', 'joltik', 'rotom', 'klink']),
      L('야콘', 'Ground', 'clay', ['drilbur', 'sandile', 'tympole', 'golett', 'stunfisk', 'roggenrola']),
      L('풍란', 'Flying', 'skyla', ['ducklett', 'woobat', 'pidove', 'rufflet', 'sigilyph', 'archen']),
      L('담죽', 'Ice', 'brycen', ['cubchoo', 'cryogonal', 'vanillite', 'snover', 'sneasel', 'swinub']),
      L('사간', 'Dragon', 'drayden', ['axew', 'druddigon', 'deino', 'trapinch', 'dratini', 'bagon']),
    ],
    elite4: [
      E('망초', 'Ghost', 'shauntal', ['chandelure', 'cofagrigus', 'golurk', 'jellicent', 'drifblim']),
      E('블래리', 'Dark', 'grimsley', ['kingambit', 'liepard', 'krookodile', 'scrafty', 'honchkrow']),
      E('카틀레야', 'Psychic', 'caitlin', ['gothitelle', 'reuniclus', 'musharna', 'sigilyph', 'metagross']),
      E('연무', 'Fighting', 'marshal', ['conkeldurr', 'throh', 'sawk', 'mienshao', 'lucario']),
    ],
    champion: C('노간주', 'Bug', 'alder', ['volcarona', 'bouffalant', 'vanilluxe', 'escavalier', 'druddigon', 'accelgor']),
    npcs: [
      N('플라스마단 게치스', '악의 조직', 'Dark', 'ghetsis', ['hydreigon', 'cofagrigus', 'seismitoad', 'eelektross', 'bisharp']),
      N('N', '플라스마단의 왕', 'Dragon', 'n', ['zoroark', 'carracosta', 'vanilluxe', 'archeops', 'klinklang']),
    ],
  },
  kalos: {
    id: 'kalos', name: '칼로스', gen: 6,
    leaders: [
      L('비올라', 'Bug', 'viola', ['scatterbug', 'surskit', 'venipede', 'ledyba', 'combee', 'heracross']),
      L('자크로', 'Rock', 'grant', ['tyrunt', 'amaura', 'binacle', 'onix', 'carbink', 'rockruff']),
      L('코르니', 'Fighting', 'korrina', ['riolu', 'hawlucha', 'machop', 'mienfoo', 'pancham', 'meditite']),
      L('후쿠지', 'Grass', 'ramos', ['skiddo', 'bellsprout', 'hoppip', 'chespin', 'phantump', 'pumpkaboo']),
      L('시트론', 'Electric', 'clemont', ['helioptile', 'magnemite', 'emolga', 'dedenne', 'shinx', 'pichu']),
      L('마슈', 'Fairy', 'valerie', ['flabebe', 'mawile', 'mimejr', 'spritzee', 'swirlix', 'eevee']),
      L('고지카', 'Psychic', 'olympia', ['espurr', 'sigilyph', 'slowpoke', 'gothita', 'fennekin', 'inkay']),
      L('우루프', 'Ice', 'wulfric', ['bergmite', 'snover', 'cryogonal', 'amaura', 'sneasel', 'eevee']),
    ],
    elite4: [
      E('파키라', 'Fire', 'malva', ['pyroar', 'talonflame', 'chandelure', 'torkoal', 'houndoom']),
      E('즈미', 'Water', 'siebold', ['clawitzer', 'starmie', 'gyarados', 'barbaracle', 'blastoise']),
      E('간피', 'Steel', 'wikstrom', ['klefki', 'probopass', 'scizor', 'aegislash', 'magnezone']),
      E('드라세나', 'Dragon', 'drasna', ['dragalge', 'druddigon', 'altaria', 'noivern', 'goodra']),
    ],
    champion: C('카르네', 'Fairy', 'diantha', ['hawlucha', 'tyrantrum', 'aurorus', 'gourgeist', 'goodra', 'gardevoir']),
    npcs: [
      N('플레어단 보스 플라드리', '악의 조직', 'Fire', 'lysandre', ['pyroar', 'gyarados', 'honchkrow', 'mienshao']),
      N('플레어단 조직원', '악의 조직', 'Dark', 'teamflare', ['houndoom', 'mightyena', 'scraggy', 'golbat']),
    ],
  },
  alola: {
    id: 'alola', name: '알로라', gen: 7,
    leaders: [
      L('일리마', 'Normal', 'ilima', ['yungoos', 'smeargle', 'rattataalola', 'pikipek', 'lillipup', 'eevee'], '시련의 캡틴'),
      L('수련', 'Water', 'lana', ['wishiwashi', 'dewpider', 'wimpod', 'pyukumuku', 'mareanie', 'popplio'], '시련의 캡틴'),
      L('카키', 'Fire', 'kiawe', ['salandit', 'marowakalola', 'fletchling', 'litten', 'oricorio', 'turtonator'], '시련의 캡틴'),
      L('마오', 'Grass', 'mallow', ['bounsweet', 'fomantis', 'morelull', 'rowlet', 'comfey', 'shiinotic'], '시련의 캡틴'),
      L('마마네', 'Electric', 'sophocles', ['grubbin', 'togedemaru', 'charjabug', 'magnemite', 'elekid', 'geodudealola'], '시련의 캡틴'),
      L('마쓰리카', 'Fairy', 'mina', ['ribombee', 'granbull', 'klefki', 'shiinotic', 'wigglytuff', 'comfey'], '시련의 캡틴'),
      L('크치나시', 'Dark', 'nanu', ['meowthalola', 'sableye', 'krokorok', 'persianalola', 'honchkrow', 'absol'], '섬의 킹'),
      L('하프우', 'Ground', 'hapu', ['mudbray', 'sandygast', 'diglettalola', 'gastrodon', 'flygon', 'golurk'], '섬의 퀸'),
    ],
    elite4: [
      E('하라', 'Fighting', 'hala', ['hariyama', 'primeape', 'bewear', 'poliwrath', 'crabominable']),
      E('라이치', 'Rock', 'olivia', ['lycanroc', 'golemalola', 'carbink', 'probopass', 'relicanth']),
      E('아세로라', 'Ghost', 'acerola', ['palossand', 'mimikyu', 'dhelmise', 'froslass', 'sableye']),
      E('카히리', 'Flying', 'kahili', ['toucannon', 'braviary', 'skarmory', 'mandibuzz', 'oricorio']),
    ],
    champion: C('쿠쿠이', 'Normal', 'kukui', ['lycanroc', 'ninetalesalola', 'braviary', 'magnezone', 'snorlax', 'incineroar']),
    npcs: [
      N('스컬단 보스 구즈마', '악의 조직', 'Bug', 'guzma', ['golisopod', 'ariados', 'masquerain', 'pinsir', 'scizor']),
      N('스컬단 간부 플루메리', '악의 조직', 'Poison', 'plumeria', ['salazzle', 'golbat', 'toxapex']),
    ],
  },
  galar: {
    id: 'galar', name: '가라르', gen: 8,
    leaders: [
      L('야로', 'Grass', 'milo', ['gossifleur', 'applin', 'grookey', 'cottonee', 'ferroseed', 'bounsweet']),
      L('루리나', 'Water', 'nessa', ['chewtle', 'arrokuda', 'wimpod', 'wingull', 'mareanie', 'shellos']),
      L('카브', 'Fire', 'kabu', ['sizzlipede', 'growlithe', 'vulpix', 'torkoal', 'rolycoly', 'scorbunny']),
      L('채두', 'Fighting', 'bea', ['machop', 'farfetchdgalar', 'tyrogue', 'clobbopus', 'falinks', 'hawlucha']),
      L('포플러', 'Fairy', 'opal', ['milcery', 'mawile', 'togepi', 'koffing', 'mimikyu', 'hatenna']),
      L('마쿠와', 'Rock', 'gordie', ['rolycoly', 'binacle', 'shuckle', 'stonjourner', 'roggenrola', 'nacli']),
      L('두송', 'Dark', 'piers', ['zigzagoongalar', 'inkay', 'stunky', 'scraggy', 'impidimp', 'nickit']),
      L('금랑', 'Dragon', 'raihan', ['duraludon', 'trapinch', 'roggenrola', 'silicobra', 'goomy', 'turtonator']),
    ],
    elite4: [
      E('어니언', 'Ghost', 'allister', ['gengar', 'mimikyu', 'cursola', 'dusknoir', 'polteageist']),
      E('멜론', 'Ice', 'melony', ['lapras', 'frosmoth', 'eiscue', 'darmanitangalar', 'mrrime']),
      E('마리', 'Dark', 'marnie', ['grimmsnarl', 'morpeko', 'toxicroak', 'liepard', 'scrafty']),
      E('호브', 'Normal', 'hop', ['dubwool', 'corviknight', 'snorlax', 'pincurchin', 'rhyperior']),
    ],
    champion: C('단델', 'Fire', 'leon', ['aegislash', 'dragapult', 'haxorus', 'rhyperior', 'seismitoad', 'charizard']),
    npcs: [
      N('로즈 위원장', '리그 위원장', 'Steel', 'rose', ['copperajah', 'ferrothorn', 'escavalier', 'perrserker', 'klinklang']),
      N('비트', '라이벌', 'Psychic', 'bede', ['hatterene', 'gardevoir', 'rapidash', 'mawile']),
    ],
  },
  paldea: {
    id: 'paldea', name: '팔데아', gen: 9,
    leaders: [
      L('단풍', 'Bug', 'katy', ['nymble', 'tarountula', 'teddiursa', 'rellor', 'pineco', 'combee']),
      L('콜사', 'Grass', 'brassius', ['smoliv', 'bonsly', 'shroomish', 'bounsweet', 'capsakid', 'sprigatito']),
      L('모야모', 'Electric', 'iono', ['tadbulb', 'wattrel', 'shinx', 'misdreavus', 'pawmi', 'voltorb']),
      L('곤포', 'Water', 'kofu', ['finizen', 'wiglett', 'crabrawler', 'veluza', 'dondozo', 'quaxly']),
      L('청목', 'Normal', 'larry', ['komala', 'dunsparce', 'starly', 'lechonk', 'flamigo', 'tandemaus']),
      L('라임', 'Ghost', 'ryme', ['shuppet', 'mimikyu', 'greavard', 'toxel', 'gimmighoul', 'sinistea']),
      L('리파', 'Psychic', 'tulip', ['girafarig', 'ralts', 'flittle', 'flabebe', 'espurr', 'rellor']),
      L('그루샤', 'Ice', 'grusha', ['snom', 'cubchoo', 'cetoddle', 'swablu', 'frigibax', 'snorunt']),
    ],
    elite4: [
      E('칠리', 'Ground', 'rika', ['whiscash', 'camerupt', 'donphan', 'dugtrio', 'clodsire']),
      E('뽀삐', 'Steel', 'poppy', ['copperajah', 'magnezone', 'bronzong', 'corviknight', 'tinkaton']),
      E('청목', 'Flying', 'larry', ['tropius', 'oricorio', 'altaria', 'staraptor', 'flamigo']),
      E('팔자크', 'Dragon', 'hassel', ['noivern', 'haxorus', 'dragalge', 'flapple', 'baxcalibur']),
    ],
    champion: C('테사', 'Rock', 'geeta', ['espathra', 'gogoat', 'veluza', 'avalugg', 'kingambit', 'glimmora']),
    npcs: [
      N('스타단 보스 피나', '스타단', 'Dark', 'giacomo', ['revavroom', 'kingambit', 'murkrow', 'pawniard']),
      N('스타단 보스 오르티가', '스타단', 'Fairy', 'ortega', ['revavroom', 'dachsbun', 'azumarill', 'wigglytuff']),
      N('스타단 보스 비파', '스타단', 'Fire', 'mela', ['revavroom', 'armarouge', 'houndoom', 'torkoal']),
    ],
  },
};

export const REGION_IDS = Object.keys(REGIONS) as RegionId[];
export const trainerSpriteUrl = (key: string) => `https://play.pokemonshowdown.com/sprites/trainers/${key}.png`;
