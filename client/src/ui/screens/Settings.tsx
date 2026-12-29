import mazeArtists from '../../data/mazecredits.json';
import frontArtists from '../../data/frontcredits.json';
import legendArtists from '../../data/legendcredits.json';
import { NEWS, newsOn } from '../../game/news';
import { Kbd } from '../components/Kbd';
import { ReportButton } from '../components/Report';
import { GFX_KO, gfxAuto, gfxSet, setGfx, type GfxSet } from '../gfx';
import { useEffect, useState } from 'react';
import { CATEGORIES, downloadAssets, type Category, type Progress } from '../bulkAssets';
import { downloadOffline } from '../offline';
import { resetHints } from '../components/Hint';
import { useApp, setState, getState, go, toast } from '../store';
import type { Settings as S } from '../../game/types';
import { sfx } from '../audio';
import { touchPad, editPad } from './TownUI';
import { BattleBgmSetting } from '../components/BgmPicker';
import { KEY_ACTIONS, DEFAULT_KEYS, FIXED_KEYS, keyName, keyOf, type KeyAction } from '../keymap';

/** 그래픽: how finely this device draws the maps (ui/gfx.ts; kept on the device, not in the save) */
function GfxPick() {
  const [v, setV] = useState<GfxSet>(gfxSet()), a = gfxAuto();
  return (
    <label className="field">그래픽 (이 기기에만 적용)
      <select id="set-gfx" value={String(v)} onChange={e => { const n = e.target.value === 'auto' ? 'auto' : (+e.target.value as GfxSet); setGfx(n); setV(n); }}>
        <option value="auto">자동 (기기에 맞춤{a >= 0 ? `, 지금: ${GFX_KO[a]}` : ', 지금: 평면'})</option>
        <option value="3">최고 (좋은 그래픽 카드)</option>
        <option value="2">높음 (물에 비친 풍경, 햇살)</option>
        <option value="1">보통 (요즘 휴대폰)</option>
        <option value="0">낮음 (오래된 휴대폰)</option>
        <option value="-1">평면 (빛과 입체 없음)</option>
      </select>
      <span className="muted" style={{ fontSize: 12 }}>자동은 화면이 느리면 스스로 한 단계씩 낮춰요. 배터리와 발열이 걱정되면 낮음을 골라 주세요.</span>
    </label>
  );
}
export function SettingsPanel() {
  const s = useApp(st => st.settings);
  const inGame = useApp(st => st.slot !== null && !!st.slots[st.slot]);
  const set = (p: Partial<S>) => setState({ settings: { ...getState().settings, ...p } });
  const pct = (v: number) => Math.round(v * 100) + '%';
  /** the key bound to an action now (키 바꾸기 changes them) */
  const K = (a: KeyAction) => keyName(s.keys?.[a] ?? DEFAULT_KEYS[a]);
  const fullscreen = () => {
    const el = document.documentElement;
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else void el.requestFullscreen?.().catch(() => undefined);
  };
  return (
    <div className="col settings-panel" style={{ gap: 14 }}>
      <h3>소리</h3>
      <label className="field">전체 음량 {pct(s.master)}<input id="set-master" type="range" min={0} max={1} step={0.05} value={s.master} onChange={e => set({ master: +e.target.value })} onPointerUp={() => sfx('select')} /></label>
      <label className="field">배경음 {pct(s.bgm)}<input id="set-bgm" type="range" min={0} max={1} step={0.05} value={s.bgm} onChange={e => set({ bgm: +e.target.value })} /></label>
      <label className="field">효과음 {pct(s.sfx)}<input id="set-sfx" type="range" min={0} max={1} step={0.05} value={s.sfx} onChange={e => set({ sfx: +e.target.value })} onPointerUp={() => sfx('select')} /></label>
      <label className="field">발소리 (마을·들판) {s.footsteps === 0 ? '끔' : pct(s.footsteps ?? 0.5)}<input id="set-steps" type="range" min={0} max={1} step={0.05} value={s.footsteps ?? 0.5} onChange={e => set({ footsteps: +e.target.value })} /></label>
      <BattleBgmSetting />
      <h3>화면</h3>
      <label className="field">화면 크기 {pct(s.scale)}<input id="set-scale" type="range" min={0.75} max={1.5} step={0.05} value={s.scale} onChange={e => set({ scale: +e.target.value })} /></label>
      <div className="row"><button className="btn small" onClick={fullscreen}>전체화면 전환</button></div>
      <h3>게임</h3>
      <label className="field">텍스트 속도
        <select id="set-text" value={s.textSpeed} onChange={e => set({ textSpeed: e.target.value as S['textSpeed'] })}>
          <option value="slow">느림</option>
          <option value="normal">보통</option>
          <option value="fast">빠름</option>
          <option value="instant">즉시</option>
          </select>
      </label>
      <label className="field">HP 바 속도
        <select id="set-hp" value={s.hpSpeed ?? 'normal'} onChange={e => set({ hpSpeed: e.target.value as S['hpSpeed'] })}>
          <option value="slow">느림</option>
          <option value="normal">보통</option>
          <option value="fast">빠름</option>
          <option value="instant">즉시</option>
        </select>
      </label>
      <AssetDownload />
      <h3>로비 마을 조작</h3>
      <label className="field">화면 조이스틱 · XYAB (모바일)
        <select id="set-pad" value={s.townPad === 'off' ? 'off' : 'auto'} onChange={e => set({ townPad: e.target.value as S['townPad'] })}>
          <option value="auto">표시</option>
          <option value="off">숨기기</option>
        </select>
      </label>
      {touchPad() && (
        <div className="row" style={{ gap: 6 }}>
          {inGame && <button className="btn small" onClick={() => { editPad(true); go('lobby'); }}>조작 버튼 위치 조정</button>}
          <button className="btn small" onClick={() => set({ townStickAt: undefined, townBtnAt: undefined })}>기본 위치로</button>
        </div>
      )}
      <label className="row" style={{ fontSize: 13 }}>
        <input id="set-tap" type="checkbox" checked={s.townTap !== false} onChange={e => set({ townTap: e.target.checked })} /> 마을에서 화면을 눌러 이동
      </label>
      <label className="row" style={{ fontSize: 13 }}>
        <input id="set-townbig" type="checkbox" checked={s.townBig !== false} onChange={e => set({ townBig: e.target.checked })} /> 마을을 창 전체 크기로 보기 (PC)
      </label>
      <label className="field">마을 확대 배율
        <select id="set-townzoom" value={s.townZoom ?? 0} onChange={e => set({ townZoom: +e.target.value as S['townZoom'] })}>
          <option value={0}>자동 (창 크기에 맞춤)</option><option value={2}>2배 (넓게)</option><option value={3}>3배</option><option value={4}>4배 (크게)</option>
        </select>
      </label>
      <GfxPick />
      <label className="row" style={{ fontSize: 13 }}>
        <input id="set-minimap" type="checkbox" checked={s.minimap !== false} onChange={e => set({ minimap: e.target.checked })} /> 야외 미니맵 보이기
      </label>
      <label className="row" style={{ fontSize: 13 }}>
        <input id="set-talkauto" type="checkbox" checked={!!s.talkAuto} onChange={e => set({ talkAuto: e.target.checked })} /> 마을 대화 자동으로 넘기기 (글이 길수록 오래 보여 줌)
      </label>
      <label className="row" style={{ fontSize: 13 }}>
        <input id="set-hint" type="checkbox" checked={s.interactHint !== false} onChange={e => set({ interactHint: e.target.checked })} /> 바라보는 사람·물건 위에 상호작용 표시
      </label>
      <label className="row" style={{ fontSize: 13 }}>
        <input id="set-badges" type="checkbox" checked={s.badges !== false} onChange={e => set({ badges: e.target.checked })} /> 메뉴 알림 배지 (받을 보상, 초대)
      </label>
      {touchPad() && (
        <label className="row" style={{ fontSize: 13 }}>
          달리기 (B 버튼)
          <select id="set-touchrun" value={s.touchRun ?? 'hold'} onChange={e => set({ touchRun: e.target.value as 'hold' | 'toggle' })}>
            <option value="hold">누르고 있는 동안</option>
            <option value="toggle">누를 때마다 켜고 끄기</option>
          </select>
        </label>
      )}
      <h3>전투</h3>
      <label className="row" style={{ fontSize: 13 }}>
        <input id="set-allywarn" type="checkbox" checked={s.allyWarn !== false} onChange={e => set({ allyWarn: e.target.checked })} /> 더블배틀에서 같은 편을 맞히는 기술은 한 번 더 묻기
      </label>
      <label className="field">전투 배속
        <select id="set-speed" value={s.battleSpeed ?? 1} onChange={e => set({ battleSpeed: +e.target.value as S['battleSpeed'] })}>
          <option value={1}>1배</option>
          <option value={1.25}>1.25배</option>
          <option value={1.5}>1.5배</option>
          <option value={2}>2배</option>
          <option value={4}>4배</option>
        </select>
      </label>
      <label className="row" style={{ fontSize: 13 }}>
        <input id="set-anim" type="checkbox" checked={s.battleAnim} onChange={e => set({ battleAnim: e.target.checked })} /> 배틀 애니메이션 (끄면 기술·볼 연출 생략)
      </label>
      <label className="row" style={{ fontSize: 13 }}>
        <input id="set-dmgnum" type="checkbox" checked={s.damageNumbers !== false} onChange={e => set({ damageNumbers: e.target.checked })} /> 피해 숫자와 타격 멈춤 (맞힌 순간 잠깐 멈추고 피해량을 띄움)
      </label>
      <label className="row" style={{ fontSize: 13 }}>
        <input id="set-tut" type="checkbox" checked={s.tutorial === true} onChange={e => set({ tutorial: e.target.checked })} /> 튜토리얼 힌트
        <button className="btn small" onClick={() => { resetHints(); set({ tutorial: true }); }}>처음부터 다시 보기</button>
      </label>
      <h3>알림함에 받을 소식</h3>
      <span className="muted" style={{ fontSize: 12 }}>마을에 있는 동안 1분마다 확인해서 X 메뉴의 알림함에 넣어 줘요. 이 기기에만 적용돼요.</span>
      {NEWS.map(n => (
        <label key={n.id} className="row" style={{ fontSize: 13 }}>
          <input id={`set-note-${n.id}`} type="checkbox" checked={newsOn(s.notes, n.id)} onChange={e => set({ notes: { ...s.notes, [n.id]: e.target.checked } })} /> {n.name} <span className="muted" style={{ fontSize: 11 }}>({n.what})</span>
        </label>
      ))}
      <OfflinePanel />
      <h3>PC 단축키 <small className="muted" style={{ fontWeight: 400 }}>(키 바꾸기에서 바꾼 키로 보여요)</small></h3>
      <div className="keys-table">
        {([
          ['마을', [[`${K('up')} ${K('left')} ${K('down')} ${K('right')} / 방향키`, '이동 (짧게 누르면 방향만 바꿈)'], [K('run'), '달리기'], [`${K('A')} · Space · Enter`, 'A (말 걸기·확인)'], [`${K('B')} · Esc`, 'B (취소)'], [K('X'), 'X 메뉴'], [K('Y'), 'Y 통신 메뉴'], [K('item'), '등록한 도구 쓰기'], [K('map'), '야외: 전체 지도'], [K('bike'), '야외: 자전거 타기 · 내리기'], [K('phone'), '스마트로토무 열기 · 닫기'], [K('card'), '트레이너 카드 열기 · 닫기'], ['Ctrl + K', '빠른 검색'], ['Tab', '농장 창고'], ['마우스 클릭', '그곳으로 걷기·말 걸기']]],
          ['마이 하우스', [[K('bag'), '관리 모드 열기'], ['Tab', '농장 창고 열기']]],
          ['전투', [['1 ~ 9', '번호 붙은 버튼 누르기 (기술, 명령, 포켓몬)'], [`Space · Enter · ${K('A')}`, '메시지 넘기기·확인'], [`Esc · ${K('B')} · Backspace`, '뒤로'], [K('gimmick'), '배틀 기믹 켜기/끄기'], [K('log'), '배틀 로그'], [K('speed'), '전투 배속 바꾸기']]],
          ['어디서나', [['Esc · 오른쪽 클릭', '맨 위 창 닫기 / 닫기·돌아가기 버튼'], ['1 ~ 9', '목록의 번호 버튼 누르기']]],
        ] as const).map(([title, rows]) => (
          <div key={title} className="col" style={{ gap: 3 }}>
            <b style={{ fontSize: 13 }}>{title}</b>
            {rows.map(([k, d]) => <div key={k} className="row" style={{ gap: 8, fontSize: 12, justifyContent: 'flex-start' }}><span className="kbd-cap">{k}</span><span>{d}</span></div>)}
          </div>
        ))}
      </div>
      <h3>문제가 있나요?</h3>
      <div className="row"><ReportButton /></div>
      <h3>접근성</h3>
      <label className="field">글자 크기 {Math.round((s.fontScale ?? 1) * 100)}%<input id="set-font" type="range" min={0.85} max={1.4} step={0.05} value={s.fontScale ?? 1} onChange={e => set({ fontScale: +e.target.value })} /></label>
      <label className="row" style={{ fontSize: 13 }}><input id="set-cb" type="checkbox" checked={!!s.colorblind} onChange={e => set({ colorblind: e.target.checked })} /> 색약 모드 (HP·상성 표시를 색이 아닌 모양으로도 구분)</label>
      <label className="row" style={{ fontSize: 13 }}><input id="set-hc" type="checkbox" checked={!!s.highContrast} onChange={e => set({ highContrast: e.target.checked })} /> 고대비 모드</label>
      <label className="row" style={{ fontSize: 13 }}><input id="set-rm" type="checkbox" checked={!!s.reduceMotion} onChange={e => set({ reduceMotion: e.target.checked })} /> 움직임 줄이기 (깜빡임, 날씨 효과, 흔들림 끄기)</label>
      <label className="row" style={{ fontSize: 13 }}><input id="set-lowfx" type="checkbox" checked={!!s.lowFx} onChange={e => set({ lowFx: e.target.checked })} /> 가벼운 모드 (들판의 날씨·그림자·계절 효과 끄기, 느린 기기용)</label>
      <label className="row" style={{ fontSize: 13 }}><input id="set-vib" type="checkbox" checked={s.vibration !== false} onChange={e => set({ vibration: e.target.checked })} /> 진동</label>
      <label className="row" style={{ fontSize: 13 }}><input id="set-manual" type="checkbox" checked={!!s.manualText} onChange={e => set({ manualText: e.target.checked })} /> 전투 메시지를 눌러서 넘기기 (자동으로 넘어가지 않음)</label>
      <label className="row" style={{ fontSize: 13 }}><input id="set-lh" type="checkbox" checked={!!s.leftHanded} onChange={e => set({ leftHanded: e.target.checked })} /> 왼손 모드 (전투 명령 버튼을 왼쪽에)</label>
      <KeyBinds />
      <h3>표시</h3>
      <label className="row" style={{ fontSize: 13 }}>
        <input id="set-syn" type="checkbox" checked={s.showSynergy !== false} onChange={e => set({ showSynergy: e.target.checked })} /> 파티 상성 요약 표시
      </label>
      <label className="row" style={{ fontSize: 13 }}>
        <input id="set-eff" type="checkbox" checked={s.showEffectiveness !== false} onChange={e => set({ showEffectiveness: e.target.checked })} /> 기술 상성 배율 표시 (×2, ×½ 등)
      </label>
      <label className="row" style={{ fontSize: 13 }}>
        <input id="set-dmg" type="checkbox" checked={s.showDamage !== false} onChange={e => set({ showDamage: e.target.checked })} /> 예상 피해와 확정 몇 타 표시 (추정치)
      </label>
      <Credits />
    </div>
  );
}

/** 출처 · 크레딧: who made the assets the game borrows (fan-made ones ask for credit). */
const CREDITS: [string, string][] = [
  ['포켓몬스터 원작', 'Nintendo · Creatures · GAME FREAK (원작 게임의 그래픽·음악·데이터)'],
  ['배틀 엔진', 'Pokémon Showdown (@pkmn/sim)'],
  ['은빛 설원 눈 타일셋', 'Ryu (겨울 테마·팔레트, Archie의 Emerald Slide), Pawkkie (타일·팔레트 수정) · Team Aqua\'s Asset Repo'],
  ['포켓몬 퍼즐리그', '규칙은 닌텐도 64 「포켓몬 퍼즐리그」(Nintendo · Intelligent Systems), 패널은 원작 타입 아이콘(PokeAPI)'],
  ['피카츄 배구', 'SACHI SOFT · SAWAYAKAN Programmers (1997 원작 그래픽·효과음·음악), gorisanson/pikachu-volleyball (원작 분석·에셋 추출)'],
  ['포켓몬·트레이너·배경 스프라이트', 'PokeRogue (pagefaultgames) 에셋'],
  ['마을 지도·인물', 'pret 디컴파일 프로젝트 (pokeemerald, pokeheartgold), pokeemerald-expansion'],
  ['주인공·일부 트레이너 배틀 정면', 'Pokémon Showdown 트레이너 스프라이트 (Smogon 스프라이트 프로젝트)'],
  ['주인공 던지기 뒷모습', 'Tsuka (립), Ozander (정리) · Eevee Expo 「HGSS Ethan and Lyra back sprites」'],
  ['초상화', '포켓몬 마스터즈 EX 아이콘 (PoMaTools)'],
  ['메가플라이곤', 'Articuno (디자인·스프라이트)'],
  ['메가솜솜코', 'Pokémon Azabache (디자인·스프라이트)'],
  ['신기술 이펙트', 'pixelfx (Patch, MIT 라이선스) · 일부 이펙트는 Hugo Duprez의 Sprite Fusion 픽셀 VFX (MIT) 기반'],
  ['시공의 미궁', `방과 소품 · 이펙트: pixelfx (Patch, MIT 라이선스) · 포켓몬 애니메이션은 춘소프트와 PMDCollab SpriteCollab (CC BY-NC 4.0): ${mazeArtists.join(', ')}`],
  ['포켓몬 타워 디펜스', `필드와 소품 · 이펙트: pixelfx (Patch, MIT 라이선스) · 포켓몬 애니메이션은 춘소프트와 PMDCollab SpriteCollab (CC BY-NC 4.0): ${frontArtists.join(', ')}`],
  ['전설 보스전', `이펙트: pixelfx (Patch, MIT 라이선스) · 땅과 바위: 포켓몬스터에메랄드 · 포켓몬 애니메이션은 춘소프트와 PMDCollab SpriteCollab (CC BY-NC 4.0): ${legendArtists.join(', ')}`],
  ['볼 꾸미기의 실과 효과', '원작 데이터: pret/pokeplatinum (포켓몬스터Pt 디컴파일) · 타입실 · 특별실 효과: pixelfx (Patch, MIT 라이선스)'],
  ['대장간 · 발굴 · 게임 코너 · 스카우트 이펙트 · 효과음', '이펙트: pixelfx (Patch, MIT 라이선스) · 효과음: ElevenLabs 효과음 생성'],
];
function Credits() {
  return (
    <details>
      <summary style={{ cursor: 'pointer', fontWeight: 700 }}>출처 · 크레딧</summary>
      <div className="col" style={{ gap: 4, marginTop: 6 }}>
        {CREDITS.map(([what, who]) => <span key={what} style={{ fontSize: 12 }}><b>{what}</b> <span className="muted">{who}</span></span>)}
      </div>
    </details>
  );
}

/** 키 바꾸기: click an action, then press the new key (Esc cancels). A key already in use swaps over. */
function KeyBinds() {
  const keys = useApp(st => st.settings.keys);
  const [wait, setWait] = useState<KeyAction | null>(null);
  useEffect(() => {
    if (!wait) return;
    const down = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      const k = keyOf(e);
      if (k === 'Escape') { setWait(null); return; }
      if (FIXED_KEYS.includes(k) || e.key === 'Dead' || e.key === 'Process' || e.isComposing) { toast('그 키는 정해진 역할이 있어요. (방향키, Space, Enter, Esc, 숫자)'); return; }
      const cur = { ...DEFAULT_KEYS, ...keys };
      const other = (Object.keys(cur) as KeyAction[]).find(a => a !== wait && cur[a] === k);
      const next = { ...keys, [wait]: k, ...(other ? { [other]: cur[wait] } : {}) };
      setState({ settings: { ...getState().settings, keys: next } });
      setWait(null);
    };
    window.addEventListener('keydown', down, true);
    return () => window.removeEventListener('keydown', down, true);
  }, [wait, keys]);
  if (typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches) return null;
  return (
    <>
      <h3>키 바꾸기 (PC)</h3>
      <p className="muted" style={{ fontSize: 12 }}>바꿀 동작을 누른 뒤 새 키를 누르세요. 이미 쓰는 키면 서로 바뀝니다. 방향키·Space·Enter·Esc는 언제나 그대로 쓸 수 있어요.</p>
      <div className="keybinds">
        {KEY_ACTIONS.map(([a, label]) => (
          <button key={a} id={'key-' + a} className={'btn small' + (wait === a ? ' primary' : '')} onClick={() => setWait(wait === a ? null : a)}>
            <span>{label}</span><kbd className="kbd">{wait === a ? '…' : keyName(keys?.[a] ?? DEFAULT_KEYS[a])}</kbd>
          </button>
        ))}
      </div>
      <div className="row"><button className="btn small" onClick={() => setState({ settings: { ...getState().settings, keys: undefined } })}>기본 키로 되돌리기</button></div>
    </>
  );
}

export function Settings() {
  const back = useApp(s => (s.slot !== null && s.slots[s.slot] ? 'lobby' : 'title'));
  return (
    <div className="col" style={{ gap: 14, maxWidth: 560, width: '100%', alignSelf: 'center', paddingBlock: 20 }}>
      <div className="spread"><h1>설정</h1><button className="btn" onClick={() => go(back)}><Kbd k="Esc" />돌아가기</button></div>
      <div className="box settings-page"><SettingsPanel /></div>
    </div>
  );
}

function OfflinePanel() {
  const slot = useApp(st => (st.slot !== null ? st.slots[st.slot] : null));
  const [prog, setProg] = useState<[number, number] | null>(null);
  const [msg, setMsg] = useState('');
  if (!slot) return null;
  return (
    <>
      <h3>오프라인 플레이</h3>
      <span className="muted" style={{ fontSize: 12 }}>해금한 스타팅·포켓몬 박스 포켓몬, 도구, 배경, 보스 그림을 기기에 받아 두면 인터넷 없이도 등반할 수 있어요. 기록은 기기에 먼저 저장되고, 다시 연결되면 서버로 올라가요.</span>
      <div className="row">
        <button className="btn small" disabled={!!prog && prog[0] < prog[1]} onClick={async () => {
          setMsg('');
          try {
            const n = await downloadOffline(slot.meta, (d, t) => setProg([d, t]));
            setMsg(`완료! 새로 받은 파일 ${n}개`);
          } catch (e) { setMsg((e as Error).message); }
        }}>오프라인 데이터 받기</button>
        {prog && <span className="num" style={{ fontSize: 12 }}>{prog[0]} / {prog[1]}</span>}
        {msg && <span style={{ fontSize: 12 }}>{msg}</span>}
      </div>
    </>
  );
}

/** "에셋 미리 받기": fetch sprites, animations, sounds and music into the cache ahead of time. */
function AssetDownload() {
  const [cats, setCats] = useState<Category[]>(['sprites', 'anims', 'cries', 'town']);
  const [p, setP] = useState<Progress | null>(null);
  const [job, setJob] = useState<{ stop: () => void } | null>(null);
  const [usage, setUsage] = useState('');
  const refreshUsage = () => void navigator.storage?.estimate?.().then(e => setUsage(`${Math.round((e.usage ?? 0) / 1048576)}MB 사용 중`), () => undefined);
  useEffect(refreshUsage, []);
  const start = () => {
    const j = downloadAssets(cats, setP);
    setJob(j);
    void j.done.then(r => { setJob(null); refreshUsage(); toast(r.failed ? `받기 완료 (실패 ${r.failed}개는 다음에 다시 받아요)` : '에셋을 모두 받았어요!'); }, () => setJob(null));
  };
  const toggle = (c: Category) => setCats(cs => (cs.includes(c) ? cs.filter(x => x !== c) : [...cs, c]));
  return (
    <>
      <h3>에셋 미리 받기</h3>
      <p className="muted" style={{ fontSize: 12 }}>스프라이트, 기술 연출, 소리를 미리 받아 두면 로딩이 빨라지고 인터넷이 없어도 잘 보여요. 이미 받은 파일은 건너뛰어서, 중간에 멈춰도 이어서 받을 수 있어요. 와이파이에서 받는 걸 추천해요. {usage}</p>
      <div className="col" style={{ gap: 4 }}>
        {CATEGORIES.map(c => (
          <label key={c.id} className="row" style={{ fontSize: 13 }}>
            <input type="checkbox" disabled={!!job} checked={cats.includes(c.id)} onChange={() => toggle(c.id)} /> {c.label}{c.note && <span className="muted" style={{ fontSize: 11 }}> · {c.note}</span>}
          </label>
        ))}
      </div>
      {p && (
        <div className="col" style={{ gap: 2 }}>
          <div style={{ height: 8, borderRadius: 4, background: 'rgba(128,128,128,.25)', overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${p.total ? (p.done / p.total) * 100 : 0}%`, background: 'var(--gold, #e0b040)', transition: 'width .3s' }} />
          </div>
          <span className="muted" style={{ fontSize: 11 }}>{p.done.toLocaleString()} / {p.total.toLocaleString()} · 새로 받음 {Math.round(p.bytes / 1048576)}MB · 이미 있음 {p.skipped.toLocaleString()}{p.failed ? ` · 실패 ${p.failed}` : ''}</span>
        </div>
      )}
      {job ? <button className="btn" onClick={() => job.stop()}>멈추기</button> : <button className="btn primary" disabled={!cats.length} onClick={start}>받기 시작</button>}
    </>
  );
}
