// 사파리존 encounter (no battle): throw a 사파리볼, bait or mud until it is caught, runs off, or you leave.
// Rules in game/safari.ts; the 사파리볼 count and steps live in meta.asdal.safari.
import { useRef, useState } from 'react';
import { useApp, toast } from '../store';
import { updateSlot } from '../save';
import { Modal } from './bits';
import { Sprite } from './Sprite';
import { sfx } from '../audio';
import { koSpecies } from '../../game/dex';
import { createMon } from '../../game/mon';
import { registerDex } from '../../game/run';
import { deposit } from '../../game/storage';
import { iga, eun, eul } from '../../game/battle/josa';
import { newFoe, safariTurn, type SafariAct } from '../../game/safari';

export function Safari({ species, level, shiny, onEnd }: { species: string; level: number; shiny: boolean; onEnd: (caught: boolean) => void }) {
  const balls = useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta.asdal?.safari?.balls ?? 0 : 0));
  const foe = useRef(newFoe(species, level, shiny));
  const ko = koSpecies(species);
  const [msg, setMsg] = useState(`야생 ${iga(ko)} 나타났다!`);
  const [over, setOver] = useState<null | 'caught' | 'fled' | 'ran' | 'out'>(null);
  const [shake, setShake] = useState(false);

  const finish = (how: 'caught' | 'fled' | 'ran' | 'out') => {
    updateSlot(s => {
      registerDex(s.meta, species, how === 'caught', shiny);
      if (how === 'caught') {
        const m = createMon(species, { level, shinyChance: shiny ? 1 : 0 });
        m.ball = 'safariball';
        if (!deposit(s.meta, [m])) toast('외부 박스가 가득 차서 놓아주었다…');
      }
    });
    setOver(how);
  };
  const act = (a: SafariAct | 'run') => {
    if (over || shake) return;
    if (a === 'run') { finish('ran'); setMsg('무사히 도망쳤다!'); return; }
    if (a === 'ball') {
      if (balls <= 0) return;
      updateSlot(s => { const sf = s.meta.asdal?.safari; if (sf) sf.balls = Math.max(0, sf.balls - 1); });
    }
    const r = safariTurn(foe.current, a);
    sfx(a === 'ball' ? 'confirm' : 'select');
    const thrown = a === 'ball' ? '사파리볼을 던졌다!' : a === 'bait' ? '먹이를 던졌다!' : '진흙을 던졌다!';
    if (a === 'ball') {
      setShake(true);
      setMsg(`${thrown}\n\n${'흔들… '.repeat(r.shakes || 1).trim()}`);
      setTimeout(() => {
        setShake(false);
        if (r.result === 'caught') { sfx('level'); setMsg(`신난다! ${eul(ko)} 잡았다!`); finish('caught'); return; }
        const left = balls - 1;
        if (r.result === 'fled') { setMsg(`앗! 볼에서 나와 버렸다!\n\n${eun(ko)} 도망쳤다…`); finish('fled'); return; }
        if (left <= 0) { setMsg('앗! 볼에서 나와 버렸다!\n\n사파리볼을 다 써 버렸다…'); finish('out'); return; }
        setMsg(`앗! 볼에서 나와 버렸다!\n\n${eun(ko)} ${foe.current.bait ? '먹이를 먹고 있다.' : foe.current.mud ? '화가 나 있다!' : '이쪽을 살피고 있다.'}`);
      }, 900 + r.shakes * 350);
      return;
    }
    if (r.result === 'fled') { setMsg(`${thrown}\n\n${eun(ko)} 도망쳤다…`); finish('fled'); return; }
    setMsg(`${thrown}\n\n${a === 'bait' ? `${eun(ko)} 먹이를 먹기 시작했다.` : `${eun(ko)} 화가 났다!`}`);
  };

  return (
    <Modal title="사파리존" onClose={over ? () => onEnd(over === 'caught') : undefined}>
      <div className="col" style={{ gap: 10, alignItems: 'center', textAlign: 'center' }}>
        <div style={{ transition: 'transform .15s', transform: shake ? 'scale(.2)' : over === 'caught' ? 'scale(0)' : over && over !== 'out' ? 'translateX(140%)' : 'none', opacity: over && over !== 'out' ? 0.4 : 1 }}>
          <Sprite species={species} shiny={shiny} size={112} />
        </div>
        <b>야생 {ko} Lv.{level}</b>
        <span style={{ whiteSpace: 'pre-line', minHeight: '3.2em' }}>{msg}</span>
        {!over ? (
          <div className="grid" data-numkeys style={{ gridTemplateColumns: 'repeat(2, minmax(120px, 1fr))', gap: 6, width: '100%' }}>
            <button className="btn primary" disabled={balls <= 0 || shake} onClick={() => act('ball')}>사파리볼 ({balls})</button>
            <button className="btn" disabled={shake} onClick={() => act('bait')}>먹이</button>
            <button className="btn" disabled={shake} onClick={() => act('mud')}>진흙</button>
            <button className="btn" disabled={shake} onClick={() => act('run')}>도망간다</button>
          </div>
        ) : (
          <button className="btn primary" data-numkeys onClick={() => onEnd(over === 'caught')}>확인</button>
        )}
      </div>
    </Modal>
  );
}
