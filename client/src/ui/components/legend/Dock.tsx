// What one reads during a fight in real time (전설 보스전 and 레이드; owner's pick, 2026-12-31): the boss, its attack and whom it is after along the top; everything of one's own (team, HP, 기세, moves, cheers or potions) in ONE dock at
// the bottom, so that the eyes have one place to go to. On a phone the same things lie in the strip over the controls (upright) or along the edges (sideways).
import type { PointerEvent as PE, ReactNode } from 'react';
import { Kbd } from '../Kbd';
import { TYPE_COLOR } from '../../battleAnim';
import { MOVE_KEYS } from './controls';
import type { LMove } from '../../../game/legend/moves';
import { koMove } from '../../../game/dex';
import './dock.css';

/** How a move reaches, in as few words as fit. */
const REACH: Record<LMove['way'], string> = { touch: '접촉', shot: '원거리', beam: '광선', burst: '둘레', self: '자신' };
/** A bar with its number written in it. `v` = 0-1. */
export function Meter({ v, k, children, className = '' }: { v: number; /** its colours: hp, low, boss, shell, surge, cheer */ k: string; children?: ReactNode; className?: string }) {
  return <div className={`dk-bar ${k} ${className}`}><i style={{ width: `${Math.max(0, Math.min(1, v)) * 100}%` }} /><b>{children}</b></div>;
}
export function BossTop({ name, chips, time, hurry, hp, shell, cast, aim, buffs, open, children }: { name: ReactNode; chips?: ReactNode; time?: string; hurry?: boolean; hp: number; shell?: number; /** the attack under way */ cast?: { t: string; big?: boolean; n: number } | null; /** whom it is after */ aim?: ReactNode; buffs?: ReactNode; open?: boolean; children?: ReactNode }) {
  return <div className={'dk-top' + (open ? ' open' : '')}>
    <div className="dk-name"><b>{name}</b>{chips}{time !== undefined && <em className={hurry ? 'hurry' : ''}>{time}</em>}</div>
    {!!shell && <Meter v={shell} k="shell">방벽 {Math.ceil(shell * 100)}%</Meter>}
    <Meter v={hp} k="boss"><u style={{ left: '33.3%' }} /><u style={{ left: '66.6%' }} />{Math.ceil(hp * 100)}%</Meter>
    {children}
    {cast && <div key={cast.n} className={'dk-cast' + (cast.big ? ' big' : '')}>{cast.t}{aim && <span>▸ 노리는 상대: {aim}</span>}</div>}
    {buffs}
  </div>;
}
export interface DockMove { v: LMove; cd: number; e: number; now: boolean }
export function Dock({ team, hp, gauge, moves, onMove, side, lost }: { team: ReactNode; hp: number; gauge: ReactNode; moves: DockMove[]; onMove: (i: number) => (e: PE) => void; side: ReactNode; /** one can do nothing now */ lost?: boolean }) {
  return <div className={'dk-dock' + (lost ? ' lost' : '')}>
    <div className="dk-team"><div className="dk-mons">{team}</div><span className="dk-keys"><Kbd k="Q" /><Kbd k="E" />교체 <u /><Kbd k="Space" />구르기</span></div>
    <div className="dk-mid"><div className="dk-two"><Meter v={hp / 100} k={hp <= 30 ? 'hp low' : 'hp'}>나 {Math.ceil(Math.max(0, hp))} / 100</Meter>{gauge}</div>
      <div className="dk-moves">{moves.map(({ v, cd, e, now }, i) => <button key={i} className={'dk-move' + (cd > 0 || v.none ? ' wait' : '') + (now ? ' now' : '')} style={{ ['--c' as string]: TYPE_COLOR[v.type] ?? '#888' }} onPointerDown={onMove(i)}>
        <span><Kbd k={MOVE_KEYS[i]!} /><b className={koMove(v.id).length > 6 ? 'long' : ''} title={koMove(v.id)}>{koMove(v.id)}</b></span><small>{v.none ? '쓸 수 없음' : <>{REACH[v.way]}{!!v.bp && e !== 1 && <em className={e > 1 ? 'good' : 'bad'}>{e > 1 ? '효과 굉장' : e === 0 ? '효과 없음' : '효과 별로'}</em>}</>}</small>
        {cd > 0 && !v.none && <><i style={{ height: `${Math.min(1, cd / v.cd) * 100}%` }} /><strong>{cd < 10 ? cd.toFixed(1) : Math.ceil(cd)}</strong></>}</button>)}</div></div>
    <div className="dk-side">{side}</div>
  </div>;
}
/** The same on a phone: `style` = where the strip lies when it is held upright. */
export function Strip({ team, hp, gauge, side, style }: { team: ReactNode; hp: number; gauge: ReactNode; side: ReactNode; style?: { bottom: number; height: number } }) {
  return <div className="dk-strip" style={style}><div className="dk-mine"><Meter v={hp / 100} k={hp <= 30 ? 'hp low' : 'hp'}>나 {Math.ceil(Math.max(0, hp))}</Meter>{gauge}<div className="dk-mons">{team}</div></div><div className="dk-side">{side}</div></div>;
}
