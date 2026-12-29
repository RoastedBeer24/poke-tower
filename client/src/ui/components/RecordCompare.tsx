// 친구 기록 비교 (game/compare.ts): my collecting records beside a friend's. No ranking: two columns and who has more
// of each, plus the fish both caught with each one's biggest.
import { Fragment } from 'react';
import { koSpecies } from '../../game/dex';
import { FISH, fishTitle } from '../../game/games/fishing';
import { WILD_PLACE_NAME, type WildPlace } from '../../game/townLife';
import type { Records } from '../../game/compare';
import { heightCm, sizeKo, kgText } from '../../game/catch';

export function RecordCompare({ mine, theirs, name }: { mine: Records; theirs: Records; name: string }) {
  const row = (label: string, a: number | string, b: number | string, more?: 'a' | 'b' | null) => (
    <tr key={label}>
      <td className="muted">{label}</td>
      <td style={{ textAlign: 'right', fontWeight: more === 'a' ? 700 : 400, color: more === 'a' ? 'var(--gold)' : undefined }}>{a}</td>
      <td style={{ textAlign: 'right', fontWeight: more === 'b' ? 700 : 400, color: more === 'b' ? 'var(--gold)' : undefined }}>{b}</td>
    </tr>
  );
  const num = (label: string, a: number, b: number, suffix = '') => row(label, `${a.toLocaleString()}${suffix}`, `${b.toLocaleString()}${suffix}`, a > b ? 'a' : b > a ? 'b' : null);
  const frac = (label: string, a: [number, number, number] | undefined, b: [number, number, number] | undefined) => {
    const t = a?.[2] ?? b?.[2] ?? 0;
    return row(label, a ? `${a[0]}/${t} · 🎯${a[1]}` : '-', b ? `${b[0]}/${t} · 🎯${b[1]}` : '-', (a?.[0] ?? 0) > (b?.[0] ?? 0) ? 'a' : (b?.[0] ?? 0) > (a?.[0] ?? 0) ? 'b' : null);
  };
  const both = FISH.filter(f => mine.fish.best[f.id] && theirs.fish.best[f.id]);
  const places = Object.keys({ ...mine.places, ...theirs.places }) as WildPlace[];
  const sizeBoth = Object.keys(mine.size ?? {}).filter(sp => theirs.size?.[sp]).sort((a, b) => a.localeCompare(b));
  const ht = (sp: string, sc: number) => `${sizeKo(sc)} ${(heightCm(sp, sc) / 100).toFixed(2)}m`;
  const sizeRow = (sp: string, i: 0 | 1) => { const a = mine.size![sp]![i], b = theirs.size![sp]![i]; return row(`${koSpecies(sp)} ${i ? '최소' : '최대'}`, ht(sp, a), ht(sp, b), a === b ? null : (i ? a < b : a > b) ? 'a' : 'b'); };
  // 무게 (newer pages send it): heaviest / lightest, only when both sides have it
  const wtRows = (sp: string) => {
    const a = mine.size![sp]!, b = theirs.size![sp]!;
    if (a.length < 4 || b.length < 4) return [];
    return [2, 3].map(i => row(`${koSpecies(sp)} ${i === 3 ? '가장 가벼움' : '가장 무거움'}`, kgText(a[i]), kgText(b[i]), a[i] === b[i] ? null : (i === 3 ? a[i] < b[i] : a[i] > b[i]) ? 'a' : 'b'));
  };
  return (
    <div className="col" style={{ gap: 8 }}>
      <table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse' }}>
        <thead><tr><th style={{ textAlign: 'left' }}></th><th style={{ textAlign: 'right' }}>나</th><th style={{ textAlign: 'right' }}>{name}</th></tr></thead>
        <tbody>
          {num('낚은 포켓몬 종류', mine.fish.kinds, theirs.fish.kinds, `/${mine.fish.all}`)}
          {num('낚은 주인(보스)', mine.fish.bosses, theirs.fish.bosses)}
          {num('목격한 포켓몬', mine.sight.seen, theirs.sight.seen)}
          {num('포획한 포켓몬', mine.sight.caught, theirs.sight.caught)}
          {num('목격한 이로치', mine.sight.shiny, theirs.sight.shiny)}
          {num('잡은 배회 전설', mine.roam, theirs.roam, '/6')}
          {num('출하 도감', mine.ship, theirs.ship)}
          {num('크기 기록', Object.keys(mine.size ?? {}).length, Object.keys(theirs.size ?? {}).length, '종')}
          {num('발굴한 벽', mine.dig, theirs.dig)}
          {num('대장일', mine.forge, theirs.forge)}
          {num('구운 포핀', mine.poffin, theirs.poffin)}
          {(mine.party || theirs.party) && ['포켓몬 파티를 한 횟수', '포켓몬 파티 1등', '파티에서 모은 리본', '1등 해 본 파티 미니게임', '1등 해 본 말판'].map((t, i) => <Fragment key={t}>{num(t, mine.party?.[i] ?? 0, theirs.party?.[i] ?? 0)}</Fragment>)}
          {places.map(p => frac(`${WILD_PLACE_NAME[p]} 도감`, mine.places[p], theirs.places[p]))}
        </tbody>
      </table>
      {both.length > 0 && (
        <details>
          <summary style={{ cursor: 'pointer', fontSize: 12 }}>둘 다 낚은 포켓몬의 최대 크기 ({both.length}종)</summary>
          <table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse', marginTop: 4 }}>
            <tbody>{both.map(f => num(fishTitle(f, koSpecies), mine.fish.best[f.id]!, theirs.fish.best[f.id]!, 'cm'))}</tbody>
          </table>
        </details>
      )}
      {sizeBoth.length > 0 && (
        <details>
          <summary style={{ cursor: 'pointer', fontSize: 12 }}>둘 다 잡은 포켓몬의 크기 · 무게 기록 ({sizeBoth.length}종)</summary>
          <table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse', marginTop: 4 }}>
            <tbody>{sizeBoth.flatMap(sp => [sizeRow(sp, 0), sizeRow(sp, 1), ...wtRows(sp)])}</tbody>
          </table>
        </details>
      )}
    </div>
  );
}
