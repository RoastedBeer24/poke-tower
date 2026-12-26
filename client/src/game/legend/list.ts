// Which 전설급 Pokemon are met in a boss fight before they can be caught (the fights themselves: ./index.ts, loaded with their screen).
export const LEGEND_BOSSES = ['groudon', 'kyogre', 'mewtwo'] as const;
export const hasBoss = (sp: string) => (LEGEND_BOSSES as readonly string[]).includes(sp);
/** meta.legend: per boss how often it was beaten and the quickest win (tenths of a second). */
export interface LegendRec { n?: number; t?: number }
