// 포켓몬 파티 (docs/party.md): its own screen over everything.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { go } from '../store';
import { useHeld, useSideways, TurnCover } from '../components/games/Landscape';
import { MiniPlay } from '../components/party/Play';
import { readyStage } from '../components/party/stage';
import { VIEWS } from '../components/party/views';
import { MINIS } from '../../game/games/party/minis';
import { MiniHost, type SeatBy } from '../../game/games/party/net';

export function PartyScreen() {
  const [id, setId] = useState<string | null>(null), [n, setN] = useState(0), [ready, setReady] = useState(false), held = useHeld(); useSideways(true);
  const mons = useMemo(() => ['pikachu', 'snorlax', 'gengar', 'eevee'], []), d = id ? MINIS[id]! : null, v = id ? VIEWS[id]! : null;
  useEffect(() => { setReady(false); let on = true; if (v) void readyStage(v, mons).then(() => { if (on) setReady(true); }, e => console.error(e)); return () => { on = false; }; }, [v, mons]);
  const drive = useMemo(() => (d ? new MiniHost(d, { seed: (Date.now() ^ n) >>> 0 }, d.kind === 'duel' ? [{ by: 'me' }, { by: 'bot', lv: 1 }] : [{ by: 'me' }, { by: 'bot', lv: 1 }, { by: 'bot', lv: 1 }, { by: 'bot', lv: 1 }] as SeatBy[], 0) : null), [d, n]);
  const again = useCallback(() => setN(q => q + 1), []);
  return <div className="pt-root">
    {!d && <div style={{ padding: 20, display: 'flex', flexWrap: 'wrap', gap: 8 }}>{Object.values(MINIS).map(m => <button key={m.id} className="btn" data-mini={m.id} onClick={() => setId(m.id)}>{m.name}</button>)}<button className="btn" onClick={() => go('lobby')}>닫기</button></div>}
    {d && v && ready && drive && <MiniPlay key={n} d={d} view={v} drive={drive} mons={mons} names={['나', '컴퓨터 1', '컴퓨터 2', '컴퓨터 3']} onEnd={again} practice />}
    {held === 'tall' && d && <TurnCover name="포켓몬 파티" onClose={() => setId(null)} />}
  </div>;
}
