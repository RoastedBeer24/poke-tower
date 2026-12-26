// 시작 길잡이 (game/guide.ts): the list of first things to do with where they are, the rewards, and the small line on the town screen.
import { Modal } from './bits';
import { toast, useApp } from '../store';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { holdInput } from '../inputGuard';
import { tpText } from '../../game/tp';
import { STEPS, FINISH_TICKETS, stepState, guideReady, guideNext, guideOver, claimGuide } from '../../game/guide';

export function claimGuideNow() {
  let r = { tp: 0, names: [] as string[], tickets: 0 };
  updateSlot(s => { r = claimGuide(s.meta); });
  if (!r.tp) return;
  holdInput(250);
  sfx('level');
  toast(`길잡이 보상 ${tpText(r.tp)}를 받았어요!${r.tickets ? ` 모든 단계를 마쳐서 스카우트 티켓 ${r.tickets}장도 받았어요.` : ''}`);
}

/** The line on the town screen: the next step, or rewards to take. Nothing once it is over or switched off. */
export function GuideChip({ onOpen }: { onOpen: () => void }) {
  const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]?.meta : undefined));
  if (!meta || meta.guide?.off || guideOver(meta)) return null;
  const ready = guideReady(meta).length, next = guideNext(meta);
  return (
    <button type="button" className={'chip guide-chip' + (ready ? ' ready' : '')} title="시작 길잡이 열기" onClick={() => { sfx('select'); onOpen(); }}>
      🧭 {ready ? `길잡이 보상 ${ready}개 받기` : next ? `${next.icon} ${next.name}` : ''}
    </button>
  );
}

export function GuideWindow({ onClose }: { onClose: () => void }) {
  const meta = useApp(s => s.slots[s.slot!]!.meta);
  const ready = guideReady(meta), next = guideNext(meta), over = guideOver(meta);
  const doneN = STEPS.filter(s => stepState(meta, s) !== 'todo').length;
  return (
    <Modal title="시작 길잡이" className="wide" onClose={onClose}>
      <div className="col" style={{ gap: 10 }}>
        <div className="row wrap" style={{ gap: 8, alignItems: 'center' }}>
          <span className="grow">{over ? '모든 단계를 마쳤어요. 이제 마음 가는 대로 즐겨 보세요!' : `타워 광장에서 처음 해 볼 만한 일이에요. ${doneN}/${STEPS.length} 완료 · 모두 마치면 스카우트 티켓 ${FINISH_TICKETS}장`}</span>
          {!over && <button className="btn primary" data-numkeys disabled={!ready.length} onClick={claimGuideNow}>{ready.length ? `보상 ${tpText(ready.reduce((a, s) => a + s.tp, 0))} 받기` : '받을 보상 없음'}</button>}
        </div>
        <div className="pc-grid2">
          {STEPS.map((s, i) => {
            const st = stepState(meta, s), now = next?.id === s.id;
            return (
              <div key={s.id} className="box" style={{ display: 'flex', gap: 10, padding: '8px 10px', alignItems: 'flex-start', opacity: st === 'got' ? 0.55 : 1, outline: now ? '2px solid var(--accent, #f0c040)' : undefined }}>
                <span style={{ fontSize: 24 }}>{s.icon}</span>
                <div className="col grow" style={{ gap: 2, minWidth: 0 }}>
                  <b>{i + 1}. {s.name}</b>
                  <span style={{ fontSize: 12 }}>{s.how}</span>
                  <span className="muted" style={{ fontSize: 12 }}>📍 {s.where}</span>
                </div>
                <span style={{ fontSize: 12, whiteSpace: 'nowrap' }}>{st === 'got' ? '받음' : st === 'ready' ? `✅ ${tpText(s.tp)}` : tpText(s.tp)}</span>
              </div>
            );
          })}
        </div>
        {!over && <label className="row" style={{ gap: 6, fontSize: 13 }}>
          <input type="checkbox" checked={!meta.guide?.off} onChange={e => { const on = e.target.checked; updateSlot(s => { const g = (s.meta.guide ??= {}); if (on) delete g.off; else g.off = true; }); }} /> 마을 화면에 다음 할 일 보이기
        </label>}
      </div>
    </Modal>
  );
}
