// 포켓몬 카드 배틀 · PCB 상점: looks for the table, bought with GP or card dust (game/games/tcg/deco.ts), and the 이로치 look of cards one has.
import { useState } from 'react';
import { toast, useApp } from '../../store';
import { updateSlot } from '../../save';
import { arena } from '../../assets';
import { mini } from '../../miniFx';
import { holdInput } from '../../inputGuard';
import { gpOf } from '../../../game/games/gpCore';
import { cardName, isPoke, rarityOf } from '../../../game/games/tcg/cards';
import { have } from '../../../game/games/tcg/collect';
import { BASE_BACK, buyDeco, DECO_KINDS, DECO_KO, DECOS, makeShiny, ownsDeco, SHINY_DUST, shinyWhy, wearDeco, wearing, type Coin, type Deco, type DecoKind } from '../../../game/games/tcg/deco';
import { Modal } from '../bits';
import { useMeta } from './frame';
import { CardFace, stone } from './TcgParts';
import { Dice } from './TcgDice';
import { ORDER, useFilter } from './TcgCards';

/** the ground of the table as CSS; undefined = the plain one */
export function matCss(d: Deco | undefined, wide: boolean): string | undefined {
  const m = d?.mat; if (!m) return undefined; if (m.css) return m.css; const veil = wide ? 'linear-gradient(90deg, #3c1c18c8, #1c1a24b0 34%, #161c30b0 66%, #1a2448c8)' : 'linear-gradient(#0d1420a0, #0d142078 45%, #0d1420a8)'; return `${veil}, url("${arena(m.arena!).bg}") center / cover`;
}
const PLAIN: Record<DecoKind, string> = { back: '처음 뒷면', mat: '처음 판', gem: '처음 PP 돌', dice: '처음 주사위', name: '처음 이름표' };
/** what a thing looks like; undefined = the plain one of its kind */
export function DecoPic({ k, d, w, name }: { k: DecoKind; d?: Deco; w: number; name: string }) {
  if (k === 'back') return <CardFace id={null} w={w * 0.7} back={d?.back ?? BASE_BACK} />;
  if (k === 'mat') return <span className="ps-mat" style={{ width: w, height: w * 0.66, background: matCss(d, false) ?? 'radial-gradient(ellipse at 50% 45%, #1f7a5c, #124a39 60%, #1a1524)', imageRendering: d?.mat?.arena ? 'pixelated' : undefined }} />;
  if (k === 'gem') return <span className="ps-gem">{[0, 1, 2].map(i => <img key={i} src={stone(true, d?.gem)} alt="" style={{ width: w * 0.29, height: w * 0.29 }} />)}</span>;
  if (k === 'dice') return <span className="ps-dice" style={{ width: w }}><Dice sides={6} v={5} good still look={d?.dice ?? PLAIN_DICE} /><Dice sides={20} v={20} good still look={d?.dice ?? PLAIN_DICE} /></span>;
  return <span className="ps-name" style={{ width: w, background: d?.plate?.css ?? '#2a2438', borderColor: d?.plate?.edge ?? '#5a5270' }}>{name}</span>;
}
const PLAIN_DICE: Deco['dice'] = { six: [238, 232, 216], pip: '#2a2438', hit: [196, 138, 36], miss: [96, 82, 132] };
const Price = ({ d }: { d: Deco }) => <small className="num"><span>{d.gp.toLocaleString()} GP</span> · <span>가루 {d.dust.toLocaleString()}</span></small>;
export function ShopPage() {
  const meta = useMeta(), me = useApp(s => (s.slot !== null ? s.slots[s.slot]!.character.name : '')) || '나', [k, setK] = useState<DecoKind | 'shiny'>('back'), [open, setOpen] = useState<Deco | null>(null), gp = gpOf(meta), dust = meta.tcg?.dust ?? 0;
  const wear = (kind: DecoKind, id: string | null) => { updateSlot(s => wearDeco(s.meta, kind, id)); mini.sound('card', 0.6); }, buy = (d: Deco, by: Coin) => { let why = ''; updateSlot(s => { why = buyDeco(s.meta, d.id, by); }); if (why) { toast(why); return; } holdInput(250); mini.sound('shine', 0.8); toast(`「${d.name}」 구매! 바로 바꿔 끼웠어요.`); setOpen(null); };
  return <div className="col" style={{ gap: 10 }}>
    <div className="spread" style={{ flexWrap: 'wrap', gap: 8 }}><b>PCB 상점</b><span className="row" style={{ gap: 6 }}><span className="chip">{gp.toLocaleString()} GP</span><span className="chip">카드 가루 {dust.toLocaleString()}</span></span></div>
    <div className="tc-sub" data-numkeys>{[...DECO_KINDS, 'shiny' as const].map(x => <button key={x} className={'btn small' + (k === x ? ' primary' : '')} onClick={() => setK(x)}>{x === 'shiny' ? '이로치판' : DECO_KO[x][0]}</button>)}</div>
    {k === 'shiny' ? <ShinyShop /> : <><span className="muted" style={{ fontSize: 13 }}>{DECO_KO[k][1]} 게임 포인트와 카드 가루 중 하나로 살 수 있어요.</span>
      <div className={'ps-grid k-' + k}>{[undefined, ...DECOS.filter(d => d.k === k)].map(d => { const mine = !d || ownsDeco(meta, d.id), on = (wearing(meta, k)?.id ?? null) === (d?.id ?? null); return <button key={d?.id ?? 'plain'} className={'ps-cell' + (on ? ' on' : '') + (mine ? '' : ' shut')} onClick={() => (mine ? !on && wear(k, d?.id ?? null) : setOpen(d))}><DecoPic k={k} d={d} w={128} name={me} /><b>{d?.name ?? PLAIN[k]}</b>{on ? <small className="ps-on">사용 중</small> : mine ? <small>눌러서 사용</small> : <Price d={d} />}</button>; })}</div></>}
    {open && <Modal title={open.name} onClose={() => setOpen(null)}><div className="col" style={{ gap: 12, alignItems: 'center' }}><DecoPic k={open.k} d={open} w={260} name={me} /><span className="muted">{DECO_KO[open.k][1]}</span><div className="row" style={{ gap: 8, flexWrap: 'wrap', justifyContent: 'center' }} data-numkeys><button className="btn primary" disabled={gp < open.gp} onClick={() => buy(open, 'gp')}>{open.gp.toLocaleString()} GP로 사기</button><button className="btn" disabled={dust < open.dust} onClick={() => buy(open, 'dust')}>가루 {open.dust.toLocaleString()}로 사기</button></div><small className="muted">가진 것: {gp.toLocaleString()} GP · 가루 {dust.toLocaleString()}</small></div></Modal>}
  </div>;
}
function ShinyShop() {
  const meta = useMeta(), f = useFilter(true), [open, setOpen] = useState<string | null>(null), had = new Set(meta.tcg?.shiny ?? []), list = ORDER.filter(c => isPoke(c) && have(meta, c) > 0 && !had.has(c)).filter(f.ok), dust = meta.tcg?.dust ?? 0, why = open ? shinyWhy(meta, open) : '';
  return <><span className="muted" style={{ fontSize: 13 }}>가진 포켓몬 카드의 이로치판을 카드 가루로 만들어요. 그림만 바뀌고 세기는 같아요. 값: 보통 {SHINY_DUST[1]} · 고급 {SHINY_DUST[2]} · 희귀 {SHINY_DUST[3]} · 특급 {SHINY_DUST[4]}.</span>{f.ui}
    <div className="tc-grid">{list.map(c => <button key={c} className="tc-cell" onClick={() => setOpen(c)}><CardFace id={c} w={100} shiny /><span className="n num">가루 {SHINY_DUST[rarityOf(c)]}</span></button>)}</div>{!list.length && <span className="muted">조건에 맞는 카드가 없어요.</span>}
    {open && <Modal title={`${cardName(open)} 이로치판`} onClose={() => setOpen(null)}><div className="col" style={{ gap: 12, alignItems: 'center' }}><div className="row" style={{ gap: 14, alignItems: 'center' }}><CardFace id={open} w={130} /><b>→</b><CardFace id={open} w={200} shiny /></div><button className="btn primary" data-numkeys disabled={!!why} onClick={() => { let no = ''; updateSlot(s => { no = makeShiny(s.meta, open); }); if (no) { toast(no); return; } mini.sound('jackpot', 0.8); toast(`${cardName(open)}의 이로치판을 만들었다!`); setOpen(null); }}>가루 {SHINY_DUST[rarityOf(open)]}로 만들기</button><small className="muted">{why || `가진 가루 ${dust.toLocaleString()}`}</small></div></Modal>}</>;
}
