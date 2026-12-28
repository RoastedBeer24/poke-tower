import { memo, useMemo } from 'react';
import { richLines, richTokens, type RichGame, type RichTok } from '../richText';
import './rich.css';

/** type colours that read on the light panels (a dark panel lightens them: rich.css .rt-dark) */
const TYPE_INK: Record<string, string> = { Normal: '#6d6d4e', Fire: '#c4501a', Water: '#2a62c8', Grass: '#2f7d32', Electric: '#9a7400', Ice: '#1d7f86', Fighting: '#a8281f', Poison: '#8a3aa0', Ground: '#8a6a1c', Flying: '#5a48c0', Psychic: '#c8336a', Bug: '#667a10', Rock: '#7d6a22', Ghost: '#5a488f', Dragon: '#4a2fd0', Dark: '#5a463a', Steel: '#5d5d7a', Fairy: '#c04a86' };

function Line({ t, g, toks }: { t: string; g: RichGame; toks?: RichTok[] }) {
  return <>{(toks ?? richTokens(t, g)).map((x, i) => {
    if (!x.k) return x.t;
    const cls = 'rt-' + x.k + (x.bad && x.k !== 'bad' ? ' rt-inbad' : '') + (x.dim && x.k !== 'dim' ? ' rt-indim' : '');
    if (x.k === 'k') return <span key={i} className={cls} data-tip={x.tip}>{x.t}</span>;
    if (x.k === 'ty') return <span key={i} className={cls} style={{ color: TYPE_INK[x.type!] }}>{x.t}</span>;
    return <span key={i} className={cls}>{x.t}</span>;
  })}</>;
}

/** An effect text with its numbers, types, game words and prices marked (rules: ui/richText.ts). lines = one sentence a line. */
export const Rich = memo(function Rich({ t, g, lines, className }: { t: string | undefined | null; g: RichGame; lines?: boolean; className?: string }) {
  if (!t) return null;
  const rows = lines ? richLines(t) : [t];
  if (rows.length < 2) return <span className={'rt' + (className ? ' ' + className : '')}><Line t={rows[0]!} g={g} /></span>;
  return <span className={'rt rt-rows' + (className ? ' ' + className : '')}>{rows.map((r, i) => <span key={i} className="rt-row"><Line t={r} g={g} /></span>)}</span>;
});

/** Many lines of one window: a game word is explained the first time only. */
export function RichList({ lines, g }: { lines: string[]; g: RichGame }) {
  const all = useMemo(() => { const known = new Set<string>(); return lines.map(l => richTokens(l, g, known)); }, [lines, g]);
  return <>{lines.map((l, i) => <li key={i}><span className="rt"><Line t={l} g={g} toks={all[i]} /></span></li>)}</>;
}

/** A small icon of ours (public/gameicons/<id>.png, drawn by tools/gameicons.mjs). */
export function GIcon({ id, size = 16, title }: { id: string; size?: number; title?: string }) {
  return <img className="gicon" src={`${import.meta.env.BASE_URL}gameicons/${id}.png`} width={size} height={size} alt="" title={title} draggable={false} />;
}
