import { useEffect } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { useFeedback } from './feedback';

/** Service Worker の登録と更新通知。入力中に勝手にリロードしないよう、更新はユーザー操作で行う */
export function UpdateBanner() {
  const { toast } = useFeedback();
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError() {
      /* SW非対応・登録失敗でもアプリ自体は動作する */
    },
  });

  useEffect(() => {
    if (offlineReady) {
      toast('オフラインで利用できる準備ができました', 'success');
      setOfflineReady(false);
    }
  }, [offlineReady, setOfflineReady, toast]);

  if (!needRefresh) return null;
  return (
    <div className="update-banner" role="status">
      <span>新しいバージョンがあります</span>
      <button type="button" className="btn btn--small btn--ghost" onClick={() => setNeedRefresh(false)}>後で</button>
      <button type="button" className="btn btn--small btn--primary" onClick={() => updateServiceWorker(true)}>更新</button>
    </div>
  );
}
