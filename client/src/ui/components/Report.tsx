import { useState } from 'react';
import { api } from '../../net/api';
import { getState, toast } from '../store';
import { recentErrors } from '../errlog';
import { Modal } from './bits';

/** "오류 신고": sends a description with the current save, settings and recent errors. */
export function ReportButton() {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    const st = getState();
    const context = {
      version: import.meta.env.VITE_VERSION ?? 'web',
      when: new Date().toISOString(),
      screen: st.screen,
      userAgent: navigator.userAgent,
      viewport: `${window.innerWidth}x${window.innerHeight}`,
      settings: st.settings,
      errors: recentErrors(),
      slot: st.slot !== null ? st.slots[st.slot] : null,
    };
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
