// 함께 걷기 battle: you and your partner against a trainer (ui/multi/together.ts runs it). When it ends, your save takes
// your own result and you are back in town.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp, go, toast } from '../store';
import { updateSlot } from '../save';
import { music, battleTrack } from '../audio';
import { BattleView, type Feed } from './BattleView';
import { giveExp, blackoutIfDown } from './Wild';
import type { FeedEvent, SideRequest } from '../../game/battle/controller';
import { useTogether, tgSubscribe, tgChoose, tgApply, tgDone } from '../multi/together';
import { fieldWeather } from '../../game/weather';

export function TogetherScreen() {
  const battle = useTogether(s => s.battle);
  const final = useTogether(s => s.final);
  const me = useApp(s => s.account?.username ?? '');
  const [ended, setEnded] = useState(false);
  const applied = useRef(false);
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
      subscribe: cb => tgSubscribe(evs => { track(evs); cb(evs); }),
      choose: (slot, action) => tgChoose(slot, action),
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
  return <BattleView key={battle.id} feed={feed} onEnd={() => setEnded(true)} />;
}
