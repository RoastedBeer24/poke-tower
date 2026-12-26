// One window to choose among kindred games (owner's call, 2026-12): the card counter (블랙잭 / 홀덤 / 마작, friends' tables when
// online) and the 퍼즐 게임기's 「퍼즐」 (피크로스 / 포케도쿠 / 포케핍스).
import { Modal } from '../bits';
import { useMeta } from './frame';
import { GAMES, playsToday, type GameId } from '../../../game/games/common';
import { statOf } from '../../../game/stats';

export function GamePick({ title, text, ids, friends, onPick, onClose, wide }: { wide?: boolean; title: string; text: string; ids: readonly GameId[]; /** 친구와 함께 by game (online) */ friends?: Partial<Record<GameId, () => void>>; onPick: (id: GameId) => void; onClose: () => void }) {
  const meta = useMeta();
  return (
    <Modal title={title} onClose={onClose} className={wide ? 'wide' : undefined}>
      <div className="col" style={{ gap: 10 }}>
        <span className="muted" style={{ fontSize: 13 }}>{text}</span>
        <div className={wide ? 'pc-grid2 pick-grid' : 'col'} data-numkeys style={{ gap: 8 }}>
          {ids.map(id => {
            const g = GAMES[id], all = statOf(meta, `play:${id}`), won = statOf(meta, `clear:${id}`), today = playsToday(meta, id);
            return (
              <div key={id} className="box row" style={{ gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                <span aria-hidden style={{ fontSize: 28 }}>{g.icon}</span>
                <span className="grow col" style={{ gap: 2, minWidth: 180, flexBasis: 0 }}>
                  <b>{g.name}</b>
                  <span style={{ fontSize: 12 }}>{g.note}</span>
                  <span className="muted" style={{ fontSize: 12 }}>{all ? `지금까지 ${all.toLocaleString()}판${won ? ` · 클리어 ${won.toLocaleString()}번` : ''}${today ? ` · 오늘 ${today}판` : ''}` : '아직 해 보지 않았어요.'}</span>
                </span>
                <span className="col" style={{ gap: 6 }}>
                  <button className="btn primary" data-num onClick={() => onPick(id)}>{g.machine ? '하기' : '앉기'}</button>
                  {friends?.[id] && <button className="btn small" onClick={friends[id]}>친구와 함께</button>}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </Modal>
  );
}
