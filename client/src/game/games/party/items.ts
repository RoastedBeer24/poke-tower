// The 20 things one can hold on a board of 포켓몬 파티 (the games' own items; what they do here is written here). At most HOLD at once, one used before rolling; the four that guard go off by themselves.
export type ItemId = 'xspeed' | 'quickclaw' | 'escaperope' | 'ejectpack' | 'amuletcoin' | 'nugget' | 'luckyegg' | 'lifeorb' | 'ironball' | 'redcard' | 'laggingtail' | 'razorclaw' | 'toxicorb' | 'stickybarb' | 'metronome' | 'widelens' | 'protectivepads' | 'rockyhelmet' | 'airballoon' | 'whiteherb';
export type ItemSort = 'move' | 'coin' | 'foe' | 'trap' | 'guard';
export interface ItemDef { id: ItemId; name: string; sort: ItemSort; text: string; /** asks for a player (not oneself) */ at?: boolean; /** asks for a number 1-10 */ num?: boolean; /** goes off by itself */ auto?: boolean; /** how often it is offered */ w: number; /** coins in the 도구 가게 */ cost: number }
export const HOLD = 3;
const COST: Record<ItemId, number> = { xspeed: 6, quickclaw: 10, escaperope: 5, ejectpack: 9, amuletcoin: 6, nugget: 9, luckyegg: 4, lifeorb: 5, ironball: 6, redcard: 8, laggingtail: 4, razorclaw: 9, toxicorb: 7, stickybarb: 5, metronome: 5, widelens: 3, protectivepads: 5, rockyhelmet: 6, airballoon: 3, whiteherb: 4 };
const D = (id: ItemId, name: string, sort: ItemSort, w: number, text: string, o: Partial<ItemDef> = {}): ItemDef => ({ id, name, sort, w, text, cost: COST[id], ...o });
export const ITEMS: ItemDef[] = [
  D('xspeed', '스피드업', 'move', 10, '이번에 주사위를 하나 더 굴려요.'),
  D('quickclaw', '선제공격손톱', 'move', 6, '주사위 대신 1부터 10 사이의 수를 직접 골라요.', { num: true }),
  D('escaperope', '동굴탈출로프', 'move', 4, '출발점으로 돌아간 뒤 주사위를 굴려요.'),
  D('ejectpack', '탈출팩', 'move', 5, '한 명을 골라 자리를 맞바꾼 뒤 주사위를 굴려요.', { at: true }),
  D('amuletcoin', '부적금화', 'coin', 7, '이번 라운드 미니게임에서 받는 코인이 1.5배가 돼요.'),
  D('nugget', '금구슬', 'coin', 6, '바로 코인 10개를 받아요.'),
  D('luckyegg', '행복의알', 'coin', 7, '이번에 멈춘 칸에서 받는 코인이 2배가 돼요.'),
  D('lifeorb', '생명의구슬', 'coin', 5, '코인 5개를 내요. 이번 미니게임에서 1등을 하면 25개를 받아요.'),
  D('ironball', '검은철구', 'foe', 7, '한 명을 골라요. 그 사람은 다음 주사위에서 나온 수의 절반만 움직여요.', { at: true }),
  D('redcard', '레드카드', 'foe', 7, '한 명을 골라 7칸 뒤로 보내요.', { at: true }),
  D('laggingtail', '느림보꼬리', 'foe', 5, '한 명을 골라요. 그 사람은 다음 라운드에 맨 마지막 순서가 돼요.', { at: true }),
  D('razorclaw', '예리한손톱', 'foe', 5, '한 명을 골라 코인 10개를 빼앗아요.', { at: true }),
  D('toxicorb', '맹독구슬', 'foe', 5, '한 명을 골라요. 그 사람은 3번의 차례 동안 한 칸 움직일 때마다 코인을 1개씩 잃어요.', { at: true }),
  D('stickybarb', '끈적끈적바늘', 'trap', 7, '지금 있는 칸에 함정을 놓아요. 지나가던 다른 사람은 그 칸에 멈춰요.'),
  D('metronome', '메트로놈', 'trap', 6, '지금 있는 칸에 함정을 놓아요. 지나가던 다른 사람의 도구 하나가 다른 것으로 바뀌고, 도구가 없으면 코인 5개를 떨어뜨려요.'),
  D('widelens', '광각렌즈', 'trap', 4, '내가 놓은 함정이 모두 앞뒤 칸까지 넓어져요. 함정이 없으면 다음에 놓는 함정이 넓어져요.'),
  D('protectivepads', '방호패드', 'guard', 6, '다른 사람의 방해를 한 번 막아요. 저절로 써져요.', { auto: true }),
  D('rockyhelmet', '울퉁불퉁멧', 'guard', 5, '나를 방해한 사람도 같은 일을 당해요. 저절로 써져요.', { auto: true }),
  D('airballoon', '풍선', 'guard', 6, '함정을 만나면 한 번 넘어가요. 저절로 써져요.', { auto: true }),
  D('whiteherb', '하양허브', 'guard', 5, '나쁜 효과를 모두 없애고 이번 주사위에 2를 더해요.'),
];
export const itemOf = (id: string) => ITEMS.find(i => i.id === id)!;
export const isItem = (id: unknown): id is ItemId => typeof id === 'string' && ITEMS.some(i => i.id === id);
