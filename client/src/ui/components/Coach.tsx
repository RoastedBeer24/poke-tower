// 추천 파티 · 성장 상담 (box screen). Parties from the box by game/recommend.ts (no network), and with the player's own
// Claude API key (ui/ai.ts, kept on this device only) the model's advice: a growth plan for one Pokemon that can be applied
// with the box's own paid changes (game/coach.ts), or a party from the whole box. Plans / parties save as the Pokemon's
// plan or a team preset. Lazy: the SDK only loads when this window opens.
import { useEffect, useRef, useState } from 'react';
import { Modal } from './bits';
import { Sprite } from './Sprite';
import { TeamTypeChart } from './TeamTypeChart';
import { useMeta } from './games/frame';
import { updateSlot } from '../save';
import { toast } from '../store';
import { sfx } from '../audio';
import { koSpecies } from '../../game/dex';
import { eul } from '../../game/battle/josa';
import { storageOf } from '../../game/storage';
import { savePreset } from '../../game/presets';
import { recommendAll, type RecParty } from '../../game/recommend';
import { cleanPlan, planCost, applyPlan, planText, type Plan } from '../../game/coach';
import { aiKey, setAiKey, aiModel, setAiModel, askGrowth, askParty, AI_MODELS, AiAborted, type AiModel } from '../ai';
import type { Mon } from '../../game/types';
import { askYes, askLine } from '../ask';

/** A fresh AbortSignal per question; closing the window cancels the request still running (no answer lands later). */
function useAbortOnClose(): () => AbortSignal {
  const ref = useRef<AbortController | null>(null);
  useEffect(() => () => ref.current?.abort(), []);
  return () => { ref.current?.abort(); ref.current = new AbortController(); return ref.current.signal; };
}

/** The key / model box (shown until a key is set, then folded). */
export function AiKeyBox({ onChange }: { onChange?: () => void }) {
  const [key, setKey] = useState(aiKey());
  const [model, setModel] = useState<AiModel>(aiModel());
  const [open, setOpen] = useState(!aiKey());
  if (!open) return (
    <div className="spread" style={{ fontSize: 12 }}>
      <span className="muted">🤖 {AI_MODELS.find(m => m.id === model)!.name} · 키 등록됨 (이 기기에만 저장)</span>
      <button className="btn small" onClick={() => setOpen(true)}>API 설정</button>
    </div>
  );
  return (
    <div className="box col" style={{ gap: 6, fontSize: 12 }}>
      <b>🤖 Claude API 설정 (선택)</b>
      <span className="muted">자신의 Claude API 키를 넣으면 AI가 더 자세히 추천하고 육성 상담을 해 줘요. 키는 이 기기의 브라우저에만 저장되고 세이브나 게임 서버로는 보내지 않아요. 요금은 키의 Anthropic 계정으로 청구돼요. 키는 platform.claude.com의 API Keys에서 만들 수 있어요.</span>
      <input className="input" type="password" autoComplete="off" placeholder="sk-ant-..." value={key} onChange={e => setKey(e.target.value)} />
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        {AI_MODELS.map(m => <button key={m.id} className={`btn small${model === m.id ? ' primary' : ''}`} title={m.note} onClick={() => setModel(m.id)}>{m.name}</button>)}
      </div>
      <span className="muted">{AI_MODELS.find(m => m.id === model)!.note}</span>
      <div className="row" style={{ gap: 6 }}>
        <button className="btn small primary" onClick={() => { setAiKey(key); setAiModel(model); setOpen(!key.trim()); onChange?.(); toast(key.trim() ? 'API 설정을 저장했다.' : 'API 키를 지웠다.'); }}>저장</button>
        {aiKey() && <button className="btn small" onClick={() => { setAiKey(''); setKey(''); onChange?.(); toast('API 키를 지웠다.'); }}>키 지우기</button>}
      </div>
    </div>
  );
}

function PartyRow({ mons, uids, title, why, onSave }: { mons: Mon[]; uids: string[]; title: string; why: string; onSave: () => void }) {
  const team = uids.map(u => mons.find(m => m.uid === u)).filter((m): m is Mon => !!m);
  return (
    <div className="box col" style={{ gap: 6 }}>
      <div className="spread"><b>{title}</b><button className="btn small" onClick={onSave}>팀 프리셋으로 저장</button></div>
      <span className="muted" style={{ fontSize: 12 }}>{why}</span>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        {team.map(m => <div key={m.uid} className="col" style={{ alignItems: 'center', width: 76 }}><Sprite species={m.species} shiny={m.shiny} size={56} /><span style={{ fontSize: 11 }}>{m.nickname ?? koSpecies(m.species)}</span></div>)}
      </div>
      <TeamTypeChart mons={team} />
    </div>
  );
}

const savePartyAs = async (title: string, uids: string[]) => {
  const name = (await askLine('팀 프리셋 이름', title))?.trim();
  if (!name) return;
  let r = '';
  updateSlot(s => { r = savePreset(s.meta, name, uids); });
  if (r === 'full') toast('팀 프리셋이 가득 찼어요. 하나를 지운 뒤 다시 저장해 주세요.');
  else { sfx('confirm'); toast(`「${name}」 팀 프리셋을 ${r === 'replaced' ? '덮어썼다' : '저장했다'}.`); }
};

/** 추천 파티: three styles from the box, and the AI's pick when a key is set. */
export function RecommendWindow({ onClose }: { onClose: () => void }) {
  const meta = useMeta();
  const mons = storageOf(structuredClone(meta)).mons.filter(m => m.trialDay === undefined);
  const [size, setSize] = useState(3);
  const [, bump] = useState(0);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [got, setGot] = useState(0);
  const [ai, setAi] = useState<{ advice: string; uids: string[] } | null>(null);
  const [err, setErr] = useState('');
  const abort = useAbortOnClose();
  const recs: RecParty[] = recommendAll(mons, size);
  return (
    <Modal title="추천 파티" className="wide" onClose={onClose}>
      <div className="col" style={{ gap: 10 }}>
        <div className="row" style={{ gap: 6 }}>
          {[3, 6].map(n => <button key={n} className={`btn small${size === n ? ' primary' : ''}`} onClick={() => { setSize(n); setAi(null); }}>{n}마리</button>)}
          <span className="muted" style={{ fontSize: 12 }}>박스의 포켓몬 {mons.length}마리로 시설 · PvP 규칙에 맞게 골라요.</span>
        </div>
        {!recs.length && <span className="muted">박스의 포켓몬이 모자라 {size}마리 파티를 만들 수 없어요.</span>}
        <div className="pc-grid2">
          {recs.map(r => <PartyRow key={r.style} mons={mons} uids={r.uids} title={r.name} why={r.why} onSave={() => savePartyAs(r.name, r.uids)} />)}
        </div>
        <AiKeyBox onChange={() => bump(n => n + 1)} />
        {aiKey() && (
          <div className="box col" style={{ gap: 6 }}>
            <b>🤖 AI에게 파티 추천받기</b>
            <textarea className="input" rows={2} maxLength={300} placeholder="예: 비 파티로 짜 줘 / 배틀팩토리용이 아니라 배틀타워용으로 / 드래곤 타입에 강하게" value={q} onChange={e => setQ(e.target.value)} />
            <div className="row" style={{ gap: 6 }}>
              <button className="btn primary" disabled={busy || mons.length < size} onClick={async () => {
                setBusy(true); setErr(''); setGot(0);
                const signal = abort();
                try { setAi(await askParty(mons, size, q, setGot, signal)); sfx('confirm'); } catch (e) { if (e instanceof AiAborted) return; setErr((e as Error).message); sfx('error'); }
                setBusy(false);
              }}>{busy ? `생각하는 중... ${got ? `(${got}자)` : ''}` : '추천받기'}</button>
            </div>
            {err && <span style={{ color: '#e66', fontSize: 12 }}>{err}</span>}
            {ai && (
              <>
                {ai.uids.length === size && <PartyRow mons={mons} uids={ai.uids} title="AI 추천 파티" why="" onSave={() => savePartyAs('AI 추천', ai.uids)} />}
                <div className="box" style={{ whiteSpace: 'pre-wrap', fontSize: 13 }}>{ai.advice}</div>
              </>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}

const QUICK = ['레벨 50 싱글 배틀 기준으로 추천해 줘', '더블 배틀용으로 추천해 줘', '지금 기술은 그대로 두고 나머지만 손봐 줘', '메가진화나 테라스탈을 쓴다면?'];

/** 성장 상담 for one box Pokemon. */
export function GrowthCoach({ uid, onClose }: { uid: string; onClose: () => void }) {
  const meta = useMeta();
  const mon = storageOf(structuredClone(meta)).mons.find(m => m.uid === uid);
  const [, bump] = useState(0);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [got, setGot] = useState(0);
  const [err, setErr] = useState('');
  const [ans, setAns] = useState<{ advice: string; plan: Plan; dropped: string[] } | null>(null);
  const abort = useAbortOnClose();
  if (!mon) return null;
  const name = mon.nickname ?? koSpecies(mon.species);
  const cost = ans ? planCost(meta, mon, ans.plan) : null;
  const ask = async (text: string) => {
    setBusy(true); setErr(''); setGot(0);
    const signal = abort();
    try {
      const a = await askGrowth(mon, text, setGot, signal);
      const { plan, dropped } = cleanPlan(mon, a.plan);
      setAns({ advice: a.advice, plan, dropped });
      sfx('confirm');
    } catch (e) { if (e instanceof AiAborted) return; setErr((e as Error).message); sfx('error'); }
    setBusy(false);
  };
  return (
    <Modal title={`🤖 성장 상담 · ${name}`} className="wide" onClose={onClose}>
      <div className="col" style={{ gap: 10 }}>
        <AiKeyBox onChange={() => bump(n => n + 1)} />
        {mon.plan && (
          <div className="box col" style={{ gap: 4, fontSize: 12 }}>
            <b>저장한 육성 계획</b>
            <span style={{ whiteSpace: 'pre-wrap' }}>{planText(mon.plan)}</span>
            {mon.plan.note && <span className="muted">{mon.plan.note}</span>}
          </div>
        )}
        {aiKey() ? (
          <>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              {QUICK.map(t => <button key={t} className="btn small" disabled={busy} onClick={() => { setQ(t); void ask(t); }}>{t}</button>)}
            </div>
            <textarea className="input" rows={2} maxLength={300} placeholder={`${eul(name)} 어떻게 키우면 좋을지 물어보세요. (기술 세팅, 역할, 상대할 포켓몬...)`} value={q} onChange={e => setQ(e.target.value)} />
            <button className="btn primary" disabled={busy} onClick={() => ask(q)}>{busy ? `생각하는 중... ${got ? `(${got}자)` : ''}` : '물어보기'}</button>
          </>
        ) : <span className="muted" style={{ fontSize: 12 }}>API 키를 넣으면 이 포켓몬의 기술 · 특성 · 성격 · 도구 · 스탯 포인트 · 테라스탈 타입을 추천받고 바로 적용할 수 있어요.</span>}
        {err && <span style={{ color: '#e66', fontSize: 12 }}>{err}</span>}
        {ans && cost && (
          <>
            <div className="box" style={{ whiteSpace: 'pre-wrap', fontSize: 13 }}>{ans.advice}</div>
            <div className="box col" style={{ gap: 4, fontSize: 12 }}>
              <b>추천 설정</b>
              <span style={{ whiteSpace: 'pre-wrap' }}>{planText(ans.plan)}</span>
              {ans.dropped.length > 0 && <span className="muted">이 포켓몬이 가질 수 없어 뺀 것: {ans.dropped.join(', ')}</span>}
              <b style={{ marginTop: 4 }}>바뀌는 것</b>
              {cost.lines.length ? cost.lines.map(l => <span key={l}>- {l}</span>) : <span className="muted">지금 설정과 같아요.</span>}
            </div>
            <div className="row" style={{ gap: 6 }}>
              <button className="btn primary" disabled={!cost.lines.length || (meta.tp ?? 0) < cost.tp} onClick={async () => {
                if (!(await askYes(`추천 설정을 적용할까요?${cost.tp ? ` (${cost.tp.toLocaleString()} TP)` : ' (무료)'}\n\n${cost.lines.join('\n')}`))) return;
                let ok = false;
                updateSlot(s => { ok = applyPlan(s.meta, uid, ans.plan); });
                if (ok) { sfx('buy'); toast(`${eul(name)} 추천 설정으로 바꿨다.`); } else toast('TP가 모자라요.');
              }}>이대로 적용{cost.tp ? ` (${cost.tp.toLocaleString()} TP)` : ''}</button>
              <button className="btn" onClick={() => {
                updateSlot(s => { const m = storageOf(s.meta).mons.find(x => x.uid === uid); if (m) m.plan = { ...ans.plan, at: Date.now(), note: ans.advice.split('\n')[0].slice(0, 120) }; });
                sfx('confirm'); toast('육성 계획을 저장했다.');
              }}>계획만 저장</button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
