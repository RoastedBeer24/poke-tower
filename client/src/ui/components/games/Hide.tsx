// 메타몽 숨바꼭질, alone (the Game Corner's 게임기): you seek, six computer Ditto hide. Rules game/games/hide.ts, the map HideField.tsx.
import { useEffect, useRef, useState } from 'react';
import { startPlay } from '../../../game/games/common';
import { HIDE_MAPS, hideMap, MISS_S, SEEK_S, SOLO_BOTS, soloPay, soloPoints } from '../../../game/games/hide';
import { nowPlaying, music } from '../../audio';
import { heroOf } from '../../avatars';
import { holdInput } from '../../inputGuard';
import { updateSlot } from '../../save';
import { howtoOpen } from '../bits';
import { cornerResult, GameFrame, payRound, useMeta, useSeat } from './frame';
import { HideField } from './HideField';
import { askYes } from '../../ask';

type Track = Parameters<typeof music>[0];
interface Run { map: string; seed: number }
export function HideGame({ onClose, onFriends }: { onClose: () => void; onFriends?: () => void }) {
  const meta = useMeta(), [run, setRun] = useState<Run | null>(null), [found, setFound] = useState<Record<string, number>>({}), [over, setOver] = useState<{ found: number; left: number; paid: number; best: boolean } | null>(null), [, beat] = useState(0);
  const t = useRef(-3), lost = useRef(0), shut = useRef(false), n = Object.keys(found).length, left = () => Math.max(0, SEEK_S - Math.max(0, t.current) - lost.current);
  useSeat('hide', run && !over ? soloPay(n, 0) : null);
  const back = useRef<string | null>(null);
  useEffect(() => { back.current = nowPlaying() ?? null; return () => { if (back.current) music(back.current as Track); }; }, []);
  useEffect(() => { if (run) music(hideMap(run.map).bgm as Track); }, [run?.map]);
  const start = (map: string) => { updateSlot(s => startPlay(s.meta, 'hide')); t.current = -3; lost.current = 0; shut.current = false; setFound({}); setOver(null); setRun({ map, seed: 1 + Math.floor(Math.random() * 2 ** 31) }); };
  const end = (got: number) => {
    if (shut.current) return;
    shut.current = true; holdInput(500);
    const l = left(), pts = soloPoints(got, l), best = pts > (meta.hide?.best ?? 0), { paid } = payRound('hide', soloPay(got, l), got >= SOLO_BOTS);
    if (best) updateSlot(s => { (s.meta.hide ??= {}).best = Math.max(pts, s.meta.hide.best ?? 0); });
    cornerResult(paid); setOver({ found: got, left: Math.floor(l), paid, best });
  };
  const endRef = useRef(end); endRef.current = end; const nRef = useRef(n); nRef.current = n;
  useEffect(() => {
    if (!run) return;
    let last = performance.now();
    const h = setInterval(() => { const now = performance.now(), dt = Math.min(0.3, (now - last) / 1000); last = now; if (shut.current || document.hidden || howtoOpen()) return; t.current += dt; if (left() <= 0) endRef.current(nRef.current); beat(x => x + 1); }, 50);
    return () => clearInterval(h);
  }, [run]);
  const check = (id: string | null) => {
    if (shut.current) return;
    if (!id) { lost.current += MISS_S; return; }
    const f = { ...found, [id]: t.current }; setFound(f);
    if (Object.keys(f).length >= SOLO_BOTS) end(SOLO_BOTS);
  };
  const m = run && hideMap(run.map);
  return (
    <GameFrame id="hide" onClose={onClose} wide>
      {run && m ? <>
        <div className="spread" style={{ flexWrap: 'wrap', gap: 6 }}><b>{m.name}</b><span className="row" style={{ gap: 6 }}><span className="chip">찾은 메타몽 {n} / {SOLO_BOTS}</span><span className={'chip' + (left() < 20 ? ' warn' : '')}>남은 시간 {Math.ceil(over ? over.left : left())}초</span></span></div>
        <div style={{ position: 'relative' }}>
          <HideField key={run.seed} map={run.map} seed={run.seed} bots={SOLO_BOTS} role="seek" look={heroOf(meta)} meId="" clock={() => t.current} open={t.current >= 0 && !over} others={NONE} found={found} reveal={!!over} onCheck={check} />
          {t.current < 0 && <span className="golf-say">{Math.ceil(-t.current)}</span>}
          {over && <div className="hide-over"><div className="box col" style={{ gap: 8, alignItems: 'center' }}><h2>{over.found >= SOLO_BOTS ? '모두 찾았다!' : `메타몽 ${over.found}마리를 찾았다!`}</h2>{over.best && <b className="golf-best">최고 기록 경신!</b>}<span>{over.found >= SOLO_BOTS ? `남은 시간 ${over.left}초` : '남은 메타몽도 모습을 드러냈다.'}</span><b>{over.paid ? `${over.paid.toLocaleString()} TP를 받았다!` : 'TP는 받지 못했다.'}</b><div className="row" data-numkeys style={{ gap: 8 }}><button className="btn primary" onClick={() => start(run.map)}>한 번 더</button><button className="btn" onClick={() => { setRun(null); setOver(null); }}>장소 고르기</button></div></div></div>}
        </div>
        {!over && <div className="spread" style={{ gap: 8 }}><span className="muted" style={{ fontSize: 12 }}>WASD · 방향키로 걷고, 수상한 것을 바라보고 U · Space (또는 옆의 것을 클릭). 잘못 짚으면 {MISS_S}초가 줄어요.</span><button className="btn" onClick={async () => { if ((await askYes(`여기서 마칠까요? 지금까지 찾은 만큼 (${soloPay(n, 0).toLocaleString()} TP) 받아요.`))) { lost.current = SEEK_S; end(n); } }}>그만두기</button></div>}
      </> : <>
        <span>술래가 되어 물건과 포켓몬 사이에 숨은 메타몽 {SOLO_BOTS}마리를 {SEEK_S / 60}분 안에 찾아요. {meta.hide?.best ? `최고 기록 ${meta.hide.best}점.` : ''}</span>
        <b>혼자 하기 · 장소 고르기</b>
        <div className="golf-courses" data-numkeys>{HIDE_MAPS.map(x => <button key={x.id} className="btn hide-map" onClick={() => start(x.id)}><span style={{ backgroundImage: `url(${import.meta.env.BASE_URL}region/asdal/${x.id}_above.png), url(${import.meta.env.BASE_URL}region/asdal/${x.id}_below.png)` }} />{x.name}</button>)}</div>
        {onFriends && <><b>친구와 함께</b><button className="btn" style={{ alignSelf: 'flex-start' }} onClick={onFriends}>방 열기 (2~8명, 돌아가며 술래)</button></>}
      </>}
    </GameFrame>
  );
}
const NONE = () => [];
