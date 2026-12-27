// 루브도의 그림 맞히기 (the Game Corner's 퍼즐 게임기): rules in game/games/sketch.ts. The picture is the game's own sprite, shown through brush
// strokes: each stroke is a window onto it, blocky at first and sharp at the end.
import { useEffect, useRef, useState } from 'react';
import { startPlay } from '../../../game/games/common';
import { SK_EXTRA, SK_ROUNDS, SK_TIME, sameName, sketchPay, sketchPoints, sketchRun, sketchStrokes, type SketchMode, type Stroke } from '../../../game/games/sketch';
import { koSpecies } from '../../../game/dex';
import { iga } from '../../../game/battle/josa';
import { monStatic } from '../../assets';
import { playCry, sfx } from '../../audio';
import { holdInput } from '../../inputGuard';
import { updateSlot } from '../../save';
import { howtoOpen } from '../bits';
import { Sprite } from '../Sprite';
import { cornerResult, GameFrame, payRound, useMeta, useSeat } from './frame';
import { askYes } from '../../ask';

const PX = 384, PAPER = '#fbf6e8';
const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = no; i.src = src; });
/** The picture cropped to the Pokemon and set in the middle of a square, at PX size and at each layer's coarseness. */
async function pictures(mon: string): Promise<Map<number, HTMLCanvasElement>> {
  const img = await load(monStatic(mon)), W = img.naturalWidth, H = img.naturalHeight;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, W, H).data;
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3]! > 20) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const w = Math.max(1, x1 - x0 + 1), h = Math.max(1, y1 - y0 + 1), s = Math.max(w, h) * 1.08, out = new Map<number, HTMLCanvasElement>();
  for (const fine of [5, 11, 24, 96]) {
    const small = document.createElement('canvas'); small.width = small.height = fine === 96 ? PX : fine;
    const k = small.width / s, a = small.getContext('2d')!; a.fillStyle = PAPER; a.fillRect(0, 0, small.width, small.width); a.imageSmoothingEnabled = fine !== 96; a.imageSmoothingQuality = 'high';
    a.drawImage(c, x0, y0, w, h, ((s - w) / 2) * k, ((s - h) / 2) * k, w * k, h * k);
    const big = document.createElement('canvas'); big.width = big.height = PX; const b = big.getContext('2d')!; b.imageSmoothingEnabled = fine !== 96; b.drawImage(small, 0, 0, PX, PX); out.set(fine, big);
  }
  return out;
}
function brush(g: CanvasRenderingContext2D, s: Stroke, from: HTMLCanvasElement) {
  g.save(); g.beginPath();
  const cx = s.x * PX, cy = s.y * PX, l = s.l * PX, w = s.w * PX, cos = Math.cos(s.a), sin = Math.sin(s.a), at = (u: number, v: number): [number, number] => [cx + u * cos - v * sin, cy + u * sin + v * cos];
  // ragged ends, as a brush leaves them
  const N = 6; g.moveTo(...at(-l / 2, -w / 2));
  for (let i = 0; i <= N; i++) g.lineTo(...at(l / 2 + (i % 2 ? w * 0.18 : 0), -w / 2 + (w * i) / N));
  for (let i = N; i >= 0; i--) g.lineTo(...at(-l / 2 - (i % 2 ? w * 0.18 : 0), -w / 2 + (w * i) / N));
  g.closePath(); g.clip(); g.drawImage(from, 0, 0); g.restore();
}

interface Run { mode: SketchMode; rounds: { mon: string; choices: string[] }[]; i: number; got: number[] }
export function SketchGame({ onClose }: { onClose: () => void }) {
  const meta = useMeta(), best = meta.sketch ?? {};
  const [run, setRun] = useState<Run | null>(null), [end, setEnd] = useState<{ run: Run; paid: number; best: boolean } | null>(null);
  const [tried, setTried] = useState<string[]>([]), [shown, setShown] = useState<number | null>(null), [ready, setReady] = useState(false), [say, setSay] = useState(''), [text, setText] = useState('');
  const cv = useRef<HTMLCanvasElement>(null), bar = useRef<HTMLDivElement>(null), worth = useRef<HTMLSpanElement>(null), clock = useRef(0), missed = useRef(0), over = useRef(false), box = useRef<HTMLInputElement>(null);
  const sum = (r: Run) => r.got.reduce((a, b) => a + b, 0);
  useSeat('sketch', run ? sketchPay(sum(run)) : null);
  const now = run?.rounds[run.i];

  const settle = (points: number) => {
    if (over.current || !run) return;
    over.current = true; holdInput(350); setShown(points); setRun({ ...run, got: [...run.got, points] });
    if (points) sfx('confirm'); else sfx('error');
    playCry(now!.mon);
  };
  const settleRef = useRef(settle); settleRef.current = settle;
  useEffect(() => {
    if (!run || !now) return;
    let live = true, raf = 0, last = 0, done = 0, pics: Map<number, HTMLCanvasElement> | null = null;
    const strokes = sketchStrokes(), g = cv.current!.getContext('2d')!, mode = run.mode;
    clock.current = 0; missed.current = 0; over.current = false; setTried([]); setShown(null); setReady(false); setSay(''); setText('');
    g.fillStyle = PAPER; g.fillRect(0, 0, PX, PX);
    const frame = (t: number) => {
      if (!live) return;
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.1, (t - last) / 1000); last = t;
      if (!pics) return;
      if (over.current) { if (done < strokes.length + 1) { g.drawImage(pics.get(96)!, 0, 0); done = strokes.length + 1; } return; }
      if (howtoOpen() || document.hidden) return;
      clock.current += dt;
      for (; done < strokes.length && strokes[done]!.at * SK_TIME <= clock.current; done++) brush(g, strokes[done]!, pics.get(strokes[done]!.fine)!);
      if (bar.current) bar.current.style.width = `${Math.max(0, 100 - (clock.current / (SK_TIME + SK_EXTRA)) * 100)}%`;
      if (worth.current) worth.current.textContent = `${sketchPoints(clock.current, missed.current, mode)}점`;
      if (clock.current >= SK_TIME + SK_EXTRA) settleRef.current(0);
    };
    void pictures(now.mon).then(p => { if (live) { pics = p; setReady(true); box.current?.focus(); } }).catch(() => { if (live) setSay('그림을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.'); });
    raf = requestAnimationFrame(frame);
    return () => { live = false; cancelAnimationFrame(raf); };
  }, [run?.rounds, run?.i]);

  const start = (mode: SketchMode) => { updateSlot(s => startPlay(s.meta, 'sketch')); setEnd(null); setRun({ mode, rounds: sketchRun(), i: 0, got: [] }); };
  const guess = (id: string | null) => {
    if (!run || !now || !ready || over.current) return;
    if (id === now.mon) return settle(sketchPoints(clock.current, missed.current, run.mode));
    missed.current++; sfx('error'); if (id) setTried(t => [...t, id]);
    if (run.mode === 'pick' && missed.current >= now.choices.length - 1) settle(0);
  };
  const close = (r: Run) => {
    const total = sum(r), full = r.got.length === SK_ROUNDS, was = meta.sketch?.[r.mode] ?? 0, { paid } = payRound('sketch', sketchPay(total), full && total >= 700);
    if (total > was) updateSlot(s => { (s.meta.sketch ??= {})[r.mode] = total; });
    cornerResult(paid); setRun(null); setEnd({ run: r, paid, best: total > was && was > 0 });
  };
  const next = () => { if (!run) return; if (run.i + 1 < SK_ROUNDS) setRun({ ...run, i: run.i + 1 }); else close(run); };
  const quit = async () => { if (run && (await askYes(`여기서 마칠까요? 지금까지 얻은 ${sum(run)}점만큼 (${sketchPay(sum(run)).toLocaleString()} TP) 받아요.`))) close(run); };

  return (
    <GameFrame id="sketch" onClose={onClose} wide>
      {run && now ? <div className="sk-play">
        <div className="sk-easel"><canvas ref={cv} width={PX} height={PX} /><div className="sk-time"><div ref={bar} /></div></div>
        <div className="col" style={{ gap: 10, minWidth: 0 }}>
          <div className="spread" style={{ flexWrap: 'wrap', gap: 6 }}><b>{run.i + 1} / {SK_ROUNDS}번째 그림</b><span className="row" style={{ gap: 6 }}>{shown === null && <span className="chip">지금 맞히면 <b ref={worth}>100점</b></span>}<span className="chip">합계 {sum(run)}점</span></span></div>
          <div className="row" style={{ gap: 10 }}><span style={{ flex: 'none' }}><Sprite species="smeargle" size={84} /></span><span style={{ flex: 1 }}>{say || (shown === null ? (ready ? '무엇을 그리고 있을까요?' : '붓을 고르는 중…') : shown ? `정답! ${koSpecies(now.mon)}, ${shown}점!` : `아쉬워요. 정답은 ${koSpecies(now.mon)}!`)}</span></div>
          {shown !== null || say ? <button className="btn primary" data-numkeys onClick={next}>{run.i + 1 < SK_ROUNDS ? '다음 그림' : '결과 보기'}</button>
            : run.mode === 'pick' ? <div className="sk-names" data-numkeys>{now.choices.map(id => <button key={id} className="btn" disabled={!ready || tried.includes(id)} onClick={() => guess(id)}>{koSpecies(id)}</button>)}</div>
            : <form className="row" style={{ gap: 6 }} onSubmit={e => { e.preventDefault(); const v = text.trim(); if (!v) return; const ok = sameName(v, koSpecies(now.mon)); guess(ok ? now.mon : null); if (!ok) { setTried(t => [...t, v]); setText(''); } }}>
                <input ref={box} value={text} onChange={e => setText(e.target.value)} placeholder="포켓몬 이름" disabled={!ready} style={{ flex: 1, minWidth: 0 }} /><button className="btn primary" disabled={!ready}>맞히기</button></form>}
          {run.mode === 'write' && tried.length > 0 && shown === null && <span className="muted" style={{ fontSize: 12 }}>아니었던 이름: {tried.join(', ')}</span>}
          <button className="btn" style={{ alignSelf: 'flex-end' }} onClick={quit}>그만두기</button>
        </div>
      </div> : end ? <div className="col" style={{ gap: 10, alignItems: 'center' }}>
        <h2>{sum(end.run)}점{end.best ? ' · 최고 기록 경신!' : ''}</h2>
        <div className="sk-wall">{end.run.got.map((p, i) => <div key={i} className="col" style={{ alignItems: 'center', gap: 2 }}><Sprite species={end.run.rounds[i]!.mon} size={64} /><span style={{ fontSize: 12 }}>{koSpecies(end.run.rounds[i]!.mon)}</span><b className={p ? '' : 'muted'}>{p}점</b></div>)}</div>
        <b>{end.paid ? `${iga(`${end.paid.toLocaleString()} TP`)} 들어왔다!` : 'TP는 받지 못했다.'}</b>
        <div className="row" data-numkeys style={{ gap: 8 }}><button className="btn primary" onClick={() => start(end.run.mode)}>한 번 더</button><button className="btn" onClick={() => setEnd(null)}>방식 고르기</button></div>
      </div> : <div className="col" style={{ gap: 10 }}>
        <div className="row" style={{ gap: 12 }}><span style={{ flex: 'none' }}><Sprite species="smeargle" size={96} /></span><span style={{ flex: 1 }}>루브도가 붓질을 할 때마다 그림이 조금씩 또렷해져요. 빨리 알아볼수록 점수가 높아요. 그림은 모두 {SK_ROUNDS}장이에요.</span></div>
        <div className="pc-grid2" data-numkeys>
          {([['pick', '이름 고르기', '여섯 이름 가운데 하나를 골라요.'], ['write', '이름 쓰기', '이름을 직접 써요. 점수가 1.5배예요.']] as const).map(([m, n, d]) => <div key={m} className="box col" style={{ gap: 6 }}><b>{n}</b><span style={{ fontSize: 13 }}>{d}</span><span className="muted" style={{ fontSize: 12 }}>{best[m] ? `최고 기록 ${best[m]}점` : '아직 기록이 없어요.'}</span><button className="btn primary" data-num onClick={() => start(m)}>시작</button></div>)}
        </div>
      </div>}
    </GameFrame>
  );
}
