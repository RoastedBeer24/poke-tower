// docs/td-positions.md from the roster: `cd client && npx vite-node ../tools/frontdoc.ts`. Run it again after changing client/src/game/games/front/roster.ts or subs.ts.
import { writeFileSync } from 'node:fs';
import { koAbility, koMove, koSpecies } from '../client/src/game/dex';
import { FINALS, MON_LIST, POS, POS_KO, SUB_LIST, TALENTS } from '../client/src/game/games/front';

const out: string[] = ['# 타워 디펜스 · 오토배틀: 포켓몬별 포지션', '',
  '이 표는 `client/src/game/games/front/roster.ts`에서 만들어집니다(`cd client && npx vite-node ../tools/frontdoc.ts`). 직접 고치지 마세요.', '',
  `첫 버전의 포켓몬은 ${FINALS.length}마리(최종 진화 기준)이고, 진화가 갈리는 계열 ${MON_LIST.filter(m => m.branch).length}개는 갈리기 전의 첫 줄을 따로 둡니다. 세부 포지션은 1차 ${SUB_LIST.filter(s => s.set === 1).length}개를 모두 씁니다.`,
  '포지션은 숫자를 맞추려고 나눈 것이 아니라, 포켓몬마다 몸 · 싸우는 방식 · 대표 기술 · 도감 설명을 보고 하나씩 정했습니다. 까닭은 표의 마지막 칸에 한 줄로 적었습니다.', '',
  '- 승급 0 → 1 → 2의 모습: 3단 진화는 승급마다, 2단 진화는 승급 2에서 진화하고, 진화가 없는 포켓몬은 모습 그대로 강해집니다.',
  '- 기술 1은 평타, 기술 2는 저절로, 기술 3(승급 1부터)은 자동 · 수동을 고르고, 기술 4(승급 2부터)는 직접 씁니다.',
  '- ★은 데려가는 값(몬스터볼)의 단계입니다.', ''];
out.push('| 포지션 | 마릿수 | 세부 포지션 |', '|---|---|---|');
for (const p of POS) out.push(`| ${POS_KO[p]} | ${FINALS.filter(m => SUB_LIST.find(s => s.id === m.sub)!.pos === p).length} | ${SUB_LIST.filter(s => s.pos === p && s.set === 1).map(s => `${s.ko} ${FINALS.filter(m => m.sub === s.id).length}`).join(' · ')} |`);
out.push('');
const form = (m: (typeof MON_LIST)[number]) => [...new Set(m.stages)].map(koSpecies).join(' → ');
for (const p of POS) {
  out.push(`## ${POS_KO[p]}`, '');
  for (const s of SUB_LIST.filter(q => q.pos === p && q.set === 1)) {
    out.push(`### ${s.ko}`, '', `${s.desc} (${s.where === 'ground' ? '지상 칸' : s.where === 'high' ? '언덕 칸' : '지상 · 언덕 칸'}, 저지 ${s.block.join(' / ')}, 배치 코스트 ${s.cost}~${s.cost + 2})`, '', '| 포켓몬 | 기술 1 · 2 · 3 · 4 | 특성 | 까닭 |', '|---|---|---|---|');
    for (const m of MON_LIST.filter(q => q.sub === s.id)) out.push(`| ${form(m)}${m.branch ? ' (갈림)' : ''}${m.from ? ` (← ${koSpecies(m.from)})` : ''} ${'★'.repeat(m.rare)} | ${m.moves.map(koMove).join(' · ')} | ${koAbility(m.ability)}: ${TALENTS[m.ability]?.text ?? ''} | ${m.why}${m.branch ? ` → ${m.branch.map(koSpecies).join(' · ')}` : ''} |`);
    out.push('');
  }
}
out.push('## 2차로 미룬 세부 포지션', '', SUB_LIST.filter(s => s.set === 2).map(s => `${POS_KO[s.pos]} ${s.ko}`).join(' · '), '');
writeFileSync(new URL('../docs/td-positions.md', import.meta.url), out.join('\n'));
console.log('rows', MON_LIST.length);
