// 전선: the Pokemon one can field. Each row = the last form of a line, its 세부 포지션 (chosen from what the Pokemon is: its body, how it fights in the games, its own moves, its lore; never to fill a quota),
// its four 기술 (1 basic, 2 by itself, 3 support, 4 by hand) as real moves, its 특성 and one line of why (docs/td-positions.md is made from these rows: tools/frontdoc.ts).
import { bst, species } from '../../dex';
import { SUBS, type Sub } from './subs';

export interface Mon {
  id: string; sub: string; /** the form at 승급 0 / 1 / 2: three stages evolve at each step, two stages at the last, none never */ stages: [string, string, string]; moves: [string, string, string, string]; ability: string;
  /** 0-3: how many balls it asks for */ rare: 0 | 1 | 2 | 3; why: string; /** a first form whose line splits: at the step where the forms part it becomes one of these rows */ branch?: string[]; /** its numbers lean on no Pokemon's own stats */ flat?: boolean;
}
function line(id: string): [string, string, string] {
  const s = species(id), p = s.prevo ? species(s.prevo) : null, pp = p?.prevo ? species(p.prevo) : null;
  return pp ? [pp.id, p!.id, s.id] : p ? [p.id, p.id, s.id] : [s.id, s.id, s.id];
}
const rareOf = (id: string): 0 | 1 | 2 | 3 => { const b = bst(id); return b >= 580 ? 3 : b >= 520 ? 2 : b >= 470 ? 1 : 0; };
function m(id: string, sub: string, moves: string, ability: string, why: string, o: Partial<Mon> = {}): Mon {
  return { id, sub, stages: line(id), moves: moves.split(' ') as Mon['moves'], ability, rare: rareOf(id), why, ...o };
}
export const MON_LIST: Mon[] = [
  // 뱅가드
  m('arcanine', 'pioneer', 'firefang flamewheel howl flareblitz', 'intimidate', '주인 곁을 지키며 가장 먼저 달려 나가는 충견. 위협으로 맞선 적을 움츠러들게 하며 초반 길목을 버팁니다.'),
  m('rapidash', 'charger', 'flamecharge stomp agility megahorn', 'flashfire', '시속 240km로 내달려 먼저 치고 빠지는 말. 쓰러뜨릴수록 기세(코스트)를 벌어 옵니다.'),
  m('plusle', 'bearer', 'spark nuzzle helpinghand discharge', 'plus', '불꽃 폼폼으로 동료를 응원하는 것이 본업인 응원 포켓몬. 싸우기보다 북돋웁니다.'),
  m('greninja', 'agent', 'watershuriken nightslash doubleteam hydropump', 'torrent', '닌자. 물수리검으로 한 칸 건너와 하늘의 적까지 베고, 치고 빠지며 금세 다시 나옵니다.'),
  // 가드
  m('garchomp', 'dreadnought', 'dragonclaw crunch swordsdance outrage', 'roughskin', '제트기처럼 날아드는 사냥꾼. 강한 적 하나를 붙잡아 일대일로 찢습니다.'),
  m('machamp', 'fighter', 'lowkick crosschop bulkup dynamicpunch', 'noguard', '네 팔로 2초에 1,000번을 때리는 연타의 대명사. 노가드의 폭발펀치는 빗나가지 않습니다.'),
  m('gallade', 'swordmaster', 'psychocut nightslash swordsdance sacredsword', 'sharpness', '양 팔꿈치의 칼날을 번갈아 휘둘러 한 번에 두 번 벱니다.'),
  m('lucario', 'lord', 'aurasphere bonerush swordsdance meteormash', 'innerfocus', '파동을 읽고 쏘아 보내는 포켓몬. 땅에 서서 먼 적과 하늘의 적까지 칩니다.'),
  m('absol', 'soloblade', 'slash suckerpunch swordsdance nightslash', 'superluck', '산속에 홀로 사는 재앙 포켓몬. 누구의 도움도 없이 혼자 길 하나를 지킵니다.'),
  m('scizor', 'reaper', 'furycutter bulletpunch swordsdance xscissor', 'technician', '양 집게를 좌우로 휘둘러 앞과 옆을 한꺼번에 벱니다(진화 전은 낫을 든 스라크).'),
  m('mamoswine', 'earthshaker', 'bulldoze iciclecrash scaryface earthquake', 'thickfat', '거구와 엄니로 땅을 울려 목표 둘레까지 흔듭니다.'),
  m('toxicroak', 'primalguard', 'poisonjab suckerpunch toxic gunkshot', 'poisontouch', '손끝 독가시로 찌를 때마다 독을 밀어 넣는 싸움꾼.'),
  // 디펜더
  m('steelix', 'protector', 'irontail crunch irondefense earthquake', 'sturdy', '다이아몬드보다 단단한 몸으로 길 자체를 틀어막습니다.'),
  m('miltank', 'guardian', 'stomp milkdrink healbell bodyslam', 'thickfat', '튼튼한 몸으로 막으면서 영양 많은 우유로 곁의 동료를 낫게 합니다.'),
  m('snorlax', 'juggernaut', 'bodyslam crunch rest gigaimpact', 'thickfat', '길을 막고 누워 버리는 460kg. 치료는 필요 없고 자고 나면 낫습니다.'),
  m('blastoise', 'fortress', 'waterpulse flashcannon irondefense hydrocannon', 'torrent', '등껍질의 대포로 멀리 포격하고, 붙으면 껍질로 막는 걸어 다니는 포대.'),
  m('corviknight', 'sentry', 'steelwing drillpeck irondefense bravebird', 'pressure', '강철 갑옷을 두른 큰 새. 셋을 막으면서 부리가 닿는 하늘의 적도 떨어뜨립니다.'),
  m('muk', 'primalprotector', 'poisonjab sludgebomb acidarmor gunkshot', 'poisontouch', '닿기만 해도 독이 오르는 오물 덩어리. 붙잡힌 적은 서 있는 것만으로 독이 쌓입니다.'),
  // 스나이퍼
  m('decidueye', 'marksman', 'leafage spiritshackle swordsdance leafstorm', 'overgrow', '깃을 화살 삼아 0.1초 만에 쏘는 명궁.'),
  m('inteleon', 'deadeye', 'watergun snipeshot focusenergy hydropump', 'sniper', '손끝에서 마하 3의 물줄기를 쏘는 저격수. 3km 밖의 급소를 꿰뚫습니다.'),
  m('rhyperior', 'heavyshooter', 'rockblast stoneedge rockpolish rockwrecker', 'solidrock', '손바닥 구멍에 바위를 넣어 근육으로 쏘아 내는 무거운 한 발.'),
  m('clawitzer', 'artilleryman', 'waterpulse darkpulse aquajet aurasphere', 'megalauncher', '큰 집게에서 압축한 물 포탄을 쏘아 탱커도 뚫는 포수. 맞은 자리 둘레까지 터집니다.'),
  // 캐스터
  m('alakazam', 'core', 'psybeam psyshock calmmind psychic', 'magicguard', '지능지수 5,000의 초능력자. 한 마리를 골라 강한 염력을 꽂습니다.'),
  m('chandelure', 'splash', 'ember shadowball willowisp inferno', 'flashfire', '흔들리는 불꽃으로 둘레를 한꺼번에 태웁니다.'),
  m('ampharos', 'chain', 'thundershock thunderbolt thunderwave thunder', 'plus', '꼬리의 빛이 멀리까지 번지듯, 전기가 적에서 적으로 튑니다.'),
  m('gengar', 'primalcaster', 'sludgebomb shadowball hypnosis sludgewave', 'cursedbody', '그림자에서 저주와 독을 흘려 넣는 유령. 상태 이상이 터진 적을 더 아프게 칩니다.'),
  m('charizard', 'blast', 'flamethrower airslash sunnyday blastburn', 'blaze', '곧게 뻗는 화염방사로 한 줄을 통째로 태웁니다.'),
  // 메딕
  m('blissey', 'medic', 'healpulse softboiled healbell lifedew', 'healer', '다친 이를 보면 알을 나눠 주는 간호 포켓몬. 가장 많이 다친 하나를 살핍니다.'),
  m('sylveon', 'multimedic', 'wish mistyterrain healbell moonblast', 'cutecharm', '리본 같은 더듬이를 여러 동료에게 감아 마음을 가라앉힙니다.'),
  m('audino', 'therapist', 'healpulse wish helpinghand lifedew', 'regenerator', '귀의 더듬이로 멀리 있는 상대의 몸 상태까지 알아채 보살핍니다.'),
  // 서포터
  m('butterfree', 'slower', 'gust bugbuzz sleeppowder hurricane', 'compoundeyes', '날개에서 가루를 뿌려 닿은 적의 발을 묶습니다.'),
  m('wigglytuff', 'bard', 'disarmingvoice hypervoice sing dazzlinggleam', 'friendguard', '노래하는 포켓몬. 싸우지 않고 둘레의 동료를 노래로 달래고 북돋웁니다.'),
  m('ninetales', 'ritualist', 'ember hex confuseray fireblast', 'drought', '꼬리를 건드리면 천 년의 저주를 내린다는 여우. 저주(화상)를 빠르게 쌓습니다.'),
  // 스페셜리스트
  m('hariyama', 'pusher', 'armthrust forcepalm whirlwind closecombat', 'guts', '손바닥 밀치기 한 번에 트럭도 날리는 씨름꾼.'),
  m('tangrowth', 'hookmaster', 'vinewhip bind sleeppowder powerwhip', 'regenerator', '늘어나는 덩굴 팔로 먼 적을 감아 끌어옵니다.'),
  m('weavile', 'executor', 'iceshard nightslash swordsdance tripleaxel', 'pressure', '어둠을 틈타 급소를 긋고 사라지는 사냥꾼. 금세 다시 나타납니다.'),
  m('forretress', 'trapper', 'pinmissile gyroball spikes zapcannon', 'sturdy', '나무에 매달려 압정을 뿌리는 덫 그 자체.'),
];
export const MONS: Record<string, Mon> = Object.fromEntries(MON_LIST.map(x => [x.id, x]));
export const subOf = (mon: Mon): Sub => SUBS[mon.sub]!;
/** Every species the roster shows (all stages). */
export const rosterSpecies = (): string[] => [...new Set(MON_LIST.flatMap(x => x.stages))];
