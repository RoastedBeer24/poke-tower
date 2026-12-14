// 스마트로토무: the player's phone (X menu). Its apps open the same windows as before: 포켓 증권 (stocks) and the TP 수첩.
import { lazy, Suspense, useState } from 'react';
import { useApp } from '../store';
import { tpText } from '../../game/tp';
import { monStatic } from '../assets';
import { Modal } from './bits';
import { StockBoard } from './Market';
import { TpBook } from './TpBook';
import { GAMES, PHONE_GAMES, winLeft, type PhoneGameId } from '../../game/games/common';

// the 게임 app's games load when first opened
const PicrossGame = lazy(() => import('./games/Picross').then(m => ({ default: m.PicrossGame })));
const ShuffleGame = lazy(() => import('./games/Shuffle').then(m => ({ default: m.ShuffleGame })));
const VolleyGame = lazy(() => import('./games/Volley').then(m => ({ default: m.VolleyGame })));
const AthlonGame = lazy(() => import('./games/Athlon').then(m => ({ default: m.AthlonGame })));
const GAME_VIEW: Record<PhoneGameId, React.ComponentType<{ onClose: () => void }> | null> = { picross: PicrossGame, shuffle: ShuffleGame, volley: VolleyGame, athlon: AthlonGame };

type App = 'stocks' | 'tpbook' | 'games';
const APPS: { id: App; icon: string; label: string; note: string }[] = [
  { id: 'games', icon: '🎮', label: '게임', note: '피크로스 · 셔플 · 피카츄 배구 · 포켓슬론' },
  { id: 'stocks', icon: '📈', label: '포켓 증권', note: '주식 시세 · 주문' },
  { id: 'tpbook', icon: '📒', label: 'TP 수첩', note: '들어오고 나간 TP · 오늘 남은 벌이' },
];

export function SmartRotom({ onClose, start }: { onClose: () => void; start?: App }) {
  const tp = useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta.tp ?? 0 : 0));
  const [app, setApp] = useState<App | null>(start ?? null);
  if (app === 'stocks') return <StockBoard onClose={() => setApp(null)} />;
  if (app === 'tpbook') return <TpBook onClose={() => setApp(null)} />;
  if (app === 'games') return <GamesApp onClose={() => setApp(null)} />;
  return (
    <Modal title="스마트로토무" onClose={onClose}>
      <div className="col rotom-phone" style={{ gap: 8, minWidth: 280 }}>
        <div className="row" style={{ gap: 8, alignItems: 'center' }}>
          <img src={monStatic('rotom')} alt="" width={56} height={56} style={{ imageRendering: 'pixelated' }} />
          <span className="muted" style={{ fontSize: 12 }}>로토! 무엇을 열까로토?<br />보유 {tpText(tp)}</span>
        </div>
        <div className="col" data-numkeys style={{ gap: 6 }}>
        {APPS.map(a => (
          <button key={a.id} className="btn" style={{ justifyContent: 'flex-start', textAlign: 'left' }} onClick={() => setApp(a.id)}>
            <span style={{ fontSize: 20, marginRight: 8 }}>{a.icon}</span>
            <span className="col" style={{ gap: 0 }}><b>{a.label}</b><span className="muted" style={{ fontSize: 11 }}>{a.note}</span></span>
          </button>
        ))}
        </div>
      </div>
    </Modal>
  );
}

/** The 게임 app: free games that pay TP by result, each with plays a day and a daily cap (game/games/common.ts). */
function GamesApp({ onClose }: { onClose: () => void }) {
  const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null))!;
  const [game, setGame] = useState<PhoneGameId | null>(null);
  const View = game ? GAME_VIEW[game] : null;
  if (View) return <Suspense fallback={<Modal title="게임"><span className="muted">불러오는 중…</span></Modal>}><View onClose={() => setGame(null)} /></Suspense>;
  return (
    <Modal title="🎮 게임" onClose={onClose}>
      <div className="col" data-numkeys style={{ gap: 6, minWidth: 280 }}>
        {PHONE_GAMES.map(id => {
          const g = GAMES[id], ready = !!GAME_VIEW[id];
          return (
            <button key={id} className="btn" disabled={!ready} style={{ justifyContent: 'flex-start', textAlign: 'left' }} onClick={() => setGame(id)}>
              <span style={{ fontSize: 20, marginRight: 8 }}>{g.icon}</span>
              <span className="col" style={{ gap: 0 }}><b>{g.name}</b><span className="muted" style={{ fontSize: 11 }}>{ready ? (winLeft(meta, id) ? `오늘 ${winLeft(meta, id).toLocaleString()} TP 더 벌 수 있음` : '오늘은 연습 판') : '준비 중'}</span></span>
            </button>
          );
        })}
      </div>
    </Modal>
  );
}
