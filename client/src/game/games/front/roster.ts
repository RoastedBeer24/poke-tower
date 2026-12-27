// 전선: the Pokemon one can field. Each row = the last form of a line, its 세부 포지션 (chosen one by one from what the Pokemon is: its body, how it fights in the games, its own moves, its lore; never to fill a quota),
// its four 기술 (1 basic, 2 by itself, 3 support, 4 by hand) as real moves its line learns, its 특성 and one line of why. docs/td-positions.md is made from these rows (tools/frontdoc.ts).
// A line that parts in two or more ways has a first row (`branch`) that fights as itself at 승급 0 and 1 and becomes one of its `branch` rows at 승급 2 (rowAt).
import { bst, species } from '../../dex';
import { SUBS, type Sub } from './subs';

export interface Mon {
  id: string; sub: string; /** the form at 승급 0 / 1 / 2: three stages evolve at each step, two stages at the last, none never */ stages: [string, string, string]; moves: [string, string, string, string]; ability: string;
  /** 0-3: how dear it is to take along */ rare: 0 | 1 | 2 | 3; why: string; /** a first form whose line parts: at 승급 2 it becomes one of these rows */ branch?: string[]; /** reached only through this first row */ from?: string; /** its numbers lean on no Pokemon's own stats */ flat?: boolean;
}
function line(id: string): [string, string, string] {
  const s = species(id), p = s.prevo ? species(s.prevo) : null, pp = p?.prevo ? species(p.prevo) : null;
  return pp ? [pp.id, p!.id, s.id] : p ? [p.id, p.id, s.id] : [s.id, s.id, s.id];
}
const rareOf = (id: string): 0 | 1 | 2 | 3 => { const b = bst(id); return b >= 580 ? 3 : b >= 525 ? 2 : b >= 480 ? 1 : 0; };
function m(id: string, sub: string, moves: string, ability: string, why: string, o: Partial<Mon> = {}): Mon {
  return { id, sub, stages: line(id), moves: moves.split(' ') as Mon['moves'], ability, rare: rareOf(id), why, ...o };
}
/** A first row of a line that parts: itself at 승급 0 and 1 (`mid` = what it is at 승급 1). */
const base = (id: string, mid: string, sub: string, moves: string, ability: string, branch: string[], why: string): Mon => m(id, sub, moves, ability, why, { stages: [id, mid, mid], branch, flat: true, rare: 1 });

export const MON_LIST: Mon[] = [
  // ── 뱅가드 ──
  m('arcanine', 'pioneer', 'firefang flamewheel howl flareblitz', 'intimidate', '주인 곁을 지키며 가장 먼저 달려 나가 짖는 충견. 위협으로 맞선 적을 움츠러들게 하며 초반 길목을 버팁니다.'),
  m('stoutland', 'pioneer', 'tackle crunch helpinghand gigaimpact', 'scrappy', '눈보라 속에서 조난자를 찾아 지키는 구조견. 먼저 나가 자리를 잡고 뒤를 기다립니다.'),
  m('luxray', 'pioneer', 'spark bite leer wildcharge', 'guts', '벽 너머까지 꿰뚫어 보는 눈으로 먼저 적을 찾아내는 척후. 무리를 위해 앞장서 망을 봅니다.'),
  m('rapidash', 'charger', 'flamecharge stomp agility megahorn', 'flashfire', '시속 240km로 내달려 먼저 치고 빠지는 말. 쓰러뜨릴수록 기세(배치 코스트)를 벌어 옵니다.'),
  m('linoone', 'charger', 'headbutt slash bellydrum doubleedge', 'pickup', '시속 100km로 곧장 달려드는 돌진꾼. 달리면서 물건을 주워 오는 버릇이 그대로 벌이가 됩니다.'),
  m('talonflame', 'charger', 'peck flamecharge agility bravebird', 'flamebody', '시속 500km로 내리꽂는 사냥. 먹이를 한 번에 낚아채고 바로 빠집니다.'),
  m('plusle', 'bearer', 'spark nuzzle helpinghand discharge', 'plus', '불꽃 폼폼으로 동료를 응원하는 것이 본업인 응원 포켓몬. 싸우기보다 북돋웁니다.'),
  m('oricorio', 'bearer', 'peck airslash helpinghand hurricane', 'dancer', '폼폼을 흔들며 춤으로 기운을 북돋는 치어리더. 춤추는 동안에는 싸움을 멈춥니다.'),
  m('greninja', 'agent', 'watershuriken nightslash doubleteam hydropump', 'torrent', '닌자. 물수리검으로 한 칸 건너와 하늘의 적까지 베고, 치고 빠지며 금세 다시 나옵니다.'),
  m('ninjask', 'agent', 'furycutter aerialace agility xscissor', 'speedboost', '눈에 보이지 않을 만큼 빠른 닌자 매미. 오래 서 있을수록 더 빨라집니다.'),
  base('eevee', 'eevee', 'charger', 'quickattack bite helpinghand doubleedge', 'adaptability', ['vaporeon', 'jolteon', 'flareon', 'espeon', 'umbreon', 'leafeon', 'glaceon', 'sylveon'], '아직 무엇이든 될 수 있는 작은 몸. 전광석화로 먼저 치고 빠지며, 승급 2에서 여덟 갈래 중 하나가 됩니다.'),
  // ── 가드 ──
  m('garchomp', 'dreadnought', 'dragonclaw crunch swordsdance outrage', 'roughskin', '제트기처럼 날아드는 사냥꾼. 강한 적 하나를 붙잡아 일대일로 찢습니다.'),
  m('haxorus', 'dreadnought', 'dragonclaw slash scaryface outrage', 'moldbreaker', '강철 기둥도 두 동강 내는 엄니. 한 놈을 골라 끝까지 물고 늘어집니다.'),
  m('conkeldurr', 'centurion', 'lowkick hammerarm bulkup superpower', 'sheerforce', '콘크리트 기둥 둘을 휘두르는 장인. 앞에 붙은 적을 한꺼번에 후려칩니다.'),
  m('hitmontop', 'centurion', 'rapidspin triplekick focusenergy closecombat', 'technician', '물구나무서서 팽이처럼 돌며 차는 싸움꾼. 둘레에 붙은 적이 모두 발에 걸립니다.', { from: 'tyrogue' }),
  m('lucario', 'lord', 'aurasphere bonerush swordsdance meteormash', 'innerfocus', '파동을 읽고 쏘아 보내는 포켓몬. 땅에 서서 먼 적과 하늘의 적까지 칩니다.'),
  m('aegislash', 'lord', 'shadowsneak ironhead kingsshield sacredsword', 'stancechange', '왕을 알아본다는 검. 방패 뒤에 섰다가 칼이 되어 날아가 먼 적을 벱니다.'),
  m('dragonite', 'lord', 'twister dragonrush dragondance hurricane', 'multiscale', '지구를 16시간에 도는 날개. 땅에서 받아치다가도 회오리와 돌진으로 먼 적을 덮칩니다.'),
  m('blaziken', 'artsfighter', 'ember blazekick bulkup flareblitz', 'speedboost', '손목과 발목에서 뿜는 불꽃을 실어 차는 격투가. 두꺼운 갑옷도 불길에는 소용없습니다.'),
  m('flareon', 'artsfighter', 'ember firefang scaryface flareblitz', 'flashfire', '몸속 불꽃 주머니가 1,700도. 다가온 적을 열기로 지집니다.', { from: 'eevee' }),
  m('hitmonlee', 'instructor', 'lowkick blazekick focusenergy highjumpkick', 'reckless', '용수철처럼 늘어나는 다리. 한 칸 건너의 적까지 발이 닿는 격투 도장의 사범입니다.', { from: 'tyrogue' }),
  m('mienshao', 'instructor', 'forcepalm drainpunch calmmind aurasphere', 'regenerator', '팔의 긴 털을 채찍처럼 휘두르는 무술의 달인. 멀리서 흐름을 끊어 줍니다.'),
  m('machamp', 'fighter', 'lowkick crosschop bulkup dynamicpunch', 'noguard', '네 팔로 2초에 1,000번을 때리는 연타의 대명사. 노가드의 폭발펀치는 빗나가지 않습니다.'),
  m('hitmonchan', 'fighter', 'machpunch thunderpunch agility closecombat', 'ironfist', '신칸센보다 빠르다는 펀치. 스치기만 해도 화상을 입는 연타입니다.', { from: 'tyrogue' }),
  m('infernape', 'fighter', 'machpunch flamewheel bulkup closecombat', 'blaze', '온몸을 써서 쉴 새 없이 몰아치는 독특한 격투. 머리의 불꽃이 꺼질 때까지 멈추지 않습니다.'),
  base('tyrogue', 'tyrogue', 'fighter', 'tackle machpunch focusenergy highjumpkick', 'guts', ['hitmonlee', 'hitmonchan', 'hitmontop'], '매일 싸우지 않으면 좀이 쑤시는 꼬마 싸움꾼. 승급 2에서 발차기 · 펀치 · 회전 중 한 길을 찾습니다.'),
  m('gallade', 'swordmaster', 'psychocut nightslash swordsdance sacredsword', 'sharpness', '양 팔꿈치의 칼날을 번갈아 휘둘러 한 번에 두 번 벱니다.', { from: 'ralts' }),
  m('samurott', 'swordmaster', 'razorshell slash swordsdance megahorn', 'shellarmor', '앞다리 갑옷에서 큰 칼 두 자루를 뽑는 무사. 눈 깜짝할 새 두 번 베고 칼을 거둡니다.'),
  m('absol', 'soloblade', 'slash suckerpunch swordsdance nightslash', 'superluck', '산속에 홀로 사는 재앙 포켓몬. 누구의 도움도 없이 혼자 길 하나를 지킵니다.'),
  m('scizor', 'reaper', 'furycutter bulletpunch swordsdance xscissor', 'technician', '양팔의 낫(스라크)과 집게를 좌우로 휘둘러 앞과 옆을 한꺼번에 벱니다.'),
  m('rampardos', 'crusher', 'headbutt zenheadbutt scaryface headsmash', 'moldbreaker', '무엇이든 부수는 박치기. 머리뼈만 두껍고 몸은 무방비라 맞으면서 때립니다.'),
  m('slaking', 'crusher', 'scratch slackoff yawn gigaimpact', 'truant', '하루 종일 누워 있다가 한 번 움직이면 다 부숩니다. 느리고 막지 않지만 한 방이 가장 무겁습니다.'),
  m('mamoswine', 'earthshaker', 'bulldoze iciclecrash scaryface earthquake', 'thickfat', '거구와 엄니로 땅을 울려 목표 둘레까지 흔듭니다.'),
  m('tyranitar', 'earthshaker', 'rocktomb crunch screech stoneedge', 'sandstream', '한 번 날뛰면 산이 무너지고 강이 메워져 지도를 고쳐 그려야 한다는 괴수.'),
  m('toxicroak', 'primalguard', 'poisonjab suckerpunch toxic gunkshot', 'poisontouch', '손끝 독가시로 찌를 때마다 독을 밀어 넣는 싸움꾼.'),
  m('breloom', 'primalguard', 'machpunch seedbomb spore dynamicpunch', 'effectspore', '권투 선수 같은 풋워크로 때리며 머리의 포자를 뿌립니다. 맞을수록 저리고 독이 오릅니다.'),
  // ── 디펜더 ──
  m('steelix', 'protector', 'irontail crunch irondefense earthquake', 'sturdy', '다이아몬드보다 단단한 몸으로 길 자체를 틀어막습니다.'),
  m('bastiodon', 'protector', 'tackle ironhead irondefense heavyslam', 'sturdy', '얼굴이 곧 성벽 같은 방패. 나란히 서서 새끼를 지키던 그대로 정면을 막습니다.'),
  m('miltank', 'guardian', 'stomp milkdrink healbell bodyslam', 'scrappy', '튼튼한 몸으로 막으면서 영양 많은 우유로 곁의 동료를 낫게 합니다.'),
  m('alomomola', 'guardian', 'aquajet wish helpinghand healingwish', 'regenerator', '다친 포켓몬을 지느러미로 감싸 뭍까지 데려다준다는 간호 포켓몬. 큰 몸으로 막으며 돌봅니다.'),
  m('vaporeon', 'guardian', 'watergun aquaring wish hydropump', 'waterabsorb', '물에 녹아드는 넉넉한 몸. 버티면서 맑은 물로 곁을 적셔 낫게 합니다.', { from: 'eevee' }),
  m('snorlax', 'juggernaut', 'bodyslam crunch rest gigaimpact', 'thickfat', '길을 막고 누워 버리는 460kg. 치료는 필요 없고 자고 나면 낫습니다.'),
  m('torterra', 'juggernaut', 'razorleaf crunch synthesis earthquake', 'shellarmor', '등에 숲을 얹은 대륙 포켓몬. 움직이지 않고 햇빛만으로 스스로 버팁니다.'),
  m('metagross', 'artsprotector', 'bulletpunch zenheadbutt irondefense meteormash', 'clearbody', '강철 몸에 슈퍼컴퓨터 같은 뇌 넷. 버티다가 힘을 모으면 염력을 실어 칩니다.'),
  m('slowbro', 'artsprotector', 'waterpulse zenheadbutt slackoff psychic', 'regenerator', '아픔을 느끼지 못해 맞아도 꿈쩍 않습니다. 셀러가 꼬리를 물 때마다 염력이 깨어납니다.', { from: 'slowpoke' }),
  base('slowpoke', 'slowpoke', 'artsprotector', 'tackle waterpulse slackoff psychic', 'oblivious', ['slowbro', 'slowking'], '맞아도 5초 뒤에야 아픈 줄 아는 느림보. 가만히 서서 막다가 승급 2에서 셀러가 무는 자리에 따라 달라집니다.'),
  m('kommoo', 'duelist', 'dragonclaw drainpunch dragondance clangingscales', 'bulletproof', '강한 상대를 찾아 비늘을 울리는 무인. 맞붙은 동안에만 힘이 차오릅니다.'),
  m('kingambit', 'duelist', 'metalclaw nightslash swordsdance kowtowcleave', 'defiant', '우두머리끼리의 일대일에서 이긴 자만 오르는 자리. 한 놈과 맞붙어 끝을 봅니다.'),
  m('blastoise', 'fortress', 'waterpulse flashcannon irondefense hydrocannon', 'torrent', '등껍질의 대포로 멀리 포격하고, 붙으면 껍질로 막는 걸어 다니는 포대.'),
  m('cloyster', 'fortress', 'iciclespear rockblast shellsmash hydropump', 'skilllink', '다이아몬드보다 단단한 껍데기를 닫고 가시를 연달아 쏘아 댑니다.'),
  m('corviknight', 'sentry', 'steelwing drillpeck irondefense bravebird', 'pressure', '강철 갑옷을 두른 큰 새. 셋을 막으면서 부리가 닿는 하늘의 적도 떨어뜨립니다.'),
  m('muk', 'primalprotector', 'poisonjab sludgebomb acidarmor gunkshot', 'stench', '닿기만 해도 독이 오르는 오물 덩어리. 붙잡힌 적은 서 있는 것만으로 독이 쌓입니다.'),
  m('umbreon', 'primalprotector', 'bite toxic moonlight foulplay', 'synchronize', '화가 나면 온몸의 털구멍에서 독이 섞인 땀을 뿜습니다. 달빛 아래 끈질기게 버팁니다.', { from: 'eevee' }),
  m('toxapex', 'primalprotector', 'poisonjab venoshock banefulbunker liquidation', 'regenerator', '열두 다리로 돔을 지어 들어앉습니다. 건드린 쪽이 사흘 밤낮을 앓는 독.'),
  // ── 스나이퍼 ──
  m('decidueye', 'marksman', 'leafage spiritshackle swordsdance leafstorm', 'overgrow', '깃을 화살 삼아 0.1초 만에 쏘는 명궁.'),
  m('jolteon', 'marksman', 'pinmissile thunderbolt agility thunder', 'quickfeet', '곤두선 털을 바늘 미사일로 쏘아 대는 가장 빠른 이브이.', { from: 'eevee' }),
  m('cinderace', 'marksman', 'ember blazekick agility pyroball', 'blaze', '조약돌을 불덩이로 만들어 차 넣는 스트라이커. 빗나가는 법이 없습니다.'),
  m('clawitzer', 'artilleryman', 'waterpulse darkpulse swordsdance aurasphere', 'megalauncher', '큰 집게에서 압축한 물 포탄을 쏘아 유조선도 뚫는 포수. 맞은 자리 둘레까지 터집니다.'),
  m('magmortar', 'artilleryman', 'ember flamethrower sunnyday fireblast', 'flamebody', '양팔의 포신에서 2,000도 불덩이를 쏘아 올립니다. 떨어진 자리가 통째로 탑니다.'),
  m('inteleon', 'deadeye', 'watergun snipeshot focusenergy hydropump', 'sniper', '손끝에서 마하 3의 물줄기를 쏘는 저격수. 3km 밖의 급소를 꿰뚫습니다.'),
  m('octillery', 'deadeye', 'waterpulse bubblebeam lockon gunkshot', 'sniper', '바위틈에 틀어박혀 먹물을 쏘는 포수. 총어 시절부터 100m 밖의 먹이를 맞혔습니다.'),
  m('gigalith', 'heavyshooter', 'smackdown powergem sandstorm meteorbeam', 'sandstream', '몸속 코어에 모은 힘을 입으로 쏘면 산 하나가 날아갑니다. 멀리는 못 가도 한 발이 무겁습니다.'),
  m('exploud', 'spreadshooter', 'uproar hypervoice screech boomburst', 'scrappy', '온몸의 관으로 내지르는 소리가 10km 밖까지 갑니다. 앞에 선 것은 모두 휩쓸립니다.'),
  m('maractus', 'spreadshooter', 'pinmissile bulletseed spikyshield petalblizzard', 'waterabsorb', '마라카스처럼 몸을 흔들며 가시를 사방으로 흩뿌리는 선인장.'),
  m('rhyperior', 'besieger', 'rockblast stoneedge rockpolish rockwrecker', 'solidrock', '손바닥 구멍에 바위를 넣어 근육으로 쏘아 올리는 살아 있는 투석기. 발밑은 보지 못합니다.'),
  m('ambipom', 'flinger', 'swift doublehit agility gigaimpact', 'pickup', '손보다 잘 쓰는 꼬리 둘로 무엇이든 집어 던집니다.'),
  m('passimian', 'flinger', 'seedbomb rockslide bulkup gunkshot', 'receiver', '단단한 열매를 주고받다가 던지는 것이 곧 싸움인 팀플레이어.'),
  m('dragapult', 'hunter', 'dragonbreath dragondarts dragondance dracometeor', 'clearbody', '뿔에 태운 드라파르트를 마하로 쏘아 보냅니다. 쏠 수 있는 수가 정해진 탄환입니다.'),
  m('cramorant', 'hunter', 'watergun dive stockpile hydropump', 'gulpmissile', '삼킨 먹이를 그대로 뱉어 쏩니다. 물고 온 만큼만 쏠 수 있습니다.'),
  // ── 캐스터 ──
  m('alakazam', 'core', 'psybeam psyshock calmmind psychic', 'magicguard', '지능지수 5,000의 초능력자. 한 마리를 골라 강한 염력을 꽂습니다.'),
  m('espeon', 'core', 'confusion psybeam morningsun psyshock', 'magicbounce', '공기의 흐름으로 상대의 다음 움직임을 읽고 이마의 구슬에서 염력을 쏩니다.', { from: 'eevee' }),
  m('delphox', 'core', 'ember mysticalfire lightscreen fireblast', 'blaze', '나뭇가지 지팡이 끝의 불꽃을 들여다보며 주문을 거는 마법사.'),
  m('chandelure', 'splash', 'ember shadowball willowisp inferno', 'flashfire', '흔들리는 불꽃으로 둘레를 한꺼번에 태웁니다.'),
  m('typhlosion', 'splash', 'ember lavaplume sunnyday eruption', 'blaze', '털을 비벼 일으키는 폭발. 화가 나면 둘레가 통째로 불바다가 됩니다.'),
  m('charizard', 'blast', 'flamethrower airslash scaryface blastburn', 'blaze', '곧게 뻗는 화염방사로 한 줄을 통째로 태웁니다.'),
  m('gyarados', 'blast', 'twister hydropump raindance hyperbeam', 'moxie', '한번 날뛰면 파괴광선으로 마을을 불태우는 흉포함. 입이 향한 한 줄이 남아나지 않습니다.'),
  m('hydreigon', 'blast', 'dragonbreath darkpulse nastyplot dracometeor', 'levitate', '움직이는 것은 모두 적. 세 머리가 번갈아 뿜는 숨결이 길을 따라 쓸고 갑니다.'),
  m('ampharos', 'chain', 'thundershock thunderbolt thunderwave thunder', 'plus', '꼬리의 빛이 멀리까지 번지듯, 전기가 적에서 적으로 튑니다.'),
  m('manectric', 'chain', 'shockwave discharge charge thunder', 'lightningrod', '갈기에서 번개를 불러 머리 위에 뇌운을 만듭니다. 한 번 치면 곁의 적까지 줄줄이 감전됩니다.'),
  m('porygonz', 'mech', 'chargebeam triattack nastyplot hyperbeam', 'download', '프로그램으로 된 몸. 같은 표적을 분석할수록 출력이 올라갑니다.'),
  m('magnezone', 'mech', 'thundershock flashcannon lockon zapcannon', 'analytic', '세 개의 유닛이 표적을 록온하고 자력을 모읍니다. 물고 늘어질수록 강해집니다.'),
  m('mrmime', 'phalanx', 'confusion psybeam lightscreen dazzlinggleam', 'filter', '손끝으로 보이지 않는 벽을 세우는 팬터마임. 벽 안에서 버티다가 한꺼번에 밀어냅니다.'),
  m('raichu', 'mystic', 'thundershock electroball nastyplot volttackle', 'static', '볼 주머니에 전기를 모아 두었다가 한꺼번에 내보냅니다. 쏠 적이 없을수록 더 쌓입니다.'),
  m('slowking', 'mystic', 'waterpulse psyshock nastyplot powergem', 'owntempo', '셀러가 머리를 물어 깨어난 지혜. 늘 침착하게 생각을 모았다가 풀어놓습니다.', { from: 'slowpoke' }),
  m('gengar', 'primalcaster', 'sludgebomb shadowball hypnosis sludgewave', 'cursedbody', '그림자에서 저주와 독을 흘려 넣는 유령. 상태 이상이 터진 적을 더 아프게 칩니다.'),
  m('venusaur', 'primalcaster', 'razorleaf sludgebomb sleeppowder solarbeam', 'chlorophyll', '등의 큰 꽃에서 가루를 흩날립니다. 독과 잠이 든 적을 햇빛으로 거둡니다.'),
  m('froslass', 'primalcaster', 'icywind shadowball confuseray blizzard', 'snowcloak', '영하 50도의 숨결로 얼린 것을 데려간다는 눈의 유령. 얼어붙은 적을 더 깊이 벱니다.', { from: 'snorunt' }),
  // ── 메딕 ──
  m('blissey', 'medic', 'healpulse softboiled healbell lifedew', 'healer', '다친 이를 보면 알을 나눠 주는 간호 포켓몬. 가장 많이 다친 하나를 살핍니다.'),
  m('comfey', 'medic', 'floralhealing drainingkiss helpinghand dazzlinggleam', 'triage', '꽃목걸이의 향으로 낫게 하는 포켓몬. 병원에서도 쓰이는 손길입니다.'),
  m('sylveon', 'multimedic', 'wish mistyterrain healbell moonblast', 'cutecharm', '리본 같은 더듬이를 여러 동료에게 감아 마음을 가라앉힙니다.', { from: 'eevee' }),
  m('florges', 'multimedic', 'synthesis magicalleaf grassyterrain petalblizzard', 'flowerveil', '꽃밭 전체를 돌보는 정원의 주인. 한 번에 여럿을 보살핍니다.'),
  m('audino', 'therapist', 'healpulse wish helpinghand lifedew', 'regenerator', '귀의 더듬이로 멀리 있는 상대의 몸 상태까지 알아채 보살핍니다.'),
  m('clefable', 'therapist', 'moonlight lifedew cosmicpower moonblast', 'magicguard', '1km 밖에서 바늘 떨어지는 소리도 듣는 귀. 멀리서도 다친 기척을 알아챕니다.'),
  m('chimecho', 'wandering', 'healpulse healbell yawn healingwish', 'levitate', '바람을 타고 떠돌며 맑은 종소리로 몸에 쌓인 것을 씻어 냅니다.'),
  m('leafeon', 'wandering', 'synthesis gigadrain sunnyday leafblade', 'chlorophyll', '곁에 있으면 공기가 맑아지는 싸움을 싫어하는 포켓몬. 나쁜 기운을 걷어 냅니다.', { from: 'eevee' }),
  m('hatterene', 'incant', 'psybeam drainingkiss lifedew dazzlinggleam', 'healer', '숲의 마녀. 시끄러운 적을 촉수로 치고, 거둔 기운으로 곁의 동료를 낫게 합니다.'),
  base('ralts', 'kirlia', 'incant', 'disarmingvoice psybeam healpulse psychic', 'synchronize', ['gardevoir', 'gallade'], '사람의 마음을 느끼는 포켓몬. 멀리서 염력으로 돕다가 승급 2에서 지키는 쪽과 베는 쪽으로 갈립니다.'),
  m('ribombee', 'chainmedic', 'pollenpuff drainingkiss quiverdance bugbuzz', 'sweetveil', '꽃가루 경단을 이 동료에서 저 동료로 날라다 주는 벌. 회복이 꽃에서 꽃으로 건너갑니다.'),
  // ── 서포터 ──
  m('butterfree', 'slower', 'gust bugbuzz sleeppowder hurricane', 'compoundeyes', '날개에서 가루를 뿌려 닿은 적의 발을 묶습니다.'),
  m('glalie', 'slower', 'powdersnow freezedry snowscape icebeam', 'icebody', '공기 속 물기를 순식간에 얼려 먹이를 꼼짝 못 하게 한 뒤 다가갑니다.', { from: 'snorunt' }),
  m('glaceon', 'slower', 'icywind icebeam babydolleyes blizzard', 'snowcloak', '체온을 낮춰 둘레의 공기를 얼립니다. 다이아몬드 더스트 속에서는 발이 떨어지지 않습니다.', { from: 'eevee' }),
  base('snorunt', 'snorunt', 'slower', 'powdersnow icywind snowscape blizzard', 'innerfocus', ['glalie', 'froslass'], '눈 많은 곳에 모여 사는 작은 눈 포켓몬. 찬바람으로 발을 묶다가 승급 2에서 얼음귀신이나 눈여아가 됩니다.'),
  m('mismagius', 'hexer', 'hex shadowball spite dazzlinggleam', 'levitate', '주문 같은 울음소리가 듣는 이를 괴롭히고 힘을 뺍니다.'),
  m('milotic', 'hexer', 'waterpulse icebeam attract surf', 'marvelscale', '보는 것만으로 다투던 마음이 가라앉는다는 아름다움. 적의 싸울 뜻을 꺾습니다.'),
  m('wigglytuff', 'bard', 'disarmingvoice hypervoice sing dazzlinggleam', 'friendguard', '노래하는 포켓몬. 싸우지 않고 둘레의 동료를 노래로 달래고 북돋웁니다.'),
  m('altaria', 'bard', 'sing dragonpulse mist hypervoice', 'naturalcure', '솜구름 날개로 감싸 안고 맑은 소프라노로 흥얼거립니다. 듣는 이는 꿈꾸듯 편안해집니다.'),
  m('bellossom', 'bard', 'quiverdance magicalleaf sunnyday petalblizzard', 'healer', '모여서 춤을 추면 해가 난다는 꽃. 춤으로 둘레를 북돋웁니다.', { from: 'oddish' }),
  m('politoed', 'bard', 'raindance bubblebeam hypnosis hypervoice', 'drizzle', '왕의 울음소리에 발챙이들이 모여듭니다. 싸움은 맡기고 목청으로 무리를 이끕니다.', { from: 'poliwag' }),
  m('gardevoir', 'abjurer', 'psybeam psychic calmmind moonblast', 'telepathy', '트레이너를 지키려고 목숨도 내놓는 포켓몬. 위급할 때 염력을 모두 지키는 데 씁니다.', { from: 'ralts' }),
  m('togekiss', 'abjurer', 'fairywind airslash lightscreen aurasphere', 'serenegrace', '다툼이 없는 곳에만 나타나 은혜를 나눈다는 축복 포켓몬. 싸움이 커지면 감싸는 쪽으로 돌아섭니다.'),
  m('ninetales', 'ritualist', 'ember hex confuseray fireblast', 'drought', '꼬리를 건드리면 천 년의 저주를 내린다는 여우. 저주(화상)를 빠르게 쌓습니다.'),
  m('vileplume', 'ritualist', 'acid sludgebomb stunspore petaldance', 'effectspore', '세상에서 가장 큰 꽃잎을 흔들어 독 꽃가루를 흩뿌립니다. 닿을 때마다 독이 쌓입니다.', { from: 'oddish' }),
  base('oddish', 'gloom', 'ritualist', 'acid megadrain sleeppowder sludgebomb', 'chlorophyll', ['vileplume', 'bellossom'], '밤에 걸어 다니며 씨를 뿌리는 풀. 가루와 냄새로 괴롭히다가 승급 2에서 독꽃이나 춤추는 꽃이 됩니다.'),
  // ── 스페셜리스트 ──
  m('hariyama', 'pusher', 'armthrust forcepalm whirlwind closecombat', 'thickfat', '손바닥 밀치기 한 번에 트럭도 날리는 씨름꾼.'),
  m('poliwrath', 'pusher', 'brickbreak circlethrow hypnosis liquidation', 'waterabsorb', '쉬지 않고 태평양을 헤엄쳐 건너는 근육. 붙잡은 상대를 그대로 내던집니다.', { from: 'poliwag' }),
  base('poliwag', 'poliwhirl', 'pusher', 'watergun bubblebeam hypnosis bodyslam', 'swiftswim', ['poliwrath', 'politoed'], '물가에서 미끈거리는 몸으로 버티며 물줄기로 밀어냅니다. 승급 2에서 싸움꾼이나 왕이 됩니다.'),
  m('shiftry', 'pusher', 'razorleaf aircutter whirlwind hurricane', 'earlybird', '부채 한 번에 집도 날아가는 초속 30m의 바람. 높은 나무 위에서 적을 길 밖으로 날려 보냅니다.'),
  m('tangrowth', 'hookmaster', 'vinewhip bind sleeppowder powerwhip', 'regenerator', '늘어나는 덩굴 팔로 먼 적을 감아 끌어옵니다.'),
  m('dhelmise', 'hookmaster', 'gyroball wrap metalsound phantomforce', 'steelworker', '닻과 사슬을 휘둘러 고래왕도 한 번에 낚아챕니다.'),
  m('weavile', 'executor', 'iceshard nightslash swordsdance tripleaxel', 'pressure', '어둠을 틈타 급소를 긋고 사라지는 사냥꾼. 금세 다시 나타납니다.'),
  m('golisopod', 'executor', 'furycutter firstimpression swordsdance liquidation', 'emergencyexit', '나오자마자 한 번에 끝내고, 불리하면 곧장 물러나는 것이 싸움의 전부.'),
  m('sceptile', 'executor', 'leafage xscissor agility leafblade', 'unburden', '나무 사이를 날아다니다 머리 위에서 덮쳐 팔의 잎날로 한 번에 벱니다.'),
  m('zoroark', 'ambusher', 'snarl foulplay nastyplot nightdaze', 'illusion', '환영 속에 숨어 무리를 지키는 여우. 보이지 않는 곳에서 둘레를 한꺼번에 덮칩니다.'),
  m('kecleon', 'ambusher', 'lick shadowsneak screech shadowclaw', 'protean', '배의 무늬만 빼고 둘레의 색에 녹아듭니다. 지나가던 적은 맞고 나서야 압니다.'),
  m('mimikyu', 'ambusher', 'astonish shadowclaw swordsdance playrough', 'disguise', '누더기 속에 숨어 사는 외톨이. 속을 본 자는 없고, 다가오면 그림자 손이 뻗어 나옵니다.'),
  m('forretress', 'trapper', 'pinmissile gyroball spikes zapcannon', 'overcoat', '강철 껍데기 속에 숨어 압정을 뿌려 두는 덫 그 자체.'),
  m('galvantula', 'trapper', 'electroweb bugbuzz stickyweb thunder', 'compoundeyes', '전기가 흐르는 거미줄을 쳐 놓고 걸리기를 기다립니다.'),
];
export const MONS: Record<string, Mon> = Object.fromEntries(MON_LIST.map(x => [x.id, x]));
export const subOf = (mon: Mon): Sub => SUBS[mon.sub]!;
/** Every species the roster shows (all stages). */
export const rosterSpecies = (): string[] => [...new Set(MON_LIST.flatMap(x => x.stages))];
/** The rows one can take along at 승급 0: every line once (a line that parts = its first row). */
export const RECRUITS: Mon[] = MON_LIST.filter(x => !x.from);
/** The 120 last forms. */
export const FINALS: Mon[] = MON_LIST.filter(x => !x.branch);
/** The row a member is at a 승급 step: a first row of a parting line becomes one of its branches at step 2 (`r` 0-1 draws it, `pick` chooses it). */
export function rowAt(mon: string, e: number, r = 0, pick?: string): string {
  const row = MONS[mon]; if (!row?.branch || e < 2) return mon; return pick && row.branch.includes(pick) ? pick : row.branch[Math.min(row.branch.length - 1, Math.floor(r * row.branch.length))]!;
}
