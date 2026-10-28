// 함께 걷기 battle: you and your partner against a trainer (ui/multi/together.ts runs it). When it ends, your save takes
// your own result and you are back in town.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp, go, toast } from '../store';
import { updateSlot } from '../save';
import { music, battleTrack } from '../audio';
import { BattleView, type Feed } from './BattleView';
import { giveExp, blackoutIfDown } from './Wild';
import type { FeedEvent, SideRequest } from '../../game/battle/controller';
import { useTogether, tgSubscribe, tgChoose, tgApply, tgDone, tgPay } from '../multi/together';
import { fieldWeather } from '../../game/weather';

export function TogetherScreen() {
  const battle = useTogether(s => s.battle);
  const final = useTogether(s => s.final);
  const me = useApp(s => s.account?.username ?? '');
  const [ended, setEnded] = useState(false);
  const applied = useRef(false);
  // The guest's battle runs on the host's device: waiting a minute for it (after choosing, or for the result) with
  // nothing coming means their tab closed, so offer a way out.
  const waiting = useRef(0);
  const [stale, setStale] = useState(false);
  useEffect(() => {
    if (!battle || battle.host === me) return;
    const t = setInterval(() => setStale(!applied.current && !!waiting.current && Date.now() - waiting.current > 60_000), 5000);
    return () => clearInterval(t);
  }, [battle?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (ended && !final) waiting.current = Date.now(); }, [ended]); // eslint-disable-line react-hooks/exhaustive-deps
  const feed = useMemo<Feed | null>(() => {
    if (!battle) return null;
    music(battleTrack({ kind: 'trainer', region: 'hoenn', stage: 3, sprite: battle.trainer.sprite }));
    let owners: Record<number, string> = {};
    const track = (evs: FeedEvent[]) => { for (const e of evs) if (e.t === 'request' && e.req) owners = (e.req as SideRequest).owners ?? owners; };
    return {
      side: 'p1',
      controls: slot => owners[slot] === me,
      team: battle.team,
      foeTeam: battle.foe,
      wild: false,
      foeTrainer: { name: battle.trainer.name, title: battle.trainer.title, sprite: battle.trainer.sprite },
      biome: battle.arena ?? 'battle',
      lastingWeather: !!fieldWeather(battle.weather),
      canForfeit: false,
      canUse: m => m.owner === me || !battle.team.some(x => x.owner === me && x.hp > 0),
      subscribe: cb => tgSubscribe(evs => { waiting.current = 0; track(evs); cb(evs); }),
      choose: (slot, action) => { waiting.current = Date.now(); tgChoose(slot, action); },
    };
  }, [battle?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Once the battle is over on screen and the result is in: my save takes my part, then back to town.
  useEffect(() => {
    if (!ended || !final || !battle || applied.current) return;
    applied.current = true;
    const notes: string[] = [];
    let down = false;
    updateSlot(s => {
      tgApply(s.meta, me, battle, final, giveExp, notes);
      down = blackoutIfDown(s.meta, notes);
    });
    if (down) toast('눈앞이 캄캄해졌다… 정신을 차려 보니 쉴 곳에 와 있었다.');
    for (const n of notes.slice(0, 5)) toast(n);
    music('');
    tgDone();
    go('lobby');
  }, [ended, final]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!battle || !feed) { go('lobby'); return null; }
  return (
    <>
      {stale && (
        <div className="box row" style={{ position: 'fixed', top: 8, left: '50%', transform: 'translateX(-50%)', zIndex: 50, gap: 8, alignItems: 'center' }}>
          <span>파트너와의 연결이 끊긴 것 같다.</span>
          <button className="btn small" onClick={() => { applied.current = true; tgDone(); music(''); go('lobby'); }}>마을로 돌아가기</button>
        </div>
      )}
      <BattleView key={battle.id} feed={feed} rewards={() => tgPay(battle)} onEnd={() => setEnded(true)} />
    </>
  );
}
