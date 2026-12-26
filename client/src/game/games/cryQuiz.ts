// 울음소리 퀴즈's rules (ui/components/Quiz.tsx).
import { ORIGINAL_SPECIES as ALL_SPECIES, species } from '../dex';

const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)]!;
/** 울음소리 퀴즈: how hard it is after `streak` right answers in a row. */
export const cryLevel = (streak: number) => (streak >= 10 ? { n: 6, near: true, name: '어려움' } : streak >= 5 ? { n: 4, near: true, name: '보통' } : { n: 4, near: false, name: '쉬움' });
const famOf = (id: string) => { let s = species(id); for (let i = 0; i < 3 && s.prevo; i++) s = species(s.prevo); return s.id; };
/** The wrong answers: anyone, or (near) ones easily mistaken for it: a shared type and about the same size. */
export function cryChoices(mon: string, streak: number, all: readonly string[] = ALL_SPECIES): string[] {
  const { n, near } = cryLevel(streak), s = species(mon), fam = famOf(mon);
  const others = all.filter(x => x !== mon && famOf(x) !== fam);
  const like = near ? others.filter(x => { const o = species(x); return o.types.some(t => s.types.includes(t)) && o.weightkg <= s.weightkg * 2.5 && o.weightkg >= s.weightkg / 2.5; }) : others;
  const from = like.length >= n - 1 ? like : others, out = new Set<string>();
  while (out.size < n - 1) out.add(pick(from));
  return [mon, ...out].sort(() => Math.random() - 0.5);
}
