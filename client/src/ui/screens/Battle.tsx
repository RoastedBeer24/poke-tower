import { useEffect, useRef, useState } from 'react';
import { BattleSession, type SlotChoice, type MoveChoice } from '../../game/battle/engine';
import { chooseAI } from '../../game/battle/ai';
import { parseLog, type BEvent } from '../../game/battle/text';
import type { Mon, Run } from '../../game/types';
import type { BattleContent, BattleOutcome } from '../../game/run';
import { koSpecies, koMove, Dex, species, koType } from '../../game/dex';
import { itemDef, itemName } from '../../game/items';
import { maxHp } from '../../game/mon';
import { BIOMES } from '../../game/biomes';
import { Rng } from '../../game/rng';
import { eun, eul, iga, gwa } from '../../game/battle/josa';
import { Sprite, TrainerSprite } from '../components/Sprite';
import { HpBar, StatusTag, TypeBadge, ItemIcon } from '../components/bits';
import { getState } from '../store';
import { sfx, playCry } from '../audio';
import '../battle.css';

interface SlotView {
  index: number;
  species: string;
  hp: number;
  maxhp: number;
  status: string | null;
  fx: string;
  dmax: boolean;
  tera: string | null;
  hidden: boolean;
}

type Phase = 'anim' | 'command' | 'fight' | 'bag' | 'bagTarget' | 'party' | 'forceSwitch' | 'target' | 'end';

interface Props {
  run: Run;
  content: BattleContent;
  biome: string;
  onEnd: (o: BattleOutcome) => void;
}

const DELAY = { slow: 1500, normal: 950, fast: 480 };

export function Battle({ run, content, biome, onEnd }: Props) {
  const party = run.party;
  const enemy = content.wild ? [content.wild] : content.trainer!.team;
  const isWild = content.kind === 'wild';
  const sessionRef = useRef<BattleSession | null>(null);
  const rngRef = useRef(new Rng());
  const [view, setView] = useState<{ p1: SlotView[]; p2: SlotView[] }>({ p1: [], p2: [] });
  const [message, setMessage] = useState('');
  const [phase, setPhase] = useState<Phase>('anim');
  const [gimmick, setGimmick] = useState<MoveChoice['gimmick']>();
  const [pendingItem, setPendingItem] = useState<string | null>(null);
  const [throwing, setThrowing] = useState(false);
  const [trainerShown, setTrainerShown] = useState(!isWild);
  const [flash, setFlash] = useState<string | null>(null);
  const skipRef = useRef<(() => void) | null>(null);
  const participants = useRef(new Set<number>());
  const caughtRef = useRef<Mon | null>(null);
  const endedRef = useRef(false);
  const settings = getState().settings;

  const name = (side: string, i: number) => {
    const m = side === 'p1' ? party[i] : enemy[i];
    if (!m) return '???';
    const nm = m.nickname ?? koSpecies(species(m.species).baseSpecies);
    if (side === 'p1') return nm;
    return (isWild ? '야생 ' : '상대 ') + nm;
  };

  const wait = (ms: number) =>
    new Promise<void>(res => {
      const t = setTimeout(done, ms);
      function done() {
        clearTimeout(t);
        skipRef.current = null;
        res();
      }
      skipRef.current = done;
    });

  const updateSlot = (side: 'p1' | 'p2', slot: number, patch: Partial<SlotView>) =>
    setView(v => {
      const arr = [...v[side]];
      arr[slot] = { ...(arr[slot] ?? { index: 0, species: '', hp: 0, maxhp: 1, status: null, fx: '', dmax: false, tera: null, hidden: true }), ...patch };
      return { ...v, [side]: arr };
    });
  const slotOf = (side: 'p1' | 'p2', index: number) => {
    const s = sessionRef.current!;
    const p = s.side(side).active.findIndex(a => a && s.monIndex(a) === index);
    return Math.max(0, p);
  };

  async function play(events: BEvent[]) {
    const d = DELAY[settings.textSpeed];
    const anim = settings.battleAnim ? 1 : 0.4;
    for (const ev of events) {
      if (ev.t === 'msg') {
        setMessage(ev.text);
        await wait(d);
      } else if (ev.t === 'switch') {
        const side = ev.side as 'p1' | 'p2';
        if (side === 'p1') participants.current.add(ev.index);
        if (side === 'p2' && !isWild) setTrainerShown(false);
        const mon = side === 'p1' ? party[ev.index] : enemy[ev.index];
        updateSlot(side, ev.slot, { index: ev.index, species: ev.species, hp: ev.hp, maxhp: ev.maxhp, status: mon?.status ?? null, fx: 'out', dmax: false, tera: null, hidden: false });
        setMessage(side === 'p1' ? `가랏! ${name('p1', ev.index)}!` : isWild ? `앗! ${iga(name('p2', ev.index))} 나타났다!` : `${content.trainer!.title} ${eun(content.trainer!.name)} ${eul(name('p2', ev.index).replace('상대 ', ''))} 내보냈다!`);
        await wait(80);
        updateSlot(side, ev.slot, { fx: '' });
        playCry(ev.species);
        await wait(d * 0.8);
      } else if (ev.t === 'hp') {
        const side = ev.side as 'p1' | 'p2';
        setView(v => {
          const cur = v[side][ev.slot];
          const fx = cur && ev.hp < cur.hp ? 'hit' : '';
          if (fx) sfx('hit');
          const arr = [...v[side]];
          arr[ev.slot] = { ...cur, hp: ev.hp, maxhp: ev.maxhp, fx };
          return { ...v, [side]: arr };
        });
        await wait(500 * anim);
        updateSlot(ev.side as 'p1' | 'p2', ev.slot, { fx: '' });
      } else if (ev.t === 'faint') {
        sfx('faint');
        updateSlot(ev.side as 'p1' | 'p2', ev.slot, { fx: 'faint', hp: 0 });
        await wait(400 * anim);
      } else if (ev.t === 'move') {
        const mv = Dex.moves.get(ev.move);
        updateSlot(ev.side as 'p1' | 'p2', ev.slot, { fx: 'attack' });
        if (settings.battleAnim && mv.category !== 'Status') setFlash(mv.type);
        await wait(300 * anim);
        setFlash(null);
        updateSlot(ev.side as 'p1' | 'p2', ev.slot, { fx: '' });
      } else if (ev.t === 'status') {
        const side = ev.side as 'p1' | 'p2';
        updateSlot(side, slotOf(side, ev.index), { status: ev.status });
      } else if (ev.t === 'forme') {
        const side = ev.side as 'p1' | 'p2';
        if (ev.species) updateSlot(side, ev.slot, { species: ev.species });
        if (ev.dynamax !== undefined) updateSlot(side, ev.slot, { dmax: ev.dynamax });
        if (ev.tera) updateSlot(side, ev.slot, { tera: ev.tera });
      }
    }
  }

  const needs = (side: 'p1' | 'p2') => {
    const s = sessionRef.current!;
    const r = s.request(side);
    return !!r && !r.wait && !s.side(side).isChoiceDone();
  };
  const aiIfNeeded = () => {
    const s = sessionRef.current!;
    if (needs('p2')) s.submit('p2', chooseAI(s, 'p2', rngRef.current, content.trainer?.skill ?? 1));
  };

  async function advance() {
    const s = sessionRef.current!;
    for (let guard = 0; guard < 50; guard++) {
      await play(parseLog(s.takeLog(), name));
      if (s.ended) return finish();
      if (needs('p1')) {
        const r = s.request('p1') as unknown as { forceSwitch?: boolean[] };
        setGimmick(undefined);
        setPhase(r.forceSwitch ? 'forceSwitch' : 'command');
        setMessage(r.forceSwitch ? '다음 포켓몬을 골라 주세요.' : `${eun(name('p1', s.monIndex(s.side('p1').active[0])))} 무엇을 할까?`);
        return;
      }
      if (needs('p2')) {
        aiIfNeeded();
        continue;
      }
      return;
    }
  }

  async function submit(choices: SlotChoice[]) {
    const s = sessionRef.current!;
    setPhase('anim');
    const err = s.submit('p1', choices);
    if (err) {
      setMessage(translateError(err));
      sfx('error');
      setPhase(choices[0]?.kind === 'switch' && (s.request('p1') as unknown as { forceSwitch?: boolean[] }).forceSwitch ? 'forceSwitch' : 'command');
      return;
    }
    aiIfNeeded();
    await advance();
  }

  async function finish(fled = false) {
    if (endedRef.current) return;
    endedRef.current = true;
    const s = sessionRef.current!;
    setPhase('end');
    s.sync('p1', party);
    const won = !fled && (s.winner === 'p1' || !!caughtRef.current);
    const defeated = s.side('p2').pokemon.filter(p => p.fainted).map(p => enemy[s.monIndex(p)]).map(m => ({ species: m.species, level: m.level }));
    if (!fled && !caughtRef.current) {
      if (won && !isWild) {
        setTrainerShown(true);
        setMessage(`${content.trainer!.title} ${gwa(content.trainer!.name)}의 승부에서 이겼다!`);
        await wait(DELAY[settings.textSpeed] * 1.4);
      } else if (!won) {
        setMessage('눈앞이 캄캄해졌다...');
        await wait(DELAY[settings.textSpeed] * 1.6);
      }
    }
    onEnd({ won, fled, caught: caughtRef.current ?? undefined, defeated, participants: [...participants.current].map(i => party[i].uid) });
  }

  useEffect(() => {
    const s = new BattleSession({
      player: party,
      enemy,
      gimmicks: run.options.gimmicks,
      enemyGimmicks: content.kind === 'boss' || content.kind === 'npc',
      seed: rngRef.current.int(1, 2 ** 30),
      kind: isWild ? 'wild' : 'trainer',
      doubles: content.doubles,
    });
    sessionRef.current = s;
    void (async () => {
      if (!isWild) {
        setMessage(`${content.trainer!.title} ${iga(content.trainer!.name)} 승부를 걸어왔다!`);
        await wait(DELAY[settings.textSpeed] * 1.2);
      }
      await advance();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- player actions ----
  const s = sessionRef.current;
  const req = s?.request('p1') as unknown as
    | { active?: { moves: { id: string; pp: number; maxpp: number; disabled?: boolean }[]; canMegaEvo?: boolean; canZMove?: ({ move: string } | null)[]; canDynamax?: boolean; maxMoves?: { maxMoves: { move: string }[] }; canTerastallize?: string; trapped?: boolean }[]; forceSwitch?: boolean[] }
    | undefined;
  const act = req?.active?.[0];
  const activeIdx = s ? s.monIndex(s.side('p1').active[0]) : 0;

  function useMove(i: number) {
    sfx('select');
    void submit([{ kind: 'move', slot: i, gimmick }]);
  }
  function switchTo(i: number) {
    sfx('select');
    void submit([{ kind: 'switch', to: s!.side('p1').pokemon.findIndex(p => s!.monIndex(p) === i) }]);
  }
  async function useItem(key: string, target?: number) {
    const def = itemDef(key);
    const sess = s!;
    run.bag[key]--;
    if (run.bag[key] <= 0) delete run.bag[key];
    setPhase('anim');
    if (def.kind === 'ball') {
      if (!isWild) {
        run.bag[key] = (run.bag[key] ?? 0) + 1;
        setMessage('남의 포켓몬은 잡을 수 없어!');
        await wait(DELAY[settings.textSpeed]);
        setPhase('command');
        return;
      }
      const idx = sess.monIndex(sess.side('p2').active[0]);
      sfx('ball');
      setMessage(`${eul(itemName(key))} 던졌다!`);
      setThrowing(true);
      updateSlot('p2', 0, { fx: 'out' });
      const chance = def.ball! >= 255 ? 1 : sess.catchChance(idx, def.ball!);
      const ok = rngRef.current.next() < chance;
      const shakes = ok ? 3 : Math.min(2, Math.floor(rngRef.current.next() * 3 * Math.min(1, chance * 3)));
      for (let k = 0; k < shakes + 1; k++) await wait(650);
      setThrowing(false);
      if (ok) {
        sfx('catch');
        caughtRef.current = enemy[idx];
        sess.sync('p2', enemy);
        setMessage(`신난다! ${eul(name('p2', idx).replace('야생 ', ''))} 잡았다!`);
        await wait(DELAY[settings.textSpeed] * 1.4);
        return finish();
      }
      updateSlot('p2', 0, { fx: '' });
      setMessage(['아깝다! 조금만 더 하면 잡을 수 있었는데!', '앗! 볼에서 나와 버렸다!', '아쉽다! 거의 잡았는데!'][shakes] ?? '앗! 볼에서 나와 버렸다!');
      await wait(DELAY[settings.textSpeed]);
      return submit([{ kind: 'pass' }]);
    }
    const nm = name('p1', target!);
    if (def.kind === 'heal') {
      const amt = def.heal! >= 9999 ? 9999 : def.heal!;
      sess.heal('p1', target!, amt);
      if (def.cure) sess.cureStatus('p1', target!);
      sfx('heal');
      setMessage(`${nm}의 체력이 회복되었다!`);
    } else if (def.kind === 'status') {
      sess.cureStatus('p1', target!);
      setMessage(`${nm}의 상태이상이 나았다!`);
    } else if (def.kind === 'revive') {
      sess.revive('p1', target!, def.revive!);
      sfx('heal');
      setMessage(`${eun(nm)} 기운을 되찾았다!`);
    } else if (def.kind === 'pp') {
      sess.restorePP('p1', target!, def.pp!);
      setMessage(`${nm}의 PP가 회복되었다!`);
    }
    const sp = sess.side('p1').pokemon.find(p => sess.monIndex(p) === target);
    const slot = sess.side('p1').active.findIndex(a => a === sp);
    if (sp && slot >= 0) updateSlot('p1', slot, { hp: sp.hp, status: (sp.status as string) || null });
    await wait(DELAY[settings.textSpeed]);
    return submit([{ kind: 'pass' }]);
  }
  async function flee() {
    setPhase('anim');
    sfx('select');
    setMessage('무사히 도망쳤다!');
    await wait(DELAY[settings.textSpeed]);
    void finish(true);
  }

  const bg = BIOMES[biome] ?? BIOMES.plains;
  const battleItems = Object.entries(run.bag).filter(([k, n]) => n > 0 && itemDef(k).battle && (isWild || itemDef(k).kind !== 'ball'));

  return (
    <div className="battle">
      <div className="arena">
        <div className="sky" style={{ background: `linear-gradient(${bg.sky} 0%, ${bg.sky} 48%, ${bg.ground} 48%, ${bg.ground} 100%)` }} />
        <div className="pad foe" />
        <div className="pad me" />
        {!isWild && <div className={'trainer-pic' + (trainerShown ? '' : ' gone')}><TrainerSprite sprite={content.trainer!.sprite} size={140} /></div>}
        {view.p2.map((v, i) => v && !v.hidden && (
          <div key={'f' + i} className={`mon foe s${i} ${v.fx}${v.dmax ? ' dmax' : ''}${v.tera ? ' tera' : ''}`}>
            <Sprite species={v.species} shiny={enemy[v.index]?.shiny} size={200} />
          </div>
        ))}
        {view.p1.map((v, i) => v && !v.hidden && (
          <div key={'m' + i} className={`mon me s${i} ${v.fx}${v.dmax ? ' dmax' : ''}${v.tera ? ' tera' : ''}`}>
            <Sprite species={v.species} back shiny={party[v.index]?.shiny} size={220} />
          </div>
        ))}
        {throwing && <div className="pokeball-throw" />}
        {flash && <div className={`flash on t-${flash}`} />}
        {!isWild && (
          <div className="balls foe">
            {enemy.map((_m, i) => <i key={i} className={s?.side('p2').pokemon.find(p => s.monIndex(p) === i)?.fainted ? 'x' : ''} />)}
          </div>
        )}
        {view.p2.map((v, i) => v && !v.hidden && <InfoBox key={'fi' + i} side="foe" slot={i} v={v} mon={enemy[v.index]} showNumbers={false} />)}
        {view.p1.map((v, i) => v && !v.hidden && <InfoBox key={'mi' + i} side="me" slot={i} v={v} mon={party[v.index]} showNumbers />)}
      </div>

      <div className="dock">
        <div className="box msg" onClick={() => skipRef.current?.()} role="status" aria-live="polite">
          {message}
          {phase === 'anim' && <span className="more">▼</span>}
        </div>
        <div className="box">
          {phase === 'command' && (
            <div className="cmds">
              <button className="btn primary" onClick={() => { sfx('select'); setPhase('fight'); }}>싸운다</button>
              <button className="btn" onClick={() => { sfx('select'); setPhase('bag'); }}>가방</button>
              <button className="btn" onClick={() => { sfx('select'); setPhase('party'); }}>포켓몬</button>
              <button className="btn" disabled={!isWild} onClick={flee}>도망친다</button>
            </div>
          )}
          {phase === 'fight' && act && (
            <div className="col" style={{ gap: 6 }}>
              <div className="cmds">
                {act.moves.map((m, i) => {
                  const zName = gimmick === 'zmove' ? act.canZMove?.[i]?.move : undefined;
                  const maxName = gimmick === 'dynamax' ? act.maxMoves?.maxMoves[i]?.move : undefined;
                  const mv = Dex.moves.get(zName ?? maxName ?? m.id);
                  const disabled = !!m.disabled || m.pp <= 0 || (gimmick === 'zmove' && !zName);
                  return (
                    <button key={m.id} className="btn movebtn" disabled={disabled} onClick={() => useMove(i)}>
                      <span>{koMove(mv.id)}</span>
                      <span className="meta"><TypeBadge type={mv.category === 'Status' ? 'Status' : mv.type} /><span className="num">PP {m.pp}/{m.maxpp}</span></span>
                    </button>
                  );
                })}
              </div>
              <div className="gimmicks">
                {act.canMegaEvo && <button className={'gimmick' + (gimmick === 'mega' ? ' on' : '')} onClick={() => setGimmick(gimmick === 'mega' ? undefined : 'mega')}>메가진화</button>}
                {act.canZMove && <button className={'gimmick' + (gimmick === 'zmove' ? ' on' : '')} onClick={() => setGimmick(gimmick === 'zmove' ? undefined : 'zmove')}>Z기술</button>}
                {act.canDynamax && <button className={'gimmick' + (gimmick === 'dynamax' ? ' on' : '')} onClick={() => setGimmick(gimmick === 'dynamax' ? undefined : 'dynamax')}>다이맥스</button>}
                {act.canTerastallize && <button className={'gimmick' + (gimmick === 'terastallize' ? ' on' : '')} onClick={() => setGimmick(gimmick === 'terastallize' ? undefined : 'terastallize')}>테라스탈 ({koType(act.canTerastallize)})</button>}
                <button className="btn small dark" onClick={() => setPhase('command')}>뒤로</button>
              </div>
            </div>
          )}
          {phase === 'bag' && (
            <div className="col" style={{ gap: 6, maxHeight: 220, overflowY: 'auto' }}>
              {battleItems.length === 0 && <p className="muted">쓸 수 있는 도구가 없어요.</p>}
              {battleItems.map(([k, n]) => (
                <button key={k} className="btn small" style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'space-between' }} onClick={() => {
                  sfx('select');
                  if (itemDef(k).kind === 'ball') void useItem(k);
                  else { setPendingItem(k); setPhase('bagTarget'); }
                }}>
                  <span className="row" style={{ gap: 6 }}><ItemIcon id={k} />{itemName(k)}</span><span className="num">×{n}</span>
                </button>
              ))}
              <button className="btn small dark" onClick={() => setPhase('command')}>뒤로</button>
            </div>
          )}
          {(phase === 'party' || phase === 'forceSwitch' || phase === 'bagTarget') && (
            <div className="col" style={{ gap: 4, maxHeight: 260, overflowY: 'auto' }}>
              {party.map((m, i) => {
                const sp = s?.side('p1').pokemon.find(p => s.monIndex(p) === i);
                const hp = sp ? sp.hp : m.hp;
                const mhp = sp ? sp.maxhp : maxHp(m);
                const fainted = sp ? sp.fainted : m.hp <= 0;
                const active = i === activeIdx && !fainted;
                const def = pendingItem ? itemDef(pendingItem) : null;
                let disabled = false;
                if (phase !== 'bagTarget') disabled = fainted || active || (phase === 'party' && !!act?.trapped);
                else if (def?.kind === 'revive') disabled = !fainted;
                else disabled = fainted;
                return (
                  <button key={m.uid} className="btn small" disabled={disabled} style={{ display: 'flex', gap: 8, alignItems: 'center' }} onClick={() => {
                    if (phase === 'bagTarget') { const it = pendingItem!; setPendingItem(null); void useItem(it, i); }
                    else switchTo(i);
                  }}>
                    <Sprite species={m.species} size={32} shiny={m.shiny} />
                    <span className="grow" style={{ textAlign: 'left' }}>{koSpecies(m.species)} Lv.{m.level}{active ? ' (전투 중)' : ''}</span>
                    <span className="num" style={{ fontSize: 11 }}>{hp}/{mhp}</span>
                  </button>
                );
              })}
              {phase !== 'forceSwitch' && <button className="btn small dark" onClick={() => { setPendingItem(null); setPhase(phase === 'bagTarget' ? 'bag' : 'command'); }}>뒤로</button>}
            </div>
          )}
          {(phase === 'anim' || phase === 'end') && <p className="muted" style={{ fontSize: 12 }}>{phase === 'end' ? '배틀 종료' : '메시지를 누르면 빨리 넘어가요.'}</p>}
        </div>
      </div>
    </div>
  );
}

function InfoBox({ side, slot, v, mon, showNumbers }: { side: 'foe' | 'me'; slot: number; v: SlotView; mon?: Mon; showNumbers: boolean }) {
  if (!mon) return null;
  return (
    <div className={`infobox ${side} s${slot}`}>
      <div className="spread" style={{ flexWrap: 'nowrap' }}>
        <span className="nm">{mon.nickname ?? koSpecies(species(v.species).baseSpecies)}{mon.gender === 'M' ? ' ♂' : mon.gender === 'F' ? ' ♀' : ''}</span>
        <span className="lv">Lv.{mon.level}</span>
      </div>
      <div className="row" style={{ gap: 4, flexWrap: 'nowrap' }}>
        <span style={{ fontSize: 10, fontWeight: 700, color: '#d18c1d' }}>HP</span>
        <div className="grow"><HpBar hp={v.hp} max={v.maxhp} /></div>
        <StatusTag status={v.status} />
      </div>
      {showNumbers && <div className="num" style={{ textAlign: 'right', fontSize: 11 }}>{v.hp}/{v.maxhp}</div>}
      {v.tera && <div style={{ fontSize: 10 }}>테라스탈: {koType(v.tera)}</div>}
    </div>
  );
}

function translateError(err: string): string {
  if (err.includes('trapped') || err.includes("can't switch")) return '지금은 교체할 수 없어!';
  if (err.includes('disabled')) return '그 기술은 지금 쓸 수 없어!';
  if (err.includes('PP')) return 'PP가 부족해!';
  return '그 행동은 지금 할 수 없어!';
}
