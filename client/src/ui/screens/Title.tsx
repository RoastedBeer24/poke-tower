import { go, setState } from '../store';
import { Sprite } from '../components/Sprite';
import { sfx } from '../audio';
import { usePwa, canInstall, promptInstall, isStandalone, isDesktopApp } from '../pwa';

// Set VITE_RELEASES_URL (e.g. https://github.com/<owner>/<repo>/releases/latest) to show the PC download link.
const RELEASES = import.meta.env.VITE_RELEASES_URL as string | undefined;

export function Title() {
  usePwa();
  return (
    <div className="col" style={{ alignItems: 'center', justifyContent: 'center', flex: 1, gap: 24, textAlign: 'center', paddingBlock: 40 }}>
      <div className="row" style={{ justifyContent: 'center', gap: 0 }}>
        <Sprite species="charizard" size={120} />
        <Sprite species="rayquaza" size={140} />
        <Sprite species="lucario" size={120} />
      </div>
      <div className="col" style={{ gap: 6 }}>
        <h1 style={{ fontSize: 40, color: 'var(--gold)', textShadow: '0 3px 0 #000' }}>포켓몬 타워</h1>
        <p className="muted">200층의 탑을 오르는 로그라이크 팬게임</p>
      </div>
      <button className="btn primary" style={{ fontSize: 18, padding: '12px 32px' }} onClick={() => { sfx('confirm'); setState({ screen: 'auth' }); }}>
        시작하기
      </button>
      <div className="row" style={{ justifyContent: 'center' }}>
        <button className="btn dark small" onClick={() => go('settings')}>설정</button>
        {canInstall() && <button className="btn dark small" onClick={() => void promptInstall()}>앱으로 설치</button>}
        {RELEASES && !isStandalone() && !isDesktopApp() && <a className="btn dark small" href={RELEASES} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>PC 앱 다운로드</a>}
      </div>
      <p className="muted" style={{ fontSize: 11, maxWidth: 520 }}>
        비공식 팬게임입니다. 포켓몬스터와 관련 명칭, 그래픽의 권리는 Nintendo, Creatures, GAME FREAK에 있습니다.
      </p>
    </div>
  );
}
