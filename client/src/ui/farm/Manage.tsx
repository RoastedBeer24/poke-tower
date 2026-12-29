// 「관리 모드」 (owner's name for it): one wide window for everything of the farm, its pages down the left side. Opened from the farm (the chip, E, a gate, a building), the X menu, the phone and the 오늘 page.
import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Modal } from '../components/bits';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { toast } from '../store';
import { run } from '../../game/farm/farm';
import { canUndo, undo } from '../../game/farm/orders';
import { farmRows } from '../../game/farm/notes';
import { tpText } from '../../game/tp';
import type { DecorMove } from '../components/HomeParts';
import { FieldPage } from './FieldPage';
import { HomePage } from './HomePage';
import { StorePage } from './StorePage';
import { BarnPage, CrewPage } from './CrewPage';
import { CraftPage } from './CraftPage';
import { BreedPage } from './BreedPage';
import { BuildPage } from './BuildPage';
import { RulesPage } from './RulesPage';
import { AdvicePage } from './AdvicePage';
import { LogPage } from './LogPage';
import { FriendPage } from './FriendPage';
import type { FarmView } from '../../game/farm/friend';
import { act, useFarmNow, type Page } from './kit';
import type { ZoneId } from '../../game/farm/types';
import './farm.css';

const DecorPage = lazy(() => import('./DecorPage').then(m => ({ default: m.DecorPage })));
const PAGES: [Page, string, string][] = [['home', '🏡', '한눈에'], ['field', '🌱', '밭'], ['store', '📦', '창고 · 출하'], ['crew', '🐾', '일꾼'], ['craft', '🫙', '가공 · 숙성'], ['barn', '🥛', '축사'], ['breed', '✨', '품종'], ['build', '🔨', '건물 · 기술'], ['rules', '📋', '규칙 · 일정'], ['advice', '💡', '상담'], ['decor', '🪑', '꾸미기'], ['friend', '🤝', '친구'], ['log', '📒', '일지']];
export interface ManageProps { page: Page; at?: string; onClose: () => void; placeAhead: (id: string) => Promise<string>; onDecorate?: () => void; move: DecorMove; onVisit?: (owner: string, v: FarmView) => void }
export function Manage({ page: start, at, onClose, placeAhead, onDecorate, move, onVisit }: ManageProps) {
  const [page, setPage] = useState<Page>(start === 'more' ? 'home' : start), { meta } = useFarmNow(), todo = new Set(farmRows(meta).filter(r => r.group !== 'now').map(r => r.page as Page)), go = (p: Page) => { sfx('select'); setPage(p); };
  // brought up to now as it opens, and every ten seconds while it is open
  useEffect(() => { const t = setInterval(() => updateSlot(s => { run(s.meta); }), 10_000); updateSlot(s => { run(s.meta); }); return () => clearInterval(t); }, []);
  // (on a phone the pages lie in a row: the one open is always in sight)
  const nav = useRef<HTMLElement>(null); useEffect(() => { const n = nav.current, b = n?.querySelector<HTMLElement>('.on'); if (n && b && n.scrollWidth > n.clientWidth) n.scrollLeft = b.offsetLeft - (n.clientWidth - b.offsetWidth) / 2; }, [page]);
  const back = () => { if (act(m => (undo(m.farm!) ? undefined : '되돌릴 것이 없어요.'))) toast('설정을 하나 전으로 되돌렸어요.'); };
  useEffect(() => {
    const k = (e: KeyboardEvent) => { const t = e.target as HTMLElement; if (t?.tagName === 'INPUT' || t?.tagName === 'SELECT' || t?.tagName === 'TEXTAREA' || document.querySelectorAll('.overlay').length > 1) return; if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); back(); } };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  });
  return (
    <Modal title="관리 모드" onClose={onClose} className="wide farm-win" help="farm">
      <div className="fm">
        <nav ref={nav} className="fm-nav" aria-label="관리 모드 메뉴">{PAGES.map(([p, i, l]) => <button key={p} type="button" className={p === page ? 'on' : ''} aria-current={p === page ? 'page' : undefined} onClick={() => go(p)}><i>{i}</i>{l}{todo.has(p) && p !== page && <em aria-label="할 일이 있음" />}</button>)}
          <span className="fm-tp num">{tpText(meta.tp ?? 0)}</span><button type="button" className="fm-undo" disabled={!canUndo()} onClick={back} title="Ctrl+Z"><i>↩</i>되돌리기</button></nav>
        <div className="fm-main" key={page}>
          {page === 'home' && <HomePage go={go} />}{page === 'field' && <FieldPage start={at as ZoneId | undefined} />}{page === 'store' && <StorePage />}{page === 'crew' && <CrewPage at={start === 'crew' ? at : undefined} />}{page === 'craft' && <CraftPage />}{page === 'barn' && <BarnPage />}{page === 'breed' && <BreedPage />}{page === 'build' && <BuildPage />}
          {page === 'rules' && <RulesPage />}{page === 'advice' && <AdvicePage go={go} />}{page === 'log' && <LogPage />}{page === 'friend' && <FriendPage onVisit={onVisit} />}
          {page === 'decor' && <Suspense fallback={null}><DecorPage at={at} move={move} placeAhead={placeAhead} onDecorate={onDecorate} onClose={onClose} /></Suspense>}
        </div>
      </div>
    </Modal>
  );
}
