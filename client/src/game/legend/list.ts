// Which 전설급 Pokemon (and rare individuals) are met in a boss fight before they can be caught (the fights themselves: ./index.ts, loaded with their screen).
import { Dex } from '../dex';
export const LEGEND_BOSSES: readonly string[] = [
  // 1~3세대
  ...'mewtwo mew articuno zapdos moltres articunogalar zapdosgalar moltresgalar raikou entei suicune lugia hooh celebi regirock regice registeel latias latios kyogre groudon rayquaza jirachi deoxys'.split(' '),
  // 4~5세대
  ...'uxie mesprit azelf dialga palkia giratina heatran regigigas cresselia phione manaphy darkrai shaymin arceus victini cobalion terrakion virizion tornadus thundurus landorus reshiram zekrom kyurem keldeo meloetta genesect'.split(' '),
  // 6~7세대
  ...'xerneas yveltal zygarde diancie hoopa volcanion typenull silvally tapukoko tapulele tapubulu tapufini cosmog cosmoem solgaleo lunala necrozma magearna marshadow zeraora meltan melmetal'.split(' '),
  // 울트라비스트
  ...'nihilego buzzwole pheromosa xurkitree celesteela kartana guzzlord poipole naganadel stakataka blacephalon'.split(' '),
  // 8~9세대
  ...'zacian zamazenta eternatus kubfu urshifu zarude regieleki regidrago glastrier spectrier calyrex enamorus wochien chienpao tinglu chiyu koraidon miraidon okidogi munkidori fezandipiti ogerpon terapagos pecharunt'.split(' '),
  // 희귀 개체 (다투곰 of the blood moon; this game's own 루카리오 of 포모나, met in 고대 유적)
  'ursalunabloodmoon', 'lucariopomona',
  // 패러독스
  ...'greattusk screamtail brutebonnet slitherwing sandyshocks fluttermane roaringmoon walkingwake gougingfire ragingbolt irontreads ironbundle ironhands ironthorns ironjugulis ironmoth ironvaliant ironleaves ironboulder ironcrown'.split(' '),
];
const HAS = new Set(LEGEND_BOSSES);
export const hasBoss = (sp: string) => HAS.has(sp);
/** Where a boss is listed when one is chosen for practice. */
export const GROUPS = ['1~3세대', '4~5세대', '6~7세대', '울트라비스트', '8~9세대', '패러독스'] as const;
const PARADOX = new Set('greattusk screamtail brutebonnet sandyshocks slitherwing fluttermane roaringmoon walkingwake gougingfire ragingbolt irontreads ironbundle ironhands ironthorns ironjugulis ironmoth ironvaliant ironleaves ironboulder ironcrown'.split(' '));
const BEAST = new Set('nihilego buzzwole pheromosa xurkitree celesteela kartana guzzlord poipole naganadel stakataka blacephalon'.split(' '));
export const bossGroup = (sp: string): (typeof GROUPS)[number] => { if (PARADOX.has(sp)) return '패러독스'; if (BEAST.has(sp)) return '울트라비스트'; const n = Dex.species.get(sp).num; return n <= 386 ? '1~3세대' : n <= 649 ? '4~5세대' : n <= 809 ? '6~7세대' : '8~9세대'; };
/** meta.legend: per boss how often it was beaten and the quickest win (tenths of a second). `t` = the quickest win from before the fights were made longer (2026-12): no longer read, dropped by
 *  compactSave; `t2` = the quickest since (a new name, because a 'min' merge would bring an old time back from another device). */
export interface LegendRec { n?: number; t?: number; t2?: number }
