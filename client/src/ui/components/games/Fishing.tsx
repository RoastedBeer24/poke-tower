// 낚시터 (the pond of 타워 광장): cast, strike on the bite, reel. Rules: game/games/fishing.ts.
import { useEffect, useRef, useState } from 'react';
import { updateSlot } from '../../save';
import { sfx } from '../../audio';
import { koSpecies, species } from '../../../game/dex';
import { isNight } from '../../../game/daylight';
import { blockedWhy, startPlay } from '../../../game/games/common';
import {
  biteDelay, BITE_WINDOW, drawFish, fishPay, FISH, newReel, noteCatch, reelStep, rollSize, SHINY_FISH, ZONE, type Fish, type Reel,
} from '../../../game/games/fishing';
import { arena, monIcon7 } from '../../assets';
import { Sprite } from '../Sprite';
import { eul } from '../../../game/battle/josa';
import { GameFrame, useMeta, useSeat, cornerResult, payRound, PRACTICE } from './frame';

const EMOTE = import.meta.env.BASE_URL + 'town/emote_exclamation.png';
type Phase = 'idle' | 'wait' | 'bite' | 'reel' | 'got' | 'miss';

export function FishingGame({ onClose }: { onClose: () => void }) {
  const meta = useMeta();
  const [phase, setPhase] = useState<Phase>('idle');
  const [fish, setFish] = useState<Fish | null>(null);
  const [catchInfo, setCatchInfo] = useState<{ cm: number; shiny: boolean; paid: number; record: boolean; free: boolean } | null>(null);
  const [msg, setMsg] = useState('연못에 낚싯대를 드리워 보자.');
  const [dexOpen, setDexOpen] = useState(false);
  const [, force] = useState(0);
  const reel = useRef<Reel>(newReel());
  const hold = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);
  // a cast in the water can't be left by the window: reel it in or let it go (nothing is staked)
  useSeat('fishing', phase === 'wait' || phase === 'bite' || phase === 'reel' ? 0 : null);
  const night = isNight();

  const cast = () => {
    const why = blockedWhy(meta, 'fishing');
    if (why) return setMsg(why);
    updateSlot(s => startPlay(s.meta, 'fishing'));
    const f = drawFish(night);
    setFish(f); setCatchInfo(null); setPhase('wait'); setMsg('…');
    sfx('select');
    timer.current = setTimeout(() => {
      setPhase('bite'); setMsg('앗! 입질이 왔다!'); sfx('jump');
      timer.current = setTimeout(() => { setPhase('miss'); setMsg('놓쳤다… 너무 늦었어.'); }, BITE_WINDOW);
    }, biteDelay());
  };
  const strike = () => {
    if (phase === 'wait') { clearTimeout(timer.current); setPhase('miss'); setMsg('너무 일찍 당겼다… 아무것도 없다.'); return; }
    if (phase !== 'bite') return;
    clearTimeout(timer.current);
    reel.current = newReel(); hold.current = false;
    setPhase('reel'); setMsg('걸렸다! 게이지 안에 붙잡아 감아올리자!'); sfx('confirm');
  };
  const giveUp = () => { clearTimeout(timer.current); setPhase('miss'); setMsg('낚싯대를 거뒀다.'); };

  // the reel loop
  useEffect(() => {
    if (phase !== 'reel' || !fish) return;
    let raf = 0, last = performance.now(), acc = 0, alive = true;
    const loop = (now: number) => {
      if (!alive) return;
      acc += Math.min(200, now - last); last = now;
      while (acc >= 1000 / 60) {
        acc -= 1000 / 60;
        const r = reelStep(reel.current, hold.current, fish.diff);
        if (r === 'lost') { alive = false; setPhase('miss'); setMsg('줄이 끊어졌다… 놓쳐 버렸다!'); cornerResult(0); return; }
        if (r === 'caught') {
          alive = false;
          const { cm, ratio } = rollSize(fish.id);
          const shiny = Math.random() < SHINY_FISH;
          let record = false;
          updateSlot(s => { record = noteCatch((s.meta.fishDex ??= {}), fish.id, cm, shiny); });
          const { paid, free } = payRound('fishing', fishPay(fish, ratio, shiny));
          setCatchInfo({ cm, shiny, paid, record, free }); setPhase('got'); cornerResult(paid, 0, free);
          setMsg(`${shiny ? '✨ 색이 다른 ' : ''}${eul(koSpecies(fish.id))} 낚았다! ${cm}cm${record ? ' · 최고 기록!' : ''}`);
          return;
        }
      }
      force(n => n + 1);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { alive = false; cancelAnimationFrame(raf); };
  }, [phase, fish]);

  // keys: Space / U / Enter = cast, strike and hold to reel
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (!['u', ' ', 'enter'].includes(e.key.toLowerCase())) return;
      if (phase === 'reel') { hold.current = true; e.preventDefault(); e.stopPropagation(); }
      else if (phase === 'wait' || phase === 'bite') { e.preventDefault(); e.stopPropagation(); if (!e.repeat) strike(); }
    };
    const up = (e: KeyboardEvent) => { if (['u', ' ', 'enter'].includes(e.key.toLowerCase())) hold.current = false; };
    window.addEventListener('keydown', down, true); window.addEventListener('keyup', up, true);
    return () => { window.removeEventListener('keydown', down, true); window.removeEventListener('keyup', up, true); };
  });

  const r = reel.current;
  const dex = meta.fishDex ?? {};
  return (
    <GameFrame id="fishing" onClose={onClose}>
      <div className="fish-pond" style={{ backgroundImage: `url(${arena('lake').bg})` }}
        onPointerDown={e => { e.preventDefault(); if (phase === 'reel') hold.current = true; else if (phase === 'wait' || phase === 'bite') strike(); }}
        onPointerUp={() => { hold.current = false; }} onPointerLeave={() => { hold.current = false; }} onPointerCancel={() => { hold.current = false; }}>
        {(phase === 'wait' || phase === 'bite') && <div className={'fish-ripple' + (phase === 'bite' ? ' bite' : '')} />}
        {phase === 'bite' && <img className="fish-emote" src={EMOTE} alt="!" />}
        {phase === 'reel' && fish && (
          <div className="fish-reel">
            <div className="fish-col">
              <div className="fish-zone" style={{ bottom: `${r.zone}%`, height: `${ZONE}%` }} />
              <img className="fish-icon" src={monIcon7(species(fish.id).num)} alt="" style={{ bottom: `calc(${r.fish}% - 12px)` }} />
            </div>
            <div className="fish-line"><i style={{ height: `${r.line}%` }} /></div>
            <span className="fish-tip">누르고 있으면<br />게이지가 올라가요</span>
          </div>
        )}
        {phase === 'got' && fish && catchInfo && <div className="fish-got"><Sprite species={fish.id} shiny={catchInfo.shiny} size={110} /></div>}
        <span className="fish-hud">{night ? '🌙 밤' : '☀ 낮'}</span>
      </div>
      <b style={{ textAlign: 'center' }}>{msg}{catchInfo ? (catchInfo.free ? PRACTICE : ` (+${catchInfo.paid.toLocaleString()} TP)`) : ''}</b>
      {(phase === 'wait' || phase === 'bite') && <button className="btn primary" onClick={strike}>당기기!</button>}
      {phase === 'reel' && <button className="btn small" onClick={giveUp}>포기하기</button>}
      {(phase === 'idle' || phase === 'got' || phase === 'miss') && (
        <div className="row" style={{ gap: 6, justifyContent: 'center' }} data-numkeys>
          <button className="btn" onClick={() => setDexOpen(v => !v)}>낚시 기록</button>
          <button className="btn primary" onClick={cast}>{phase === 'idle' ? '낚싯대 던지기' : '다시 던지기'}</button>
        </div>
      )}
      {dexOpen && (
        <div className="fish-dex">
          {FISH.map(f => {
            const e = dex[f.id];
            return (
              <div key={f.id} className={'fish-dex-row' + (e ? '' : ' unseen')}>
                <img src={monIcon7(species(f.id).num)} alt="" />
                <span>{e ? koSpecies(f.id) : '???'}{f.night === 'only' ? ' 🌙' : ''}{e?.shiny ? ' ✨' : ''}</span>
                <span className="muted">{e ? `${e.n}마리 · 최고 ${e.best}cm` : ''}</span>
              </div>
            );
          })}
        </div>
      )}
    </GameFrame>
  );
}
