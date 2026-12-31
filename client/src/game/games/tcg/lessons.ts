// 포켓몬 카드 배틀 · 배우기: seven small positions, each won with the one thing it teaches. Pure.
import { atksOf, type Act, type Body, type Game, type SideState } from './engine';
import { cardName, moveName, poke } from './cards';
import { eul } from '../../battle/josa';

export interface Lesson { id: string; name: string; what: string; make: () => Game; /** what to do now */ hint: (g: Game) => string; /** the other side's step */ foe: (g: Game) => Act }
let u = 0; const body = (c: string, pp = 0, d = 0, more: Partial<Body> = {}): Body => ({ u: ++u, c, d, pp, ...more });
const side = (f: Body[], hand: string[], pts: number, pp = 0): SideState => ({ deck: Array(8).fill('t:potion') as string[], hand, trash: [], f: [...f, ...Array<null>(6 - f.length).fill(null)], pts, pp, more: 0, ready: 1 });
const at = (me: SideState, foe: SideState): Game => ({ v: 2, rng: 77, turn: 3, who: 0, ph: 'play', sd: [me, foe], pro: [], pass: 0, win: null, ev: [], n: 0, m: 100 });
const foeIdle = (g: Game): Act => (g.ph === 'pro' ? { k: 'pro', to: 1 } : { k: 'end' });
export const LESSONS: Lesson[] = [
  { id: 'pp', name: 'PP 쓰기', what: '턴마다 받는 PP를 붙이고, 모은 PP로 기술을 써요.', make: () => at(side([body('gyarados', 0), body('lapras')], [], 4, 2), side([body('torkoal', 0, 60), body('ninetales')], [], 0)), foe: foeIdle,
    hint: g => { const b = g.sd[0].f[0]!, m = moveName('waterfall'); if (g.who !== 0) return '상대 턴이에요.'; if (g.sd[0].pp > 0 && b.pp < 3) return `PP 단추를 누르고 ${eul(cardName(b.c))} 누르세요. 턴마다 PP를 2개 받아요.`; if (b.pp >= 3) return `PP가 ${b.pp}개 모였어요. PP 3개를 쓰는 「${m}」 기술을 쓰세요.`; return '아직 PP가 모자라요. 턴을 넘기면 다음 턴에 PP를 또 받아요. PP는 사라지지 않아요.'; } },
  { id: 'type', name: '기술의 상성', what: '상성은 포켓몬이 아니라 기술의 타입으로 정해져요.', make: () => at(side([body('magnezone', 2), body('jolteon')], [], 4, 2), side([body('gyarados'), body('lapras')], [], 0)), foe: foeIdle,
    hint: g => { const b = g.sd[0].f[0]!; if (g.who !== 0) return '상대 턴이에요.'; if (b.pp < 3) return `PP를 ${cardName(b.c)}에게 붙이세요.`; return `두 기술 모두 PP 3개예요. 물·비행 타입인 갸라도스에게 전기 기술은 2배, 강철 기술은 0.7배예요. 「${moveName('thunderbolt')}」 기술을 쓰세요.`; } },
  { id: 'switch', name: '교체와 기술머신', what: '기술머신으로 약점을 찌를 기술을 더하고, 맞는 포켓몬으로 교체해요.', make: () => at(side([body('charizard', 1), body('lapras', 3)], ['tm:thunderbolt'], 4, 2), side([body('gyarados', 0, 40), body('milotic')], [], 0)), foe: foeIdle,
    hint: g => { const q = g.sd[0], l = q.f.findIndex(b => b?.c === 'lapras'), b = q.f[l]; if (g.who !== 0) return '상대 턴이에요.'; if (b && !b.tm) return q.hand.includes('tm:thunderbolt') ? `손에 든 기술머신을 라프라스에게 쓰세요. 배울 수 있는 포켓몬에게만 붙어요.` : ''; if (l > 0) return '교체를 누르고 라프라스를 고르세요. 물러나는 포켓몬의 PP가 1개 들어요. 교체는 한 턴에 한 번이에요.'; return `이제 「${moveName('thunderbolt')}」로 약점을 찌르세요.`; } },
  { id: 'react', name: '대응 기술', what: '내 턴에 미리 준비해 두면 상대 턴에 알아서 나가요.', make: () => at(side([body('wobbuffet', 0), body('milotic')], [], 4, 2), side([body('machamp', 6, 90), body('annihilape')], [], 0)), foe: g => (g.ph === 'pro' ? { k: 'pro', to: 1 } : { k: 'atk', i: atksOf(g.sd[1].f[0]!).findIndex(a => a.m === 'crosschop') }),
    hint: g => { const b = g.sd[0].f[0]!; if (g.who !== 0) return '상대가 공격해요!'; if (b.re !== undefined && b.re >= 0) return '준비했어요. 상대는 「무언가 준비함」만 보고 무엇인지는 몰라요. 턴을 넘기세요.'; if (b.pp < 2) return `PP 2개를 ${cardName(b.c)}에게 붙이세요.`; return `물리 기술을 받은 만큼 돌려주는 「${moveName('counter')}」 기술을 준비하세요.`; } },
  { id: 'quick', name: '선공', what: '「선공」이 붙은 기술은 상대가 준비한 대응 기술보다 먼저 나가요.', make: () => at(side([body('scizor', 1), body('lapras')], [], 4, 1), side([body('gliscor', 0, 100, { re: 1, res: 2 }), body('garchomp')], [], 0)), foe: foeIdle,
    hint: g => { if (g.who !== 0) return '상대 턴이에요.'; return g.sd[1].f[0]?.re !== undefined ? `상대가 무언가 준비했어요. 보통 기술은 막힐지도 몰라요. 「선공」이 붙은 「${moveName('bulletpunch')}」는 막히지 않아요.` : `「${moveName('bulletpunch')}」로 마무리하세요.`; } },
  { id: 'sky', name: '날씨와 필드', what: '날씨와 필드는 양쪽 모두의 기술 세기를 바꾸고, 4턴 뒤에 사라져요.', make: () => ({ ...at(side([body('charizard', 1), body('lapras')], ['t:sunnyday'], 4, 2), side([body('blissey', 0, poke('blissey').hp - 110), body('milotic')], [], 0)), wx: { k: 'rain', till: 6 } }), foe: foeIdle,
    hint: g => { const b = g.sd[0].f[0]!, m = moveName('heatwave'); if (g.who !== 0) return '상대 턴이에요.'; if (g.wx?.k === 'rain' && g.sd[0].hand.includes('t:sunnyday')) return '비가 내려서 불꽃 기술이 20 약해졌어요. 손에 든 「쾌청」을 쓰면 비가 그치고 불꽃 기술이 20 강해져요.'; if (b.pp < 3) return `PP를 ${cardName(b.c)}에게 붙이세요.`; return `쾌청 아래에서 「${m}」 기술을 쓰세요. 기술 단추를 길게 누르거나 마우스를 올리면 왜 그 피해인지 볼 수 있어요.`; } },
  { id: 'trial', name: '시련과 Z기술', what: '펼쳐 둔 시련의 목표를 채우면 Z크리스탈을 얻고, 한 번 Z기술을 쓸 수 있어요.', make: () => at({ ...side([body('primarina', 3, 60), body('lapras')], ['t:potion'], 4, 1), tr: { c: 't:lana', n: 60 } }, side([body('blissey', 0, poke('blissey').hp - 130), body('arcanine')], [], 0)), foe: foeIdle,
    hint: g => { const q = g.sd[0]; if (g.who !== 0) return '상대 턴이에요.'; if (q.zc?.length) return `시련을 넘어 물Z를 얻었어요. 「Z기술」 단추를 누른 다음 「${moveName('sparklingaria')}」 자리를 누르세요. 「${moveName('oceanicoperetta')}」가 나가요.`; if (q.hand.includes('t:potion')) return `「${cardName('t:lana')}」을 펼쳐 두었어요. HP를 모두 100 회복하면 넘는데, 지금까지 60이에요. 손에 든 상처약을 ${cardName('primarina')}에게 쓰세요.`; return 'HP를 더 회복해야 시련을 넘을 수 있어요.'; } },
];
/** it can't be won any more: begin it anew */
export const lost = (g: Game) => g.ph === 'end' && g.win !== 0;
