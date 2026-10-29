// Cloud save prompts: a slot that changed on two devices in ways that cannot be merged (pick one; the other
// stays in the backups), and a slot that another tab of this browser opened (this one stopped saving it).
import { useApp } from '../store';
import { resolveConflict, hideConflict, takeOverSlot, deviceName } from '../save';
import { summarize, progressScore, type SaveSummary } from '../../game/saveSync';
import type { SaveSlot } from '../../game/types';
import { Modal } from './bits';
import { eul } from '../../game/battle/josa';

const when = (t: number) => (t ? new Date(t).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '알 수 없음');
function playtime(ms: number) {
  const m = Math.floor(ms / 60_000);
  if (!m) return '기록 없음';
  const h = Math.floor(m / 60);
  return h ? `${h}시간 ${m % 60}분` : `${m}분`;
}

function Side({ title, device, s, best, onPick }: { title: string; device: string; s: SaveSummary; best: boolean; onPick: () => void }) {
  return (
    <div className="box col" style={{ gap: 4, flex: '1 1 220px', minWidth: 0, outline: best ? '2px solid var(--focus)' : undefined }}>
      <div className="spread">
        <b>{title}</b>
        {best && <span className="chip" style={{ fontSize: 11 }}>진행이 더 많아요</span>}
      </div>
      <span className="muted" style={{ fontSize: 12 }}>{device} · {when(s.updatedAt)}</span>
      <ul style={{ margin: '4px 0', paddingLeft: 18, fontSize: 13, lineHeight: 1.6 }}>
        <li>플레이 시간 {playtime(s.playMs)}</li>
        <li>배지 {s.badges}개 · 도감 {s.caught}종</li>
        <li>상자 포켓몬 {s.boxMons}마리 · 정복 {s.clears}회</li>
        <li>BP {s.bp.toLocaleString()} · {s.money.toLocaleString()}원</li>
        {s.climbing && <li>탑 등반 중</li>}
      </ul>
      <button className="btn primary" onClick={onPick}>이 기록으로 계속하기</button>
    </div>
  );
}

export function SaveSync() {
  const c = useApp(s => s.saveConflict);
  const local = useApp(s => (s.saveConflict ? s.slots[s.saveConflict.slot] : null));
  const locked = useApp(s => s.saveLocked);
  const active = useApp(s => s.slot);

  if (locked !== null && locked !== undefined && locked === active) {
    return (
      <Modal title="다른 창에서 플레이 중">
        <div className="col" style={{ gap: 10 }}>
          <p>다른 창이나 탭에서 기록 {eul(String(locked + 1))} 열었어요. 두 곳에서 동시에 저장하면 진행이 엉킬 수 있어서, 이 창은 저장을 멈췄어요.</p>
          <p className="muted" style={{ fontSize: 12 }}>여기서 이어 하려면 아래 버튼을 누르세요. 다른 창에서 저장한 내용을 불러오고, 그 창은 저장을 멈춰요.</p>
          <button className="btn primary" onClick={takeOverSlot}>이 창에서 계속하기</button>
        </div>
      </Modal>
    );
  }
  if (!c || !local) return null;
  if (c.hidden) {
    return (
      <button className="btn small primary" style={{ position: 'fixed', top: 'calc(8px + env(safe-area-inset-top, 0px))', left: '50%', transform: 'translateX(-50%)', zIndex: 60 }} onClick={() => hideConflict(false)}>
        기록 {c.slot + 1}: 어느 쪽을 쓸지 골라 주세요
      </button>
    );
  }
  const mine = summarize(local as SaveSlot), theirs = summarize(c.remote);
  const pl = progressScore(local), pr = progressScore(c.remote);
  return (
    <Modal title={`기록 ${c.slot + 1} · 두 기기의 진행이 달라요`} onClose={() => hideConflict(true)}>
      <div className="col" style={{ gap: 10 }}>
        <p style={{ fontSize: 14 }}>이 기기와 {c.remoteDevice ?? '다른 기기'}에서 따로 플레이한 기록을 자동으로 합칠 수 없었어요. 계속할 기록을 골라 주세요.</p>
        <div className="row" style={{ gap: 10, alignItems: 'stretch', flexWrap: 'wrap' }}>
          <Side title="이 기기" device={deviceName()} s={mine} best={pl > pr} onPick={() => void resolveConflict('local')} />
          <Side title="서버에 있는 기록" device={c.remoteDevice ?? '다른 기기'} s={theirs} best={pr > pl} onPick={() => void resolveConflict('remote')} />
        </div>
        <p className="muted" style={{ fontSize: 12 }}>고르지 않은 기록은 지우지 않고 서버 백업에 남겨요. 모험 기록 화면의 「백업」에서 언제든 되돌릴 수 있어요. 고르기 전까지 이 기록은 이 기기에만 저장돼요.</p>
      </div>
    </Modal>
  );
}
