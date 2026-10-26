// Settings: pick your own battle music — search, favourites (★), preview (▶).
import { useEffect, useRef, useState } from 'react';
import { useApp, setState, getState } from '../store';
import { music, nowPlaying } from '../audio';
import { BGM_TRACKS, bgmName } from '../bgmList';
import { Modal } from './bits';

export function BattleBgmSetting() {
  const s = useApp(st => st.settings);
  const [open, setOpen] = useState(false);
  const set = (p: Partial<typeof s>) => setState({ settings: { ...getState().settings, ...p } });
  const mode = !s.battleBgm ? 'auto' : s.battleBgm === '*fav' ? 'fav' : 'one';
  return (
    <div className="col" style={{ gap: 6 }}>
      <span>전투 브금</span>
      <div className="tabs">
        <button className={'tab' + (mode === 'auto' ? ' on' : '')} onClick={() => set({ battleBgm: '' })}>자동 (상대에 맞게)</button>
        <button className={'tab' + (mode === 'fav' ? ' on' : '')} disabled={!s.bgmFavs?.length} onClick={() => set({ battleBgm: '*fav' })}>즐겨찾기 중 무작위</button>
        <button className={'tab' + (mode === 'one' ? ' on' : '')} onClick={() => setOpen(true)}>직접 고르기{mode === 'one' ? `: ${bgmName(s.battleBgm!)}` : ''}</button>
      </div>
      <div className="row"><button className="btn small" onClick={() => setOpen(true)}>곡 목록 · 즐겨찾기 ({s.bgmFavs?.length ?? 0})</button></div>
      {open && <BgmPicker onClose={() => setOpen(false)} />}
    </div>
  );
}

function BgmPicker({ onClose }: { onClose: () => void }) {
  const s = useApp(st => st.settings);
  const [q, setQ] = useState('');
  const [onlyFav, setOnlyFav] = useState(false);
  const [playing, setPlaying] = useState<string | null>(null);
  const back = useRef(nowPlaying());
  useEffect(() => () => music(back.current), []);
  const favs = s.bgmFavs ?? [];
  const set = (p: Partial<typeof s>) => setState({ settings: { ...getState().settings, ...p } });
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const list = BGM_TRACKS.filter(t => (!onlyFav || favs.includes(t)) && words.every(w => `${bgmName(t)} ${t}`.toLowerCase().includes(w)))
    .sort((a, b) => Number(favs.includes(b)) - Number(favs.includes(a)));
  const toggleFav = (t: string) => {
    const next = favs.includes(t) ? favs.filter(x => x !== t) : [...favs, t];
    set({ bgmFavs: next, ...(getState().settings.battleBgm === '*fav' && !next.length ? { battleBgm: '' } : {}) });
  };
  return (
    <Modal title="전투 브금 고르기" onClose={onClose}>
      <div className="col" style={{ gap: 8 }}>
        <div className="row">
          <input id="bgm-search" type="text" placeholder="곡 검색 (예: 챔피언, 전설, 호연)" value={q} onChange={e => setQ(e.target.value)} style={{ flex: 1 }} />
          <button className={'btn small' + (onlyFav ? ' primary' : '')} onClick={() => setOnlyFav(!onlyFav)}>★만</button>
        </div>
        <div className="col" style={{ gap: 2, maxHeight: '55vh', overflowY: 'auto' }}>
          {!list.length && <span className="muted">맞는 곡이 없어요.</span>}
          {list.map(t => (
            <div key={t} className="row" style={{ gap: 6, justifyContent: 'flex-start', padding: '2px 0', background: s.battleBgm === t ? 'rgba(255,210,74,.15)' : undefined }}>
              <button className="btn small" aria-label="즐겨찾기" style={{ color: favs.includes(t) ? '#ffd24a' : undefined }} onClick={() => toggleFav(t)}>{favs.includes(t) ? '★' : '☆'}</button>
              <button className="btn small" aria-label="미리 듣기" onClick={() => { if (playing === t) { music(back.current); setPlaying(null); } else { music(t); setPlaying(t); } }}>{playing === t ? '■' : '▶'}</button>
              <span style={{ flex: 1, fontSize: 13 }}>{bgmName(t)} <span className="muted" style={{ fontSize: 10 }}>{t}</span></span>
              <button className={'btn small' + (s.battleBgm === t ? ' primary' : '')} onClick={() => set({ battleBgm: s.battleBgm === t ? '' : t })}>{s.battleBgm === t ? '사용 중' : '이 곡으로'}</button>
            </div>
          ))}
        </div>
        <span className="muted" style={{ fontSize: 11 }}>고른 곡은 모든 전투(등반·시설·레이드·대전)에 나와요. "자동"으로 돌리면 상대에 맞는 곡이 나와요.</span>
      </div>
    </Modal>
  );
}
