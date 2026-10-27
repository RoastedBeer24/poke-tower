// Words in the 아스달 옛글 (game/oldScript.ts): Unown letters carved syllable by syllable, with what you can read
// under each syllable (from the 해독표 pieces you hold).
import { useApp } from '../store';
import { carve, knownLetters } from '../../game/oldScript';

const GLYPH = import.meta.env.BASE_URL + 'glyph/';

export function OldScript({ text }: { text: string }) {
  const flags = useApp(s => (s.slot !== null ? s.slots[s.slot]?.meta.asdal?.flags : undefined)) ?? [];
  const syl = carve(text, knownLetters(flags));
  return (
    <span className="old-script" aria-label="옛 글자">
      {syl.map((s, i) => s.forms.length ? (
        <span key={i} className="old-syl">
          <span className="old-glyphs">{s.forms.map((f, j) => <img key={j} src={GLYPH + f + '.png'} alt="" draggable={false} />)}</span>
          <small>{s.read}</small>
        </span>
      ) : <span key={i} className="old-gap">{s.text === ' ' ? '' : s.text}</span>)}
    </span>
  );
}
