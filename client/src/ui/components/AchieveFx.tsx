// 업적 달성 연출: whenever achievements are earned (game/meta.ts checkAchievements → onAchievements), their badges fall in
// from the top in a row, land with a burst tinted by tier (pixelfx sheets `ach_<tier>` of the mini set,
// tools/movefx/minifx.mjs) and a shine sweep, with one chime (public/minifx/sfx/achieve.mp3, ElevenLabs); several at once =
// one presentation. Not a window: it never takes a press and goes by itself. Reduced motion / low effects: no fall, no
// bursts, a plain fade. Also shares gold-and-up / single achievements with friends (친구 소식, game/feed.ts achPosts).
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { onAchievements } from '../../game/meta';
import { ACHIEVEMENTS, TIER_KO, TIER_COLOR, achIcon, tierTp, type AchievementDef } from '../../game/achievements';
import { achPosts } from '../../game/feed';
import { postFeed } from '../feed';
import { getState } from '../store';
import { mini, useFxOverlay } from '../miniFx';

const SHOW = 5; // badges drawn in one presentation (the rest are counted)
const STAGGER = 160, FALL = 520, HOLD = 2600, FADE = 400;

type Batch = { key: number; defs: AchievementDef[] };
let nextKey = 1;

export function AchieveFx() {
  const [queue, setQueue] = useState<Batch[]>([]);
  const pending = useRef<string[]>([]);
  const seen = useRef(new Set<string>());
  const timer = useRef(0);
  useEffect(() => onAchievements(ids => {
    // A mutator that runs again on the same change must not show the same badge twice.
    const fresh = ids.filter(id => !seen.current.has(id));
    fresh.forEach(id => seen.current.add(id));
    if (!fresh.length) return;
    pending.current.push(...fresh);
    // Checks in a row (a battle's end, then the town) gather into one presentation.
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const got = pending.current.splice(0);
      const defs = got.map(id => ACHIEVEMENTS.find(a => a.id === id)).filter((a): a is AchievementDef => !!a);
      if (!defs.length) return;
      setQueue(q => [...q, { key: nextKey++, defs }]);
      postFeed(achPosts(got));
    }, 350);
  }), []);
  const cur = queue[0];
  if (!cur) return null;
  return createPortal(<Show key={cur.key} batch={cur} onDone={() => setQueue(q => q.slice(1))} />, document.body);
}

function Show({ batch, onDone }: { batch: Batch; onDone: () => void }) {
  const s = getState().settings;
  const still = !!s.reduceMotion || !!s.lowFx;
  const fx = useFxOverlay(mini);
  const shown = [...batch.defs].sort((a, b) => (b.tier ?? 0) - (a.tier ?? 0)).slice(0, SHOW);
  const more = batch.defs.length - shown.length;
  const tp = batch.defs.reduce((n, a) => n + tierTp(a), 0);
  const [leaving, setLeaving] = useState(false);
  const refs = useRef<(HTMLSpanElement | null)[]>([]);
  useEffect(() => {
    mini.sound('achieve');
    const ts: number[] = [];
    if (!still) shown.forEach((a, i) => ts.push(window.setTimeout(() => { const el = refs.current[i]; if (el) fx.play(`ach_${a.tier ?? 0}`, el, 0, a.tier && a.tier >= 3 ? 1.5 : 1.25); }, i * STAGGER + FALL - 60)));
    const total = shown.length * STAGGER + FALL + HOLD;
    ts.push(window.setTimeout(() => setLeaving(true), total));
    ts.push(window.setTimeout(onDone, total + FADE));
    return () => ts.forEach(clearTimeout);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={'achfx' + (still ? ' still' : '') + (leaving ? ' out' : '')} role="status" aria-live="polite">
      <div ref={fx.box} className="achfx-band">
        {fx.layer}
        <div className="achfx-title">업적 달성!{tp ? <span className="achfx-tp"> +{tp.toLocaleString()} TP</span> : null}</div>
        <div className="achfx-row">
          {shown.map((a, i) => {
            const ring = TIER_COLOR[a.tier ?? 0] ?? TIER_COLOR[0];
            return (
              <div key={a.id} className="achfx-item" style={{ animationDelay: `${i * STAGGER}ms` }}>
                <span ref={el => { refs.current[i] = el; }} className="ach-badge achfx-badge" style={{
                  width: 52, height: 52, fontSize: 26, borderColor: ring, animationDelay: `${i * STAGGER + FALL}ms`,
                  boxShadow: `0 0 0 2px rgba(0,0,0,.35), 0 0 ${a.tier && a.tier >= 3 ? 14 : 6}px ${ring}`, ['--ring' as string]: ring,
                }}>{achIcon(a)}<i className="achfx-shine" style={{ animationDelay: `${i * STAGGER + FALL + 120}ms` }} /></span>
                <span className="achfx-name">{a.name}</span>
                {a.tier ? <span className="achfx-tier" style={{ color: ring }}>{TIER_KO[a.tier]}</span> : null}
              </div>
            );
          })}
          {more > 0 && <div className="achfx-more">외 {more}개</div>}
        </div>
      </div>
    </div>
  );
}
