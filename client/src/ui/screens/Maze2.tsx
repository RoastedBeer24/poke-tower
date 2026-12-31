// 시공의 미궁 2.0 (docs/maze2-plan.md): a game of its own beside the first maze, nothing of it is taken from there. Step 1 = 시험장: choose three of twelve, one land, the wild ones that live there; no TP, nothing kept.
import { useState } from 'react';
import { go } from '../store';
import { music } from '../audio';
import { HowTo, markHowTo, seenHowTo } from '../components/bits';
import { BgmButton } from '../components/BgmPicker';
import { koAbility, koItem, koMove, koSpecies, species } from '../../game/dex';
import { PICKS } from '../../game/games/maze2/testset';
import { mv } from '../../game/games/maze2/moves';
import { gfxLevel } from '../gfx';
import { hasBody, mon3dOn, setMon3d } from '../scene/mon3d';
import { Maze2Play } from '../components/maze2/Play';
import { TYPE_CSS } from '../components/maze2/look';
import { TypeTag } from '../components/maze2/tags';
import { useApp } from '../store';
import '../components/maze2/maze2.css';

let ok: boolean | null = null;
/** can this device show it? (WebGL2, real graphics) */
function canShow(): string { if (ok === null) try { const c = document.createElement('canvas'), gl = c.getContext('webgl2'); ok = !!gl; gl?.getExtension('WEBGL_lose_context')?.loseContext(); } catch { ok = false; } if (!ok) return '이 기기에서는 입체 화면(WebGL2)을 쓸 수 없어요. 처음 만든 「시공의 미궁」은 그대로 할 수 있어요.'; return ''; }
export function Maze2Screen() {
  const [team, setTeam] = useState<number[]>([0, 3, 1]), [run, setRun] = useState<{ n: number; seed: number } | null>(null), [how, setHow] = useState(() => !seenHowTo('maze2')), low = useApp(s => s.settings.lowFx), no = canShow(), flat = gfxLevel() < 0 || !!low, [body, setBody] = useState(mon3dOn()), touch = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
  const pick = (i: number) => setTeam(t => (t.includes(i) ? t.filter(q => q !== i) : t.length < 3 ? [...t, i] : [...t.slice(1), i]));
  if (run) return <Maze2Play key={run.n} team={team} seed={run.seed} onOut={() => { music(''); setRun(null); }} />;
  return <div className="col" style={{ gap: 14, paddingBottom: 24 }}>
    <div className="row topbar" style={{ gap: 10, alignItems: 'center', flexWrap: 'wrap' }}><button className="btn" data-back onClick={() => go('lobby')}>돌아가기</button><h2 className="grow" style={{ margin: 0 }}>🌄 시공의 미궁 2.0 <small className="muted">베타 시험장</small></h2><BgmButton /><button className="btn" onClick={() => setHow(true)}>❓ 설명</button></div>
    <div className="box col" style={{ gap: 8 }}><b>세 마리를 골라 들어가요</b><span className="muted" style={{ fontSize: 14 }}>한 마리를 직접 움직이고, 나머지 둘은 곁에서 스스로 싸워요. 언제든 바꿀 수 있어요. 첫 번째로 고른 포켓몬이 앞에 서요.</span></div>
    <div className="m2-picks">{PICKS.map((p, i) => { const n = team.indexOf(i), s = species(p.sp); return <button key={p.sp} className={`m2-pick ${n >= 0 ? 'on' : ''}`} onClick={() => pick(i)} disabled={!hasBody(p.sp)}>{n >= 0 && <em>{n + 1}</em>}<span className="hd"><img src={`${import.meta.env.BASE_URL}town/follow/${p.sp}.png`} alt="" /><span><b>{koSpecies(p.sp)}</b><span className="ty">{s.types.map(t => <TypeTag key={t} t={t} />)}</span></span></span><span className="ab">{koAbility(p.ab)} · {koItem(p.item)}</span><span className="mvs">{p.mv.map(m => <i key={m} style={{ borderColor: TYPE_CSS[mv(m).type] }}>{koMove(m)}</i>)}</span><span className="say">{p.say}</span></button>; })}</div>
    {no ? <div className="box">{no}</div> : touch ? <div className="box">아직 휴대폰 조작이 준비되지 않았어요. 지금은 PC에서 키보드와 마우스로만 할 수 있어요.</div> : flat ? <div className="box">이 게임은 입체 화면이 꼭 필요해요. 설정의 「그래픽」이 평면이거나 가벼운 모드가 켜져 있으면 열 수 없어요.</div> : !body ? <div className="box row" style={{ gap: 10, alignItems: 'center' }}><span className="grow">「포켓몬을 입체로 표시」가 꺼져 있어요. 이 게임에는 필요해요.</span><button className="btn" onClick={() => { setMon3d(true); setBody(true); }}>켜기</button></div>
      : <button className="btn primary big" disabled={team.length !== 3} onClick={() => setRun({ n: Date.now(), seed: (Math.random() * 4e9) >>> 0 })}>{team.length === 3 ? `${team.map(i => koSpecies(PICKS[i]!.sp)).join(' · ')}, 시험장으로` : `${3 - team.length}마리를 더 골라요`}</button>}
    {how && <HowTo id="maze2" title="시공의 미궁 2.0" onClose={() => { setHow(false); markHowTo('maze2'); }} />}
  </div>;
}
