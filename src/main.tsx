import { StrictMode, Component, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { FeedbackProvider } from './components/feedback';
import './index.css';
import { masterFileProvider } from './services/lookup/config';

/** 予期しないエラーでも白画面にせず、復旧手段を案内する */
class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div className="screen fatal">
          <h1>エラーが発生しました</h1>
          <p>端末内のデータは保持されています。再読み込みしてください。</p>
          <pre className="small">{this.state.error.message}</pre>
          <button type="button" className="btn btn--primary btn--lg" onClick={() => location.reload()}>再読み込み</button>
        </div>
      );
    }
    return this.props.children;
  }
}

// 端末のストレージ容量逼迫時に自動削除されないよう永続化を要求（非対応なら無視）
void navigator.storage?.persist?.().catch(() => {});

// 起動時にバーコードマスタを先読みしてキャッシュ（オフライン時は何もしない）
void masterFileProvider.refreshIfStale().catch(() => {});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <FeedbackProvider>
        <App />
      </FeedbackProvider>
    </ErrorBoundary>
  </StrictMode>,
);
