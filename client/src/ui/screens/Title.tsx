import { useState } from 'react';
import { go, setState, getState, useApp } from '../store';
import { enterGame, sessionRestored } from '../save';
import { Sprite } from '../components/Sprite';
import { sfx } from '../audio';
import { usePwa, checkBuild, updateNow, canInstall, promptInstall, isStandalone, isDesktopApp } from '../pwa';

/** The title's three Pokemon, drawn anew each time the game opens (owner's call): the middle one stands larger. */
const TITLE_MONS = ['charizard', 'rayquaza', 'lucario', 'garchomp', 'gengar', 'dragonite', 'tyranitar', 'metagross', 'salamence',
  'mewtwo', 'lugia', 'hooh', 'groudon', 'kyogre', 'dialga', 'palkia', 'giratina', 'arceus', 'zekrom', 'reshiram', 'greninja',
  'mimikyu', 'blaziken', 'infernape', 'gardevoir', 'pikachu', 'eevee', 'snorlax', 'gyarados', 'umbreon', 'sylveon', 'flygon',
  'zoroark', 'darkrai', 'aegislash', 'dragapult', 'koraidon', 'miraidon', 'ceruledge', 'meowscarada', 'zacian'];
function pickTitleMons(): [string, string, string] {
  const pool = [...new Set(TITLE_MONS)];
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j]!, pool[i]!]; }
  return [pool[0]!, pool[1]!, pool[2]!];
}

// Set VITE_RELEASES_URL (e.g. https://github.com/<owner>/<repo>/releases/latest) to show the PC download link.
const RELEASES = import.meta.env.VITE_RELEASES_URL as string | undefined;

export function Title() {
  usePwa();
  const account = useApp(s => s.account);
  const [waiting, setWaiting] = useState(false);
  const [mons] = useState(pickTitleMons);
  // A kept login opens the save at once; otherwise (offline, or a server too slow to answer in 3 s) the login screen.
  const start = async () => {
    sfx('confirm');
    setWaiting(true);
    // Only the latest version starts (offline = can't tell = go on): an old page updates first (UpdateGate).
    if (await checkBuild() === 'new') { setWaiting(false); void updateNow(); return; }
    const ok = await Promise.race([sessionRestored().catch(() => false), new Promise<boolean>(r => setTimeout(() => r(false), 3000))]);
    setWaiting(false);
    if (getState().screen !== 'title') return;
    if (ok || getState().account) enterGame();
    else setState({ screen: 'auth' });
  };
  return (
    <div className="col" style={{ alignItems: 'center', justifyContent: 'center', flex: 1, gap: 24, textAlign: 'center', paddingBlock: 40 }}>
      <div className="row" style={{ justifyContent: 'center', gap: 0 }}>
        <Sprite species={mons[0]} size={120} />
        <Sprite species={mons[1]} size={140} />
        <Sprite species={mons[2]} size={120} />
      </div>
      <div className="col" style={{ gap: 6 }}>
        <h1 style={{ fontSize: 40, color: 'var(--gold)', textShadow: '0 3px 0 #000' }}>포켓몬 타워</h1>
        <p className="muted">200층의 탑을 오르는 로그라이크 팬게임</p>
      </div>
      <div className="col" style={{ alignItems: 'center', gap: 6 }}>
        <button className="btn primary" style={{ fontSize: 18, padding: '12px 32px' }} disabled={waiting} onClick={() => void start()}>
          {waiting ? '불러오는 중…' : '시작하기'}
        </button>
        {account && !account.offline && <p className="muted" style={{ fontSize: 12 }}>{account.username} 계정으로 로그인되어 있습니다</p>}
      </div>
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
