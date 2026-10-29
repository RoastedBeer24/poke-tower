// 아스달 라디오 (B6): pick a channel; 행진곡 / 자장가 stay on and change how many wild Pokemon come out (game/radio.ts).
import { useApp } from '../store';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { Modal } from './bits';
import { CHANNELS, outbreak, station, type Channel } from '../../game/radio';
import type { RegionIndex } from '../asdal';
import { koSpecies } from '../../game/dex';
import { iga } from '../../game/battle/josa';

const isNight = () => { const h = new Date().getHours(); return h >= 19 || h < 6; };

export function Radio({ index, onClose }: { index: RegionIndex; onClose: () => void }) {
  const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null))!;
  const on = station(meta);
  const tune = (c: Channel | null) => { updateSlot(s => { (s.meta.asdal ??= {}).radio = c ?? undefined; }); sfx('select'); };
  const flags = new Set(meta.asdal?.flags ?? []);
  const text = (() => {
    if (on === 'prof') {
      const o = outbreak(index);
      return o ? `시더 박사입니다. 오늘의 소식부터 전하지요.\n\n${index[o.map]?.name ?? '어딘가'}에서 ${iga(koSpecies(o.species))} 무리 지어 나타났다는 제보가 들어왔습니다. 평소보다 훨씬 많이 보일 겁니다.\n\n포켓몬은 사는 곳의 날씨와 시간을 탑니다. 같은 길이라도 밤과 낮, 비 오는 날이 다르지요.` : '시더 박사입니다. 오늘은 별다른 제보가 없군요. 연구하기 좋은 날입니다.';
    }
    if (on === 'strange') {
      if (!isNight()) return '…지지직… 아무것도 잡히지 않는다.';
      const left = Object.entries(index).flatMap(([k, m]) => m.npcs.filter(n => n.glyph && !flags.has(`glyph:${n.glyph}`)).map(n => ({ place: m.name ?? k, who: n.name })));
      if (!left.length) return '…지지직… ⟪세 왕⟫ … ⟪거인⟫ … 지지직…\n\n옛 글자를 모두 읽을 수 있게 된 지금, 잡음 속의 말이 또렷하게 들린다. 바위와 얼음과 쇠의 왕이 모이면 거인이 깨어난다고.';
      const pick = left[new Date().getDate() % left.length]!;
      return `…지지직… 옛 글자의 조각… 지직… ${pick.place}… ${pick.who}…\n\n잡음 속에서 누군가 같은 말을 되풀이하고 있다.`;
    }
    if (on === 'march') return '♪ 힘찬 행진곡이 흘러나온다. 풀숲이 술렁이는 것 같다.';
    if (on === 'lullaby') return '♪ 잔잔한 자장가가 흘러나온다. 야생 포켓몬들이 조용해진 것 같다.';
    return '라디오가 꺼져 있다.';
  })();
  return (
    <Modal title="아스달 라디오" onClose={onClose}>
      <div className="col" style={{ gap: 8 }}>
        {CHANNELS.map(c => (
          <button key={c.id} className={`btn${on === c.id ? ' primary' : ''}`} onClick={() => tune(c.id)} style={{ textAlign: 'left' }}>
            <b>{c.name}</b> <span className="muted" style={{ fontSize: 12 }}>{c.note}</span>
          </button>
        ))}
        <button className="btn" onClick={() => tune(null)}>끄기</button>
        <div className="card" style={{ whiteSpace: 'pre-line', cursor: 'default' }}>{text}</div>
      </div>
    </Modal>
  );
}
