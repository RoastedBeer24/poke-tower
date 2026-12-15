import { Kbd } from '../components/Kbd';
import { useState } from 'react';
import { api, setToken, ApiError } from '../../net/api';
import { go, setState } from '../store';
import { loadSlots, enterGame } from '../save';
import { sfx } from '../audio';

export function Auth() {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!/^[a-zA-Z0-9_가-힣]{3,16}$/.test(username)) return setError('아이디는 3~16자의 한글, 영문, 숫자, _만 쓸 수 있어요.');
    if (mode === 'signup' && username.toLowerCase() === 'offline') return setError('이 아이디는 쓸 수 없어요.');
    if (password.length < 6) return setError('비밀번호는 6자 이상이어야 해요.');
    if (mode === 'signup' && password !== password2) return setError('비밀번호가 서로 달라요.');
    setBusy(true);
    try {
      const res = mode === 'login' ? await api.login(username, password) : await api.signup(username, password);
      setToken(res.token);
      setState({ account: { username: res.username, offline: false } });
      void api.me().then(me => setState({ account: { username: res.username, offline: false, admin: me.admin } }), () => undefined);
      await loadSlots();
      sfx('confirm');
      enterGame();
    } catch (err) {
      sfx('error');
      if (err instanceof ApiError) setError(err.message);
      else setError('서버에 연결할 수 없어요. 인터넷 연결을 확인하거나 오프라인으로 플레이하세요.');
    } finally {
      setBusy(false);
    }
  }

  async function offline() {
    setState({ account: { username: 'offline', offline: true } });
    await loadSlots();
    enterGame();
  }

  return (
    <div className="col" style={{ alignItems: 'center', paddingBlock: 40 }}>
      <form className="box col" style={{ width: '100%', maxWidth: 380, gap: 12 }} onSubmit={submit}>
        <div className="tabs">
          <button type="button" className={'tab' + (mode === 'login' ? ' on' : '')} onClick={() => setMode('login')}>로그인</button>
          <button type="button" className={'tab' + (mode === 'signup' ? ' on' : '')} onClick={() => setMode('signup')}>회원가입</button>
        </div>
        <label className="field">아이디<input id="auth-user" type="text" autoComplete="username" value={username} onChange={e => setUsername(e.target.value)} /></label>
        <label className="field">비밀번호<input id="auth-pass" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={e => setPassword(e.target.value)} /></label>
        {mode === 'signup' && (
          <>
            <label className="field">비밀번호 확인<input id="auth-pass2" type="password" autoComplete="new-password" value={password2} onChange={e => setPassword2(e.target.value)} /></label>
            <p className="muted" style={{ fontSize: 12 }}>이메일 인증이 없어서 비밀번호를 잊으면 되찾을 수 없어요.</p>
          </>
        )}
        {error && <p style={{ color: 'var(--bad)', fontSize: 13 }}>{error}</p>}
        <button className="btn primary block" disabled={busy}>{busy ? '잠시만요…' : mode === 'login' ? '로그인' : '가입하고 시작'}</button>
        <button type="button" className="btn small" onClick={offline}>오프라인으로 플레이 (이 기기에만 저장)</button>
        <button type="button" className="btn small dark" onClick={() => go('title')}><Kbd k="Esc" />돌아가기</button>
      </form>
    </div>
  );
}
