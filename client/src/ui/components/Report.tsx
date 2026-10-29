import { useState } from 'react';
import { api } from '../../net/api';
import { getState, toast } from '../store';
import { recentErrors, onCrash } from '../errlog';
import { onBattleRecover, type BattleController } from '../../game/battle/controller';
import { Modal } from './bits';

type Live = { __battle?: BattleController };
/** The battle on screen, if any: a save point to rebuild it plus the last log lines. */
function battleContext(of?: BattleController) {
  const ctl = of ?? (window as unknown as Live).__battle;
  if (!ctl || (!of && ctl.done)) return null;
  try {
    return { snapshot: ctl.snapshot(), cfg: { kind: ctl.cfg.kind, doubles: ctl.cfg.doubles, gimmicks: ctl.cfg.gimmicks, ai: ctl.cfg.ai, augments: ctl.cfg.augments, p1: ctl.cfg.p1, p2: ctl.cfg.p2 }, log: ctl.s.battle.log.slice(-80) };
  } catch (e) {
    return { error: String(e) };
  }
}

/** Everything attached to a report: save, settings, recent errors and the live battle. */
export function reportContext(ctl?: BattleController) {
  const st = getState();
  const ctx = {
    version: import.meta.env.VITE_VERSION ?? 'web',
    when: new Date().toISOString(),
    screen: st.screen,
    userAgent: navigator.userAgent,
    viewport: `${window.innerWidth}x${window.innerHeight}`,
    settings: st.settings,
    errors: recentErrors(),
    battle: battleContext(ctl),
    slot: st.slot !== null ? st.slots[st.slot] : null as unknown,
  };
  // The server keeps about 1.2 MB per report; past that, keep only the run from the save.
  if (JSON.stringify(ctx).length > 1_100_000) ctx.slot = { run: st.slot !== null ? st.slots[st.slot]?.run : null, trimmed: true };
  return ctx;
}

// Automatic report for any crash (screen errors, uncaught errors, failed promises): each distinct
// message once per session, at most 10 per session. Shows up on the admin page with [자동].
const sent = new Set<string>();
onCrash(msg => {
  const key = msg.slice(0, 160);
  if (sent.has(key) || sent.size >= 10) return;
  // Noise from the browser itself, not the game.
  if (/ResizeObserver loop|Script error\.?$|Failed to fetch|NetworkError|Load failed|서버가 응답하지 않아요/.test(msg)) return;
  sent.add(key);
  const ctl = (window as unknown as Live).__battle;
  const where = ctl && !ctl.done ? '전투 중' : getState().screen;
  void api.report(`[자동] ${where} 오류: ${msg}`.slice(0, 500), reportContext()).catch(() => undefined);
});

// Automatic report when a battle had to recover from a simulator error (controller `safely`): the battle
// goes on (or ends by HP), so nothing crashed, but the broken effect should still reach the admin page.
onBattleRecover(({ stage, error, ctl }) => {
  const msg = error instanceof Error ? error.message : String(error);
  const key = `recover:${stage}:${msg.slice(0, 160)}`;
  if (sent.has(key) || sent.size >= 10) return;
  sent.add(key);
  const how = stage === 'auto' ? '자동 선택으로 복구' : '남은 체력으로 판정 종료';
  void api.report(`[자동] 전투 복구 (${how}, ${ctl.cfg.kind}): ${msg}`.slice(0, 500), reportContext(ctl)).catch(() => undefined);
});

/** "오류 신고": sends a description with the current save, settings and recent errors. */
export function ReportButton() {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    const context = reportContext();
    try {
      await api.report(text, context);
      toast('신고해 주셔서 고마워요!');
      setOpen(false);
      setText('');
    } catch {
      toast('보내지 못했어요. 인터넷 연결을 확인해 주세요.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <button className="btn small" onClick={() => setOpen(true)}>오류 신고</button>
      {open && (
        <Modal title="오류 신고" onClose={() => setOpen(false)}>
          <div className="col" style={{ gap: 8 }}>
            <span className="muted" style={{ fontSize: 12 }}>무슨 일이 있었는지 적어 주세요. 지금의 기록(세이브), 설정, 최근 오류 메시지가 함께 보내져서 원인을 찾는 데 쓰여요.</span>
            <textarea id="report-text" rows={5} value={text} onChange={e => setText(e.target.value)} placeholder="예: 3스테이지 보스전이 끝나고 화면이 멈췄어요." />
            <button className="btn primary" disabled={busy || !text.trim()} onClick={send}>{busy ? '보내는 중...' : '보내기'}</button>
          </div>
        </Modal>
      )}
    </>
  );
}
