import { useEffect, useMemo, useRef, useState } from 'react';
import type { Run, Mon } from '../../game/types';
import { useMulti, getMulti } from '../multi/store';
import { vsSend, vsSubscribeBattle, vsChoose, wireVersus, vsWatch } from '../multi/versusClient';
import { FINAL } from '../multi/versus';
import { BattleView, type Feed } from './BattleView';
import { rollRewards } from '../../game/items';
import { withRng } from '../../game/run';
import { itemName } from '../../game/items';
import { eul } from '../../game/battle/josa';
import { Sprite } from '../components/Sprite';
import { koSpecies } from '../../game/dex';

interface MatchMsg { id: string; stage: number; side: 'p1' | 'p2'; opponent: string; mine: Mon[]; theirs: Mon[]; r?: number } // r: picked up again after the host's reload

/** Waits for the rival pairing, plays the PvP battle and reports the result. */
export function Rival({ run, stage, onDone, commit }: { run: Run; stage: number; onDone: (won: boolean | null, champion?: string) => void; commit: () => void }) {
  const inbox = useMulti(s => s.vsInbox);
  const vs = useMulti(s => s.versus);
  const [match, setMatch] = useState<MatchMsg | null>(null);
  // The next round's match can be ready while this one's last turn still plays: it waits for that (its events are kept by the host).
  const nextMatch = useRef<MatchMsg | null>(null);
  const shown = useRef<string | null>(null); // the match on screen
  const open = (m: MatchMsg | null) => { shown.current = m?.id ?? null; setMatch(m); };
  const [watching, setWatching] = useState<string | null>(null);
  // Already over before a reload (its reward paid): straight to 계속.
  const [result, setResult] = useState<{ won: boolean | null; text: string; champion?: string } | null>(run.rivalDone === stage ? { won: null, text: '라이벌전은 이미 끝났다.' } : null);
  const over = (r: { won: boolean | null; text: string; champion?: string }) => { if (run.rivalDone !== stage) { run.rivalDone = stage; commit(); } setResult(r); };
  const handled = useRef(new Set<number>());
  const started = useRef(inbox.length ? inbox[inbox.length - 1].seq : 0);

  useEffect(() => {
    wireVersus();
    if (run.rivalDone !== stage) vsSend({ t: 'vs-ready', stage, team: run.party });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    for (const { seq, msg } of inbox) {
      if (seq <= started.current || handled.current.has(seq)) continue;
      handled.current.add(seq);
      if (msg.t === 'vs-match' && (msg.stage as number) === stage) {
        const mm = msg as unknown as MatchMsg;
        if (shown.current && shown.current !== mm.id) nextMatch.current = mm; else open(mm);
      }
      if (msg.t === 'vs-bye' && (msg.stage as number) === stage) over({ won: null, text: '상대가 없어 이번 라이벌전은 쉬어 간다. (보상 없음)' });
      if (msg.t === 'vs-result' && (msg.stage as number) === stage) {
        const won = !!msg.won;
        let text = won ? '라이벌전에서 이겼다!' : '라이벌전에서 졌다...';
        if (won && stage < FINAL && run.rivalDone !== stage) {
          const [item] = withRng(run, rng => rollRewards(rng, run.stage + 1, run.options, 1, true, run.party.map(m => m.species)));
          run.bag[item] = (run.bag[item] ?? 0) + 1;
          commit();
          text += ` 승리 보상으로 ${eul(itemName(item))} 받았다!`;
        }
        if (stage >= FINAL && !won) text = '토너먼트에서 탈락했다...';
        // The battle stays until its own end (last turn, result); BattleView's onEnd closes it.
        if (stage < FINAL || !won) over({ won, text });
        else if (run.rivalDone !== stage) { run.rivalDone = stage; commit(); }
      }
      if (msg.t === 'vs-champion') {
        setResult({ won: null, text: `챔피언 결정전 우승: ${msg.user as string}!`, champion: msg.user as string });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inbox]);

  const feed = useMemo<Feed | null>(() => {
    if (!match) return null;
    return {
      side: match.side,
      controls: () => true,
      team: match.mine,
      foeTeam: match.theirs,
      wild: false,
      foeTrainer: { name: match.opponent, title: '라이벌', sprite: 'red', avatar: getMulti().room?.roster[match.opponent]?.avatar ?? '' },
      biome: 'temple',
      canForfeit: true,
      forfeitNote: '정말 항복할까? 이 배틀은 진 것으로 처리돼요.',
      subscribe: cb => vsSubscribeBattle(match.id, cb),
      choose: (slot, action) => vsChoose(match.id, slot, action),
    };
  }, [match]);

  if (feed && match) return <BattleView key={`${match.id}:${match.r ?? 0}`} feed={feed} onEnd={() => { const n = nextMatch.current; nextMatch.current = null; open(n); }} />;
  const watchMatch = watching ? vs?.matches.find(m => m.id === watching && !m.winner) : null;
  if (watchMatch && !result) return <WatchMatch key={watchMatch.id} id={watchMatch.id} a={watchMatch.a} b={watchMatch.b} onClose={() => setWatching(null)} />;
  if (result) {
    return (
      <div className="box col" style={{ gap: 12, alignItems: 'center', textAlign: 'center' }}>
        <h2>{stage >= FINAL ? '챔피언 결정전' : `스테이지 ${stage} 라이벌전`}</h2>
        <p>{result.text}</p>
        <button className="btn primary" onClick={() => onDone(result.won, result.champion)}>계속</button>
      </div>
    );
  }
  const players = Object.values(vs?.players ?? {});
  return (
    <div className="box col" style={{ gap: 12 }}>
      <h2>{stage >= FINAL ? '챔피언 결정전 대기 중' : `스테이지 ${stage} 라이벌전 대기 중`}</h2>
      <p className="muted">모든 플레이어가 도착하면 상대가 정해져요. 배틀은 모두 완전히 회복된 상태로 시작해요.</p>
      <div className="col" style={{ gap: 6 }}>
        {players.map(p => (
          <div key={p.user} className="row" style={{ fontSize: 13 }}>
            <b style={{ width: 120 }}>{p.user}</b>
            <span className="chip">{p.status === 'waiting' ? '도착' : p.status === 'out' ? '탈락' : p.status === 'battling' ? '배틀 중' : p.status === 'finished' ? '완료' : `스테이지 ${p.stage} · ${p.floor}층`}</span>
            <div className="row" style={{ gap: 0 }}>{p.party.slice(0, 6).map((s, i) => <Sprite key={i} species={s} size={28} />)}</div>
            <span className="muted" style={{ fontSize: 11 }}>{p.wins}승</span>
          </div>
        ))}
      </div>
      {(vs?.matches ?? []).filter(m => !m.winner).length > 0 && (
        <div className="col" style={{ gap: 4 }}>
          <b>진행 중인 배틀</b>
          {vs!.matches.filter(m => !m.winner).map(m => (
            <div key={m.id} className="row" style={{ fontSize: 13 }}><span className="grow">{m.a} vs {m.b}</span><button className="btn small" onClick={() => setWatching(m.id)}>관전</button></div>
          ))}
        </div>
      )}
      <span className="muted" style={{ fontSize: 11 }}>내 파티: {run.party.map(m => koSpecies(m.species)).join(', ')}</span>
    </div>
  );
}

/** Spectate another pair's rival battle. Teams appear as they are sent out. */
function WatchMatch({ id, a, b, onClose }: { id: string; a: string; b: string; onClose: () => void }) {
  const feed = useMemo<Feed>(() => {
    const mine: Mon[] = [];
    const theirs: Mon[] = [];
    return {
      side: 'p1',
      controls: () => false,
      team: mine,
      foeTeam: theirs,
      wild: false,
      foeTrainer: { name: b, title: '라이벌', sprite: 'red', avatar: getMulti().room?.roster[b]?.avatar ?? '' },
      myAvatar: getMulti().room?.roster[a]?.avatar ?? '',
      biome: 'temple',
      subscribe: cb => vsWatch(id, evs => {
        // Fill in display Pokemon from switch events so the info boxes have something to show.
        for (const e of evs) if (e.t === 'switch') {
          const arr = e.side === 'p1' ? mine : theirs;
          if (!arr[e.index]) arr[e.index] = { uid: `${e.side}${e.index}`, species: e.species, level: 50, exp: 0, nature: 'hardy', ability: '', moves: [], evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }, hp: e.hp, teraType: 'Normal', gender: 'N', shiny: false } as Mon;
        }
        cb(evs);
      }),
      choose: () => undefined,
    };
  }, [id, b]);
  return (
    <div className="col" style={{ gap: 8 }}>
      <div className="box spread"><b>관전 중: {a} vs {b}</b><button className="btn small" onClick={onClose}>그만 보기</button></div>
      <BattleView feed={feed} onEnd={() => onClose()} />
    </div>
  );
}
