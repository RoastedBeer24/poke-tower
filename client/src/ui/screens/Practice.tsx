// Practice battles with townspeople: your box Pokemon (level 50, healed copies) against theirs. No rewards, no records.
import { useMemo, useRef, useState } from 'react';
import { useApp, go } from '../store';
import { music, battleTrack, sfx } from '../audio';
import { BattleController, type ControllerOutcome } from '../../game/battle/controller';
import { BattleView, localFeed } from './BattleView';
import { MonCard } from './Facility';
import { TeamPresets } from '../components/TeamPresets';
import { TrainerSprite } from '../components/Sprite';
import { Kbd } from '../components/Kbd';
import { atLevel } from '../../game/facility/rules';
import { makeTeam } from '../../game/facility/sets';
import { Rng } from '../../game/rng';

export interface PracticeFoe { name: string; title: string; sprite: string; tier: number; win: string; lose: string }
let pending: PracticeFoe | null = null;
/** Opened from a townsperson's dialogue. */
export function startPractice(f: PracticeFoe) { pending = f; go('practice'); }

export function PracticeScreen() {
  const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null))!;
  const [foe] = useState(() => pending);
  const [picked, setPicked] = useState<string[]>([]);
  const [fight, setFight] = useState(false);
  const [result, setResult] = useState<boolean | null>(null);
  const box = meta.storage?.mons ?? [];
  if (!foe) { go('lobby'); return null; }
  const back = () => { music('town'); go('lobby'); };
  if (fight) return <PracticeBattle foe={foe} team={picked.map(u => box.find(m => m.uid === u)!).filter(Boolean)} onEnd={o => { setFight(false); setResult(o.winner === 'p1'); }} />;
  return (
    <div className="col" style={{ gap: 12, maxWidth: 820, width: '100%', alignSelf: 'center' }}>
      <div className="spread"><h1>연습 대전</h1><button className="btn" onClick={back}><Kbd k="Esc" />돌아가기</button></div>
      <div className="box row" style={{ gap: 10 }}>
        <TrainerSprite sprite={foe.sprite} size={72} />
        <div className="col" style={{ gap: 2 }}>
          <b>{foe.title} {foe.name}</b>
          <span style={{ fontSize: 13 }}>{result === null ? '포켓몬 박스 포켓몬 3마리로 가볍게 겨뤄 보자! (Lv.50, 보상 없음)' : result ? `「${foe.lose}」` : `「${foe.win}」`}</span>
        </div>
      </div>
      <div className="box col" style={{ gap: 8 }}>
        <h3>내 포켓몬 {picked.length}/3</h3>
        {!box.length && <p>포켓몬 박스에 포켓몬이 없어요.</p>}
        <TeamPresets picked={picked} size={3} onLoad={setPicked} />
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(104px, 1fr))' }}>
          {box.map(m => { const on = picked.includes(m.uid); return <MonCard key={m.uid} m={m} on={on} onClick={() => { sfx('select'); setPicked(on ? picked.filter(u => u !== m.uid) : picked.length < 3 ? [...picked, m.uid] : picked); }} />; })}
        </div>
        <button className="btn primary" disabled={!picked.length} onClick={() => { sfx('confirm'); setResult(null); setFight(true); }}>{result === null ? '대전 시작' : '한 번 더'}</button>
      </div>
    </div>
  );
}

function PracticeBattle({ foe, team, onEnd }: { foe: PracticeFoe; team: import('../../game/types').Mon[]; onEnd: (o: ControllerOutcome) => void }) {
  const done = useRef(false);
  const feed = useMemo(() => {
    music(battleTrack({ kind: 'trainer', region: 'hoenn', stage: 3 + foe.tier * 2, sprite: foe.sprite }));
    const p1 = team.map(m => atLevel(m, 50));
    const p2 = makeTeam(new Rng(Math.floor(Math.random() * 2 ** 30)), 3, foe.tier, 50, p1.map(m => m.species));
    const ctl = new BattleController({
      canForfeit: true, p1, p2, kind: 'trainer', doubles: false,
      gimmicks: { mega: true, z: true, dmax: true, tera: true }, enemyGimmicks: foe.tier >= 2,
      ai: { p2: 1 + foe.tier }, trainers: { p2: { name: foe.name, title: foe.title, sprite: foe.sprite, intro: '좋아, 연습이라도 봐주지 않을 거야!', lose: foe.lose } },
    });
    return localFeed(ctl, 'p1', 'battle', undefined);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <BattleView feed={feed} onEnd={o => { if (done.current) return; done.current = true; music('town'); onEnd(o); }} />;
}
