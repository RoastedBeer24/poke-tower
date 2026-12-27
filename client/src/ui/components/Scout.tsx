// 스카우트 desk (tower lobby): today's candidates; try one for free for the day or sign it for good, reroll the rest
// for TP (pins stay), or designate a type (`game/scout.ts`).
import { useEffect, useRef, useState } from 'react';
import { useApp, toast } from '../store';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import type { Mon } from '../../game/types';
import { koSpecies, koMove, koAbility, koNature, koType, species, TYPES } from '../../game/dex';
import { ticketsOf, piecesOf, PIECES_PER_TICKET } from '../../game/tickets';
import { candidates, scoutOf, tryOut, sign, reroll, rerollPrice, signPrice, ticketExtra, freeLeft, featuredGen, TYPE_TP, SCOUT_FREE, type ScoutCand, type ScoutResult } from '../../game/scout';
import { storageOf } from '../../game/storage';
import { banned } from '../../game/facility/rules';
import { tpText, today } from '../../game/tp';
import { eul } from '../../game/battle/josa';
import { Modal, TypeBadge } from './bits';
import { Sprite } from './Sprite';
import { MonSheet } from './MonSheet';
import { mini, buzz, useFxOverlay } from '../miniFx';
import { scoutPost } from '../../game/feed';
import { postFeed } from '../feed';
import { askYes } from '../ask';

const GEN_KO = ['', '1세대 (관동)', '2세대 (성도)', '3세대 (호연)', '4세대 (신오)', '5세대 (하나)', '6세대 (칼로스)', '7세대 (알로라)', '8세대 (가라르·히스이)', '9세대 (팔데아)'];

export function Scout({ onClose }: { onClose: () => void }) {
  const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null))!;
  const [sheet, setSheet] = useState<Mon | null>(null);
  // Pins last the day (a closed window keeps them; they are not part of the save).
  const pinKey = `pt:scoutPins:${today()}`;
  const [pins, setPinsRaw] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(pinKey) ?? '[]'); } catch { return []; } });
  const setPins = (f: (p: string[]) => string[]) => setPinsRaw(p => { const n = f(p); try { for (const k of Object.keys(localStorage)) if (k.startsWith('pt:scoutPins:') && k !== pinKey) localStorage.removeItem(k); localStorage.setItem(pinKey, JSON.stringify(n)); } catch { /* private mode */ } return n; });
  const [type, setType] = useState('');
  useEffect(() => { if (meta.scoutSalt === undefined) updateSlot(s => { s.meta.scoutSalt ??= Math.floor(Math.random() * 2 ** 31); }); }, [meta.scoutSalt]);
  const day = today();
  const list = candidates(meta, day);
  const s = meta.scout?.day === day ? meta.scout : { rolls: 0, signed: [] as string[], tried: [] as string[] };
  const box = storageOf(meta).mons;
  const tp = meta.tp ?? 0;
  // Effects (ui/miniFx.ts): a burst on a signed candidate; a shiny or special candidate sparkles when it shows up.
  const fx = useFxOverlay(mini);
  const rowOf = (uid: string) => { const q = `[data-uid="${CSS.escape(uid)}"]`; return fx.box.current?.querySelector(`${q} img`) ?? fx.box.current?.querySelector(q) ?? null; };
  const seen = useRef<Set<string>>(new Set());
  const uids = list.map(c => c.mon.uid).join(',');
  useEffect(() => {
    const t = setTimeout(() => {
      let rare = 0;
      for (const c of list) {
        if (seen.current.has(c.mon.uid)) continue;
        seen.current.add(c.mon.uid);
        if (!c.shiny && !c.special) continue;
        const el = rowOf(c.mon.uid);
        if (el) { fx.play(c.special ? 'special' : 'shiny', el, 0, c.special ? 1.6 : 1.4); rare++; }
      }
      if (rare) { mini.sound('shine'); buzz([20, 40, 20]); }
    }, 250);
    return () => clearTimeout(t);
  }, [uids]); // eslint-disable-line react-hooks/exhaustive-deps
  const act = (f: (m: typeof meta) => ScoutResult, ok: string, c?: ScoutCand) => {
    let res: ScoutResult = { ok: false, why: '' };
    updateSlot(x => { scoutOf(x.meta, day); res = f(x.meta); });
    if (res.ok) {
      toast(ok);
      if (c) postFeed([scoutPost(c)]); // only signing passes its candidate
      const el = c && rowOf(c.mon.uid);
      if (el) { fx.play('sign', el, 0, 1.6); mini.sound('sign'); } else sfx('level');
    } else { sfx('error'); toast(res.why); }
    return res.ok;
  };
  const busy = (c: ScoutCand) => s.signed.includes(c.mon.uid) || s.tried.includes(c.mon.uid);
  /** Confirms a paid reroll, warning about shiny / special candidates that would go. */
  const askReroll = async (cost: number) => {
    const lost = list.filter(c => (c.shiny || c.special) && !busy(c) && !pins.includes(c.mon.uid)).map(c => koSpecies(c.mon.species));
    return (await askYes(`${tpText(cost)}에 다시 뽑을까요?` + (lost.length ? `\n고정하지 않은 특별한 후보(${lost.join(', ')})도 바뀌어요.` : '')));
  };
  const price = rerollPrice(s.rolls);
  const free = freeLeft(meta), tickets = ticketsOf(meta), pieces = piecesOf(meta);
  return (
    <Modal title="스카우트" onClose={onClose} className="wide">
      <div ref={fx.box} className="col" style={{ gap: 8, position: 'relative' }}>
        {fx.layer}
        <span className="muted" style={{ fontSize: 12 }}>
          오늘의 후보예요. 하루 동안 무료로 체험해 보거나, TP를 내고 정식으로 영입할 수 있어요. 체험 포켓몬은 박스 칸을 차지하지 않고 다음 날 돌아가요. 영입한 후보 자리는 다시 뽑으면 새 후보로 바뀌어요.
        </span>
        <div className="row" style={{ gap: 6, fontSize: 12 }}>
          <span className="chip">보유 {tpText(tp)}</span>
          {free > 0 && <span className="chip" style={{ color: 'var(--good)' }}>무료 영입 {free}/{SCOUT_FREE}회 남음</span>}
          <span className="chip" title="탑 등반 클리어·시설 브레인·토너먼트 우승 등으로 티켓을, 스테이지·연승·라운드 승리로 조각을 얻어요. 조각 10개 = 티켓 1장. 티켓 한 장으로 후보 한 마리를 영입해요(이로치·숨겨진 특성·특별 개체는 차액 TP 추가).">🎫 스카우트 티켓 {tickets}장 · 조각 {pieces}/{PIECES_PER_TICKET}</span>
          <span className="chip" title="이번 주에는 이 세대 포켓몬이 더 자주 나오고, 이로치·특별 개체 확률도 조금 올라가요.">이번 주 주목: {GEN_KO[featuredGen(day)]}</span>
        </div>
        <div className="pc-grid2">
        {list.map(c => {
          const m = c.mon;
          const sp = species(m.species);
          const signed = s.signed.includes(m.uid);
          const tried = s.tried.includes(m.uid);
          const onTrial = tried && box.some(x => x.uid === `${m.uid}-t` && x.trialDay !== undefined);
          const pinned = pins.includes(m.uid) || busy(c);
          const cost = signPrice(meta, c);
          return (
            <div key={m.uid} data-uid={m.uid} className="box row" style={{ gap: 8, flexWrap: 'nowrap', alignItems: 'center', outline: c.special ? '2px solid #e0b84a' : c.shiny ? '2px solid #7fd0ff' : undefined }}>
              <button className="btn ghost" style={{ padding: 0 }} onClick={() => setSheet(m)} title="자세히"><Sprite species={m.species} size={64} shiny={m.shiny} /></button>
              <div className="col" style={{ gap: 2, flex: 1, minWidth: 0 }}>
                <span>
                  <b>{koSpecies(m.species)}{m.shiny ? ' ✦' : ''}</b> <span className="muted num" style={{ fontSize: 11 }}>종족값 {sp.bst}</span>
                  {c.special && <span className="chip" title={banned(m.species) ? '초전설·환상: PvP(방 설정에 따라)와 하나의 난관 블랙 모드에서 한 마리까지 쓸 수 있어요. 배틀타워·하우스·월드 토너먼트에는 못 나가요.' : undefined} style={{ marginLeft: 4, fontSize: 10, color: '#c08a10' }}>특별 개체{banned(m.species) ? ' · 출전 제한' : ''}</span>}
                  {c.shiny && <span className="chip" style={{ marginLeft: 4, fontSize: 10, color: '#2a8fd0' }}>이로치</span>}
                  {c.hidden && <span className="chip" style={{ marginLeft: 4, fontSize: 10 }}>숨겨진 특성</span>}
                </span>
                <span className="row" style={{ gap: 3 }}>{sp.types.map(t => <TypeBadge key={t} type={t} />)}</span>
                <span className="muted" style={{ fontSize: 11 }}>{koAbility(m.ability)} · {koNature(m.nature)} · {m.moves.map(x => koMove(x.id)).join(', ')}</span>
              </div>
              <div className="col" style={{ gap: 4, alignItems: 'stretch' }}>
                {signed ? <span style={{ color: 'var(--good)', fontSize: 12, textAlign: 'center' }}>영입함<br /><span className="muted" style={{ fontSize: 10 }}>다시 뽑으면 새 후보로</span></span> : (
                  <>
                    <button className="btn small" disabled={tried} onClick={() => act(x => tryOut(x, c), `${eul(koSpecies(m.species))} 오늘 하루 체험해 본다!`)}>{onTrial ? '체험 중' : tried ? '체험함' : '무료 체험'}</button>
                    <button className="btn small primary" disabled={tp < cost} onClick={async () => { if (!cost || (await askYes(`${eul(koSpecies(m.species))} ${tpText(cost)}에 영입할까요?`))) act(x => sign(x, c), `${eul(koSpecies(m.species))} 영입했다!`, c); }}>영입 {cost ? tpText(cost) : '(무료)'}</button>
                    {cost > 0 && tickets > 0 && <button className="btn small primary" disabled={tp < ticketExtra(c)} onClick={async () => { if ((await askYes(`스카우트 티켓 1장${ticketExtra(c) ? `과 ${tpText(ticketExtra(c))}로` : '으로'} ${eul(koSpecies(m.species))} 영입할까요?`))) act(x => sign(x, c, true), `${eul(koSpecies(m.species))} 티켓으로 영입했다!`, c); }}>🎫 티켓{ticketExtra(c) ? ` + ${tpText(ticketExtra(c))}` : ''}</button>}
                  </>
                )}
                {!busy(c) && <button className={'btn small' + (pins.includes(m.uid) ? ' dark' : '')} title="다시 뽑을 때 이 후보는 남겨 둬요" onClick={() => setPins(p => p.includes(m.uid) ? p.filter(u => u !== m.uid) : [...p, m.uid])}>{pins.includes(m.uid) ? '📌 고정됨' : '고정'}</button>}
                {busy(c) && !signed && pinned && <span className="muted" style={{ fontSize: 10, textAlign: 'center' }}>다시 뽑아도 남아요</span>}
              </div>
            </div>
          );
        })}
        </div>
        <div className="box col" style={{ gap: 6 }}>
          <div className="row" style={{ gap: 6 }}>
            <button className="btn primary" disabled={tp < price} onClick={async () => { if (await askReroll(price)) act(x => reroll(x, pins), '새 후보들이 찾아왔다!'); }}>다시 뽑기 {tpText(price)}</button>
            <select id="scout-type" value={type} onChange={e => setType(e.target.value)}>
              <option value="">타입 지명…</option>
              {TYPES.map(t => <option key={t} value={t}>{koType(t)}</option>)}
            </select>
            <button className="btn" disabled={!type || tp < price + TYPE_TP} onClick={async () => { if (await askReroll(price + TYPE_TP)) act(x => reroll(x, pins, type), `${koType(type)} 타입 후보들이 찾아왔다!`); }}>지명해서 뽑기 {tpText(price + TYPE_TP)}</button>
          </div>
          <span className="muted" style={{ fontSize: 11 }}>고정한 후보와 체험·영입한 후보는 남고 나머지가 바뀌어요. 다시 뽑을수록 값이 오르다가 {tpText(rerollPrice(99))}에서 멈춰요. 지명하면 그 타입 포켓몬만 나와요. 값은 매일 처음으로 돌아가요.</span>
        </div>
      </div>
      {sheet && <MonSheet mon={sheet} onClose={() => setSheet(null)} />}
    </Modal>
  );
}
