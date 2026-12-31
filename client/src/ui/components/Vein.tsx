// 광맥 채굴: the mine's ore veins (rules game/mine.ts). A needle sweeps the gauge; strike (tap the rock, Space / Enter / U)
// while it is in the lit band. Close strikes wear the vein down and knock ore loose, a miss cracks it; three cracks and it
// crumbles. The rock is pokeemerald's Rock Smash rock (public/athlon), the backdrop PokeRogue's cave arena, the effects and
// sounds the dig's (ui/miniFx.ts). Every strike's ore goes to the smithy at once; no way out until the vein is done.
import { useEffect, useRef, useState } from 'react';
import { updateSlot } from '../save';
import { getState, toast } from '../store';
import { sfx } from '../audio';
import { Modal } from './bits';
import { Kbd } from './Kbd';
import { keyFor } from '../keymap';
import { arena } from '../assets';
import { mini, buzz, useFxOverlay } from '../miniFx';
import { Pic, ORE_PIC } from './orePic';
import { ORES, type Ore } from '../../game/forge';
import { newVein, needleAt, strikeVein, bankOres, noteVein, veinSkills, cracksOf, PERFECT, OK, type Vein as VeinState, type Quality } from '../../game/mine';
import { levelUpText, ranksOf } from '../../game/skills';
import { veinGeodes, isRiftVein, addGeodes } from '../../game/appraise';
import { holdInput } from '../inputGuard';
import { BEAT } from '../beat';

const ROCK = import.meta.env.BASE_URL + 'athlon/rock.png';
const SAY: Record<Quality, string> = { perfect: '완벽해!', good: '좋아!', ok: '아슬아슬…', miss: '헛쳤다! 광맥에 금이 갔다' };
const COLOR: Record<Quality, string> = { perfect: '#ffe066', good: '#9be37a', ok: '#d9c8a0', miss: '#ff7a6b' };
interface Chip { id: number; ore: Ore; dx: number; t: number }

export function Vein({ kinds, rare, onEnd, onClose }: { kinds: Ore[]; rare?: boolean; onEnd?: () => void; onClose: () => void }) {
  const [v, setV] = useState<VeinState>(() => newVein(kinds, !!rare, Math.random, veinSkills(getState().slots[getState().slot!]!.meta)));
  const [say, setSay] = useState<{ q: Quality; at: number } | null>(null);
  const [chips, setChips] = useState<Chip[]>([]);
  const [hitAt, setHitAt] = useState(0);
  const needle = useRef<HTMLDivElement>(null);
  const pos = useRef(0);
  const start = useRef(performance.now());
  const over = useFxOverlay(mini);
  const chipId = useRef(0);

  // The needle runs on its own clock (written straight to the DOM, no re-render per frame).
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      if (!v.end) {
        pos.current = needleAt(v.speed, (performance.now() - start.current) / 1000);
        if (needle.current) needle.current.style.left = `${pos.current * 100}%`;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [v]);

  const strike = () => {
    if (v.end) return;
    const meta = getState().slots[getState().slot!]!.meta;
    const nv: VeinState = { ...v, zone: { ...v.zone }, got: { ...v.got } };
    const before = v.speed, u = ((performance.now() - start.current) / 1000 * before) % 2;
    const { q, ores } = strikeVein(nv, pos.current, veinSkills(meta));
    // Keep the needle where it is, going the same way, at the new speed.
    start.current = performance.now() - (u / nv.speed) * 1000;
    if (ores.length) updateSlot(s => bankOres(s.meta, ores));
    const box = over.box.current, w = box?.clientWidth ?? 240, h = box?.clientHeight ?? 160;
    if (q === 'miss') { over.play('dig_rock', w / 2, h / 2, 0.9); mini.sound('rock'); buzz([30, 20, 30]); }
    else if (q === 'perfect') { over.play('dig_hammer', w / 2, h * 0.55, 0.8); mini.sound('hammer'); buzz(25); }
    else { over.play('dig_pick', w / 2, h * 0.55, 0.9); mini.sound('pick'); buzz(12); }
    if (ores.length) {
      setTimeout(() => mini.sound('find'), 110);
      const now = performance.now();
      setChips(c => [...c.filter(x => now - x.t < 900), ...ores.map((ore, i) => ({ id: chipId.current++, ore, dx: (i - (ores.length - 1) / 2) * 34 + (Math.random() - 0.5) * 20, t: now }))]);
    }
    // 원석 (game/appraise.ts): now and then one comes out with the last of the vein (more deep in the mine and in a rift)
    const geo = nv.end ? veinGeodes(nv.end === 'out' ? 'out' : 'cracked', !!rare, isRiftVein(kinds), ranksOf(meta, 'miner').gem ?? 0) : 0;
    if (geo) nv.got.geode = (nv.got.geode ?? 0) + geo;
    setSay({ q, at: performance.now() });
    setHitAt(performance.now());
    setV(nv);
    if (nv.end) {
      let lv = 0;
      updateSlot(s => { addGeodes(s.meta, geo); lv = noteVein(s.meta, nv); });
      if (geo) setTimeout(() => { mini.sound('find'); toast(`광맥 속에서 원석이 ${geo}개 나왔다! 대장간의 「원석 감정」에서 깨 볼 수 있다.`); }, BEAT.result);
      if (lv) setTimeout(() => { sfx('level'); toast(levelUpText('miner', lv)); }, BEAT.result);
      onEnd?.();
      holdInput(BEAT.result); // the haul shows before 닫기 or another press
      setTimeout(() => {
        if (nv.end === 'out') { over.play('win', w / 2, h / 2, 1.2); sfx('level'); }
        else { over.play('dig_collapse', w / 2, h / 2, 1.3); mini.sound('collapse'); sfx('weak'); }
      }, 350);
    }
  };
  /** 「그만두기」: the ore struck so far is already in the smithy's store; the vein is done with. */
  const quit = () => {
    if (v.end) return;
    const nv: VeinState = { ...v, end: 'left' }; let lv = 0;
    updateSlot(s => { lv = noteVein(s.meta, nv); });
    if (lv) setTimeout(() => { sfx('level'); toast(levelUpText('miner', lv)); }, 300);
    onEnd?.(); holdInput(400); setV(nv);
  };
  const strikeRef = useRef(strike);
  strikeRef.current = strike;
  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if ((k === ' ' || k === 'enter' || k === keyFor('A').toLowerCase()) && !e.repeat) { e.preventDefault(); strikeRef.current(); }
    };
    window.addEventListener('keydown', kd);
    return () => window.removeEventListener('keydown', kd);
  }, []);

  const { c, w } = v.zone;
  const band = (k: number) => ({ left: `${Math.max(0, c - w * k) * 100}%`, width: `${(Math.min(1, c + w * k) - Math.max(0, c - w * k)) * 100}%` });
  const frame = v.end === 'out' ? 3 : v.end === 'cracked' ? 2 : v.hp / v.max > 0.5 ? 0 : 1;
  const shaking = performance.now() - hitAt < 160;
  const got = (Object.entries(v.got) as [Ore, number][]).filter(([, n]) => n > 0);
  return (
    <Modal title={rare ? '광맥 채굴 — 깊은 광맥' : '광맥 채굴'} onClose={v.end ? onClose : undefined} help="vein"
      quit={{ text: '채굴을 그만둘까요?\n지금까지 캔 광석은 가져가고, 이 광맥은 다시 자랄 때까지 캘 수 없어요.', on: quit }}>
      <div className="col" style={{ gap: 10 }}>
        <div ref={over.box} className="vein-stage" onPointerDown={e => { e.preventDefault(); strike(); }}
          style={{ backgroundImage: `url(${arena('cave').bg})` }} data-testid="vein-stage">
          {/* the foe's platform of PokeRogue's cave arena (its picture: a 128x32 plate at 152,58 in 320x132) */}
          <div className="vein-base" style={{ backgroundImage: `url(${arena('cave').enemy})` }} />
          <div className={`vein-rock${shaking ? ' shake' : ''}${rare ? ' rare' : ''}`} style={{ backgroundImage: `url(${ROCK})`, backgroundPosition: `${(frame * 100) / 3}% 0` }} />
          {chips.map(ch => (
            <span key={ch.id} className="vein-chip" style={{ '--dx': `${ch.dx}px` } as React.CSSProperties}><Pic k={ORE_PIC[ch.ore]} scale={1} /></span>
          ))}
          {say && !v.end && <div key={say.at} className="vein-say" style={{ color: COLOR[say.q] }}>{SAY[say.q]}{say.q !== 'miss' && v.combo >= 2 ? ` ${v.combo}연속!` : ''}</div>}
          {over.layer}
        </div>
        {!v.end && (
          <>
            <div className="vein-gauge" aria-label="타이밍 게이지">
              <div className="vein-band ok" style={band(OK)} />
              <div className="vein-band good" style={band(1)} />
              <div className="vein-band perfect" style={band(PERFECT)} />
              <div ref={needle} className="vein-needle" />
            </div>
            <div className="row" style={{ gap: 12, fontSize: 13, flexWrap: 'wrap' }}>
              <span className="grow">광맥 <span className="vein-hp"><span style={{ width: `${(v.hp / v.max) * 100}%` }} /></span></span>
              <span>금 {'●'.repeat(v.cracks)}{'○'.repeat(cracksOf(v) - v.cracks)}</span>
              <span>콤보 <b>{v.combo}</b></span>
            </div>
            <button className="btn primary" onClick={strike}><Kbd k="Space" />내리치기</button>
            <div className="muted" style={{ fontSize: 12 }}>
              바늘이 빛나는 칸에 들어왔을 때 내리친다. 가운데일수록 광석이 잘 떨어지고, 빗나가면 광맥에 금이 간다. 금이 {cracksOf(v)}번 가면 무너진다.
            </div>
          </>
        )}
        {got.length > 0 && (
          <div className="row" style={{ gap: 10, flexWrap: 'wrap', fontSize: 13 }}>
            {got.map(([o, n]) => <span key={o} className="row" style={{ gap: 4 }}><Pic k={ORE_PIC[o]} scale={1} />{ORES[o].name} <b>{n}</b></span>)}
          </div>
        )}
        {v.end && (
          <div className="col" style={{ gap: 6 }}>
            <b>{v.end === 'out' ? '광맥을 끝까지 캐냈다!' : v.end === 'left' ? '채굴을 그만뒀다.' : '광맥이 무너져 버렸다…'}</b>
            <div className="muted" style={{ fontSize: 13 }}>
              {got.length ? '캔 광석은 모두 대장간 재료로 보냈다.' : '광석을 하나도 캐내지 못했다.'}{v.best >= 3 ? ` 최고 ${v.best}연속!` : ''}
            </div>
            <button className="btn" onClick={onClose}><Kbd k="Esc" />돌아가기</button>
          </div>
        )}
      </div>
    </Modal>
  );
}
