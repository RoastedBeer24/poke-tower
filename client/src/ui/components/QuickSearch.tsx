// 빠른 검색 (Ctrl+K in town, or the X menu): menus, places (by taxi), town counters, games, Pokemon and items in one box.
// Rules game/quickSearch.ts. ↑↓ choose, Enter goes, Esc closes.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal } from './bits';
import { useMeta } from './games/frame';
import { findEntries, noteFind, recentFinds, type FindEntry } from '../../game/quickSearch';
import { findMons } from '../../game/monFinder';
import { koSpecies, species } from '../../game/dex';
import { itemName } from '../../game/items';
import { BP_ITEMS } from '../../game/storage';
import { GAMES, type GameId } from '../../game/games/common';
import { SPOTS, gameSpot, type At } from '../../game/quickSpots';
import { HOME_NODE, WORLD, placeOfMap } from '../../game/worldMap';
import { fareText, taxiBlock, taxiFare } from '../../game/taxi';
import { isNight } from '../../game/daylight';
import { ro } from '../../game/battle/josa';
import { monIcon7, monStaticNum } from '../assets';
import { sfx } from '../audio';
import { shopFind } from '../handoff';
import { go } from '../store';
import type { MenuItem } from '../screens/TownUI';
import { askYes } from '../ask';
import { NEW_FARM } from '../../game/farm/flag';

const PHONE: [string, string, string, string][] = [
  ['map', '🗺️', '지도', '아머까오 택시 · 배회전설 라이코 앤테이 스이쿤'], ['weather', '🌦️', '날씨 예보', '7일 예보 · 보름달 · 깊은 균열'], ['stocks', '📈', '포켓 증권', '주식'],
  ['tpbook', '📒', 'TP 수첩', '수입 지출 기록'], ['trip', '🎒', '파견 원정', '박스 포켓몬 보내기'], ['work', '↻', '작업 현황', '원정 가공기 제련로'],
];
const HOME: [string, string, string, string][] = NEW_FARM ? [
  ['home', '🏡', '한눈에', '관리 모드 농장'], ['field', '🌱', '밭 · 씨앗', '작물 비료 구역 라인'], ['store', '📦', '창고 · 출하', '택배 펠리퍼 시세'], ['crew', '🐾', '일꾼', '농장 포켓몬 배치'], ['craft', '🫙', '가공 · 숙성', '가공기 숙성고'], ['barn', '🥛', '축사', '생산물 사료'],
  ['breed', '✨', '품종', '프리즘별 개량 씨앗'], ['build', '🔨', '건물 · 기술', '증축 창고 온실 숙소'], ['rules', '📋', '규칙 · 일정', '조건 프리셋 자동 구매'], ['advice', '💡', '상담', 'AI 추천 조언'], ['decor', '🪑', '꾸미기', '가구 벽지 바닥 축음기 연못'], ['log', '📒', '농장 일지', '출하 도감 수입'],
] : [
  ['house', '🏠', '집 · 증축', '온실 창고 양봉통 숙성통 건물'], ['field', '🌱', '땅 · 도구', '땅넓히기 스프링클러'], ['seeds', '🌰', '씨앗 · 비료', '원예'], ['craft', '⚙️', '가공', '가공기 숙성통'],
  ['ship', '📦', '택배', '출하 판매 펠리퍼'], ['decor', '🪑', '꾸미기', '가구 벽지 바닥 축음기'], ['pets', '🐾', '농장 포켓몬', '일손 배치'], ['barn', '🥚', '축사', '생산물 사료'],
  ['mush', '🍄', '버섯 재배장', '습도 통나무'], ['line', '🔩', '자동 설비', '자동'], ['log', '📒', '농장 일지', '서리꾼 수첩'], ['dex', '📗', '출하 도감', '출하'], ['visit', '👋', '방문 · 방명록', '친구 집'],
];
const monIcon = (sp: string) => { const n = species(sp).num; return n <= 809 ? monIcon7(n) : monStaticNum(n); };

export interface SearchDeps {
  here: string; menus: { x: MenuItem[]; y: MenuItem[] };
  /** the taxi to a place, then on to a room / tile of it; pays the fare */
  fly: (to: string, room?: string, at?: At) => void;
  openPhone: (app: string) => void; openHome: (tab: string) => void; openMon: (sp: string) => void;
}
type Entry = FindEntry & { img?: string; run: () => void; off?: string };

export function QuickSearch({ onClose, here, menus, fly, openPhone, openHome, openMon }: SearchDeps & { onClose: () => void }) {
  const meta = useMeta();
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const [recent] = useState(recentFinds);
  const listRef = useRef<HTMLDivElement>(null);
  const base = useMemo(() => {
    const out: Entry[] = [];
    const trip = (id: string, kind: FindEntry['kind'], icon: string, name: string, note: string, also: string | undefined, map: string, spot?: At) => {
      const place = placeOfMap(map)?.key ?? 'mauville', near = placeOfMap(here)?.key === place;
      // already there: a room or a counter is a walk away, no fare
      const fare = near ? 0 : taxiFare(here, place), why = near ? null : taxiBlock(meta, here, place, isNight());
      if (near && map === here && !spot) { out.push({ id, kind, icon, name, note: `${note} · 📍 지금 여기`, also, off: '이미 여기 있어요.', run: () => undefined }); return; }
      out.push({ id, kind, icon, name, note: `${note}${near ? ' · 바로 이동' : ` · 🚕 ${fareText(fare)}`}`, also, off: why ?? undefined, run: async () => {
        if (fare && !(await askYes(`아머까오 택시를 불러 ${ro(name)} 갈까요?\n요금 ${fareText(fare)}`))) return;
        onClose(); fly(place, map, spot);
      } });
    };
    const walk = (l: MenuItem[], path: string) => { for (const m of l) { if (m.sub) walk(m.sub, m.label); else if (m.run && !['search', 'today'].includes(m.id)) out.push({ id: `menu:${m.id}`, kind: '메뉴', icon: m.icon, name: m.label, note: [path, m.note].filter(Boolean).join(' · '), run: () => { onClose(); m.run!(); } }); } };
    const today = menus.x.find(m => m.id === 'today');
    if (today?.run) out.push({ id: 'menu:today', kind: '메뉴', icon: today.icon, name: today.label, note: today.note, run: () => { onClose(); today.run!(); } });
    walk(menus.x, ''); walk(menus.y, '');
    for (const [id, icon, name, also] of PHONE) out.push({ id: `phone:${id}`, kind: '메뉴', icon, name, note: '스마트로토무', also, run: () => { onClose(); openPhone(id); } });
    for (const [id, icon, name, also] of HOME) out.push({ id: `home:${id}`, kind: '메뉴', icon, name, note: '마이 하우스', also, run: () => { onClose(); openHome(id); } });
    for (const n of [HOME_NODE, ...WORLD]) trip(`place:${n.key}`, '장소', n.icon, n.name, n.note ?? '야외', undefined, n.key);
    for (const s of SPOTS) trip(`spot:${s.id}`, '시설', s.icon, s.name, s.note, s.also, s.map, s.at);
    for (const g of Object.keys(GAMES) as GameId[]) { const s = gameSpot(g); trip(`game:${g}`, '게임', GAMES[g].icon, GAMES[g].name, s.where, undefined, s.map, s.at); }
    return out;
  }, [meta, here, menus]); // eslint-disable-line react-hooks/exhaustive-deps
  const items = useMemo(() => BP_ITEMS.map((k): Entry => ({ id: `item:${k}`, kind: '도구', icon: '🎒', name: itemName(k), note: `TP 상점 · 보유 ${meta.itemBag?.[k] ?? 0}`, run: () => { onClose(); shopFind.key = k; go('bpshop'); } })), [meta.itemBag]); // eslint-disable-line react-hooks/exhaustive-deps
  const mon = (sp: string): Entry => ({ id: `mon:${sp}`, kind: '포켓몬', icon: '', img: monIcon(sp), name: koSpecies(sp), note: '사는 곳 · 때 · 날씨 보기', run: () => { onClose(); openMon(sp); } });
  const rows = useMemo(() => {
    if (!q.trim()) {
      const all = new Map([...base, ...items].map(e => [e.id, e]));
      const last = recent.map(id => (id.startsWith('mon:') && species(id.slice(4)).exists ? mon(id.slice(4)) : all.get(id))).filter((x): x is Entry => !!x);
      const usual = ['menu:today', 'place:asdal/home', 'phone:map', 'menu:finder', 'spot:corner', 'spot:smithy', 'home:pets', 'phone:work'].map(id => all.get(id)).filter((x): x is Entry => !!x && !last.includes(x));
      return [...last, ...usual].slice(0, 12);
    }
    const mons = findMons(q, 8).map(mon), other = findEntries(base, q, recent, 24), it = findEntries(items, q, recent, 10);
    // a name that starts with what was typed goes before a menu that merely mentions it
    return findEntries([...other, ...mons, ...it], q, recent, 40).concat(mons).filter((e, i, l) => l.findIndex(x => x.id === e.id) === i);
  }, [q, base, items]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setSel(0); }, [q]);
  useEffect(() => { listRef.current?.children[sel]?.scrollIntoView({ block: 'nearest' }); }, [sel]);
  const pick = (e: Entry | undefined) => { if (!e) return; if (e.off) { sfx('error'); return; } noteFind(e.id); sfx('confirm'); e.run(); };
  return (
    <Modal title="🔍 빠른 검색" className="quick" onClose={onClose}>
      <input type="text" autoFocus value={q} placeholder="메뉴 · 장소 · 게임 · 포켓몬 · 도구 (초성도 돼요: ㄷㅈㄱ)" aria-label="빠른 검색" className="quick-in"
        onChange={e => setQ(e.target.value)} onKeyDown={e => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (rows.length) setSel(s => (s + (e.key === 'ArrowDown' ? 1 : rows.length - 1)) % rows.length); }
          else if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); pick(rows[sel]); }
          else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); }
        }} />
      {!q.trim() && <span className="muted" style={{ fontSize: 12 }}>{recent.length ? '최근에 쓴 것부터 보여요.' : '자주 쓰는 것'}</span>}
      <div className="quick-list" ref={listRef}>
        {rows.map((e, i) => (
          <button key={e.id} type="button" className={'quick-row' + (i === sel ? ' on' : '') + (e.off ? ' off' : '')} title={e.off} onMouseMove={() => setSel(i)} onClick={() => pick(e)}>
            <span className="ico">{e.img ? <img src={e.img} alt="" width={28} height={28} /> : e.icon}</span>
            <span className="grow"><b>{e.name}</b><small>{e.off && !e.note?.includes('지금 여기') ? e.off : e.note}</small></span>
            <span className="chip">{e.kind}</span>
          </button>
        ))}
        {q.trim() && !rows.length && <span className="muted" style={{ padding: 10 }}>찾은 것이 없어요.</span>}
      </div>
      <span className="muted quick-keys" style={{ fontSize: 11 }}>↑↓ 고르기 · Enter 열기 · Esc 닫기</span>
    </Modal>
  );
}
