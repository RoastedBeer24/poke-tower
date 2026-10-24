import { go } from '../store';

export function Multi() {
  return (
    <div className="col" style={{ gap: 12, maxWidth: 640, width: '100%', alignSelf: 'center' }}>
      <div className="spread"><h1>멀티플레이</h1><button className="btn" onClick={() => go('lobby')}>돌아가기</button></div>
      <div className="box"><p>멀티플레이를 준비하고 있어요.</p></div>
    </div>
  );
}
