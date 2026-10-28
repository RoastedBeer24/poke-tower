// 아스달 지도 (X menu): Emerald's region map with where you are (the blinking square) and the places you have been;
// with 에타나's 갈매기 배지, 공중날기 to a town you have reached. Each map sits where its source Emerald map sits
// (tools/region/regionmap.py writes the picture, the sections and every map's `sec`).
import { useEffect, useState } from 'react';
import { useApp } from '../store';
import { Modal } from './bits';
import { Kbd } from './Kbd';
import { sfx } from '../audio';
import type { RegionIndex } from '../asdal';
import { weatherOf, WEATHER_KO } from '../../game/weather';

const BASE = import.meta.env.BASE_URL + 'region/asdal/';
// The picture is 31x19 squares; map sections count from square (1, 2) (tools/region/regionmap.py).
const SQ = 8, W = 31, H = 19, OX = 1, OY = 2;
/** Where 공중날기 lands: the towns (the lobby town is 첨탑시티). */
export const FLY: [string, string, string][] = [
  ['asdal/solmoe', '여명마을', 'LITTLEROOT_TOWN'], ['mauville', '첨탑시티', 'MAUVILLE_CITY'], ['asdal/cheongdong', '청동시티', 'RUSTBORO_CITY'],
  ['asdal/gomnaru', '물보라시티', 'DEWFORD_TOWN'], ['asdal/haesong', '해송시티', 'LILYCOVE_CITY'], ['asdal/musan', '천둥봉', 'FORTREE_CITY'],
  ['asdal/gamagol', '잿빛마을', 'LAVARIDGE_TOWN'], ['asdal/michuhol', '등대시티', 'SLATEPORT_CITY'],
  ['asdal/eridu', '에리두시', 'MOSSDEEP_CITY'], ['asdal/nineveh', '니네베', 'FORTREE_CITY'], ['asdal/ur', '우르', 'EVER_GRANDE_CITY'],
];
type Sections = Record<string, [number, number, number, number]>;
let cached: Sections | null = null;

const useMeta = () => useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null))!;

/** The map section of a map key: the region's own maps from the index; the lobby town and its buildings are 첨탑시티. */
export const secOf = (index: RegionIndex | null, key: string) => (key.startsWith('asdal/') ? index?.[key]?.sec : 'MAUVILLE_CITY');

export function AsdalMap({ index, here, pos, onFly, onClose, marks, players = [] }: {
  index: RegionIndex | null; here: string; pos: { x: number; y: number } | null;
  onFly: (map: string) => void; onClose: () => void;
  /** Maps to light up (a species' habitats from the 도감), with what they are. */
  marks?: { keys: string[]; label: string } | null;
  /** Other players in the world right now (presence), shown where they are. */
  players?: { name: string; map: string }[];
}) {
  const meta = useMeta();
  const flags = meta.asdal?.flags ?? [];
  const [secs, setSecs] = useState<Sections | null>(cached);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [pick, setPick] = useState<string | null>(null);
  const [blink, setBlink] = useState(0);
  useEffect(() => { if (!cached) void fetch(BASE + 'regionmap.json').then(r => r.json()).then((d: { sections: Sections }) => { cached = d.sections; setSecs(d.sections); }).catch(() => undefined); }, []);
  useEffect(() => { if (here.startsWith('asdal/')) void fetch(import.meta.env.BASE_URL + 'region/' + here + '.json').then(r => r.json()).then((m: { w: number; h: number }) => setSize({ w: m.w, h: m.h })).catch(() => undefined); }, [here]);
  useEffect(() => { const t = setInterval(() => setBlink(b => b ^ 1), 400); return () => clearInterval(t); }, []);

  const visited = (map: string) => map === 'mauville' || map === 'asdal/solmoe' || flags.includes(`visit:${map}`);
  const canFly = (meta.asdal?.badges ?? []).includes('wind');
  const outside = here === 'mauville' || !!index?.[here]?.outdoor;
  const mySec = secOf(index, here);
  // Places you have been (outdoor maps), by section, for the names on the map.
  const seen = new Map<string, string[]>();
  for (const [k, m] of Object.entries(index ?? {})) if (m.outdoor && m.sec && visited(k)) seen.set(m.sec, [...(seen.get(m.sec) ?? []), m.name]);
  seen.set('MAUVILLE_CITY', ['첨탑시티']);
  // You: within a long route the square follows how far along it you are, as in the games.
  let me: { x: number; y: number } | null = null;
  const s = mySec && secs?.[mySec];
  if (s) {
    const fx = s[2] > 1 && pos && size && index?.[here]?.outdoor ? Math.min(s[2] - 1, Math.floor(pos.x / size.w * s[2])) : Math.floor((s[2] - 1) / 2);
    const fy = s[3] > 1 && pos && size && index?.[here]?.outdoor ? Math.min(s[3] - 1, Math.floor(pos.y / size.h * s[3])) : Math.floor((s[3] - 1) / 2);
    me = { x: OX + s[0] + fx, y: OY + s[1] + fy };
  }
  const pct = (v: number, of: number) => `${(v / of) * 100}%`;
  const towns = FLY.filter(([map]) => visited(map));
  const name = (sec: string) => seen.get(sec)?.join(' · ');
  const hereName = here.startsWith('asdal/') ? index?.[here]?.name : '첨탑시티';
  const wxNow = index?.[here]?.outdoor ? weatherOf(index[here].weather, here) : null;
  const markSecs = [...new Set((marks?.keys ?? []).map(k => secOf(index, k)).filter((x): x is string => !!x))];
  // Other players, grouped by section (the middle square of it).
  const others = new Map<string, string[]>();
  for (const p of players) { const sc = secOf(index, p.map); if (sc) others.set(sc, [...(others.get(sc) ?? []), p.name]); }

  return (
    <Modal title="아스달 지도" onClose={onClose}>
      <div className="col" style={{ gap: 10 }}>
        <span>현재 위치: <b>{mySec ? hereName : '지하대동굴'}</b>{wxNow && <span className="muted"> · {WEATHER_KO[wxNow]}</span>}{!mySec && <span className="muted"> (지도에 나오지 않는 곳)</span>}</span>
        <div style={{ position: 'relative', width: '100%', maxWidth: W * SQ * 3, aspectRatio: `${W} / ${H}`, imageRendering: 'pixelated', borderRadius: 6, overflow: 'hidden', boxShadow: '0 0 0 2px rgba(0,0,0,.35)' }}>
          <img src={BASE + 'regionmap.png'} alt="" style={{ width: '100%', height: '100%', imageRendering: 'pixelated', display: 'block' }} draggable={false} />
          {secs && [...seen.keys()].map(sec => secs[sec] && (
            <button key={sec} title={name(sec)} onClick={() => setPick(pick === sec ? null : sec)} aria-label={name(sec)}
              style={{ position: 'absolute', left: pct(OX + secs[sec][0], W), top: pct(OY + secs[sec][1], H), width: pct(secs[sec][2], W), height: pct(secs[sec][3], H), padding: 0, background: 'transparent', border: 'none', cursor: 'pointer',
                outline: pick === sec ? '2px solid #fff' : undefined, outlineOffset: -1 }} />
          ))}
          {secs && markSecs.map(sec => secs[sec] && (
            <div key={'m' + sec} className="map-mark" style={{ left: pct(OX + secs[sec][0], W), top: pct(OY + secs[sec][1], H), width: pct(secs[sec][2], W), height: pct(secs[sec][3], H) }} />
          ))}
          {secs && [...others].map(([sec, names]) => secs[sec] && (
            <button key={'p' + sec} className="map-player" title={names.join(', ')} onClick={() => setPick('@' + sec)}
              style={{ left: pct(OX + secs[sec][0] + secs[sec][2] / 2 - 0.4, W), top: pct(OY + secs[sec][1] + secs[sec][3] / 2 - 0.4, H), width: pct(0.8, W), height: pct(0.8, H) }} />
          ))}
          {me && (
            <div style={{ position: 'absolute', left: pct(me.x - 0.5, W), top: pct(me.y - 0.5, H), width: pct(2, W), height: pct(2, H), pointerEvents: 'none',
              backgroundImage: `url(${BASE}regionmap_cursor.png)`, backgroundSize: '100% 200%', backgroundPosition: `0 ${blink ? 100 : 0}%`, imageRendering: 'pixelated' }} />
          )}
        </div>
        <span className="muted" style={{ fontSize: 13, minHeight: '1.2em' }}>{pick?.startsWith('@') ? `여기 있는 트레이너: ${others.get(pick.slice(1))?.join(', ')}` : pick ? name(pick) : '가 본 곳을 누르면 이름이 나온다.'}</span>
        {marks && <span style={{ fontSize: 13 }}><span className="map-mark-key" /> {marks.label}: {[...new Set(marks.keys.map(k => index?.[k]?.name).filter(Boolean))].join(' · ') || '없음'}</span>}
        {others.size > 0 && <span style={{ fontSize: 13 }}><span className="map-player-key" /> 지금 아스달에 있는 트레이너 {players.length}명</span>}
        <b style={{ fontSize: 14 }}>공중날기</b>
        {!canFly ? (
          <span className="muted" style={{ fontSize: 13 }}>갈매기 배지가 있으면 가 본 마을로 날아갈 수 있다.</span>
        ) : !outside ? (
          <span className="muted" style={{ fontSize: 13 }}>건물이나 동굴 안에서는 날 수 없다. 밖으로 나가자.</span>
        ) : (
          <div className="grid" data-numkeys style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 6 }}>
            {towns.map(([map, label, sec]) => (
              <button key={map} className="btn" disabled={map === here} onMouseEnter={() => setPick(sec)}
                onClick={() => { sfx('confirm'); onFly(map); }}>{label}</button>
            ))}
          </div>
        )}
        <button className="btn" onClick={onClose}><Kbd k="I" />닫기</button>
      </div>
    </Modal>
  );
}
