// End-of-run summary: MVP, per-Pokemon knockouts and damage, the hardest hit, augments, and a shareable image.
import type { Mon, Run } from '../game/types';
import { koSpecies, koMove, Dex } from '../game/dex';
import { augment } from '../game/augments/defs';
import { REGIONS } from '../game/regions';
import { monStatic } from './assets';

export interface SummaryRow { mon: Mon; kos: number; dmg: number }
export interface RunSummary { rows: SummaryRow[]; mvp?: SummaryRow & { uid: string }; bigHit?: string; augments: string[] }

export function runSummary(run: Run): RunSummary {
  const mons = [...run.party, ...run.box];
  const rows = mons
    .map(mon => ({ mon, kos: run.stats.kos?.[mon.uid] ?? 0, dmg: Math.round(run.stats.dmgHp?.[mon.uid] ?? 0) }))
    .filter(r => run.party.includes(r.mon) || r.kos || r.dmg)
    .sort((a, b) => b.kos * 1000 + b.dmg - (a.kos * 1000 + a.dmg));
  const top = rows[0] && (rows[0].kos || rows[0].dmg) ? { ...rows[0], uid: rows[0].mon.uid } : undefined;
  const h = run.stats.bigHit;
  const bigHit = h ? `${koSpecies(h.species)}의 ${koMove(Dex.moves.get(h.move).id)} → ${koSpecies(h.foe)} ${h.pct}% (스테이지 ${h.stage})` : undefined;
  const augments = Object.values(run.aug?.owned ?? {}).flat().map(k => augment(k)?.name).filter(Boolean) as string[];
  return { rows, mvp: top, bigHit, augments };
}

const loadImg = (src: string) => new Promise<HTMLImageElement | null>(res => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });

/** Draws the summary as a card image and downloads it. */
export async function saveSummaryImage(run: Run, sum: RunSummary, trainer: string, won: boolean, minutes: number) {
  const W = 720, rowH = 64, H = 230 + Math.min(6, sum.rows.length) * rowH + (sum.augments.length ? 60 : 0);
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, won ? '#3a2a10' : '#1b2233'); grad.addColorStop(1, '#121826');
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  g.fillStyle = won ? '#ffd770' : '#cfd6e6';
  g.font = 'bold 34px Galmuri11, sans-serif';
  g.fillText(won ? '탑 정복!' : '등반 종료', 28, 52);
  g.fillStyle = '#e8ecf5'; g.font = '18px Galmuri11, sans-serif';
  g.fillText(`${trainer} · ${REGIONS[run.region].name} · 스테이지 ${run.stage}${run.options.ascension ? ` · 승천 ${run.options.ascension}` : ''}`, 28, 86);
  g.fillText(`배틀 ${run.stats.battles}회 · 트레이너 ${run.stats.trainers}명 · 포획 ${run.stats.caught}마리 · 약 ${minutes}분`, 28, 114);
  if (sum.bigHit) g.fillText(`최고의 한 방: ${sum.bigHit}`, 28, 142);
  let y = 172;
  for (const r of sum.rows.slice(0, 6)) {
    const im = await loadImg(monStatic(r.mon.species));
    if (im) g.drawImage(im, 24, y - 8, 64, 64);
    g.fillStyle = r === sum.rows[0] ? '#ffd770' : '#e8ecf5';
    g.font = 'bold 18px Galmuri11, sans-serif';
    g.fillText(`${r === sum.rows[0] && sum.mvp ? '👑 ' : ''}${r.mon.nickname ?? koSpecies(r.mon.species)} Lv.${r.mon.level}`, 100, y + 22);
    g.font = '16px Galmuri11, sans-serif'; g.fillStyle = '#b8c2d8';
    g.fillText(`쓰러뜨림 ${r.kos} · 준 피해 ${r.dmg.toLocaleString()}`, 100, y + 46);
    y += rowH;
  }
  if (sum.augments.length) { g.fillStyle = '#b8c2d8'; g.font = '14px Galmuri11, sans-serif'; g.fillText(`증강: ${sum.augments.join(', ')}`.slice(0, 90), 28, y + 24); }
  g.fillStyle = '#6f7a93'; g.font = '12px Galmuri11, sans-serif'; g.fillText('포켓몬 타워', W - 100, H - 14);
  const a = document.createElement('a');
  try { a.href = c.toDataURL('image/png'); } catch { return; } // a sprite without CORS would taint the canvas
  a.download = `poke-tower-${new Date().toISOString().slice(0, 10)}.png`;
  a.click();
}
