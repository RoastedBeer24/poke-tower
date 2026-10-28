// 피라미드 탐사 (B8): Max Adventure in a pyramid (rules in game/pyramid.ts). Solo with three helper bots: pick a
// rental, choose a chamber at each fork, beat its Dynamax Pokemon (the raid screen, Dynamax rules), swap rentals,
// meet the legendary at the bottom, then keep one Pokemon you beat.
import { BgmButton } from '../components/BgmPicker';
import { useEffect, useRef, useState } from 'react';
import { go, toast } from '../store';
import { updateSlot } from '../save';
import { sfx, music } from '../audio';
import { Sprite } from '../components/Sprite';
import { TypeBadge } from '../components/bits';
import { RaidBattle } from './Raid';
import { RaidEngine, BOT_NAMES, type RaidView } from '../../game/raidEngine';
import { CHAMBERS, CHAMBER_MS, LEVEL, bpFor, chamberBoss, cleared, helperMon, isLegendRoom, newAdventure, rentals, type Adventure } from '../../game/pyramid';
import { deposit } from '../../game/storage';
import { markOrigin } from '../../game/records';
import { healMon } from '../../game/mon';
import { koSpecies, koType, species } from '../../game/dex';
import { eul, gwa } from '../../game/battle/josa';
import type { Mon } from '../../game/types';

const ME = 'me';
type Step = { k: 'rent'; seed: number } | { k: 'fork' } | { k: 'battle'; room: string } | { k: 'won'; mon: Mon } | { k: 'end' };

export function PyramidScreen() {
  const [adv, setAdv] = useState<Adventure | null>(null);
  const [step, setStep] = useState<Step>({ k: 'rent', seed: (Math.random() * 2 ** 30) | 0 });
  const [view, setView] = useState<RaidView | null>(null);
  const engine = useRef<RaidEngine | null>(null);
  useEffect(() => music(step.k === 'battle' ? 'battle_legendary_kanto' : 'menu'), [step.k]);

  // The chamber battle: the engine runs here (no room), bots act on its clock.
  useEffect(() => {
    if (step.k !== 'battle' || !adv) return;
    const boss = chamberBoss(adv, step.room);
    const members = [{ id: ME, name: '나', bot: false, mon: adv.rental }, ...[0, 1, 2].map(i => ({ id: `bot${i}`, name: BOT_NAMES[(adv.depth + i) % BOT_NAMES.length]!, bot: true, mon: helperMon(adv.seed + adv.depth, i) }))];
    const e = new RaidEngine(boss, members, Date.now(), adv.seed + adv.depth, { max: true, ms: CHAMBER_MS });
    engine.current = e;
    setView(e.view());
    let last = -1;
    const t = setInterval(() => {
      e.tick();
      if (e.version !== last) { last = e.version; setView(e.view()); }
      if (e.phase !== 'fight') {
        clearInterval(t);
        setTimeout(() => {
          if (e.phase === 'won') { sfx('catch'); const m = cleared(adv, step.room); setAdv({ ...adv }); setStep({ k: 'won', mon: m }); }
          else { adv.over = 'lost'; setAdv({ ...adv }); setStep({ k: 'end' }); }
        }, 1500);
      }
    }, 250);
    return () => clearInterval(t);
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  const frame = (body: React.ReactNode) => (
    <div className="col" style={{ gap: 12, maxWidth: 820, width: '100%', alignSelf: 'center' }}>
      <div className="spread">
        <h1>피라미드 탐사</h1>
        <div className="row"><BgmButton />{adv && <span className="chip">무덤방 {Math.min(adv.depth, CHAMBERS)}/{CHAMBERS}{adv.depth >= CHAMBERS ? ' · 가장 깊은 방' : ''}</span>}<button className="btn" onClick={() => go('lobby')}>{adv && !adv.over ? '탐사 포기' : '돌아가기'}</button></div>
      </div>
      {body}
    </div>
  );

  if (step.k === 'rent') {
    const list = rentals(step.seed);
    return frame(
      <div className="box col" style={{ gap: 8 }}>
        <p>모래 속에 잠든 피라미드. 무덤방마다 다이맥스의 힘으로 거대해진 포켓몬이 지키고 있다. 함께할 탐험가 셋과 함께 아래로 내려간다.</p>
        <span className="muted" style={{ fontSize: 12 }}>대여 포켓몬 하나를 고른다 (Lv.{LEVEL}). 무덤방을 지날 때마다 그 방의 포켓몬과 바꿀 수 있다. 한 번이라도 지면 탐사가 끝난다.</span>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
          {list.map(m => (
            <button key={m.uid} className="card" style={{ alignItems: 'center', color: 'var(--ink)' }} onClick={() => { sfx('confirm'); setAdv(newAdventure(step.seed, m)); setStep({ k: 'fork' }); }}>
              <Sprite species={m.species} size={72} />
              <b>{koSpecies(m.species)}</b>
              <div className="row" style={{ gap: 4, justifyContent: 'center' }}>{species(m.species).types.map(t => <TypeBadge key={t} type={t} />)}</div>
            </button>
          ))}
        </div>
      </div>,
    );
  }
  if (!adv) return null;
  if (step.k === 'battle' && view) return frame(<RaidBattle v={view} me={ME} send={a => engine.current?.act(ME, a as never)} />);
  if (step.k === 'fork') {
    if (isLegendRoom(adv)) return frame(
      <div className="box col" style={{ alignItems: 'center', gap: 8, textAlign: 'center' }}>
        <p>가장 깊은 방의 봉인이 풀린다. 거대한 기운이 방 안을 가득 채운다…</p>
        <Sprite species={adv.legend} size={140} />
        <b>{koSpecies(adv.legend)}</b>
        <button className="btn primary" onClick={() => setStep({ k: 'battle', room: adv.legend })}>맞선다</button>
      </div>,
    );
    return frame(
      <div className="box col" style={{ gap: 8 }}>
        <p>통로가 둘로 갈라진다. 어느 무덤방으로 갈까?</p>
        <div className="row" style={{ gap: 8, alignItems: 'center' }}><Sprite species={adv.rental.species} size={56} /><span>지금 함께하는 포켓몬: <b>{koSpecies(adv.rental.species)}</b></span></div>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
          {adv.forks[adv.depth]!.map((r, i) => (
            <button key={i} className="card" style={{ alignItems: 'center', color: 'var(--ink)' }} onClick={() => { sfx('confirm'); setStep({ k: 'battle', room: r.species }); }}>
              <span className="muted" style={{ fontSize: 12 }}>{i ? '오른쪽 통로' : '왼쪽 통로'}</span>
              <span>벽화에 새겨진 것:</span>
              <TypeBadge type={r.type} />
              <span className="muted" style={{ fontSize: 11 }}>{koType(r.type)} 타입의 기운이 흘러나온다</span>
            </button>
          ))}
        </div>
      </div>,
    );
  }
  if (step.k === 'won') {
    const m = step.mon;
    return frame(
      <div className="box col" style={{ alignItems: 'center', gap: 8, textAlign: 'center' }}>
        <p>{eul(koSpecies(m.species))} 쓰러뜨렸다! {adv.over === 'won' ? '피라미드의 가장 깊은 곳까지 다다랐다.' : '함께 데려갈까?'}</p>
        <Sprite species={m.species} size={100} />
        {adv.over === 'won' ? <button className="btn primary" onClick={() => setStep({ k: 'end' })}>탐사를 마친다</button> : (
          <div className="row" style={{ gap: 8 }}>
            <button className="btn" onClick={() => { setAdv({ ...adv, rental: structuredClone(m) }); toast(`${eul(koSpecies(m.species))} 데려가기로 했다.`); setStep({ k: 'fork' }); }}>{gwa(koSpecies(m.species))} 바꾼다</button>
            <button className="btn primary" onClick={() => setStep({ k: 'fork' })}>{gwa(koSpecies(adv.rental.species))} 계속 간다</button>
          </div>
        )}
      </div>,
    );
  }
  // The end: keep one Pokemon you beat (if any) and the BP.
  return frame(<Ending adv={adv} />);
}

function Ending({ adv }: { adv: Adventure }) {
  const [done, setDone] = useState<string | null>(null);
  const bp = bpFor(adv);
  const keep = (m: Mon | null) => {
    let msg = '';
    updateSlot(s => {
      s.meta.bp += bp;
      if (m) {
        const c = { ...structuredClone(m), uid: `pyr:${adv.seed}:${Date.now()}` } as Mon;
        healMon(c);
        markOrigin(c, '피라미드 탐사');
        msg = deposit(s.meta, [c]) ? `${eul(koSpecies(m.species))} 외부 박스로 데려갔다.` : '외부 박스가 가득 차서 데려가지 못했다.';
      }
    });
    sfx('level');
    setDone(`BP를 ${bp} 받았다. ${msg}`);
  };
  return (
    <div className="box col" style={{ alignItems: 'center', gap: 8, textAlign: 'center' }}>
      <h2>{adv.over === 'won' ? '탐사 성공!' : '탐사 끝'}</h2>
      {done ? <><p>{done}</p><button className="btn primary" onClick={() => go('lobby')}>돌아가기</button></> : (
        <>
          <p>{adv.beaten.length ? '쓰러뜨린 포켓몬 가운데 하나를 데려갈 수 있다.' : '아무것도 얻지 못했다…'} (BP {bp})</p>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
            {adv.beaten.map((m, i) => (
              <button key={i} className="card" style={{ alignItems: 'center', color: 'var(--ink)' }} onClick={() => keep(m)}>
                <Sprite species={m.species} size={64} />
                <span style={{ fontSize: 12 }}>{koSpecies(m.species)}</span>
              </button>
            ))}
          </div>
          <button className="btn" onClick={() => keep(null)}>{adv.beaten.length ? '아무도 데려가지 않는다' : '돌아간다'}</button>
        </>
      )}
    </div>
  );
}
