import { howtoOpen } from '../bits';
// 낚시 (the beach's lake / river / sea, the farm's pond), Stardew Valley style: hold to charge the cast, strike on the
// bite, then the bar (hold to push the green bar up, let go to sink; keep the Pokemon inside until the meter on the right
// is full; a treasure may show up too). Bosses fight their own way (fishing.ts Trait). Rules: game/games/fishing.ts.
import { useEffect, useRef, useState } from 'react';
import { updateSlot } from '../../save';
import { sfx } from '../../audio';
import { koSpecies, species } from '../../../game/dex';
import { shinyCharm } from '../../../game/charm';
import { isNight } from '../../../game/daylight';
import { blockedWhy, startPlay } from '../../../game/games/common';
import {
  biteDelay, ICE_POWER, ICE_DELAY, castPower, castWith, drawFish, drawTreasure, fishPay, fishTune, fishXp, gainFishXp, FISH_XP_LOST,
  GRACE, MOTION_KO, newReel, noteCatch, reelSecs, reelStep, rollSize, gearTune, tackleOf, takeBait, bossesDone, spOf, fishTitle,
  BAITS, BAIT_IDS, POOL_KO, RODS, filletDrop,
  type Fish, type Reel, type Treasure, type Pool, type BaitId,
} from '../../../game/games/fishing';
import { toolTier } from '../../../game/forge';
import { stormOfDay, homeOf, giveItem } from '../../../game/home';
import { mealMult, mealOn } from '../../../game/sandwich';
import { today } from '../../../game/tp';
import { arena, fishIcon, monIcon7 } from '../../assets';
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
import { postFeed } from '../../feed';
import { bossPost } from '../../../game/feed';

const EMOTE = import.meta.env.BASE_URL + 'town/emote_exclamation.png';
const BG: Record<Pool, string> = { lake: 'lake', pond: 'lake', river: 'swamp', sea: 'sea', ice: 'snowy_forest', reef: 'island', lagoon: 'lake' };
/** What a boss does on screen: a line for the event. */
const EV_TEXT: Partial<Record<string, string>> = {
  school: '약어리들이 모여든다! 무리 모습이 되었다!', quake: '지진이다! 막대가 흔들린다!', roar: '갸라도스의 위협! 막대가 움츠러든다…',
  rage: '갸라도스가 화가 나서 날뛰기 시작했다!', ally: '싸리용이 합류했다! 어써러셔가 더 거세진다!', phase2: '가이오가가 원시회귀했다! 파도가 몰아친다!',
  phase3: '근원의 파동! 바다가 갈라질 듯 요동친다!', sing: '라프라스가 노래한다… 막대가 굳어 버렸다!',
};
const BOBBER = import.meta.env.BASE_URL + 'balls/pokeball.png';
type Phase = 'idle' | 'charge' | 'wait' | 'bite' | 'reel' | 'got' | 'miss';
interface Caught { cm: number; shiny: boolean; paid: number; record: boolean; free: boolean; perfect: boolean; treasure: Treasure | null }

export function FishingGame({ onClose, pool = 'pond' }: { onClose: () => void; pool?: Pool }) {
  const meta = useMeta();
  const [phase, setPhase] = useState<Phase>('idle');
  const [fish, setFish] = useState<Fish | null>(null);
  const [caught, setCaught] = useState<Caught | null>(null);
  const [msg, setMsg] = useState('누르고 있다가 떼면 낚싯대를 던져요. 멀리 던질수록 크고 귀한 포켓몬이 잘 걸려요.');
  const [dexOpen, setDexOpen] = useState(false);
  const [skillsOpen, setSkillsOpen] = useState(false);
  const tk = tackleOf(meta), day = today(), storm = stormOfDay(day);
  const geared = gearTune(fishTune(ranksOf(meta, 'angler')), tk.rod, toolTier(meta, 'reel'), tk.use, tk.baitOn && (tk.bait[tk.baitOn] ?? 0) > 0 ? tk.baitOn : null, meta.works?.forge?.engrave?.reel);
  // 낚시 파워 (game/sandwich.ts, 훈제토막 카레): bites come sooner and treasure more often
  const biteOn = mealOn(meta, 'bite');
  const tune = biteOn ? { ...geared, delay: geared.delay * mealMult(meta, 'bite'), treasure: geared.treasure + 0.05 } : geared;
  const [school, setSchool] = useState(false);   // 약어리's school form
  const [ally, setAlly] = useState(false);       // 싸리용 joined 어써러셔
  const [shake, setShake] = useState(0);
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
    if (pool === 'ice') { setCaught(null); cast(true); return; }   // 얼음낚시: the line just drops down the hole
    chargeAt.current = performance.now(); power.current = 0;
    setCaught(null); setPhase('charge'); setMsg('…');
  };
  const cast = (ice = false) => {
    if (phase !== 'charge' && !ice) return;
    power.current = ice ? ICE_POWER : castWith(castPower(performance.now() - chargeAt.current), tune);
    let bait: BaitId | null = null;
    updateSlot(s => { startPlay(s.meta, 'fishing'); bait = takeBait(s.meta, tune.baitKeep); });
    const f = drawFish({ pool, night, power: power.current, rod: tk.rod, bait, lv: levelIn(meta, 'angler'), storm, done: bossesDone(meta, day) });
    setFish(f); setPhase('wait'); setSchool(false); setAlly(false);
    setMsg(ice ? '얼음 구멍에 낚싯줄을 내렸다… 조용히 기다리자.' : power.current > 0.9 ? '쭉 뻗어 나갔다! 최고의 투척!' : power.current > 0.55 ? '멀리 던졌다. 기다려 보자…' : '…');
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
      setPhase('bite'); setMsg(f.boss ? `거대한 그림자가 미끼를 물었다…! ${f.boss.title}! 지금 눌러요!` : '앗! 입질이 왔다! 지금 눌러요!'); sfx('jump');
      const [x, y] = bobAt(); fx.play('fish_bite', x, y + 4, 1.8); mini.sound('splash'); buzz(40);
      later(() => { setPhase('miss'); setMsg('놓쳤다… 너무 늦었어.'); beat.start(BEAT.step, '도망쳤다…'); }, tune.bite);
    }, biteDelay() * tune.delay * (ice ? ICE_DELAY : 1));
  };
  const strike = () => {
    if (phase === 'wait') { clearTimeout(timer.current); setPhase('miss'); setMsg('너무 일찍 당겼다… 아무것도 없다.'); beat.start(BEAT.step, '아무것도 없다…'); return; }
    if (phase !== 'bite') return;
    clearTimeout(timer.current);
    const trait = fish!.boss?.trait;
    reel.current = newReel(Math.random, tune, trait); hold.current = false;
    treasure.current = reel.current.chest ? drawTreasure(Math.random, trait === 'heavy') : null;
    beat.start(fish!.boss ? BEAT.step : BEAT.short, fish!.boss ? fish!.boss.title : '걸렸다!'); // the line goes tight before the bar starts
    setPhase('reel'); setMsg(fish!.boss ? `${fish!.boss.title}! ${fish!.boss.what}` : `걸렸다! ${MOTION_KO[fish!.motion]}형 포켓몬이다. 초록 막대 안에 붙잡아 두자!`); sfx('confirm'); buzz(fish!.boss ? [40, 30, 60] : 25);
  };
  const levelUp = () => {
    sfx('level'); toast(levelUpText('angler', levelIn(currentSlot().meta, 'angler')));
  };
  const giveUp = () => { clearTimeout(timer.current); hold.current = false; setPhase('miss'); setMsg('낚싯대를 거뒀다.'); beat.start(BEAT.short); };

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
        const r = reelStep(s, hold.current, fish.diff, Math.random, fish.motion, fish.boss?.trait);
        if (s.ev && s.ev !== 'slip' && s.ev !== 'lunge') {
          const line = EV_TEXT[s.ev];
          if (line) setMsg(line);
          if (s.ev === 'school') setSchool(true);
          if (s.ev === 'ally') setAlly(true);
          if (s.ev === 'quake' || s.ev === 'pulse' || s.ev === 'phase2' || s.ev === 'phase3' || s.ev === 'roar') { setShake(n => n + 1); buzz(60); mini.sound('splash', 0.6); }
          if (s.ev === 'pulse' && fishEl.current) fx.play('fish_snap', fishEl.current, 0, 1.4);
        }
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
          const { cm, ratio } = rollSize(spOf(fish), Math.random, power.current, perfect, tune.size, !!fish.boss);
          const shiny = !!fish.boss?.shiny || Math.random() < tune.shiny * shinyCharm(meta);
          let record = false, first = false, up = false, fastest = false;
          const secs = reelSecs(s), fillet = filletDrop(!!fish.boss, Math.random());
          updateSlot(sl => {
            if (fillet) giveItem(homeOf(sl.meta), 'good:fillet', fillet);
            first = !sl.meta.fishDex?.[fish.id]?.n;
            const was = sl.meta.fishDex?.[fish.id]?.fast;
            record = noteCatch((sl.meta.fishDex ??= {}), fish.id, cm, shiny, fish.boss ? secs : undefined);
            fastest = !!fish.boss && !first && (was === undefined || secs < was);
            up = gainFishXp(sl.meta, fishXp(fish, perfect, !!got));
            if (fish.boss) tackleOf(sl.meta).boss[fish.id] = day;   // each boss once a day
          });
          const bonus = first || record ? tune.recordMul : 1; // a first catch is also a record
          const { paid, free } = payRound('fishing', Math.round(fishPay(fish, ratio, shiny, perfect, tune.perfectMul, tune.pay * (fish.boss ? tune.bossPay : tune.plainPay)) * bonus) + Math.round((got?.tp ?? 0) * tune.treasurePay * (fish.boss?.trait === 'heavy' ? 2 : 1)));
          if (up) setTimeout(levelUp, 900);
          setCaught({ cm, shiny, paid, record, free, perfect, treasure: got }); setPhase('got'); beat.start(BEAT.result, perfect ? '퍼펙트!' : '낚았다!'); cornerResult(paid, 0, free);
          const b = fx.box.current, [bx, by] = bobAt();
          fx.play('fish_catch', bx, by + 10, 1.6); mini.sound('reelin'); buzz(30);
          if (b && perfect) setTimeout(() => fx.play('fish_perfect', b.clientWidth / 2, b.clientHeight / 2, 2), 250);
          if (b && shiny) setTimeout(() => fx.play('shiny', b.clientWidth / 2, b.clientHeight / 2, 2), 450);
          setMsg(`${perfect ? '퍼펙트! ' : ''}${shiny && !fish.boss?.shiny ? '✨ 색이 다른 ' : ''}${eul(fishTitle(fish, koSpecies))} 낚았다! ${cm}cm${record ? ' · 최고 기록!' : ''}${fish.boss ? ` · ${secs}초${fastest ? ' (최단 기록!)' : ''}` : ''}${got ? ` · 보물 ${got.name}!` : ''}${fillet ? ` · 훈제토막 ${fillet}개` : ''}`);
          if (fish.boss && (first || record || fastest)) postFeed([bossPost(fish.id, cm, secs)]);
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
    <GameFrame id="fishing" onClose={onClose} quit={{ text: `낚싯줄을 거둘까요?\n${phase === 'reel' ? '걸린 포켓몬은 놓쳐요. ' : ''}${tk.baitOn ? '쓴 미끼는 돌아오지 않아요.' : phase === 'reel' ? '' : '잃는 것은 없어요.'}`, on: giveUp }}>
<AnglerBar />
      <div ref={fx.box} key={shake} className={'fish-pond' + (shake ? ' quake' : '') + (storm && pool === 'sea' ? ' storm' : '')} style={{ backgroundImage: `url(${arena(BG[pool]).bg})` }}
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
              <img ref={fishEl} className={'sv-fish' + (fish.boss ? ' boss' : '') + (school ? ' school' : '')} src={monIcon7(species(spOf(fish)).num)} alt=""
                style={{ bottom: `calc(${r.fish}% - 14px)`, opacity: r.shown ? 1 : 0 }} />
              {ally && <img className="sv-ally" src={monIcon7(species('tatsugiri').num)} alt="" style={{ bottom: `calc(${r.fish}% + 12px)` }} />}
              {chestShown && (
                <div ref={chestEl} className="sv-chest" style={{ bottom: `calc(${r.chest!.y}% - 12px)` }}>
                  <img src={fishIcon(treasure.current?.id ?? 'pearl')} alt="" />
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
            <Sprite species={school ? 'wishiwashischool' : spOf(fish)} shiny={caught.shiny} size={fish.boss ? 140 : 110} />
            {caught.perfect && <b className="fish-perfect">PERFECT!</b>}
            {caught.treasure && <img className="fish-treasure" src={fishIcon(caught.treasure.id)} alt={caught.treasure.name} />}
          </div>
        )}
        <span className="fish-hud">{POOL_KO[pool]} · {night ? '🌙 밤' : '☀ 낮'}{storm ? ' · ⛈ 폭풍우' : ''} · {RODS[tk.rod]!.name}</span>
        {(phase === 'idle' || phase === 'got' || phase === 'miss') && !beat.busy() && <span className="fish-hint">{pool === 'ice' ? '누르면 낚싯줄을 내려요' : '누르고 있다가 떼서 던지기'}</span>}
        {phase === 'reel' && <span className="fish-hint">누르면 막대가 올라가요</span>}
      </div>
      <b style={{ textAlign: 'center' }}>{msg}{caught ? (caught.free ? PRACTICE : ` (+${caught.paid.toLocaleString()} TP)`) : ''}</b>
      {(phase === 'wait' || phase === 'bite') && <button className="btn primary" disabled={beat.busy()} onClick={strike}>당기기!</button>}
      {(phase === 'idle' || phase === 'got' || phase === 'miss') && <BaitPicker />}
      {(phase === 'idle' || phase === 'got' || phase === 'miss' || phase === 'charge') && (
        <div className="row" style={{ gap: 6, justifyContent: 'center' }}>
          <button className="btn" onClick={() => setDexOpen(true)}>낚시 도감</button>
          <button className="btn" onClick={() => setSkillsOpen(true)}>낚시 기술{pointsIn(meta, 'angler') > 0 ? ` (+${pointsIn(meta, 'angler')})` : ''}</button>
          <button className="btn primary" disabled={beat.busy()} onPointerDown={e => { e.preventDefault(); beginCharge(); }} onPointerUp={release} onPointerLeave={() => { if (phase === 'charge') cast(); }}>
            {phase === 'charge' ? '떼면 던져요!' : pool === 'ice' ? (phase === 'idle' ? '낚싯줄 내리기' : '다시 내리기') : phase === 'idle' ? '낚싯대 던지기' : '다시 던지기'}
          </button>
        </div>
      )}
      {dexOpen && <FishDexWindow onClose={() => setDexOpen(false)} />}
      {skillsOpen && <SkillWindow prof="angler" onClose={() => setSkillsOpen(false)} />}
    </GameFrame>
  );
}

/** The bait on the hook: one of those bought (used up a cast at a time), or none. */
function BaitPicker() {
  const meta = useMeta(), t = tackleOf(meta);
  const have = BAIT_IDS.filter(id => (t.bait[id] ?? 0) > 0);
  if (!have.length) return <span className="muted" style={{ textAlign: 'center', fontSize: 12 }}>미끼 없음 · 낚시의 집에서 살 수 있어요</span>;
  const on = t.baitOn && (t.bait[t.baitOn] ?? 0) > 0 ? t.baitOn : null;
  const set = (id: BaitId | null) => { sfx('select'); updateSlot(s => { tackleOf(s.meta).baitOn = id; }); };
  return (
    <div className="row fish-baits" style={{ gap: 4, justifyContent: 'center', flexWrap: 'wrap' }}>
      <button className={'btn small' + (on ? '' : ' primary')} onClick={() => set(null)}>미끼 없이</button>
      {have.map(id => (
        <button key={id} className={'btn small' + (on === id ? ' primary' : '')} onClick={() => set(id)} title={BAITS[id].what}>
          <img src={fishIcon(BAITS[id].icon)} alt="" /> {BAITS[id].name} ×{t.bait[id]}
        </button>
      ))}
    </div>
  );
}
