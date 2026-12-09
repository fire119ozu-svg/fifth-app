import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  danger?: boolean;
}

interface FeedbackApi {
  confirm(opts: ConfirmOptions): Promise<boolean>;
  toast(message: string, kind?: 'info' | 'error' | 'success'): void;
}

const Ctx = createContext<FeedbackApi | null>(null);

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [dialog, setDialog] = useState<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null);
  const [toasts, setToasts] = useState<Array<{ id: number; message: string; kind: string }>>([]);
  const seq = useRef(0);

  const confirm = useCallback(
    (opts: ConfirmOptions) => new Promise<boolean>((resolve) => setDialog({ ...opts, resolve })),
    [],
  );
  const toast = useCallback((message: string, kind: 'info' | 'error' | 'success' = 'info') => {
    const id = ++seq.current;
    // 画面を覆わないよう常に最新の1件のみ表示
    setToasts([{ id, message, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 4000 : 2200);
  }, []);

  const close = (v: boolean) => {
    dialog?.resolve(v);
    setDialog(null);
  };

  return (
    <Ctx.Provider value={{ confirm, toast }}>
      {children}
      {dialog && (
        <div className="backdrop backdrop--center" onClick={() => close(false)}>
          <div className="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dlg-title" onClick={(e) => e.stopPropagation()}>
            <h2 id="dlg-title" className="dialog__title">{dialog.title}</h2>
            {dialog.message && <p className="dialog__message">{dialog.message}</p>}
            <div className="dialog__actions">
              <button type="button" className="btn btn--ghost" onClick={() => close(false)} autoFocus>
                キャンセル
              </button>
              <button type="button" className={`btn ${dialog.danger ? 'btn--danger' : 'btn--primary'}`} onClick={() => close(true)}>
                {dialog.confirmLabel ?? 'OK'}
              </button>
            </div>
          </div>
        </div>
      )}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast--${t.kind}`}>{t.message}</div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export function useFeedback(): FeedbackApi {
  const v = useContext(Ctx);
  if (!v) throw new Error('FeedbackProvider missing');
  return v;
}
