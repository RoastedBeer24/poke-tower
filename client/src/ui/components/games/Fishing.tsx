import { howtoOpen } from '../bits';
// 낚시터 (the pond of 타워 광장), Stardew Valley style: hold to charge the cast, strike on the bite, then the bar (hold to
// push the green bar up, let go to sink; keep the Pokemon inside until the meter on the right is full; a treasure may
// show up too). Rules: game/games/fishing.ts.
import { useEffect, useRef, useState } from 'react';
import { updateSlot } from '../../save';
import { sfx } from '../../audio';
import { koSpecies, species } from '../../../game/dex';
import { isNight } from '../../../game/daylight';
import { blockedWhy, startPlay } from '../../../game/games/common';
import {
  biteDelay, castPower, castWith, drawFish, drawTreasure, fishPay, fishTune, fishXp, gainFishXp, FISH_XP_LOST,
  GRACE, MOTION_KO, newReel, noteCatch, reelStep, rollSize,
  type Fish, type Reel, type Treasure,
} from '../../../game/games/fishing';
import { arena, itemSrcs, monIcon7 } from '../../assets';
import { Sprite } from '../Sprite';
import { eul } from '../../../game/battle/josa';
import { GameFrame, useMeta, useSeat, cornerResult, payRound, PRACTICE } from './frame';
import { mini, buzz, useFxOverlay } from '../../miniFx';
import { toast, currentSlot } from '../../store';
import { AnglerBar, FishDexWindow } from './FishDex';
import { SkillWindow } from '../SkillWindow';
import { levelIn, levelUpText, pointsIn, ranksOf } from '../../../game/skills';
import { useBeat, BEAT } from '../../beat';
import { BeatBanner } from '../BeatBanner';

const EMOTE = import.meta.env.BASE_URL + 'town/emote_exclamation.png';
const BOBBER = import.meta.env.BASE_URL + 'balls/pokeball.png';
type Phase = 'idle' | 'charge' | 'wait' | 'bite' | 'reel' | 'got' | 'miss';
interface Caught { cm: number; shiny: boolean; paid: number; record: boolean; free: boolean; perfect: boolean; treasure: Treasure | null }

export function FishingGame({ onClose }: { onClose: () => void }) {
  const meta = useMeta();
  const [phase, setPhase] = useState<Phase>('idle');
  const [fish, setFish] = useState<Fish | null>(null);
  const [caught, setCaught] = useState<Caught | null>(null);
  const [msg, setMsg] = useState('누르고 있다가 떼면 낚싯대를 던져요. 멀리 던질수록 크고 귀한 포켓몬이 잘 걸려요.');
  const [dexOpen, setDexOpen] = useState(false);
  const [skillsOpen, setSkillsOpen] = useState(false);
  const tune = fishTune(ranksOf(meta, 'angler'));
  const [, force] = useState(0);
  const beat = useBeat(); // a pause between the steps (hooked, caught, lost): no input meanwhile
  const reel = useRef<Reel>(newReel());
  const hold = useRef(false);
  const chargeAt = useRef(0);
  const power = useRef(0);
  const treasure = useRef<Treasure | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const landT = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => { clearTimeout(timer.current); clearTimeout(landT.current); }, []);
  // pixelfx effects over the pond (splashes, bubbles in the bar, the catch) and the reel's sound
  const fx = useFxOverlay(mini);
  const fishEl = useRef<HTMLImageElement>(null), chestEl = useRef<HTMLDivElement>(null);
  /** The bobber's spot in the pond's pixels. */
  const bobAt = (): [number, number] => {
    const b = fx.box.current;
    return b ? [b.clientWidth / 2, b.clientHeight * (74 - power.current * 46) / 100] : [0, 0];
  };
  // a cast in the water can't be left by the window: reel it in or let it go (nothing is staked)
  useSeat('fishing', phase === 'wait' || phase === 'bite' || phase === 'reel' ? 0 : null);
  const night = isNight();

  const beginCharge = () => {
    if (phase !== 'idle' && phase !== 'got' && phase !== 'miss') return;
    if (beat.busy()) return;
    const why = blockedWhy(meta, 'fishing');
    if (why) return setMsg(why);
    chargeAt.current = performance.now(); power.current = 0;
    setCaught(null); setPhase('charge'); setMsg('…');
  };
  const cast = () => {
    if (phase !== 'charge') return;
    power.current = castWith(castPower(performance.now() - chargeAt.current), tune);
    updateSlot(s => startPlay(s.meta, 'fishing'));
    const f = drawFish(night, Math.random, power.current);
    setFish(f); setPhase('wait');
    setMsg(power.current > 0.9 ? '쭉 뻗어 나갔다! 최고의 투척!' : power.current > 0.55 ? '멀리 던졌다. 기다려 보자…' : '…');
    sfx('select');
    // the bobber flies out and lands with a splash
    clearTimeout(landT.current);
    landT.current = setTimeout(() => { const [x, y] = bobAt(); fx.play('fish_cast', x, y, 1.6); mini.sound('splash', 0.45); }, 330);
    // Waits that stand still while the explanation is open (the timer ref always holds the live step, so clearTimeout works).
    const later = (fn: () => void, ms: number) => {
      let left = ms;
      const step = () => { if (!howtoOpen()) left -= 100; if (left <= 0) fn(); else timer.current = setTimeout(step, 100); };
      timer.current = setTimeout(step, 100);
    };
    later(() => {
      setPhase('bite'); setMsg('앗! 입질이 왔다! 지금 눌러요!'); sfx('jump');
      const [x, y] = bobAt(); fx.play('fish_bite', x, y + 4, 1.8); mini.sound('splash'); buzz(40);
      later(() => { setPhase('miss'); setMsg('놓쳤다… 너무 늦었어.'); beat.start(BEAT.step, '도망쳤다…'); }, tune.bite);
    }, biteDelay() * tune.delay);
  };
  const strike = () => {
    if (phase === 'wait') { clearTimeout(timer.current); setPhase('miss'); setMsg('너무 일찍 당겼다… 아무것도 없다.'); beat.start(BEAT.step, '아무것도 없다…'); return; }
    if (phase !== 'bite') return;
    clearTimeout(timer.current);
    reel.current = newReel(Math.random, tune); hold.current = false;
    treasure.current = reel.current.chest ? drawTreasure() : null;
    beat.start(BEAT.short, '걸렸다!'); // the line goes tight before the bar starts
    setPhase('reel'); setMsg(`걸렸다! ${MOTION_KO[fish!.motion]}형 포켓몬이다. 초록 막대 안에 붙잡아 두자!`); sfx('confirm'); buzz(25);
  };
  const levelUp = () => {
    sfx('level'); toast(levelUpText('angler', levelIn(currentSlot().meta, 'angler')));
  };
  const giveUp = () => { clearTimeout(timer.current); setPhase('miss'); setMsg('낚싯대를 거뒀다.'); beat.start(BEAT.short); };

  // one press: charge or strike or hold the bar; letting go casts or lowers the bar
  const press = () => {
    if (beat.busy()) return;
    if (phase === 'reel') hold.current = true;
    else if (phase === 'wait' || phase === 'bite') strike();
    else beginCharge();
  };
  const release = () => { hold.current = false; if (phase === 'charge') cast(); };

  // the cast meter
  useEffect(() => {
    if (phase !== 'charge') return;
    let raf = 0;
    const loop = () => { power.current = castPower(performance.now() - chargeAt.current); force(n => n + 1); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  // the bar
  useEffect(() => {
    if (phase !== 'reel' || !fish) return;
    let raf = 0, last = performance.now(), acc = 0, alive = true, chestWas = false, bubble = 0;
    const whir = mini.loop('reel');
    const loop = (now: number) => {
      if (!alive) return;
      acc += howtoOpen() || beat.busy() ? 0 : Math.min(200, now - last); last = now; // paused while its explanation is open
      while (acc >= 1000 / 60) {
        acc -= 1000 / 60;
        const s = reel.current;
        const r = reelStep(s, hold.current, fish.diff, Math.random, fish.motion);
        if (s.chest?.done && !chestWas) { chestWas = true; sfx('buy'); if (chestEl.current) fx.play('fish_treasure', chestEl.current, 0, 1.4); }
        // bubbles rise from the Pokemon while it is held in the bar
        const inside = s.fish >= s.zone - GRACE && s.fish <= s.zone + s.size + GRACE;
        if (inside && ++bubble % 40 === 0 && fishEl.current) fx.play('fish_bubble', fishEl.current, 0, 1.2);
        if (r === 'lost') {
          alive = false; whir.stop(); hold.current = false; setPhase('miss'); setMsg('줄이 끊어졌다… 놓쳐 버렸다!'); beat.start(BEAT.result, '줄이 끊어졌다!');
          let up = false;
          updateSlot(sl => { up = gainFishXp(sl.meta, FISH_XP_LOST); });
          if (up) levelUp();
          const [x, y] = bobAt(); fx.play('fish_snap', x, y, 1.8); mini.sound('snap'); buzz([40, 30, 40]);
          return;
        }
        if (r === 'caught') {
          alive = false; whir.stop(); hold.current = false;
          const perfect = s.perfect, got = s.chest?.done ? treasure.current : null;
          const { cm, ratio } = rollSize(fish.id, Math.random, power.current, perfect, tune.size);
          const shiny = Math.random() < tune.shiny;
          let record = false, first = false, up = false;
          updateSlot(sl => {
            first = !sl.meta.fishDex?.[fish.id]?.n;
            record = noteCatch((sl.meta.fishDex ??= {}), fish.id, cm, shiny);
            up = gainFishXp(sl.meta, fishXp(fish, perfect, !!got));
          });
          const bonus = first ? Math.max(tune.firstMul, tune.recordMul) : record ? tune.recordMul : 1; // a first catch is also a record
          const { paid, free } = payRound('fishing', Math.round(fishPay(fish, ratio, shiny, perfect, tune.perfectMul, tune.pay) * bonus) + Math.round((got?.tp ?? 0) * tune.treasurePay));
          if (up) setTimeout(levelUp, 900);
          setCaught({ cm, shiny, paid, record, free, perfect, treasure: got }); setPhase('got'); beat.start(BEAT.result, perfect ? '퍼펙트!' : '낚았다!'); cornerResult(paid, 0, free);
          const b = fx.box.current, [bx, by] = bobAt();
          fx.play('fish_catch', bx, by + 10, 1.6); mini.sound('reelin'); buzz(30);
          if (b && perfect) setTimeout(() => fx.play('fish_perfect', b.clientWidth / 2, b.clientHeight / 2, 2), 250);
          if (b && shiny) setTimeout(() => fx.play('shiny', b.clientWidth / 2, b.clientHeight / 2, 2), 450);
          setMsg(`${perfect ? '퍼펙트! ' : ''}${shiny ? '✨ 색이 다른 ' : ''}${eul(koSpecies(fish.id))} 낚았다! ${cm}cm${record ? ' · 최고 기록!' : ''}${got ? ` · 보물 ${got.name}!` : ''}`);
          return;
        }
      }
      whir.set(hold.current ? 1 : 0.25);
      force(n => n + 1);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { alive = false; whir.stop(); cancelAnimationFrame(raf); };
  }, [phase, fish]);

  // keys: Space / U / Enter = the same press
  useEffect(() => {
    const isKey = (e: KeyboardEvent) => ['u', ' ', 'enter'].includes(e.key.toLowerCase());
    const down = (e: KeyboardEvent) => {
      if (!isKey(e) || dexOpen || skillsOpen) return;
      e.preventDefault(); e.stopPropagation();
      if (e.repeat && phase !== 'reel') return;
      press();
    };
    const up = (e: KeyboardEvent) => { if (isKey(e)) { e.preventDefault(); release(); } };
    window.addEventListener('keydown', down, true); window.addEventListener('keyup', up, true);
    return () => { window.removeEventListener('keydown', down, true); window.removeEventListener('keyup', up, true); };
  });

  const r = reel.current;
  // where the bobber sits: a farther cast lands higher up the pond picture
  const far = phase === 'charge' ? 0 : power.current;
  const bob = { left: '50%', top: `${74 - far * 46}%` };
  const out = phase === 'reel' && !(r.fish >= r.zone - GRACE && r.fish <= r.zone + r.size + GRACE);
  const chestShown = phase === 'reel' && r.chest && !r.chest.done && r.t >= r.chest.at;
  return (
    <GameFrame id="fishing" onClose={onClose}>
<AnglerBar />
      <div ref={fx.box} className="fish-pond" style={{ backgroundImage: `url(${arena('lake').bg})` }}
        onPointerDown={e => { e.preventDefault(); press(); }}
        onPointerUp={release} onPointerLeave={() => { hold.current = false; if (phase === 'charge') cast(); }} onPointerCancel={release}>
        {fx.layer}
        <BeatBanner beat={beat} />
        {(phase === 'wait' || phase === 'bite' || phase === 'reel') && <>
          <div className={'fish-ripple' + (phase !== 'wait' ? ' bite' : '')} style={bob} />
          <span className={'fish-bobber' + (phase !== 'wait' ? ' pull' : ' fly')} style={{ ...bob, backgroundImage: `url(${BOBBER})` }} />
        </>}
        {phase === 'bite' && <img className="fish-emote" src={EMOTE} alt="!" style={{ left: '50%', top: `calc(${74 - far * 46}% - 40px)` }} />}
        {phase === 'charge' && (
          <div className="fish-cast"><i style={{ height: `${power.current * 100}%`, background: `hsl(${power.current * 120}, 70%, 50%)` }} /><b>투척</b></div>
        )}
        {phase === 'reel' && fish && (
          <div className={'sv-bar' + (out ? ' shake' : '')}>
            <div className="sv-col">
              <div className={'sv-zone' + (out ? '' : ' on')} style={{ bottom: `${r.zone}%`, height: `${r.size}%` }} />
              <img ref={fishEl} className="sv-fish" src={monIcon7(species(fish.id).num)} alt="" style={{ bottom: `calc(${r.fish}% - 14px)` }} />
              {chestShown && (
                <div ref={chestEl} className="sv-chest" style={{ bottom: `calc(${r.chest!.y}% - 12px)` }}>
                  <img src={itemSrcs(treasure.current?.id ?? 'pearl')[0]} alt="" />
                  <i style={{ width: `${r.chest!.got}%` }} />
                </div>
              )}
            </div>
            <div className="sv-meter"><i style={{ height: `${r.line}%`, background: `hsl(${r.line * 1.2}, 75%, 48%)` }} /></div>
            <span className={'sv-reel' + (hold.current ? ' spin' : '')} />
          </div>
        )}
        {phase === 'got' && fish && caught && (
          <div className="fish-got">
            <Sprite species={fish.id} shiny={caught.shiny} size={110} />
            {caught.perfect && <b className="fish-perfect">PERFECT!</b>}
            {caught.treasure && <img className="fish-treasure" src={itemSrcs(caught.treasure.id)[0]} alt={caught.treasure.name} />}
          </div>
        )}
        <span className="fish-hud">{night ? '🌙 밤' : '☀ 낮'}</span>
        {(phase === 'idle' || phase === 'got' || phase === 'miss') && !beat.busy() && <span className="fish-hint">누르고 있다가 떼서 던지기</span>}
        {phase === 'reel' && <span className="fish-hint">누르면 막대가 올라가요</span>}
      </div>
      <b style={{ textAlign: 'center' }}>{msg}{caught ? (caught.free ? PRACTICE : ` (+${caught.paid.toLocaleString()} TP)`) : ''}</b>
      {(phase === 'wait' || phase === 'bite') && <button className="btn primary" disabled={beat.busy()} onClick={strike}>당기기!</button>}
      {phase === 'reel' && <button className="btn small" disabled={beat.busy()} onClick={giveUp}>포기하기</button>}
      {(phase === 'idle' || phase === 'got' || phase === 'miss' || phase === 'charge') && (
        <div className="row" style={{ gap: 6, justifyContent: 'center' }}>
          <button className="btn" onClick={() => setDexOpen(true)}>낚시 도감</button>
          <button className="btn" onClick={() => setSkillsOpen(true)}>낚시 기술{pointsIn(meta, 'angler') > 0 ? ` (+${pointsIn(meta, 'angler')})` : ''}</button>
          <button className="btn primary" disabled={beat.busy()} onPointerDown={e => { e.preventDefault(); beginCharge(); }} onPointerUp={release} onPointerLeave={() => { if (phase === 'charge') cast(); }}>
            {phase === 'charge' ? '떼면 던져요!' : phase === 'idle' ? '낚싯대 던지기' : '다시 던지기'}
          </button>
        </div>
      )}
      {dexOpen && <FishDexWindow onClose={() => setDexOpen(false)} />}
      {skillsOpen && <SkillWindow prof="angler" onClose={() => setSkillsOpen(false)} />}
    </GameFrame>
  );
}
