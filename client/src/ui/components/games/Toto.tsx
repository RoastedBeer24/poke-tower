// 포켓몬 배틀 토토 (rules: game/games/toto.ts): bet on an eight-trainer AI tournament, watch any match in the battle view.
// The whole bracket is decided when the tournament is made, so closing the window (or a reload) settles every bet
// already placed exactly as the matches will end (`useSeat`); a bet can't be placed once its round has started.
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { updateSlot } from '../../save';
import { sfx } from '../../audio';
import { koSpecies } from '../../../game/dex';
import { blockedWhy, practiceNow, setSeat, stakeMore, startPlay } from '../../../game/games/common';
import { StakePicker } from './Stake';
import { betsReturn, champChances, makeToto, matchesIn, oddsFor, pairOf, playMatch, ROUND_KO, trainerInfo, winChance, type Toto, type TotoBets } from '../../../game/games/toto';
import { Sprite, TrainerSprite } from '../Sprite';
import { Kbd } from '../Kbd';
import { BattleView, type Feed } from '../../screens/BattleView';
import { GameFrame, useMeta, useSeat, cornerResult, payRound, PRACTICE } from './frame';

type Phase = 'make' | 'champ' | 'bet' | 'play' | 'done';
const BIOMES = ['plains', 'grass', 'tall_grass', 'beach', 'mountain', 'cave', 'temple', 'factory'];

const TrainerPic = ({ sprite, size = 44 }: { sprite: string; size?: number }) => <span className="toto-tr"><TrainerSprite sprite={sprite} size={size} still /></span>;
function TeamRow({ t, size = 32 }: { t: Toto['trainers'][number]; size?: number }) {
  return <span className="row" style={{ gap: 0 }}>{t.team.map(m => <span key={m.uid} title={koSpecies(m.species)}><Sprite species={m.species} size={size} /></span>)}</span>;
}

export function TotoGame({ onClose }: { onClose: () => void }) {
  const meta = useMeta();
  const [toto, setToto] = useState<Toto | null>(null);
  const [phase, setPhase] = useState<Phase>('make');
  const [round, setRound] = useState(0);
  const [bets, setBets] = useState<TotoBets>({ rounds: [] });
  const [chip, setChip] = useState<number>(100);
  const [pick, setPick] = useState<Record<number, number>>({}); // this round's picks before they are placed: match -> trainer
  const [champPick, setChampPick] = useState<number | null>(null);
  const [shown, setShown] = useState<boolean[]>([]); // results shown this round
  const [follow, setFollow] = useState<number | null>(null); // 응원: their matches open in the battle view
  const [watch, setWatch] = useState<{ r: number; m: number } | null>(null);
  const [paid, setPaid] = useState(0); // paid back so far this tournament
  const [staked, setStaked] = useState(0);
  const [msg, setMsg] = useState('');
  const [started, setStarted] = useState(false); // startPlay done (the tournament counts as one play)

  // A new tournament, made off the main thread's first paint (seven battles: a moment).
  useEffect(() => {
    if (phase !== 'make') return;
    const id = setTimeout(() => { setToto(makeToto()); setPhase('champ'); setRound(0); setBets({ rounds: [] }); setPick({}); setChampPick(null); setShown([]); setPaid(0); setStaked(0); setStarted(false); setMsg('우승할 트레이너를 맞히면 큰 배당! 걸지 않고 경기만 봐도 돼요.'); }, 30);
    return () => clearTimeout(id);
  }, [phase]);

  const chances = useMemo(() => (toto ? champChances(toto.trainers) : []), [toto]);
  const owed = toto && staked > 0 && phase !== 'done' ? betsReturn(toto, bets) - paid : null;
  useSeat('toto', owed);
  const practice = practiceNow(meta, 'toto');
  // 「그만두기」: every match left is taken as played and the slips are paid at once
  const quit = () => {
    if (!toto || owed === null) return;
    const champ = toto.trainers[toto.results[2]![0]!]!, { paid: got, free } = payRound('toto', owed);
    setPaid(p => p + owed); setWatch(null); setRound(2); setPhase('done');
    cornerResult(got, staked, free && owed > 0);
    setMsg(`우승은 ${champ.title} ${champ.name}!` + (owed ? (free ? ` 맞혔다!${PRACTICE}` : ` 남은 베팅으로 ${got.toLocaleString()} TP를 받았다.`) : ' 남은 베팅은 빗나갔다…'));
  };

  const reveal = (m: number) => setShown(s => { const n = s.slice(); n[m] = true; return n; });
  const allShown = phase === 'play' && shown.length > 0 && shown.every(Boolean);
  // Every result of the round is out: pay its bets (and the champion bet after the final).
  useEffect(() => {
    if (!allShown || !toto) return;
    const before = betsReturn(toto, bets, round - 1);
    const now = betsReturn(toto, bets, round);
    const win = now - before;
    const rb = bets.rounds[round] ?? [];
    const roundStake = rb.reduce((a, b) => a + (b?.amt ?? 0), 0) + (round === 2 ? bets.champ?.amt ?? 0 : 0);
    let got = 0, free = false;
    if (win > 0) ({ paid: got, free } = payRound('toto', win));
    setPaid(p => p + win);
    // (payOut drops the seat: put back what the tournament still owes)
    const rest = betsReturn(toto, bets) - (paid + win);
    if (round < 2 && staked > 0) updateSlot(s => setSeat(s.meta, 'toto', rest));
    if (roundStake) cornerResult(got, roundStake, free && win > roundStake);
    const champ = toto.results[2]![0]!;
    if (round === 2) {
      setPhase('done');
      setMsg(`우승은 ${toto.trainers[champ]!.title} ${toto.trainers[champ]!.name}!` + (win ? (free ? ` 맞혔다!${PRACTICE}` : ` ${got.toLocaleString()} TP를 받았다.`) : roundStake ? ' 이번엔 빗나갔다…' : ''));
    } else setMsg(`${ROUND_KO[round]} 끝!` + (win ? (free ? ` 맞혔다!${PRACTICE}` : ` ${got.toLocaleString()} TP를 받았다.`) : rb.some(Boolean) ? ' 이번 라운드 베팅은 빗나갔다…' : ''));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allShown]);
  if (!toto || phase === 'make') return <GameFrame id="toto" onClose={onClose} wide><div className="muted" style={{ textAlign: 'center', padding: 30 }}>대진표를 짜는 중…</div></GameFrame>;

  const begin = (stake: number) => {
    if (started) return true;
    const why = blockedWhy(meta, 'toto', stake);
    if (why) { setMsg(why); return false; }
    updateSlot(s => startPlay(s.meta, 'toto', stake));
    setStarted(true);
    return true;
  };
  const placeChamp = () => {
    if (champPick === null) { setPhase('bet'); setMsg(''); return; }
    const odds = oddsFor(chances[champPick]!);
    if (!begin(chip)) return;
    setBets(b => ({ ...b, champ: { pick: champPick, amt: chip, odds } }));
    setStaked(chip);
    sfx('confirm'); setPhase('bet'); setMsg(`${toto.trainers[champPick]!.name}의 우승에 ${chip.toLocaleString()} TP (×${odds.toFixed(1)})`);
  };
  const startRound = () => {
    const rb: TotoBets['rounds'][number] = [];
    let sum = 0;
    for (const [m, who] of Object.entries(pick)) {
      const [a, b] = pairOf(toto, round, +m);
      const p = winChance(toto.trainers[a]!.team, toto.trainers[b]!.team);
      rb[+m] = { pick: who, amt: chip, odds: oddsFor(who === a ? p : 1 - p) };
      sum += chip;
    }
    if (sum) {
      if (!started) { if (!begin(sum)) return; }
      else {
        let ok = true;
        updateSlot(s => { ok = stakeMore(s.meta, 'toto', sum); });
        if (!ok) return setMsg('TP가 모자라요.');
      }
      setStaked(x => x + sum);
    }
    setBets(b => { const rounds = b.rounds.slice(); rounds[round] = rb; return { ...b, rounds }; });
    setShown(Array(matchesIn(round)).fill(false));
    setPhase('play'); sfx('confirm');
    const mine = follow === null ? -1 : Array.from({ length: matchesIn(round) }, (_, m) => m).find(m => pairOf(toto, round, m).includes(follow));
    setMsg(`${ROUND_KO[round]} 시작!`);
    if (mine !== undefined && mine >= 0) setWatch({ r: round, m: mine });
  };
  const nextRound = () => { setRound(r => r + 1); setPick({}); setShown([]); setPhase('bet'); setMsg(''); };

  const champBet = bets.champ;
  const alive = (i: number) => {
    for (let r = 0; r < round + (phase === 'play' && allShown ? 1 : 0) && r < 3; r++) {
      const m = Array.from({ length: matchesIn(r) }, (_, k) => k).find(k => pairOf(toto, r, k).includes(i));
      if (m === undefined) return false;
      if (r < round || shown[m]) { if (toto.results[r]![m] !== i) return false; }
    }
    return true;
  };

  const matchCard = (m: number) => {
    const [a, b] = pairOf(toto, round, m);
    const p = winChance(toto.trainers[a]!.team, toto.trainers[b]!.team);
    const placed = bets.rounds[round]?.[m];
    const done = phase === 'play' && shown[m];
    const winner = toto.results[round]![m]!;
    const side = (i: number, pi: number) => {
      const t = toto.trainers[i]!;
      const sel = phase === 'bet' ? pick[m] === i : placed?.pick === i;
      return (
        <button className={'toto-side' + (sel ? ' pick' : '') + (done ? (winner === i ? ' won' : ' lost') : '') + (follow === i ? ' fav' : '')} disabled={phase !== 'bet'}
          onClick={() => setPick(pk => { const n = { ...pk }; if (n[m] === i) delete n[m]; else n[m] = i; sfx('select'); return n; })}>
          <TrainerPic sprite={t.sprite} />
          <span className="col" style={{ gap: 0, minWidth: 0 }}>
            <b className="toto-name">{t.name}{follow === i ? ' ★' : ''}</b>
            <small className="muted">{t.title}</small>
            <TeamRow t={t} size={30} />
          </span>
          <span className="toto-odds">×{oddsFor(pi).toFixed(1)}</span>
        </button>
      );
    };
    return (
      <div key={m} className="toto-match">
        {side(a, p)}
        <span className="toto-vs">VS</span>
        {side(b, 1 - p)}
        {phase === 'play' && (
          <div className="row" style={{ gap: 6, justifyContent: 'center', width: '100%' }}>
            {done ? <b>{toto.trainers[winner]!.name} 승리!{placed ? (placed.pick === winner ? ` (+${Math.floor(placed.amt * placed.odds).toLocaleString()})` : ' (베팅 실패)') : ''}</b> : <>
              <button className="btn small primary" onClick={() => setWatch({ r: round, m })}>👁 관전</button>
              <button className="btn small" onClick={() => reveal(m)}>결과만 보기</button>
            </>}
            {done && <button className="btn small" onClick={() => setWatch({ r: round, m })}>다시 보기</button>}
          </div>
        )}
      </div>
    );
  };

  return (
    <GameFrame id="toto" onClose={onClose} wide quit={{ text: '남은 경기를 보지 않고 끝낼까요?\n건 표는 남은 경기의 결과대로 바로 정산해요.', on: quit }}>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        <span className="chip">{phase === 'champ' ? '대회 전' : ROUND_KO[Math.min(2, round)]}</span>
        {champBet && <span className="chip">우승 베팅: {toto.trainers[champBet.pick]!.name} ×{champBet.odds.toFixed(1)} ({champBet.amt} TP)</span>}
        {staked > 0 && <span className="chip">건 TP {staked.toLocaleString()} · 받은 TP {paid.toLocaleString()}</span>}
      </div>
      {phase === 'champ' && (
        <div className="toto-field">
          {toto.trainers.map((t, i) => (
            <button key={i} className={'toto-side' + (champPick === i ? ' pick' : '') + (follow === i ? ' fav' : '')} onClick={() => { setChampPick(champPick === i ? null : i); sfx('select'); }}>
              <TrainerPic sprite={t.sprite} />
              <span className="col" style={{ gap: 0, minWidth: 0 }}>
                <b className="toto-name">{t.name}{follow === i ? ' ★' : ''}</b>
                <small className="muted">{t.title}</small>
                <TeamRow t={t} size={30} />
              </span>
              <span className="toto-odds">×{oddsFor(chances[i]!).toFixed(1)}</span>
            </button>
          ))}
        </div>
      )}
      {(phase === 'bet' || phase === 'play') && <div className="toto-field">{Array.from({ length: matchesIn(round) }, (_, m) => matchCard(m))}</div>}
      {phase === 'done' && (
        <div className="col" style={{ alignItems: 'center', gap: 6 }}>
          <TrainerPic sprite={toto.trainers[toto.results[2]![0]!]!.sprite} size={80} />
          <b>🏆 {toto.trainers[toto.results[2]![0]!]!.title} {toto.trainers[toto.results[2]![0]!]!.name}</b>
          <TeamRow t={toto.trainers[toto.results[2]![0]!]!} size={48} />
          <button className="btn small" onClick={() => setWatch({ r: 2, m: 0 })}>결승 다시 보기</button>
        </div>
      )}
      {msg && <b style={{ textAlign: 'center' }}>{msg}</b>}
      {(phase === 'champ' || phase === 'bet') && (
        <div className="row" style={{ gap: 6, justifyContent: 'center', flexWrap: 'wrap', alignItems: 'center' }}>
          <span className="muted" style={{ fontSize: 12 }}>베팅 한 건에</span>
          <StakePicker value={chip} set={setChip} max={Math.max(10, (meta.tp ?? 0))} />
          <span className="muted" style={{ fontSize: 12 }}>응원</span>
          <select style={{ width: 'auto' }} value={follow ?? ''} onChange={e => setFollow(e.target.value === '' ? null : +e.target.value)} title="응원하는 트레이너의 경기는 시작하면 바로 관전 화면이 열려요.">
            <option value="">없음</option>
            {toto.trainers.map((t, i) => alive(i) && <option key={i} value={i}>{t.name}</option>)}
          </select>
        </div>
      )}
      <div className="row" style={{ gap: 6, justifyContent: 'center', flexWrap: 'wrap' }}>
        {phase === 'champ' && <button className="btn primary" data-numkeys onClick={placeChamp}>{champPick === null ? '우승 베팅 없이 진행' : `${toto.trainers[champPick]!.name} 우승에 ` + (practice ? '걸기' + PRACTICE : `${chip.toLocaleString()} TP`)}</button>}
        {phase === 'bet' && <button className="btn primary" data-numkeys onClick={startRound}>{ROUND_KO[round]} 시작{Object.keys(pick).length ? (practice ? PRACTICE : ` (${(Object.keys(pick).length * chip).toLocaleString()} TP)`) : ''}</button>}
        {phase === 'play' && !allShown && <button className="btn small" onClick={() => setShown(s => s.map(() => true))}>모든 결과 보기</button>}
        {phase === 'play' && allShown && round < 2 && <button className="btn primary" data-numkeys onClick={nextRound}>{ROUND_KO[round + 1]}으로</button>}
        {phase === 'done' && <button className="btn primary" data-numkeys onClick={() => setPhase('make')}>새 대회</button>}
      </div>
      {phase === 'bet' && <span className="muted" style={{ fontSize: 11 }}>트레이너를 눌러 그 경기의 승자에 걸어요. 다시 누르면 취소. 배당은 팀 전력으로 정해져요.</span>}
      {watch && <Watch toto={toto} r={watch.r} m={watch.m} onClose={() => { if (watch.r === round && phase === 'play') reveal(watch.m); setWatch(null); }} />}
    </GameFrame>
  );
}

/** One match in the battle view: the recorded events of the same seeded battle (it ends as decided). */
function Watch({ toto, r, m, onClose }: { toto: Toto; r: number; m: number; onClose: () => void }) {
  const [a, b] = pairOf(toto, r, m);
  const feed = useMemo<Feed>(() => {
    const { events } = playMatch(toto, r, m, a, b, true);
    const A = toto.trainers[a]!, B = toto.trainers[b]!;
    return {
      side: 'p1', controls: () => false, team: structuredClone(A.team), foeTeam: structuredClone(B.team), wild: false, spectate: true,
      foeTrainer: trainerInfo(B), myAvatar: '', biome: BIOMES[(toto.seed + r * 3 + m) % BIOMES.length]!,
      subscribe: cb => { const id = setTimeout(() => cb(events)); return () => clearTimeout(id); },
      choose: () => undefined,
    };
  }, [toto, r, m, a, b]);
  const [over, setOver] = useState(false);
  return createPortal(
    <div className="overlay toto-watch">
      <div className="toto-watch-in">
        <div className="box spread">
          <b>👁 {ROUND_KO[r]} · {toto.trainers[a]!.name} vs {toto.trainers[b]!.name}</b>
          <button className="btn small" data-esc onClick={onClose}><Kbd k="Esc" />{over ? '닫기' : '건너뛰기'}</button>
        </div>
        <BattleView feed={feed} onEnd={() => setOver(true)} />
      </div>
    </div>,
    document.body,
  );
}
