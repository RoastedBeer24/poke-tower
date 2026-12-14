import { usePwa, isUpdating, updatingFor, isOutdated, isTownBusy, updateNow, hardReload } from '../pwa';
import type { Screen } from '../store';

// Only the latest version can be played (owner's call). A newer build found at the title, on a screen between plays, or
// back in town (no corner open) covers the screen until the page updates; a battle or minigame in progress is never cut.
// Offline (the version can't be read) play goes on. The server turns old builds away too (426: login, saves, rooms).
const BETWEEN: Screen[] = ['title', 'auth', 'slots', 'create', 'lobby'];

export function UpdateGate({ screen }: { screen: Screen }) {
  usePwa();
  const updating = isUpdating();
  if (!updating && !(isOutdated() && BETWEEN.includes(screen) && !isTownBusy())) return null;
  return (
    <div className="overlay update-gate" role="dialog" aria-modal="true" style={{ zIndex: 9000, alignItems: 'center' }} data-testid="update-gate">
      <div className="box col" style={{ maxWidth: 360, marginTop: 0, gap: 12, textAlign: 'center', alignItems: 'center' }}>
        {updating ? <>
          <h3>새 버전을 받는 중이에요…</h3>
          <p className="muted" style={{ fontSize: 13 }}>잠시 후 자동으로 다시 시작해요.</p>
          {updatingFor() > 8000 && <button className="btn primary" onClick={() => void hardReload()}>지금 업데이트</button>}
        </> : <>
          <h3>새 버전이 나왔어요</h3>
          <p className="muted" style={{ fontSize: 13 }}>업데이트한 뒤에 계속할 수 있어요. 기록은 그대로 남아 있어요.</p>
          <button className="btn primary" onClick={() => void updateNow()}>업데이트</button>
        </>}
      </div>
    </div>
  );
}
