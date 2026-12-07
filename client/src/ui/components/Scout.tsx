// 스카우트 desk (tower lobby): today's candidates; try one for free for the day, or sign it for good (`game/scout.ts`).
import { useEffect, useState } from 'react';
import { useApp, toast } from '../store';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import type { Mon } from '../../game/types';
import { koSpecies, koMove, koAbility, koNature, species } from '../../game/dex';
import { candidates, scoutOf, tryOut, sign, SCOUT_TP, type ScoutResult } from '../../game/scout';
import { storageOf } from '../../game/storage';
import { tpText, today } from '../../game/tp';
import { eul } from '../../game/battle/josa';
import { Modal, TypeBadge } from './bits';
import { Sprite } from './Sprite';
import { MonSheet } from './MonSheet';

export function Scout({ onClose }: { onClose: () => void }) {
  const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null))!;
  const [sheet, setSheet] = useState<Mon | null>(null);
  useEffect(() => { if (meta.scoutSalt === undefined) updateSlot(s => { s.meta.scoutSalt ??= Math.floor(Math.random() * 2 ** 31); }); }, [meta.scoutSalt]);
  const day = today();
  const list = candidates(meta, day);
  const s = meta.scout?.day === day ? meta.scout : { signed: [] as string[], tried: [] as string[] };
  const box = storageOf(meta).mons;
  const act = (f: (m: typeof meta) => ScoutResult, ok: string) => {
    let res: ScoutResult = { ok: false, why: '' };
    updateSlot(x => { scoutOf(x.meta, day); res = f(x.meta); });
    if (res.ok) { sfx('level'); toast(ok); } else toast(res.why);
  };
  return (
    <Modal title="스카우트" onClose={onClose}>
      <div className="col" style={{ gap: 8, maxWidth: 560 }}>
        <span className="muted" style={{ fontSize: 12 }}>
          오늘의 후보 {list.length}마리예요. 마음에 드는 포켓몬은 오늘 하루 무료로 써 볼 수 있고(체험), {tpText(SCOUT_TP)}로 정식 영입하면 계속 함께해요.
          체험 포켓몬은 내일이 되면 돌아가요. 후보는 매일 바뀌어요. · 보유 {tpText(meta.tp ?? 0)}
        </span>
        {list.map(m => {
          const sp = species(m.species);
          const signed = s.signed.includes(m.species);
          const tried = s.tried.includes(m.species) && box.some(x => x.uid === `${m.uid}-t` && x.trialDay !== undefined);
          return (
            <div key={m.uid} className="box row" style={{ gap: 8, flexWrap: 'nowrap', alignItems: 'center' }}>
              <button className="btn ghost" style={{ padding: 0 }} onClick={() => setSheet(m)} title="자세히"><Sprite species={m.species} size={64} /></button>
              <div className="col" style={{ gap: 2, flex: 1, minWidth: 0 }}>
                <span><b>{koSpecies(m.species)}</b> <span className="muted num" style={{ fontSize: 11 }}>종족값 {sp.bst}</span></span>
                <span className="row" style={{ gap: 3 }}>{sp.types.map(t => <TypeBadge key={t} type={t} />)}</span>
                <span className="muted" style={{ fontSize: 11 }}>{koAbility(m.ability)} · {koNature(m.nature)} · {m.moves.map(x => koMove(x.id)).join(', ')}</span>
              </div>
              <div className="col" style={{ gap: 4 }}>
                {signed ? <span style={{ color: 'var(--good)', fontSize: 12 }}>영입함</span> : (
                  <>
                    <button className="btn small" disabled={s.tried.includes(m.species)} onClick={() => act(x => tryOut(x, m), `${eul(koSpecies(m.species))} 오늘 하루 체험해 본다!`)}>{tried ? '체험 중' : s.tried.includes(m.species) ? '체험함' : '무료 체험'}</button>
                    <button className="btn small primary" disabled={(meta.tp ?? 0) < SCOUT_TP} onClick={() => act(x => sign(x, m), `${eul(koSpecies(m.species))} 영입했다!`)}>영입 {tpText(SCOUT_TP)}</button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {sheet && <MonSheet mon={sheet} onClose={() => setSheet(null)} />}
    </Modal>
  );
}
