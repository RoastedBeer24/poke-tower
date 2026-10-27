import { Kbd } from '../components/Kbd';
import { useState } from 'react';
import { getState, go, setState } from '../store';
import { emptyMeta, persistSlot } from '../save';
import { AVATARS } from '../avatars';
import { TrainerSprite } from '../components/Sprite';
import { sfx } from '../audio';
import { heroPortrait, HERO_NAME, type Hero } from '../avatars';

export function Create() {
  const [name, setName] = useState('');
  const [hero, setHero] = useState<Hero>('m');
  const [avatar, setAvatar] = useState(AVATARS[0]);
  const valid = name.trim().length >= 1 && name.trim().length <= 10;

  function create() {
    const st = getState();
    if (st.slot === null) return;
    const slots = [...st.slots];
    slots[st.slot] = { slot: st.slot, character: { name: name.trim(), avatar }, meta: { ...emptyMeta(), townLook: hero }, updatedAt: Date.now() };
    setState({ slots });
    persistSlot(st.slot);
    sfx('confirm');
    go('lobby');
  }

  return (
    <div className="col" style={{ gap: 16, maxWidth: 720, width: '100%', alignSelf: 'center', paddingBlock: 20 }}>
      <h1>캐릭터 만들기</h1>
      <div className="box col" style={{ gap: 14 }}>
        <label className="field">이름 (1~10자)<input id="char-name" type="text" maxLength={10} value={name} onChange={e => setName(e.target.value)} placeholder="트레이너 이름" /></label>
        <div className="col" style={{ gap: 6 }}>
          <span style={{ fontSize: 13 }}>주인공</span>
          <div className="row" style={{ gap: 10 }}>
            {(['m', 'f'] as Hero[]).map(h => (
              <button key={h} className={'card' + (h === hero ? ' sel' : '')} onClick={() => { sfx('select'); setHero(h); const a = h === 'f' ? 'player_f' : 'player_m'; if (AVATARS.includes(a)) setAvatar(a); }} aria-pressed={h === hero} style={{ alignItems: 'center', width: 132 }}>
                <img src={heroPortrait(h)} alt="" style={{ width: 110, height: 120, objectFit: 'cover', objectPosition: 'top' }} />
                <span style={{ fontSize: 12 }}>{HERO_NAME[h]}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="col" style={{ gap: 6 }}>
          <span style={{ fontSize: 13 }}>대전 아바타 <span className="muted">(배틀·온라인에서 보이는 모습)</span></span>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(84px, 1fr))' }}>
            {AVATARS.map(a => (
              <button key={a} className={'card' + (a === avatar ? ' sel' : '')} onClick={() => { sfx('select'); setAvatar(a); }} aria-pressed={a === avatar}>
                <TrainerSprite sprite={a} size={72} />
              </button>
            ))}
          </div>
        </div>
        <div className="row">
          <button className="btn primary" disabled={!valid} onClick={create}>모험 시작</button>
          <button className="btn" onClick={() => go('slots')}><Kbd k="Esc" />돌아가기</button>
        </div>
      </div>
    </div>
  );
}
