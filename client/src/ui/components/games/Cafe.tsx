import { howtoOpen } from '../bits';
// 포켓몬 카페: one shift (영업) at the counter. Customers sit down with an order; put its ingredients on the tray (bins:
// tap or keys 1-0, berries Q-T) and serve (tap the customer, or Space/Enter = the customer the tray fits). A berry of the
// flavour the customer's nature likes earns a bigger tip. Rules: game/games/cafe.ts. Opened from the house kitchen (and
// for now from TownLobby's corner key 'cafe').
import { useEffect, useRef, useState } from 'react';
import { updateSlot } from '../../save';
import { sfx } from '../../audio';
import { koNature } from '../../../game/dex';
import { eul } from '../../../game/battle/josa';
import { blockedWhy, startPlay, isPractice } from '../../../game/games/common';
import {
  addToTray, bestSeatFor, BASE_INGREDIENTS, BERRIES, BERRY_FLAVOR, clearTray, closeShift, dishOf, FLAVOR_BERRY, FLAVOR_KO, ICONED, INGREDIENT_KO,
  isBerry, natureTaste, newShift, serve, SHIFT_MS, tick, trayTowards, trayFits, type CafeState, type FarmCrop, type Ingredient,
  isCrop,
} from '../../../game/games/cafe';
import { Sprite } from '../Sprite';
import { Kbd } from '../Kbd';
import { mini, buzz } from '../../miniFx';
import { GameFrame, useMeta, useSeat, cornerResult, payRound, PRACTICE } from './frame';
import { currentSlot } from '../../store';
import './cafe.css';
import { chefTune, noteShift } from '../../../game/chef';
import { levelUpText } from '../../../game/skills';
import { ProfBar } from '../SkillWindow';
import { toast } from '../../store';

const ICON = (id: Ingredient) => `${import.meta.env.BASE_URL}cafe/${id}.png`;
const BIN_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
const BERRY_KEYS = ['Q', 'W', 'E', 'R', 'T'];
type Phase = 'idle' | 'open' | 'done';
interface Pop { id: number; seat: number; text: string; sub?: string; kind: 'good' | 'love' | 'bad' }
interface Result { earned: number; paid: number; free: boolean; served: number; lost: number; liked: number; best: number; used: Partial<Record<FarmCrop, number>>; xp: number; fresh: number }

/** An ingredient's icon (a real bag icon, tools/cafe.py), or its name where the games have none. */
function Ing({ id, size = 24, done }: { id: Ingredient; size?: number; done?: boolean }) {
  return ICONED.has(id)
    ? <img className={'cafe-ing' + (done ? ' done' : '')} src={ICON(id)} alt={INGREDIENT_KO[id].name} title={INGREDIENT_KO[id].name} style={{ width: size, height: size }} draggable={false} />
    : <span className={'cafe-ing txt' + (done ? ' done' : '')} title={INGREDIENT_KO[id].name} style={{ minWidth: size, height: size }}>{INGREDIENT_KO[id].short}</span>;
}

// The pantry is read fresh at every opening (`pantry()`), and each crop leaves the basket the moment its dish is served
// (`onPantryUsed`), so a reload mid-shift can't hand the same crops out again.
export function CafeGame({ onClose, pantry, onPantryUsed }: { onClose: () => void; pantry?: () => Record<string, number>; onPantryUsed?: (used: Partial<Record<FarmCrop, number>>) => void }) {
  const meta = useMeta();
  const [phase, setPhase] = useState<Phase>('idle');
  const [result, setResult] = useState<Result | null>(null);
  const [msg, setMsg] = useState('');
  const [sel, setSel] = useState(0);
  const [pops, setPops] = useState<Pop[]>([]);
  const [, force] = useState(0);
  const shift = useRef<CafeState>(newShift(1, pantry?.()));
  const reported = useRef<Partial<Record<FarmCrop, number>>>({});
  const popId = useRef(0);
  const s = shift.current;
  // a shift in progress can't be left by the window (영업 마치기 ends it and pays); a reload pays what was earned
  useSeat('cafe', phase === 'open' ? s.earned : null);

  const pop = (seat: number, text: string, kind: Pop['kind'], sub?: string) => {
    const id = ++popId.current;
    setPops(p => [...p.filter(x => x.seat !== seat), { id, seat, text, sub, kind }]);
    setTimeout(() => setPops(p => p.filter(x => x.id !== id)), 1300);
  };

  const open = () => {
    const why = blockedWhy(meta, 'cafe');
    if (why) return setMsg(why);
    updateSlot(sl => startPlay(sl.meta, 'cafe'));
    // A practice shift (past today's cap) pays nothing, so the farm's goods stay in the basket.
    shift.current = newShift(undefined, isPractice(currentSlot().meta, 'cafe') ? undefined : pantry?.(), chefTune(currentSlot().meta).cafe);
    reported.current = {};
    setResult(null); setPops([]); setSel(0); setPhase('open');
    setMsg('어서 오세요! 손님이 오면 주문대로 재료를 쟁반에 담아 내주세요.');
    sfx('door');
  };
  // Crops served since the last report leave the basket now.
  const reportUsed = () => {
    const sh = shift.current, delta: Partial<Record<FarmCrop, number>> = {};
    for (const [k, n] of Object.entries(sh.used) as [FarmCrop, number][]) {
      const d = n - (reported.current[k] ?? 0);
      if (d > 0) { delta[k] = d; reported.current[k] = n; }
    }
    if (Object.keys(delta).length) onPantryUsed?.(delta);
  };
  const endedAt = useRef(0);
  const finish = () => {
    endedAt.current = performance.now();
    const sh = shift.current;
    if (phase !== 'open') return;
    closeShift(sh);
    const { paid, free } = payRound('cafe', sh.earned);
    reportUsed();
    let cook = { lv: 0, xp: 0, fresh: 0 };
    if (sh.served) updateSlot(sl => { cook = noteShift(sl.meta, sh); });
    if (cook.lv) { sfx('level'); toast(levelUpText('chef', cook.lv)); }
    setResult({ xp: cook.xp, fresh: cook.fresh, earned: sh.earned, paid, free, served: sh.served, lost: sh.lost, liked: sh.liked, best: sh.bestCombo, used: sh.used });
    setPhase('done');
    cornerResult(paid, 0, free && sh.earned > 0);
    setMsg(sh.t >= SHIFT_MS ? '영업 끝! 오늘도 수고했어요.' : '가게 문을 닫았어요.');
  };

  // the shift's clock
  useEffect(() => {
    if (phase !== 'open') return;
    let raf = 0, last = performance.now(), shown = 0;
    const loop = (now: number) => {
      const dt = howtoOpen() ? 0 : Math.min(250, now - last); last = now; // paused while its explanation is open
      const sh = shift.current;
      for (const e of tick(sh, dt)) {
        if (e.kind === 'arrive') sfx('select');
        if (e.kind === 'leave') { pop(e.seat, '너무 오래 기다렸어…', 'bad'); mini.sound('lose', 0.45); }
        if (e.kind === 'close') { finish(); return; }
      }
      if (now - shown > 90) { shown = now; force(n => n + 1); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const add = (i: Ingredient) => {
    if (phase !== 'open') return;
    if (addToTray(s, i)) { mini.sound('card', 0.5); force(n => n + 1); return; }
    sfx('error');
    setMsg(isBerry(i) && s.tray.some(isBerry) ? '열매 토핑은 하나만 올릴 수 있어요.' : '쟁반이 꽉 찼어요. 내주거나 비워 주세요.');
  };
  const clear = () => { if (phase === 'open' && s.tray.length) { clearTray(s); sfx('select'); force(n => n + 1); } };
  const serveTo = (seat: number) => {
    if (phase !== 'open') return;
    const r = serve(s, seat);
    if (!r.ok) {
      if (r.why === 'empty') { setSel(seat); setMsg('쟁반이 비어 있어요. 주문한 재료부터 담아 주세요.'); return; }
      if (r.why === 'nobody') return;
      if (r.why === 'forgiven') { sfx('error'); pop(seat, '이건 아닌데…', 'bad', '다시 해 주세요'); setMsg('손님이 한 번은 참아 줬어요! 다시 담아 주세요.'); force(n => n + 1); return; }
      pop(seat, '이건 주문한 게 아니야!', 'bad'); mini.sound('lose', 0.6); buzz(40);
      setMsg(`손님은 ${eul(dishOf(r.c!.dish).name)} 주문했어요. 화가 나서 나가 버렸어요… 연속 서빙이 끊겼어요.`);
      force(n => n + 1);
      return;
    }
    reportUsed();
    const p = r.pay;
    const picky = !!natureTaste(r.c.nature);
    pop(seat, `+${p.total} TP`, p.mood === 'liked' ? 'love' : p.mood === 'disliked' ? 'bad' : 'good',
      p.mood === 'liked' ? (picky ? '♥ 좋아하는 맛!' : '♥ 맛있어!') : p.mood === 'disliked' ? '윽, 싫어하는 맛…' : undefined);
    if (p.mood === 'liked') mini.sound('shine', 0.6);
    mini.sound('coin', 0.6); buzz(15);
    setMsg(s.combo >= 3 ? `${s.combo}연속 서빙! 팁이 늘어나요.` : '');
    force(n => n + 1);
  };
  /** Space / Enter / the 내주기 button: the chosen customer if the tray fits, else whoever it fits. */
  const serveBest = () => {
    if (phase !== 'open') return;
    if (!s.tray.length) return setMsg('쟁반이 비어 있어요. 주문한 재료부터 담아 주세요.');
    const seat = bestSeatFor(s, sel);
    if (seat < 0) { sfx('error'); return setMsg('쟁반에 담긴 것과 맞는 주문이 없어요. 비우고 다시 담아 보세요.'); }
    setSel(seat);
    serveTo(seat);
  };
  const moveSel = (d: number) => {
    const occ = s.seats.map((c, i) => (c ? i : -1)).filter(i => i >= 0);
    if (!occ.length) return;
    const k = occ.indexOf(sel);
    setSel(occ[((k < 0 ? (d > 0 ? -1 : 0) : k) + d + occ.length) % occ.length]!);
  };

  const bins: Ingredient[] = [...BASE_INGREDIENTS, ...s.crops];
  // keys: 1-0 bins, Q-T berries, arrows / Tab pick a customer, Space / Enter serve, Backspace clear
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.length === 1 ? e.key.toUpperCase() : e.key;
      let used = true;
      if (phase === 'open') {
        const b = BIN_KEYS.indexOf(k), q = BERRY_KEYS.indexOf(k);
        if (b >= 0 && bins[b]) add(bins[b]!);
        else if (q >= 0) add(BERRIES[q]!);
        else if (k === 'ArrowLeft' || (k === 'Tab' && e.shiftKey)) moveSel(-1);
        else if (k === 'ArrowRight' || k === 'Tab') moveSel(1);
        else if (k === ' ' || k === 'Enter') { if (!e.repeat) serveBest(); }
        else if (k === 'Backspace' || k === 'Delete') clear();
        else used = false;
      } else if ((k === ' ' || k === 'Enter') && !e.repeat && !(document.activeElement instanceof HTMLButtonElement) && performance.now() - endedAt.current > 1500) open(); // not the serving press that ran over the end
      else used = false;
      if (used) { e.preventDefault(); e.stopPropagation(); }
    };
    window.addEventListener('keydown', down, true);
    return () => window.removeEventListener('keydown', down, true);
  });

  const left = Math.max(0, SHIFT_MS - s.t);
  const clock = `${Math.floor(left / 60000)}:${String(Math.floor((left % 60000) / 1000)).padStart(2, '0')}`;
  const crops = Object.entries(phase === 'open' ? s.pantry : pantry?.() ?? {}).filter(([k, n]) => n > 0 && isCrop(k));

  return (
    <GameFrame id="cafe" onClose={onClose}>
      {phase === 'idle' && (
        <div className="cafe-intro">
          <div className="cafe-intro-mons">
            {['pikachu', 'eevee', 'munchlax', 'alcremie'].map(m => <Sprite key={m} species={m} size={64} />)}
          </div>
          <b>포켓몬 카페에 어서 오세요!</b>
          <ProfBar prof="chef" />
          <span>손님 포켓몬이 자리에 앉아 주문을 해요. 재료를 눌러 쟁반에 담고, 손님을 눌러 내주세요.</span>
          <span>빨리 낼수록 팁이 크고, 성격이 <b className="love">좋아하는 맛</b>의 열매를 올리면 팁이 더 커져요. <b className="bad">싫어하는 맛</b>은 팁이 깎여요.</span>
          <span>주문을 틀리거나 너무 기다리게 하면 손님이 나가고 연속 서빙이 끊겨요. 영업은 3분 30초, 갈수록 바빠져요.</span>
          {crops.length > 0 && <span className="cafe-crops">가져온 재료: {crops.map(([k, n]) => `${INGREDIENT_KO[k as FarmCrop]?.name ?? k} ${n}개`).join(', ')} · 특별 메뉴가 나와요!</span>}
        </div>
      )}

      {phase === 'open' && <>
        <div className="cafe-hud">
          <span className="cafe-clock"><i style={{ width: `${(left / SHIFT_MS) * 100}%` }} /><b>⏱ {clock}</b></span>
          <span className="chip">번 TP {s.earned.toLocaleString()}</span>
          {s.combo >= 2 && <span className="chip cafe-combo">{s.combo}연속</span>}
        </div>
        <div className="cafe-room">
          {s.seats.map((c, i) => {
            const d = c ? dishOf(c.dish) : null;
            const taste = c ? natureTaste(c.nature) : null;
            const frac = c ? Math.max(0, 1 - c.waited / c.patience) : 0;
            const fits = c && s.tray.length ? trayFits(s.tray, c) : false;
            const toward = c && s.tray.length ? trayTowards(s.tray, c) : false;
            // ticks: which of the recipe's ingredients are on the tray
            const have = s.tray.slice();
            return (
              <button key={i} type="button" className={'cafe-seat' + (c ? '' : ' empty') + (sel === i && c ? ' sel' : '') + (fits ? ' fits' : toward ? ' toward' : '')}
                onClick={() => (c ? serveTo(i) : undefined)} aria-label={c && d ? `${i + 1}번 손님: ${d.name}` : `${i + 1}번 빈 자리`}>
                {c && d ? <>
                  <span className="cafe-bubble" key={c.uid}>
                    <b className="cafe-dish">{d.name}{d.crop ? ' ✦' : ''}</b>
                    <span className="cafe-recipe">{d.recipe.map((x, j) => { const k = have.indexOf(x); if (k >= 0) have.splice(k, 1); return <Ing key={j} id={x} size={22} done={k >= 0} />; })}</span>
                    <span className="cafe-taste">
                      <span className="muted">{koNature(c.nature)}</span>
                      {taste ? <>
                        <span className="love" title={`좋아하는 맛: ${FLAVOR_KO[taste.likes]}`}>♥<Ing id={FLAVOR_BERRY[taste.likes]} size={15} /></span>
                        <span className="bad" title={`싫어하는 맛: ${FLAVOR_KO[taste.dislikes]}`}>✕<Ing id={FLAVOR_BERRY[taste.dislikes]} size={15} /></span>
                      </> : <span className="muted" title="어떤 열매든 조금 좋아해요">♥ 아무거나</span>}
                    </span>
                  </span>
                  <span className="cafe-mon" key={'m' + c.uid}><Sprite species={c.species} size={60} fit /></span>
                  <span className="cafe-patience"><i style={{ width: `${frac * 100}%`, background: frac > 0.5 ? '#43c467' : frac > 0.25 ? '#f2b631' : '#e2483d' }} /></span>
                </> : <span className="cafe-stool">빈 자리</span>}
                {pops.filter(p => p.seat === i).map(p => <span key={p.id} className={'cafe-pop ' + p.kind}>{p.text}{p.sub && <small>{p.sub}</small>}</span>)}
              </button>
            );
          })}
        </div>
        <div className="cafe-counter">
          <div className="cafe-tray" aria-label="쟁반">
            {s.tray.length ? s.tray.map((x, j) => <Ing key={j} id={x} size={30} />) : <span className="muted">쟁반이 비어 있어요</span>}
          </div>
          <div className="row" style={{ gap: 6 }}>
            <button className="btn small" onClick={clear} disabled={!s.tray.length}><Kbd k="⌫" />비우기</button>
            <button className="btn primary" onClick={serveBest} disabled={!s.tray.length}><Kbd k="Space" />내주기</button>
          </div>
        </div>
        <div className="cafe-bins">
          {bins.map((x, j) => (
            <button key={x} type="button" className={'cafe-bin' + (s.crops.includes(x as FarmCrop) ? ' crop' : '')} onClick={() => add(x)}
              disabled={s.crops.includes(x as FarmCrop) && (s.pantry[x as FarmCrop] ?? 0) <= 0}>
              <Kbd k={BIN_KEYS[j]!} />
              <Ing id={x} size={30} />
              <span>{INGREDIENT_KO[x].short}{s.crops.includes(x as FarmCrop) ? ` ${s.pantry[x as FarmCrop] ?? 0}` : ''}</span>
            </button>
          ))}
        </div>
        <div className="cafe-bins berries">
          {BERRIES.map((b, j) => (
            <button key={b} type="button" className="cafe-bin berry" onClick={() => add(b)}>
              <Kbd k={BERRY_KEYS[j]!} />
              <Ing id={b} size={24} />
              <span>{FLAVOR_KO[BERRY_FLAVOR[b]]}</span>
            </button>
          ))}
        </div>
        <span className="muted cafe-keys"><Kbd k="←→" />손님 고르기</span>
      </>}

      {phase === 'done' && result && (
        <div className="cafe-intro">
          <b className="cafe-total">{result.free ? `번 TP ${result.earned.toLocaleString()}${PRACTICE}` : `+${result.paid.toLocaleString()} TP`}</b>
          <span>서빙 {result.served}명 · 놓친 손님 {result.lost}명 · 최고 {result.best}연속 · 좋아하는 맛 {result.liked}번</span>
          {result.xp > 0 && <span>요리사 경험치 +{result.xp}{result.fresh ? ` · 요리 도감 새 메뉴 ${result.fresh}개` : ''}</span>}
          {Object.keys(result.used).length > 0 && <span className="cafe-crops">쓴 재료: {Object.entries(result.used).map(([k, n]) => `${INGREDIENT_KO[k as FarmCrop].name} ${n}개`).join(', ')}</span>}
        </div>
      )}

      {msg && <b className="cafe-msg">{msg}</b>}
      {phase === 'open'
        ? <button className="btn small" onClick={finish}>영업 마치기</button>
        : <button className="btn primary" onClick={open}><Kbd k="Space" />{phase === 'idle' ? '영업 시작' : '다시 영업하기'}</button>}
    </GameFrame>
  );
}
