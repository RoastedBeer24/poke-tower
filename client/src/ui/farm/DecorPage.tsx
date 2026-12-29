// 관리 모드 「꾸미기」: furniture (placed from above by DecorEditor), the house's size, floors and wallpaper, music, the pond's fish.
import { useState } from 'react';
import { HOUSE_LEVELS, homeOf, upgradeHouse } from '../../game/home';
import { housePost } from '../../game/feed';
import { postFeed } from '../feed';
import { iga, ro } from '../../game/battle/josa';
import { tpOf, tpText } from '../../game/tp';
import { DecorTab, PondPicker, type DecorMove } from '../components/HomeParts';
import { Head, act, buy, useFarmNow } from './kit';

export function DecorPage({ at, move, placeAhead, onDecorate, onClose }: { at?: string; move: DecorMove; placeAhead: (id: string) => Promise<string>; onDecorate?: () => void; onClose: () => void }) {
  const { meta } = useFarmNow(), h = homeOf(meta), tp = tpOf(meta), [tab, setTab] = useState<'things' | 'house' | 'pond'>(at === 'pond' ? 'pond' : 'things'), nx = HOUSE_LEVELS[h.level + 1];
  return (
    <div className="col" style={{ gap: 12 }}>
      <span className="fm-pick">{([['things', '가구'], ['house', '집'], ['pond', '연못']] as const).map(([k, l]) => <button key={k} type="button" className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</span>
      {tab === 'things' && <div className="fm-card"><DecorTab music={at === 'music'} h={h} tp={tp} buy={(f, done) => { act(m => { const r = f(m); return r.ok ? undefined : r.why ?? '할 수 없어요.'; }, done, 'buy'); }} placeAhead={placeAhead} onClose={onClose} move={move} onDecorate={onDecorate} /></div>}
      {tab === 'house' && <div className="fm-card"><Head t={HOUSE_LEVELS[h.level]!.name} sub={HOUSE_LEVELS[h.level]!.note} />{nx ? <div className="fm-next-step"><span><b>{nx.name}</b><small>{nx.note}</small></span><button className="btn small primary" disabled={tp < nx.price} onClick={async () => { const l = h.level + 1; if (await buy(`집을 「${nx.name}」${ro(nx.name).slice(nx.name.length)} 늘릴까요?`, nx.price, m => { const r = upgradeHouse(m); return r.ok ? { ok: true } : { ok: false, why: r.why ?? '할 수 없어요.' }; }, `집이 「${nx.name}」${iga(nx.name).slice(nx.name.length)} 됐어요!`)) postFeed([housePost(l, nx.name)]); }}>{tpText(nx.price)}</button></div> : <p className="muted">가장 큰 집이에요.</p>}</div>}
      {tab === 'pond' && <div className="fm-card"><Head t="연못" sub="낚시 도감에 있는 포켓몬을 풀어 두고 구경해요." /><PondPicker meta={meta} /></div>}
    </div>
  );
}
