// 업데이트 목록 (X menu): what changed, by date (data/updates.ts).
import { Modal } from './bits';
import { UPDATES } from '../../data/updates';

export function Updates({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="업데이트 목록" onClose={onClose}>
      <div className="col" style={{ gap: 14, maxWidth: 760 }}>
        {UPDATES.map(u => (
          <section key={u.date} className="col" style={{ gap: 4 }}>
            <b>{u.date.replace(/^(\d+)-0?(\d+)-0?(\d+)$/, '$1년 $2월 $3일')}</b>
            <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.6, fontSize: 14 }}>{u.lines.map(l => <li key={l}>{l}</li>)}</ul>
          </section>
        ))}
      </div>
    </Modal>
  );
}
