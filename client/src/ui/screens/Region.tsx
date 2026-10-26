// 아스달 지방 (in development): walk the region maps built by tools/region. Admin only for now.
import { useEffect, useMemo, useState } from 'react';
import { useApp, go } from '../store';
import { music } from '../audio';
import { Town, type Spot, type MenuItem, type TownPos } from './Town';

interface RegionIndex { [key: string]: { name: string; outdoor: boolean; npcs: { id: string; x: number; y: number; gfx: string; name: string; text: string; wander?: number; face?: Spot['face'] }[]; signs: { x: number; y: number; text: string }[] } }

const START: TownPos = { map: 'asdal/solmoe', x: 12, y: 2, dir: 'down' };

export function RegionScreen() {
  const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null))!;
  const [index, setIndex] = useState<RegionIndex | null>(null);
  const [here, setHere] = useState(START.map);
  useEffect(() => { fetch(import.meta.env.BASE_URL + 'region/asdal/index.json').then(r => r.json()).then(setIndex, () => go('lobby')); }, []);
  useEffect(() => { music(index?.[here]?.outdoor === false ? 'meadow' : 'grass'); }, [here, index]);
  const world = useMemo(() => {
    const w: Record<string, Spot[]> = {};
    for (const [key, m] of Object.entries(index ?? {})) {
      w[key] = [
        ...m.npcs.map(n => ({ id: n.id, kind: 'npc' as const, x: n.x, y: n.y, gfx: n.gfx, wander: n.wander, face: n.face, talk: () => ({ name: n.name, text: n.text }) })),
        ...m.signs.map((g, i) => ({ id: `sign${i}`, kind: 'sign' as const, x: g.x, y: g.y, talk: () => ({ name: m.name, text: g.text }) })),
      ];
    }
    return w;
  }, [index]);
  const menus = useMemo(() => ({ x: [{ id: 'back', icon: '⛵', label: '보라시티로 돌아가기', run: () => go('lobby') }] as MenuItem[], y: [] as MenuItem[] }), []);
  if (!index) return <div className="box"><p>아스달로 가는 중...</p></div>;
  const look = meta.townLook === 'may' ? 'may_normal' : 'brendan_normal';
  return (
    <div className="col" style={{ gap: 6 }}>
      <div className="spread"><b>아스달 · {index[here]?.name ?? ''}</b><span className="chip">개발 중</span></div>
      <Town world={world} player={look} start={START} menus={menus} onMove={p => setHere(p.map)} />
    </div>
  );
}
