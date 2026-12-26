// 포켓몬 파견 원정 (스마트로토무 app): the trips out, the ones back (받기), and a new trip: a place, three box Pokemon, a length.
import { useEffect, useState } from 'react';
import { Modal } from './bits';
import { Sprite } from './Sprite';
import { toast, useApp } from '../store';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { koSpecies, koType, species } from '../../game/dex';
import { storageOf } from '../../game/storage';
import { PLACES, PLACE_IDS, LENGTHS, TRIP_SLOTS, TEAM, activeTrips, busyUids, tripEnd, tripBlock, startTrip, collectTrip, resendTrip, haulText, monFit, fitOf, type PlaceId } from '../../game/expedition';
import { holdInput } from '../inputGuard';
import { ro } from '../../game/battle/josa';

const left = (ms: number) => {
  const m = Math.ceil(ms / 60000);
  return m >= 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분` : `${m}분`;
};

export function Expedition({ onClose }: { onClose: () => void }) {
  const meta = useApp(s => s.slots[s.slot!]!.meta);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 15000); return () => clearInterval(t); }, []);
  const [place, setPlace] = useState<PlaceId>('ridge');
  const [pick, setPick] = useState<string[]>([]);
  const [h, setH] = useState(4);
  const trips = activeTrips(meta), busy = busyUids(meta);
  const box = storageOf(structuredClone({ storage: meta.storage }) as typeof meta).mons.filter(m => m.trialDay == null);
  const sorted = [...box].sort((a, b) => monFit(b.species, place) - monFit(a.species, place));
  const sps = pick.map(u => box.find(m => m.uid === u)?.species ?? '').filter(Boolean);
  const why = tripBlock(meta, place, pick, h);
  const send = () => {
    let ok = false;
    updateSlot(s => { ok = !!startTrip(s.meta, place, pick, h); });
    if (!ok) { sfx('error'); toast(why || '보낼 수 없어요.'); return; }
    sfx('confirm'); toast(`${ro(PLACES[place].name)} 원정을 보냈어요! ${h}시간 뒤에 돌아와요.`); setPick([]);
  };
  const take = (id: string) => {
    let txt = '';
    updateSlot(s => { const hl = collectTrip(s.meta, id); if (hl) txt = haulText(hl); });
    if (!txt) return;
    holdInput(300);
    sfx('confirm'); toast(`원정 성과: ${txt}`);
  };
  const again = (id: string) => {
    let r: ReturnType<typeof resendTrip> = null;
    updateSlot(s => { r = resendTrip(s.meta, id); });
    const x = r as ReturnType<typeof resendTrip>;
    if (!x) return;
    holdInput(300);
    sfx('confirm'); toast(`원정 성과: ${haulText(x.haul)}`);
    toast(x.why ? `다시 보내지 못했어요: ${x.why}` : '같은 팀이 다시 떠났어요!');
  };
  return (
    <Modal title="파견 원정" className="wide" onClose={onClose} help="expedition">
      <div className="col" style={{ gap: 12 }}>
        <section className="col" style={{ gap: 6 }}>
          <b>원정 중 <span className="muted" style={{ fontSize: 12 }}>({trips.length}/{TRIP_SLOTS})</span></b>
          {!trips.length && <span className="muted">지금 나가 있는 원정대가 없어요.</span>}
          {trips.map(t => {
            const end = tripEnd(t), back = end <= now;
            return (
              <div key={t.id} className="box" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', padding: 8 }}>
                <span style={{ fontSize: 22 }}>{PLACES[t.place].icon}</span>
                <span className="col" style={{ gap: 0, flex: 1 }}>
                  <b>{PLACES[t.place].name} · {t.h}시간</b>
                  <span className="muted" style={{ fontSize: 12 }}>{back ? '돌아왔어요!' : `${left(end - now)} 남음`}</span>
                </span>
                <span className="row" style={{ gap: 2 }}>{t.sp.map((sp, i) => <Sprite key={i} species={sp} size={36} />)}</span>
                <button className={'btn small' + (back ? ' primary' : '')} disabled={!back} onClick={() => take(t.id)}>받기</button>
                {back && <button className="btn small primary" onClick={() => again(t.id)}>받고 다시 보내기</button>}
              </div>
            );
          })}
        </section>
        <section className="col" style={{ gap: 6 }}>
          <b>새 원정 보내기</b>
          <div className="pc-grid2">
            {PLACE_IDS.map(p => (
              <button key={p} className={'btn' + (place === p ? ' primary' : '')} style={{ justifyContent: 'flex-start', textAlign: 'left' }} onClick={() => setPlace(p)}>
                <span style={{ fontSize: 20, marginRight: 8 }}>{PLACES[p].icon}</span>
                <span className="col" style={{ gap: 0 }}>
                  <b>{PLACES[p].name}</b>
                  <span style={{ fontSize: 11, opacity: 0.8 }}>{PLACES[p].types.map(koType).join(' · ')} 타입이 잘 맞아요 · {PLACES[p].what}</span>
                </span>
              </button>
            ))}
          </div>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            {LENGTHS.map(l => <button key={l.h} className={'btn small' + (h === l.h ? ' primary' : '')} onClick={() => setH(l.h)}>{l.h}시간</button>)}
            <span className="muted" style={{ fontSize: 12, alignSelf: 'center' }}>
              대원 {pick.length}/{TEAM} · 궁합 {Math.round((fitOf(sps, place) / TEAM) * 100)}%
            </span>
          </div>
          <span className="muted" style={{ fontSize: 12 }}>타입이 맞는 포켓몬일수록, 길게 보낼수록(시간당) 많이 가져와요. 원정 중에도 배틀에는 그대로 나갈 수 있어요.</span>
          {!box.length && <span className="muted">박스에 포켓몬이 없어요.</span>}
          <div className="home-pets">
            {sorted.map(m => {
              const on = pick.includes(m.uid), away = busy.has(m.uid), fit = monFit(m.species, place) === 1;
              return (
                <button key={m.uid} type="button" className={'home-pet' + (on ? ' on' : '')} disabled={away} title={species(m.species).types.map(koType).join(' · ')}
                  onClick={() => { sfx('select'); setPick(on ? pick.filter(u => u !== m.uid) : pick.length < TEAM ? [...pick, m.uid] : pick); }}>
                  <Sprite species={m.species} size={40} shiny={m.shiny} />
                  <span>{koSpecies(m.species)}{away ? ' (원정 중)' : fit ? ' ★' : ''}</span>
                </button>
              );
            })}
          </div>
          <div className="row"><button className="btn primary" disabled={!!why} onClick={send}>{why || `${ro(PLACES[place].name)} ${h}시간 원정 보내기`}</button></div>
        </section>
      </div>
    </Modal>
  );
}
