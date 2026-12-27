// 시작 길잡이 (game/guide.ts): the list of first things to do with where they are, the rewards, and the small line on the town screen.
import { useState } from 'react';
import { Modal } from './bits';
import { toast, useApp } from '../store';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { holdInput } from '../inputGuard';
import { tpText } from '../../game/tp';
import { STEPS, FINISH_TICKETS, stepState, guideReady, guideNext, guideOver, guideWaits, goOf, claimGuide, type GuideStep } from '../../game/guide';
import type { Meta } from '../../game/types';
import { taxiBlock, taxiFare } from '../../game/taxi';
import { placeOfMap } from '../../game/worldMap';
import { isNight } from '../../game/daylight';
import { keyFor, keyName } from '../keymap';
import { askYes } from '../ask';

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

const HI = 'pt:guide:hi';
/** A brand-new player (nothing done yet, never greeted on this device): the guide opens by itself once. */
export function guideGreets(meta: Meta): boolean {
  try { if (/[?&]e2e/.test(location.search) || localStorage.getItem(HI)) return false; } catch { return false; }
  return !meta.guide?.off && !meta.guide?.got?.length && !guideReady(meta).length && !meta.tp && !meta.clears;
}

export function GuideWindow({ onClose: shut, here, onGo }: { onClose: () => void; here: string; onGo: (go: GuideStep['go']) => void }) {
  const [hi] = useState(() => { try { return !localStorage.getItem(HI); } catch { return false; } });
  const onClose = () => { try { localStorage.setItem(HI, '1'); } catch { /* storage off */ } shut(); };
  const meta = useApp(s => s.slots[s.slot!]!.meta);
  // the same rule as 빠른 검색: inside the place you are in it is a walk (no fare), else the taxi's fare, asked first
  const to = (s: GuideStep) => goOf(meta, s);
  const near = (s: GuideStep) => placeOfMap(here)?.key === to(s).to;
  const fare = (s: GuideStep) => (near(s) ? 0 : taxiFare(here, to(s).to));
  const leave = async (s: GuideStep) => {
    if (fare(s) && !(await askYes(`아머까오 택시를 불러 갈까요?\n요금 ${tpText(fare(s))}`))) return;
    onClose(); onGo(to(s));
  };
  const stay = (s: GuideStep) => near(s) && (!to(s).room || to(s).room === here) && !to(s).at;   // already standing there
  const ready = guideReady(meta), next = guideNext(meta), over = guideOver(meta);
  const doneN = STEPS.filter(s => stepState(meta, s) !== 'todo').length;
  return (
    <Modal title="시작 길잡이" className="wide" onClose={onClose}>
      <div className="col" style={{ gap: 10 }}>
        {hi && !doneN && <div className="box col" style={{ gap: 4 }}>
          <b>포켓몬 타워에 오신 것을 환영해요!</b>
          <span style={{ fontSize: 13 }}>탑을 오르고, 야생 포켓몬을 잡고, 농장을 가꾸고, 게임코너에서 놀 수 있어요. 순서는 자유예요. 아래 1번부터 해 보면 필요한 TP를 받으면서 하나씩 익힐 수 있어요.</span>
          <span style={{ fontSize: 13 }}>이동은 {(['up', 'left', 'down', 'right'] as const).map(a => keyName(keyFor(a))).join('')}, 말 걸기는 {keyName(keyFor('A'))}, 메뉴는 {keyName(keyFor('X'))}예요. 찾는 것이 있으면 Ctrl+K로 검색하세요.</span>
        </div>}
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
                <div className="col" style={{ gap: 4, alignItems: 'flex-end' }}>
                <span style={{ fontSize: 12, whiteSpace: 'nowrap' }}>{st === 'got' ? '받음' : st === 'ready' ? `✅ ${tpText(s.tp)}` : tpText(s.tp)}</span>
                {st === 'todo' && (guideWaits(meta, s) ? <span className="muted" style={{ fontSize: 11, whiteSpace: 'nowrap' }}>자라는 중</span> : <button className={'btn small' + (now ? ' primary' : '')} title="아머까오 택시로 바로 가요 (광장과 마이 하우스는 무료)" disabled={stay(s) || (!near(s) && !!taxiBlock(meta, here, to(s).to, isNight()))} onClick={() => leave(s)}>바로 가기{fare(s) ? ` · ${tpText(fare(s))}` : ''}</button>)}
                </div>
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
