import { eul } from '../../game/battle/josa';
// 하나의 난관: the floor screen (doors), rewards after strong trainers, and the team with its HP.
import { useState } from 'react';
import { addTp } from '../../game/tp';
const ADV_TP_REWARD = 600; // a strong trainer's TP reward choice (x4 with the battle pay, 2026-12)
import { go, toast } from '../store';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import type { Mon } from '../../game/types';
import { calcStats } from '../../game/mon';
import { koItem } from '../../game/dex';
import { itemDesc } from '../../game/items';
import { HpBar, StatusTag, ItemIcon } from '../components/bits';
import { TrainerSprite } from '../components/Sprite';
import { MonCard } from './Facility';
import { advOpponent, makeDoors, rest, fullHeal, isBossFloor, type DoorKind } from '../../game/facility/adversity';
import type { FacilityState } from '../../game/facility/facility';

const DOOR: Record<DoorKind, { icon: string; name: string; desc: string; color: string }> = {
  battle: { icon: '⚔', name: '트레이너', desc: '평범한 트레이너와 싸운다.', color: '#5a8ad8' },
  elite: { icon: '★', name: '강한 트레이너', desc: '더 강하다. 이기면 보상을 하나 고른다.', color: '#d8a03b' },
  rest: { icon: '♨', name: '휴식', desc: '싸우지 않고 HP를 절반 회복하고 상태이상을 고친다.', color: '#4fb07a' },
  boss: { icon: '♛', name: '강자', desc: '10층마다 기다리는 이름난 트레이너.', color: '#d84a5a' },
};

const save = (fn: (s: FacilityState) => void) => updateSlot(x => { if (x.facility) fn(x.facility); });

function TeamHp({ team }: { team: Mon[] }) {
  return (
    <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' }}>
      {team.map(m => {
        const max = calcStats(m).hp;
        return (
          <div key={m.uid} className="col" style={{ gap: 3 }}>
            <MonCard m={m} />
            <div className="row" style={{ flexWrap: 'nowrap', gap: 4 }}><div className="grow"><HpBar hp={Math.max(0, m.hp)} max={max} /></div><StatusTag status={m.hp <= 0 ? 'fnt' : m.status ?? null} /></div>
            <span className="num muted" style={{ fontSize: 11, textAlign: 'right' }}>{Math.max(0, m.hp)}/{max}</span>
          </div>
        );
      })}
    </div>
  );
}

export function AdversityHub({ st, onFight, onQuit }: { st: FacilityState; onFight: () => void; onQuit: () => void }) {
  const a = st.adv!;
  const [give, setGive] = useState<string | null>(null);
  const mode = a.mode === 'black' ? '⚫ 블랙' : '⚪ 화이트';

  // Reward after a strong trainer.
  if (a.reward) {
    const take = (r: string) => {
      sfx('confirm');
      if (r.startsWith('item:')) return setGive(r.slice(5));
      save(s => {
        if (r === 'heal') fullHeal(s.team);
        s.adv!.reward = undefined;
      });
      if (r === 'bp') { updateSlot(x => { addTp(x.meta, ADV_TP_REWARD, 'facility'); }); toast(`${ADV_TP_REWARD} TP를 받았다!`); }
    };
    return (
      <div className="col" style={{ gap: 12 }}>
        <h1>보상 선택</h1>
        {!give ? (
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
            {a.reward.map(r => (
              <button key={r} className="card" style={{ color: 'var(--ink)', padding: 14, alignItems: 'flex-start', textAlign: 'left' }} onClick={() => take(r)}>
                {r.startsWith('item:') ? <><div className="row"><ItemIcon id={r.slice(5)} /><b>{koItem(r.slice(5))}</b></div><span className="muted" style={{ fontSize: 12 }}>{itemDesc(r.slice(5))}</span></>
                  : r === 'heal' ? <><b>💊 전체 회복</b><span className="muted" style={{ fontSize: 12 }}>모든 포켓몬의 HP·PP·상태이상을 회복한다 (기절한 포켓몬도).</span></>
                  : <><b>🪙 {ADV_TP_REWARD} TP</b><span className="muted" style={{ fontSize: 12 }}>{ADV_TP_REWARD} TP를 받는다.</span></>}
              </button>
            ))}
          </div>
        ) : (
          <>
            <p><b>{koItem(give)}</b>{eul(koItem(give)).slice(koItem(give).length)} 지니게 할 포켓몬을 고르세요. 원래 지닌 도구는 사라져요.</p>
            <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))' }}>
              {st.team.map((m, i) => <MonCard key={m.uid} m={m} onClick={() => { sfx('confirm'); save(s => { s.team[i] = { ...s.team[i], item: give }; s.adv!.reward = undefined; }); setGive(null); }} />)}
            </div>
            <button className="btn dark" onClick={() => setGive(null)}>다른 보상 고르기</button>
          </>
        )}
      </div>
    );
  }

  const pick = (d: DoorKind) => {
    sfx('confirm');
    if (d === 'rest') {
      save(s => { rest(s.team); s.adv!.floor++; s.adv!.doors = makeDoors(s.seed, s.adv!.floor); });
      toast('잠시 쉬었다. HP가 회복되었다!');
      return;
    }
    save(s => {
      s.adv!.current = d;
      s.opponent = advOpponent(s.seed, s.adv!.floor, d, s.level, s.team.map(m => m.species));
    });
    onFight();
  };
  const floor = a.floor + 1;
  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="spread"><h1>하나의 난관 · {mode}</h1><span className="chip">{floor}층 · {st.wins}승</span></div>
      <div className="row" style={{ gap: 3 }}>
        {Array.from({ length: 10 }, (_, i) => {
          const f = Math.floor(a.floor / 10) * 10 + i;
          return <span key={i} className="chip" style={{ padding: '2px 7px', opacity: f < a.floor ? 0.45 : 1, outline: f === a.floor ? '2px solid var(--gold)' : undefined, color: isBossFloor(f) ? 'var(--bad)' : undefined }}>{isBossFloor(f) ? '♛' : f + 1}</span>;
        })}
      </div>
      <div className="box col" style={{ gap: 8 }}>
        <h3>{isBossFloor(a.floor) ? '강자의 문' : '문을 하나 고르세요'}</h3>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))' }}>
          {a.doors.map((d, i) => {
            const k = DOOR[d];
            const preview = d === 'boss' ? advOpponent(st.seed, a.floor, d, st.level, []) : null;
            return (
              <button key={i} className="card door" style={{ color: 'var(--ink)', padding: 14, borderColor: k.color, borderWidth: 3 }} onClick={() => pick(d)}>
                <span style={{ fontSize: 30, color: k.color }}>{k.icon}</span>
                <b>{k.name}</b>
                {preview && <><TrainerSprite sprite={preview.sprite} size={64} /><span style={{ fontSize: 12 }}>{preview.title} {preview.name}</span></>}
                <span className="muted" style={{ fontSize: 11 }}>{k.desc}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="box col" style={{ gap: 8 }}>
        <h3>나의 포켓몬 <span className="muted" style={{ fontSize: 11, fontWeight: 400 }}>HP와 상태이상은 이어져요</span></h3>
        <TeamHp team={st.team} />
        {st.team.some(m => m.item) && <span className="muted" style={{ fontSize: 11 }}>{st.team.filter(m => m.item).map(m => `${koItem(m.item!)}: ${itemDesc(m.item!)}`).join(' / ')}</span>}
      </div>
      <div className="row">
        <button className="btn" onClick={() => go('lobby')}>쉬기 (이어서 할 수 있어요)</button>
        <button className="btn dark" onClick={onQuit}>그만두기</button>
      </div>
    </div>
  );
}
