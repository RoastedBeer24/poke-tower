// PokeRogue's in-battle type icons (Korean labels), drawn from their sprite sheet.
import { useEffect, useState } from 'react';
import { PR } from '../assets';
import { koType } from '../../game/dex';

type Frames = Record<string, { x: number; y: number; w: number; h: number }>;
let sheet: { frames: Frames; w: number; h: number } | null = null;
let loading: Promise<void> | null = null;
const load = () => (loading ??= fetch(`${PR}/types_ko.json`).then(r => r.json()).then((j: { textures: { size: { w: number; h: number }; frames: { filename: string; frame: { x: number; y: number; w: number; h: number } }[] }[] }) => {
  const t = j.textures[0];
  sheet = { frames: Object.fromEntries(t.frames.map(f => [f.filename, f.frame])), w: t.size.w, h: t.size.h };
}, () => { loading = null; }));

/** A type icon (falls back to a text label until the sheet loads or if a type is missing). */
export function TypeIcon({ type, scale = 1.5 }: { type: string; scale?: number }) {
  const [, redraw] = useState(0);
  useEffect(() => { if (!sheet) void load().then(() => redraw(n => n + 1)); }, []);
  const f = sheet?.frames[type.toLowerCase()];
  if (!sheet || !f) return <span className="type-icon-text">{koType(type)}</span>;
  return (
    <span className="type-icon" role="img" aria-label={koType(type)} title={koType(type)} style={{
      width: f.w * scale, height: f.h * scale,
      backgroundImage: `url(${PR}/types_ko.png)`,
      backgroundSize: `${sheet.w * scale}px ${sheet.h * scale}px`,
      backgroundPosition: `-${f.x * scale}px -${f.y * scale}px`,
    }} />
  );
}
