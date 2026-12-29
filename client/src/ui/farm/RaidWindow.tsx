// The battle against a 서리꾼 무리: who comes along first, then the field.
import { useMemo, useState } from 'react';
import { Modal } from '../components/bits';
import { TurnCover, useSideways } from '../components/games/Landscape';
import { DefenseField } from '../components/games/DefenseField';
import type { Meta } from '../../game/types';
import type { Result } from '../../game/games/front';
import { raidCfg, raidTeam } from '../../game/farm/raidBattle';
import { koSpecies } from '../../game/dex';
import { MonPic } from './kit';
import { MONS } from '../../game/games/front';
import '../components/games/defense.css';

export function RaidWindow({ meta, d, onEnd }: { meta: Meta; d: number; onEnd: (won: boolean | null) => void }) {
  const [go, setGo] = useState(false), [res, setRes] = useState<Result | null>(null), held = useSideways(go), cfg = useMemo(() => raidCfg(meta, d), [d]), team = useMemo(() => raidTeam(meta, d), [d]); // eslint-disable-line react-hooks/exhaustive-deps
  if (res) return <Modal title="서리꾼 무리" onClose={() => onEnd(res.win)}><p>{res.win ? '무리가 놀라서 달아났다! 밭은 무사하다.' : '무리가 길목을 빠져나가 밭에 들어갔다.'}</p></Modal>;
  if (!go) return (
    <Modal title="서리꾼 무리 막기" onClose={() => onEnd(null)}>
      <div className="col" style={{ gap: 10, maxWidth: 520 }}>
        <p>타워 디펜스와 같은 방법으로 농장 길목을 지켜요. {cfg.lives}마리가 빠져나가면 져요. 배치 코스트를 써서 길에는 막는 포켓몬을, 언덕에는 멀리 닿는 포켓몬을 세워 주세요.</p>
        <div className="fm-raid">{team.team.map((m, i) => <span key={m.mon} className={i < team.own ? 'on' : ''}><MonPic sp={MONS[m.mon]!.id} size={40} /><small>{koSpecies(MONS[m.mon]!.id)}</small></span>)}</div>
        <span className="muted">{team.own ? `${team.own}마리는 내 일꾼과 박스에서, ${team.team.length - team.own}마리는 근처에 살던 포켓몬이 도와줘요.` : '근처에 살던 포켓몬들이 도와줘요.'}</span>
        <button className="btn primary" data-numkeys onClick={() => setGo(true)}>시작하기</button>
      </div>
    </Modal>
  );
  return <Modal title="서리꾼 무리 막기" className={held === 'no' ? 'wide' : 'land-win'}>{held === 'tall' && <TurnCover name="서리꾼 무리 막기" />}<div className="col game-win wide"><DefenseField cfg={cfg} title="농장 길목" note="서리꾼 무리" onLives={() => undefined} onEnd={setRes} /></div></Modal>;
}
