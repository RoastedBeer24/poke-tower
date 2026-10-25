import { useState } from 'react';
import { getState, setState, useApp } from '../store';

// First-time tutorial tips. Each tip shows once; "건너뛰기" turns the whole tutorial off.
const KEY = 'pt:hints';
const seen = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]');
  } catch {
    return [];
  }
};
const markSeen = (id: string) => {
  try {
    localStorage.setItem(KEY, JSON.stringify([...new Set([...seen(), id])]));
  } catch {
    /* ignore */
  }
};
export const resetHints = () => {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
};

export const HINTS: Record<string, { title: string; body: string[] }> = {
  starter: { title: '스타팅 포켓몬 고르기', body: ['코스트 한도 안에서 포켓몬을 여러 마리 고를 수 있어요. 강한 포켓몬일수록 코스트가 높아요.', '카드를 누르면 성격, 특성, 기술, 노력치를 정할 수 있어요. 마지막 설정은 다음에도 기억돼요.'] },
  map: { title: '탑 지도', body: ['아래에서 위로 한 층씩 올라가요. 빛나는 칸이 지금 갈 수 있는 곳이에요.', '전투, 엘리트, 상점, 포켓몬센터, 이벤트, 미라클교환 칸이 있어요. 아이콘에 마우스를 올리거나 길게 누르면 종류가 보여요.', '20층 꼭대기에 보스가 있고, 바로 앞층에는 포켓몬센터가 있어요.'] },
  battle: { title: '전투', body: ['"싸운다"로 기술을 고르세요. 기술 버튼의 ×2, ×½ 표시는 상대에게 들어가는 배율이에요.', '기술을 길게 누르거나 마우스를 올리면 위력과 효과 설명이 나와요.', '야생 포켓몬은 가방의 볼로 잡을 수 있어요. 오른쪽 위 ▶ 버튼으로 전투 배속을 바꿀 수 있어요.'] },
  rewards: { title: '보상', body: ['트레이너를 이기면 도구 3개 중 하나를 고를 수 있어요. 도구를 길게 누르면 효과가 보여요.', '지니게 하는 도구는 "포켓몬" 화면에서 포켓몬에게 줄 수 있어요.'] },
  party: { title: '포켓몬 관리', body: ['노력치 탭에서 510까지 자유롭게 분배할 수 있어요. 개체값은 항상 최대예요.', '특성이나 기술 이름에 밑줄이 있으면 길게 누르거나 마우스를 올려 설명을 볼 수 있어요.'] },
  event: { title: '이벤트', body: ['선택에 따라 보상을 얻기도 하고 위험해지기도 해요. 지방마다 고유한 이벤트도 있어요.'] },
  heal: { title: '회복', body: ['전투가 끝나면 살아 있는 포켓몬의 HP가 조금 회복돼요. 스테이지를 넘어가면 전부 회복돼요.', '포켓몬센터에서는 무료로 완전히 회복할 수 있어요.'] },
};

/** Shows the tip once for a new player. */
const setTutorial = (on: boolean) => setState({ settings: { ...getState().settings, tutorial: on } });

export function Hint({ id }: { id: keyof typeof HINTS }) {
  const choice = useApp(s => s.settings.tutorial);
  const [hidden, setHidden] = useState(() => seen().includes(id));
  // First time: ask once whether to show the tutorial at all.
  if (choice === undefined) {
    // Only the first screens of a run ask, so the question never shows twice at once.
    if (id !== 'starter' && id !== 'map') return null;
    return (
      <div className="hint box" role="note">
        <b>💡 튜토리얼</b>
        <p>처음 해 보는 화면마다 짧은 설명을 띄워 드릴까요? 설정에서 언제든 다시 켜고 끌 수 있어요.</p>
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button className="btn small dark" onClick={() => setTutorial(false)}>전부 건너뛰기</button>
          <button className="btn small primary" onClick={() => setTutorial(true)}>설명 보기</button>
        </div>
      </div>
    );
  }
  if (!choice || hidden) return null;
  const h = HINTS[id];
  const close = () => {
    markSeen(id);
    setHidden(true);
  };
  return (
    <div className="hint box" role="note">
      <b>💡 {h.title}</b>
      {h.body.map((t, i) => <p key={i}>{t}</p>)}
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <button className="btn small dark" onClick={() => { setTutorial(false); close(); }}>튜토리얼 전부 끄기</button>
        <button className="btn small primary" onClick={close}>알겠어요</button>
      </div>
    </div>
  );
}
