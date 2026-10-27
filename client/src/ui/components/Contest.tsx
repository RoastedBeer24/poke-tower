// 해송 콘테스트 (the reception desk): pick a category, a rank and a Pokémon; the condition round, then five appeal
// turns on Emerald's contest stage pieces (judge, contestant panels, hearts, category icons from tools/contest.py).
// Rules: game/contest.ts.
import { useState } from 'react';
import { useApp } from '../store';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { Modal } from './bits';
import { Sprite } from './Sprite';
import { arena } from '../assets';
import { koSpecies, koMove } from '../../game/dex';
import { CATS, CAT_KO, RANKS, TURNS, condOf, contestMove, startContest, appealTurn, standings, finishContest, openRank, type Cat, type ContestState } from '../../game/contest';
import type { Mon } from '../../game/types';

const BASE = import.meta.env.BASE_URL + 'contest/';
const useSlot = () => useApp(s => (s.slot !== null ? s.slots[s.slot]! : null))!;
const px = { imageRendering: 'pixelated' as const };
const Hearts = ({ n }: { n: number }) => (
  <span style={{ display: 'inline-flex', gap: 1, flexWrap: 'wrap', maxWidth: 110 }}>
    {Array.from({ length: Math.max(0, Math.min(20, Math.round(n / 10))) }, (_, i) => <img key={i} src={`${BASE}slider_heart.png`} alt="" style={{ width: 8, height: 8, ...px }} />)}
  </span>
);

export function Contest({ onClose }: { onClose: () => void }) {
  const slot = useSlot();
  const meta = slot.meta;
  const [cat, setCat] = useState<Cat>('cool');
  const [rank, setRank] = useState(0);
  const [uid, setUid] = useState<string | null>(null);
  const [st, setSt] = useState<ContestState | null>(null);
  const [lines, setLines] = useState<string[]>([]);
  const [result, setResult] = useState<ReturnType<typeof finishContest> | null>(null);
  const box = meta.storage?.mons ?? [];
  const mon = box.find(m => m.uid === uid) ?? null;

  if (st && mon) {
    const you = st.entrants.find(e => e.you)!;
    const order = standings(st);
    return (
      <Modal title={`${CAT_KO[st.cat]} 콘테스트 · ${RANKS[st.rank]} 랭크`} onClose={() => undefined}>
        <div className="col" style={{ gap: 8 }}>
          <div style={{ position: 'relative', height: 200, borderRadius: 6, overflow: 'hidden', background: `url(${arena('metropolis').bg}) center / cover`, ...px }}>
            <img src={`${BASE}judge.png`} alt="" style={{ position: 'absolute', left: '28%', top: 4, width: 96, height: 96, ...px }} />
            <div style={{ position: 'absolute', left: 8, bottom: 6 }}><Sprite species={mon.species} shiny={mon.shiny} back size={110} /></div>
            <div style={{ position: 'absolute', left: 8, top: 8, background: 'rgba(0,0,0,.55)', color: '#fff', padding: '2px 6px', borderRadius: 4, fontSize: 12 }}>
              관객 열기 {Array.from({ length: 5 }, (_, i) => (i < st.excite ? '♥' : '♡')).join('')} · {Math.min(st.turn + 1, TURNS)}/{TURNS}번째 어필
            </div>
            <div style={{ position: 'absolute', right: 0, top: 0, width: 150 }}>
              {order.map(e => (
                <div key={e.trainer} style={{ height: 50, background: `url(${BASE}interface.png) -148px 0 / 256px 160px`, ...px, padding: '4px 6px 0 26px', fontSize: 11, color: '#333', fontWeight: e.you ? 700 : 400 }}>
                  <div>{e.trainer} · {e.name}</div>
                  <Hearts n={e.total} />
                </div>
              ))}
            </div>
          </div>
          <div className="card" style={{ cursor: 'default', minHeight: 64, fontSize: 13, gap: 2 }}>
            {(lines.length ? lines : [`${you.trainer}의 ${you.name}의 컨디션 심사: 하트 ${Math.round(you.total / 10)}개`]).map((l, i) => <span key={i}>{l}</span>)}
          </div>
          {result ? (
            <div className="col" style={{ gap: 4 }}>
              <b>{result.place}위!{result.ribbon ? ` 「${result.ribbon}」을 받았다!` : ''}</b>
              {result.prize > 0 && <span>상금 {result.prize.toLocaleString()}원</span>}
              <button className="btn" onClick={onClose}>돌아가기</button>
            </div>
          ) : (
            <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              {mon.moves.map((m, i) => {
                const cm = contestMove(m.id);
                return (
                  <button key={m.id} className="btn" data-numkeys={i + 1} style={{ display: 'flex', gap: 6, alignItems: 'center', justifyContent: 'flex-start' }} onClick={() => {
                    const s2 = structuredClone(st);
                    s2.entrants.find(e => e.you)!.mon = mon;
                    const log = appealTurn(s2, m.id);
                    sfx(contestMove(m.id).cat === s2.cat ? 'level' : 'confirm');
                    setLines(log);
                    if (s2.turn >= TURNS) {
                      let r: ReturnType<typeof finishContest> | null = null;
                      updateSlot(sv => { const mm = sv.meta.storage?.mons.find(x => x.uid === mon.uid); if (mm) r = finishContest(sv.meta, mm, s2); });
                      setResult(r);
                      sfx((r as ReturnType<typeof finishContest> | null)?.place === 1 ? 'level' : 'weak');
                    }
                    setSt(s2);
                  }}>
                    <img src={`${BASE}cat_${cm.cat}.png`} alt={CAT_KO[cm.cat]} style={{ width: 32, height: 16, ...px }} />
                    <span className="grow" style={{ textAlign: 'left' }}>{koMove(m.id)}</span>
                    <span className="muted" style={{ fontSize: 11 }}>♥{cm.appeal}{cm.jam ? ` 방해${cm.jam}` : ''}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </Modal>
    );
  }

  const ranks = openRank(meta, cat);
  return (
    <Modal title="해송 콘테스트 회장" onClose={onClose}>
      <div className="col" style={{ gap: 10 }}>
        <span className="muted" style={{ fontSize: 13 }}>컨디션 심사 뒤 다섯 번 어필합니다. 부문과 같은 기술은 관객을 달아오르게 하고, 다섯 번 달아오르면 대열광! 같은 기술을 연달아 쓰면 지루해하고, 이어지는 기술(콤보)은 점수가 두 배예요. 우승하면 리본을 받고 다음 랭크가 열립니다.</span>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          {CATS.map(c => (
            <button key={c} className={`btn small${cat === c ? ' primary' : ''}`} onClick={() => { setCat(c); setRank(Math.min(rank, openRank(meta, c))); }}>
              <img src={`${BASE}cat_${c}.png`} alt="" style={{ width: 32, height: 16, ...px, verticalAlign: 'middle' }} /> {CAT_KO[c]}
            </button>
          ))}
        </div>
        <div className="row" style={{ gap: 6 }}>
          {RANKS.map((r, i) => <button key={r} className={`btn small${rank === i ? ' primary' : ''}`} disabled={i > ranks} onClick={() => setRank(i)}>{r}</button>)}
        </div>
        <b>나갈 포켓몬</b>
        <div className="col" style={{ gap: 4, maxHeight: 260, overflow: 'auto' }}>
          {box.map((m: Mon) => (
            <button key={m.uid} className={`btn small${uid === m.uid ? ' primary' : ''}`} style={{ display: 'flex', gap: 8, justifyContent: 'flex-start' }} onClick={() => setUid(m.uid)}>
              <Sprite species={m.species} shiny={m.shiny} size={32} />{m.nickname ?? koSpecies(m.species)} <span className="muted">{CAT_KO[cat]} {condOf(structuredClone(m))[cat]}</span>
            </button>
          ))}
        </div>
        <button className="btn primary" disabled={!mon} onClick={() => { if (!mon) return; setLines([]); setResult(null); setSt(startContest(mon, slot.character.name, cat, rank)); sfx('confirm'); }}>참가하기</button>
      </div>
    </Modal>
  );
}
