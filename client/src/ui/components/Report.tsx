import { useState } from 'react';
import { api } from '../../net/api';
import { getState, toast } from '../store';
import { recentErrors, onCrash } from '../errlog';
import type { BattleController } from '../../game/battle/controller';
import { Modal } from './bits';

type Live = { __battle?: BattleController };
/** The battle on screen, if any: a save point to rebuild it plus the last log lines. */
function battleContext() {
  const ctl = (window as unknown as Live).__battle;
  if (!ctl || ctl.done) return null;
  try {
    return { snapshot: ctl.snapshot(), cfg: { kind: ctl.cfg.kind, doubles: ctl.cfg.doubles, gimmicks: ctl.cfg.gimmicks, ai: ctl.cfg.ai, augments: ctl.cfg.augments, p1: ctl.cfg.p1, p2: ctl.cfg.p2 }, log: ctl.s.battle.log.slice(-80) };
  } catch (e) {
    return { error: String(e) };
  }
}

/** Everything attached to a report: save, settings, recent errors and the live battle. */
export function reportContext() {
  const st = getState();
  const ctx = {
    version: import.meta.env.VITE_VERSION ?? 'web',
    when: new Date().toISOString(),
    screen: st.screen,
    userAgent: navigator.userAgent,
    viewport: `${window.innerWidth}x${window.innerHeight}`,
    settings: st.settings,
    errors: recentErrors(),
    battle: battleContext(),
    slot: st.slot !== null ? st.slots[st.slot] : null as unknown,
  };
  // The server keeps about 1.2 MB per report; past that, keep only the run from the save.
  if (JSON.stringify(ctx).length > 1_100_000) ctx.slot = { run: st.slot !== null ? st.slots[st.slot]?.run : null, trimmed: true };
  return ctx;
}

// Automatic report when something crashes during a battle (at most once every 10 minutes).
let lastAuto = 0;
onCrash(msg => {
  const ctl = (window as unknown as Live).__battle;
  if (!ctl || ctl.done || Date.now() - lastAuto < 600_000) return;
  lastAuto = Date.now();
  void api.report(`[자동] 전투 중 오류: ${msg}`.slice(0, 500), reportContext()).catch(() => undefined);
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
