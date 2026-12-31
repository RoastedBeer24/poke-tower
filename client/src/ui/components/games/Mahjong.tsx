// 마작 table (rules in game/games/mahjong.ts): you are East; three AI players; closed hands only.
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { updateSlot } from '../../save';
import { sfx } from '../../audio';
import { blockedWhy, practiceNow, startPlay } from '../../../game/games/common';
import {
  aiDiscard, canRon, canTsumo, endDraw, endWin, fullHand, mjDiscard, mjDraw, mjNew, mjTp, mjWinTp, MJ_STAKE, nextTurn, riichiDiscards,
  SEAT_KO, shanten, tileName, waits, doraTiles, furiten, passRonFuriten, seeDiscard, type MjState, type WinInfo,
} from '../../../game/games/mahjong';
import { GameFrame, useMeta, useSeat, cornerResult, cornerCard, payRound, PRACTICE } from './frame';
import { iga } from '../../../game/battle/josa';
import { faceUrl } from './mjFaces';
import { useAfter, useCardTable } from './cardTable';

const MahjongStage = lazy(() => import('./Mahjong3d').then(m => ({ default: m.MahjongStage })));

export function Tile({ t, small, dim, onClick, sel, side }: { t: number; small?: boolean; dim?: boolean; onClick?: () => void; sel?: boolean; side?: boolean }) {
  const honor = t >= 27;
  const cls = 'mj-tile' + (small ? ' small' : '') + (dim ? ' dim' : '') + (sel ? ' sel' : '') + (side ? ' side' : '') + ' s' + (honor ? (t >= 31 ? 'd' + (t - 31) : 'w') : Math.floor(t / 9));
  const body = <img src={faceUrl(t)} alt={tileName(t)} draggable={false} />;
  return onClick ? <button className={cls} onClick={onClick}>{body}</button> : <span className={cls}>{body}</span>;
}

const clone = (s: MjState): MjState => structuredClone(s);
export function Mahjong({ onClose }: { onClose: () => void }) {
  const meta = useMeta();
  const [s, setS] = useState<MjState | null>(null);
  const [msg, setMsg] = useState(`${MJ_STAKE} TP를 내고 한 판. 이기면 점수만큼 TP를 받는다.`);
  const [ron, setRon] = useState<WinInfo | null>(null); // the player may call ron on the last discard
  const [riichiMode, setRiichiMode] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);
  const paid = useRef(false), d3 = useCardTable(), [handNo, setHandNo] = useState(0), telling = useRef<ReturnType<typeof setTimeout>>(), [quiet, setQuiet] = useState(false), [dealing, setDealing] = useState(false), solid = d3.on && !d3.still;
  useEffect(() => () => clearTimeout(telling.current), []);

  const settle = (x: MjState) => {
    if (paid.current) return;
    paid.current = true;
    const tp = mjTp(x);
    const { paid: got, free } = payRound('mahjong', tp);
    const o = x.over!;
    // paid at once; told when the hands lie open on the table
    const tell = () => {
    if (o.winner === 0) { cornerResult(got, MJ_STAKE, free); setMsg(`${o.tsumo ? '쯔모' : '론'}! ${o.info!.han}판 ${o.info!.points.toLocaleString()}점` + (free ? PRACTICE : ` → ${got.toLocaleString()} TP`)); }
    else if (o.winner === null) setMsg(free ? `유국.${PRACTICE}` : o.tenpai?.[0] ? `유국. 텐파이라서 ${got} TP를 돌려받았다.` : '유국. 노텐이라 아무것도 못 받았다…');
    else { cornerResult(0); setMsg(`${iga(SEAT_KO[o.winner]!)} ${o.tsumo ? '쯔모' : `${o.from === 0 ? '내 패로 ' : ''}론`}! ${o.info!.han}판 ${o.info!.points.toLocaleString()}점…`); }
    };
    if (solid) { if (o.winner !== null) setMsg(`${SEAT_KO[o.winner] === '동' ? '' : `${SEAT_KO[o.winner]}: `}${o.tsumo ? '쯔모!' : '론!'}`); setQuiet(true); telling.current = setTimeout(() => { setQuiet(false); tell(); }, 1100); } else tell();
  };
  /** Run the AIs (and the draw for the player) until the player has something to do. */
  const run = (x0: MjState) => {
    const x = clone(x0);
    if (x.over) { setS(x); settle(x); return; }
    if (x.turn === 0) {
      if (!mjDraw(x)) { endDraw(x); setS(x); settle(x); return; }
      setS(x);
      // riichi: the drawn tile goes out by itself unless it wins
      if (x.riichi[0] !== null && !canTsumo(x, 0)) timer.current = setTimeout(() => discard(x, x.drawn!), 500);
      return;
    }
    const seat = x.turn;
    if (!mjDraw(x)) { endDraw(x); setS(x); settle(x); return; }
    const win = canTsumo(x, seat);
    if (win) { endWin(x, seat, win); setS(x); settle(x); return; }
    const d = aiDiscard(x, seat);
    const tile = mjDiscard(x, d.tile, d.riichi);
    if (d.riichi) setMsg(`${iga(SEAT_KO[seat]!)} 리치!`);
    setS(x);
    afterDiscard(x, seat, tile);
  };
  /** Someone discarded: everyone after the discarder in turn order may ron (the nearest one wins: atamahane);
   *  a seat waiting on the tile that doesn't ron is in temporary furiten. */
  const afterDiscard = (x: MjState, from: number, tile: number) => {
    for (let k = 1; k < 4; k++) {
      const seat = (from + k) % 4;
      if (seat === 0) {
        const mine = canRon(x, 0, tile);
        if (mine) { setRon(mine); return; }
        seeDiscard(x, 0, tile);
        continue;
      }
      const w = canRon(x, seat, tile);
      if (w) { endWin(x, seat, w, from); setS(clone(x)); settle(x); return; }
      seeDiscard(x, seat, tile);
    }
    nextTurn(x);
    timer.current = setTimeout(() => run(x), solid ? (x.turn === 0 ? 520 : 640) : x.turn === 0 ? 350 : 450);
  };
  const passRon = () => {
    if (!s) return;
    setRon(null);
    const x = clone(s);
    passRonFuriten(x, 0);
    const from = (x.turn) % 4;
    const tile = x.rivers[from]!.at(-1)!;
    // the AIs after the player still get their chance (the ones before it had theirs)
    for (let k = (4 - from) % 4 + 1; k < 4; k++) {
      const seat = (from + k) % 4;
      const w = canRon(x, seat, tile);
      if (w) { endWin(x, seat, w, from); setS(x); settle(x); return; }
      seeDiscard(x, seat, tile);
    }
    nextTurn(x);
    timer.current = setTimeout(() => run(x), 300);
  };
  const callRon = () => {
    if (!s || !ron) return;
    const x = clone(s);
    endWin(x, 0, ron, x.turn);
    setRon(null); setS(x); settle(x);
  };
  const discard = (x0: MjState, tile: number, riichi = false) => {
    clearTimeout(timer.current); // a riichi auto-discard waiting must not discard a second time
    const x = clone(x0);
    mjDiscard(x, tile, riichi);
    setRiichiMode(false);
    if (riichi) setMsg('리치!');
    if (!d3.on) cornerCard();
    setS(x);
    afterDiscard(x, 0, tile);
  };
  const start = () => {
    const why = blockedWhy(meta, 'mahjong', MJ_STAKE);
    if (why) return setMsg(why);
    updateSlot(m => startPlay(m.meta, 'mahjong', MJ_STAKE));
    paid.current = false;
    setRon(null); setRiichiMode(false);
    setMsg('동1국. 친(동)부터 시작!'); sfx('confirm');
    clearTimeout(timer.current); clearTimeout(telling.current); setHandNo(n => n + 1); const x = mjNew();
    if (solid) { setDealing(true); setS(x); timer.current = setTimeout(() => { setDealing(false); run(x); }, 1150); } else run(x);
  };

  const over = useAfter(s?.over ?? null, d3);
  const myTurn = !!s && !s.over && s.turn === 0 && s.drawn !== null && !ron;
  const tsumo = s && myTurn ? canTsumo(s, 0) : null;
  const riichiOk = s && myTurn ? riichiDiscards(s, 0) : [];
  const hand = s ? s.hands[0]! : [];
  const sh = s ? (myTurn ? Math.min(...[...new Set(fullHand(s, 0))].map(t => { const h = fullHand(s, 0).slice(); h.splice(h.indexOf(t), 1); return shanten(h); })) : shanten(hand)) : 8;
  const myWaits = s && !myTurn && sh === 0 ? waits(hand) : [];
  // Closing the window mid-hand: a waiting ron is taken; otherwise the hand is given up (nothing back), except at the very
  // end of the wall with a tenpai hand (a drawn hand's due), so leaving can't dodge a riichi.
  const ronTp = ron ? mjWinTp(ron.points) : 0;
  const tenpaiNow = !!s && s.drawn === null && shanten(s.hands[0]!) <= 0;
  const due = ron ? ronTp : tenpaiNow && s.wall.length <= 4 ? MJ_STAKE : 0;
  useSeat('mahjong', s && !s.over ? due : null);
  const quit = () => {
    if (paid.current) return;
    paid.current = true; clearTimeout(timer.current); clearTimeout(telling.current);
    const { paid: got, free } = payRound('mahjong', due);
    cornerResult(got, MJ_STAKE, free && due > 0);
    setS(null); setRon(null); setRiichiMode(false); setDealing(false); setQuiet(false);
    setMsg('판을 그만뒀다.' + (got ? ` ${got.toLocaleString()} TP를 받았다.` : ''));
  };
  return (
    <GameFrame id="mahjong" onClose={onClose} wide quit={{ text: `이 판을 그만둘까요?\n${due ? `${ron ? '지금 나온 패로 론한 것으로 하고 ' : '텐파이라서 '}${due.toLocaleString()} TP를 받아요.` : `낸 ${MJ_STAKE} TP는 돌려받지 못해요.`}`, on: quit }}>
      {s ? (
        <div className="mj-table">
          <div className="mj-info">
            <span>도라 표시 <Tile t={s.dora[0]!} small /> → 도라 <Tile t={doraTiles(s.dora)[0]!} small /></span>
            {!d3.on && <span>남은 패 {s.wall.length}</span>}
            {d3.on && s.drawn === null && s.rivers[s.turn]!.length ? <span>{s.turn ? iga(SEAT_KO[s.turn]!) : '내가'} 버린 패 <Tile t={s.rivers[s.turn]!.at(-1)!} small /></span> : null}
            {over?.winner === 0 || (over && s.riichi[0] !== null) ? <span>뒷도라 <Tile t={s.ura[0]!} small /></span> : null}
          </div>
          {d3.on ? <Suspense fallback={<div className="cz-table mj3" />}><MahjongStage s={s} hand={handNo} still={d3.still} fail={d3.fail} onBusy={d3.onBusy} words={[0, 1, 2, 3].map(k => `${k ? SEAT_KO[k] : '나 (동)'}${s.riichi[k] !== null ? ' · 리치' : ''}${over?.winner === k ? ' · 화료' : ''}`) as [string, string, string, string]} /></Suspense> : <>
          {[2, 1, 3].map(seat => (
            <div key={seat} className="mj-seat">
              <span className="mj-name">{SEAT_KO[seat]}{s.riichi[seat] !== null ? ' · 리치' : ''}{s.over && s.over.winner === seat ? ' · 화료' : ''}</span>
              <span className="mj-river">{s.rivers[seat]!.map((t, i) => <Tile key={i} t={t} small side={s.riichi[seat] === i} />)}</span>
              {s.over && <span className="mj-river open">{(s.over.winner === seat ? s.over.hand! : s.hands[seat]!).map((t, i) => <Tile key={i} t={t} small />)}</span>}
            </div>
          ))}
          <div className="mj-seat me">
            <span className="mj-name">나 (동){s.riichi[0] !== null ? ' · 리치' : ''}</span>
            <span className="mj-river">{s.rivers[0]!.map((t, i) => <Tile key={i} t={t} small side={s.riichi[0] === i} />)}</span>
          </div>
          </>}
          <div className={'mj-hand' + (dealing ? ' deal' : '')} key={handNo}>
            {(s.over?.winner === 0 ? s.over.hand! : hand).map((t, i) => (
              <Tile key={i} t={t} onClick={myTurn && s.riichi[0] === null && (!riichiMode || riichiOk.includes(t)) ? () => discard(s, t, riichiMode) : undefined} dim={riichiMode && !riichiOk.includes(t)} />
            ))}
            {s.drawn !== null && s.turn === 0 && !s.over && (
              <span className="mj-drawn"><Tile t={s.drawn} sel onClick={myTurn && s.riichi[0] === null && (!riichiMode || riichiOk.includes(s.drawn)) ? () => discard(s, s.drawn!, riichiMode) : undefined} dim={riichiMode && !riichiOk.includes(s.drawn)} /></span>
            )}
          </div>
          {over?.info && (
            <div className="mj-yaku">{over.info.yaku.map(y => `${y.name} ${y.han >= 13 ? '역만' : y.han + '판'}`).join(' · ')}{over.info.dora ? ` · 도라 ${over.info.dora}` : ''}</div>
          )}
        </div>
      ) : null}
      <b style={{ textAlign: 'center' }}>{msg}</b>
      {s && !s.over && (
        <span className="muted" style={{ textAlign: 'center', fontSize: 12 }}>
          {sh <= 0 ? (myWaits.length ? <>텐파이 · 대기 {myWaits.map(t => <Tile key={t} t={t} small />)}{furiten(s, 0) ? ' (후리텐: 론 불가)' : ''}</> : '텐파이 가능!') : `${sh}향청`}
        </span>
      )}
      {ron && <div className="row" data-numkeys style={{ gap: 6, justifyContent: 'center' }}><button className="btn primary" onClick={callRon}>론! ({ron.han}판)</button><button className="btn" onClick={passRon}>넘기기</button></div>}
      {myTurn && (tsumo || riichiOk.length > 0) && (
        <div className="row" data-numkeys style={{ gap: 6, justifyContent: 'center' }}>
          {tsumo && <button className="btn primary" onClick={() => { const x = clone(s!); endWin(x, 0, tsumo); setS(x); settle(x); }}>쯔모! ({tsumo.han}판)</button>}
          {riichiOk.length > 0 && <button className={'btn' + (riichiMode ? ' primary' : '')} onClick={() => setRiichiMode(v => !v)}>{riichiMode ? '리치 취소' : '리치'}</button>}
        </div>
      )}
      {(!s || (over && !quiet)) && <button className="btn primary" data-numkeys onClick={start}>{(s ? '한 판 더' : '시작') + (practiceNow(meta, 'mahjong') ? PRACTICE : ` (${MJ_STAKE} TP)`)}</button>}
      <span className="muted" style={{ fontSize: 11 }}>역이 하나 이상 있어야 화료할 수 있어요(멘젠쯔모·리치도 역). 퐁·치·깡은 없고, 점수는 부수 없이 판수로만 셉니다.</span>
    </GameFrame>
  );
}
