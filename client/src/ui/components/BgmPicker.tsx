// Settings: pick your own battle music for each content (the climb, each facility, raids...) — search, favourites (★), preview (▶).
import { useEffect, useRef, useState } from 'react';
import { useApp, setState, getState } from '../store';
import { music, nowPlaying, BGM_CONTENTS, bgmContent, battleBgmOf } from '../audio';
import { BGM_TRACKS, bgmName } from '../bgmList';
import { Modal } from './bits';

/** A small button for a content's own screen: its battle music, in a window. */
export function BgmButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="btn small" onClick={() => setOpen(true)} aria-label="전투 음악">♪</button>
      {open && <Modal title="전투 음악" onClose={() => setOpen(false)}><BattleBgmSetting /></Modal>}
    </>
  );
}

/** Battle music for one content at a time (the picker starts on the content you are in). */
export function BattleBgmSetting() {
  const s = useApp(st => st.settings);
  const [open, setOpen] = useState(false);
  const [content, setContent] = useState(bgmContent);
  const set = (p: Partial<typeof s>) => setState({ settings: { ...getState().settings, ...p } });
  // Choosing for one content: the old single choice stays as the others' value until they are changed too.
  const choose = (v: string) => {
    const st = getState().settings;
    const all = st.battleBgms ?? Object.fromEntries(BGM_CONTENTS.map(([k]) => [k, st.battleBgm ?? '']));
    set({ battleBgms: { ...all, [content]: v }, battleBgm: undefined });
  };
  const cur = battleBgmOf(content);
  const mode = !cur ? 'auto' : cur === '*fav' ? 'fav' : 'one';
  return (
    <div className="col" style={{ gap: 6 }}>
      <label className="field">전투 브금 · 콘텐츠마다 따로
        <select value={content} onChange={e => setContent(e.target.value)}>
          {BGM_CONTENTS.map(([k, name]) => <option key={k} value={k}>{name}{battleBgmOf(k) ? ` (${battleBgmOf(k) === '*fav' ? '즐겨찾기' : bgmName(battleBgmOf(k))})` : ''}</option>)}
        </select>
      </label>
      <div className="tabs">
        <button className={'tab' + (mode === 'auto' ? ' on' : '')} onClick={() => choose('')}>자동 (상대에 맞게)</button>
        <button className={'tab' + (mode === 'fav' ? ' on' : '')} disabled={!s.bgmFavs?.length} onClick={() => choose('*fav')}>즐겨찾기 중 무작위</button>
        <button className={'tab' + (mode === 'one' ? ' on' : '')} onClick={() => setOpen(true)}>직접 고르기{mode === 'one' ? `: ${bgmName(cur)}` : ''}</button>
      </div>
      <div className="row"><button className="btn small" onClick={() => setOpen(true)}>곡 목록 · 즐겨찾기 ({s.bgmFavs?.length ?? 0})</button></div>
      {open && <BgmPicker current={cur} onPick={choose} onClose={() => setOpen(false)} />}
    </div>
  );
}

/** The track list (search, ★, preview); also the 축음기's (`title` / `note`). */
export function BgmPicker({ current, onPick, onClose, title = '전투 브금 고르기', note = '고른 곡은 이 콘텐츠의 전투에만 나와요. 다른 콘텐츠는 따로 골라요. "자동"으로 돌리면 상대에 맞는 곡이 나와요.' }: { current: string; onPick: (v: string) => void; onClose: () => void; title?: string; note?: string }) {
  const s = useApp(st => st.settings);
  const [q, setQ] = useState('');
  const [onlyFav, setOnlyFav] = useState(false);
  const [playing, setPlaying] = useState<string | null>(null);
  const back = useRef(nowPlaying());
  // Closing goes back to what was playing, unless the choice itself changed the music (the 축음기 in this very place).
  const heard = useRef<string | null>(null);
  useEffect(() => () => { if (heard.current !== null && nowPlaying() === heard.current) music(back.current); }, []);
  const favs = s.bgmFavs ?? [];
  const set = (p: Partial<typeof s>) => setState({ settings: { ...getState().settings, ...p } });
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const list = BGM_TRACKS.filter(t => (!onlyFav || favs.includes(t)) && words.every(w => `${bgmName(t)} ${t}`.toLowerCase().includes(w)))
    .sort((a, b) => Number(favs.includes(b)) - Number(favs.includes(a)));
  const toggleFav = (t: string) => {
    const next = favs.includes(t) ? favs.filter(x => x !== t) : [...favs, t];
    set({ bgmFavs: next });
    if (current === '*fav' && !next.length) onPick('');
  };
  return (
    <Modal title={title} onClose={onClose}>
      <div className="col" style={{ gap: 8 }}>
        <div className="row">
          <input id="bgm-search" type="text" placeholder="곡 검색 (예: 챔피언, 전설, 호연)" value={q} onChange={e => setQ(e.target.value)} style={{ flex: 1 }} />
          <button className={'btn small' + (onlyFav ? ' primary' : '')} onClick={() => setOnlyFav(!onlyFav)}>★만</button>
        </div>
        <div className="col" style={{ gap: 2, maxHeight: '55vh', overflowY: 'auto' }}>
          {!list.length && <span className="muted">맞는 곡이 없어요.</span>}
          {list.map(t => (
            <div key={t} className="row" style={{ gap: 6, justifyContent: 'flex-start', padding: '2px 0', background: current === t ? 'rgba(255,210,74,.15)' : undefined }}>
              <button className="btn small" aria-label="즐겨찾기" style={{ color: favs.includes(t) ? '#ffd24a' : undefined }} onClick={() => toggleFav(t)}>{favs.includes(t) ? '★' : '☆'}</button>
              <button className="btn small" aria-label="미리 듣기" onClick={() => { if (playing === t) { heard.current = null; music(back.current); setPlaying(null); } else { if (heard.current === null) back.current = nowPlaying(); heard.current = t; music(t); setPlaying(t); } }}>{playing === t ? '■' : '▶'}</button>
              <span style={{ flex: 1, fontSize: 13 }}>{bgmName(t)} <span className="muted" style={{ fontSize: 10 }}>{t}</span></span>
              <button className={'btn small' + (current === t ? ' primary' : '')} onClick={() => onPick(current === t ? '' : t)}>{current === t ? '사용 중' : '이 곡으로'}</button>
            </div>
          ))}
        </div>
        <span className="muted" style={{ fontSize: 11 }}>{note}</span>
      </div>
    </Modal>
  );
}
