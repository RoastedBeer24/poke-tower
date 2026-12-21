import { shipLeft } from '../../game/home';
// TP 수첩: where TP came from (net by source, today / 7 days / 14 days) and what today's side jobs still pay.
import { useState } from 'react';
import { useApp } from '../store';
import { TP_SOURCES, tpSummary, tpText, carryTotal, type TpSource } from '../../game/tp';
import { spinsToday, today as cornerDay } from '../../game/corner';
import { QUIZ_PER_DAY, QUIZ_WON } from './Quiz';
import { Modal } from './bits';
import { GAMES, GAME_IDS, winLeft } from '../../game/games/common';
import { sellsLeft, smithSkills } from '../../game/forge';

const RANGES: [number, string][] = [[1, '오늘'], [7, '7일'], [14, '14일']];

export function TpBook({ onClose }: { onClose: () => void }) {
  const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null))!;
  const [days, setDays] = useState(1);
  const sum = tpSummary(meta, days);
  const rows = (Object.keys(TP_SOURCES) as TpSource[]).filter(k => sum[k]).sort((a, b) => (sum[b] ?? 0) - (sum[a] ?? 0));
  const total = rows.reduce((a, k) => a + (sum[k] ?? 0), 0);
  const quiz = meta.quiz?.day === new Date().toDateString() ? meta.quiz.bp : 0;
  const spins = meta.slots?.day === cornerDay() ? meta.slots.spins : 0;
  return (
    <Modal title="TP 수첩" onClose={onClose}>
      <div className="col" style={{ gap: 8, minWidth: 300 }}>
        <span className="chip" style={{ alignSelf: 'flex-start' }}>보유 {tpText(meta.tp ?? 0)}</span>
        {carryTotal(meta) > 0 && <span className="muted" style={{ fontSize: 12 }}>하루 상한을 넘겨 번 <b>{tpText(carryTotal(meta))}</b>는 상한이 초기화되는 내일 자동으로 들어와요.</span>}
        <div className="tabs">
          {RANGES.map(([d, l]) => <button key={d} className={'tab' + (days === d ? ' on' : '')} onClick={() => setDays(d)}>{l}</button>)}
        </div>
        {rows.length ? (
          <div className="col" style={{ gap: 3, fontSize: 13 }}>
            {rows.map(k => (
              <div key={k} className="spread">
                <span>{TP_SOURCES[k]}</span>
                <b className="num" style={{ color: (sum[k] ?? 0) < 0 ? 'var(--bad)' : undefined }}>{(sum[k] ?? 0) > 0 ? '+' : ''}{tpText(sum[k] ?? 0)}</b>
              </div>
            ))}
            <div className="spread" style={{ borderTop: '1px solid var(--line, #8884)', paddingTop: 3 }}>
              <span>합계</span><b className="num">{total > 0 ? '+' : ''}{tpText(total)}</b>
            </div>
          </div>
        ) : <span className="muted">이 기간에는 들어오고 나간 TP가 없어요.</span>}
        <span className="muted" style={{ fontSize: 11 }}>포켓 증권·대장간·게임코너는 산 값과 건 값을 뺀 순이익이에요.</span>
        <b style={{ fontSize: 13 }}>오늘 남은 벌이</b>
        <div className="col" style={{ gap: 2, fontSize: 12 }}>
          <span>퀴즈 상금 {(QUIZ_PER_DAY - quiz) * QUIZ_WON} TP 남음 ({quiz}/{QUIZ_PER_DAY}문제)</span>
          <span>슬롯 {spinsToday() - spins}/{spinsToday()}번 남음</span>
          {meta.home && <span>펠리퍼 택배 {tpText(shipLeft(meta))} 남음</span>}
          {meta.works?.forge && <span>대장간 가게 {Math.max(0, sellsLeft(meta.works.forge, smithSkills(meta)))}개 더 사 줌</span>}
          {GAME_IDS.map(id => <span key={id}>{GAMES[id].name} · 더 벌 수 있는 TP {winLeft(meta, id).toLocaleString()}{winLeft(meta, id) ? '' : ' (연습 판만)'}</span>)}
          <span className="muted">발굴 벽과 광맥은 하루 제한이 없어요. 캔 자리는 10분 뒤(깊은 방은 1시간 뒤) 다시 생겨요.</span>
        </div>
      </div>
    </Modal>
  );
}
