import { crash } from '../errlog';
import { Component, type ReactNode } from 'react';

/** Catches render errors so one broken screen never blanks the whole game. */
export class ErrorBoundary extends Component<{ children: ReactNode; onReset?: () => void }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error, info: { componentStack?: string | null }) {
    console.error(error, info.componentStack);
    crash('render', Object.assign(error, { message: `${error.message} @ ${(error.stack ?? '').split('\n')[1]?.trim() ?? ''}` }));
    try {
      localStorage.setItem('pt:lastError', `${new Date().toISOString()}\n${error.stack ?? error.message}\n${info.componentStack ?? ''}`.slice(0, 4000));
    } catch {
      /* ignore */
    }
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="box col" style={{ gap: 10, margin: 12 }}>
        <h2>화면을 그리다 문제가 생겼어요</h2>
        <p style={{ fontSize: 13 }}>진행 상황은 저장되어 있어요. 아래 버튼을 누르면 이어서 할 수 있어요.</p>
        <pre style={{ fontSize: 10, whiteSpace: 'pre-wrap', maxHeight: 160, overflow: 'auto', background: '#fffdf6', padding: 8, borderRadius: 6, userSelect: 'text' }}>{String(this.state.error.stack ?? this.state.error.message).slice(0, 800)}</pre>
        <button className="btn primary" onClick={() => { this.setState({ error: null }); this.props.onReset?.(); }}>계속하기</button>
      </div>
    );
  }
}
