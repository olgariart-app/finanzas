// Avisos breves en la parte inferior, con acción opcional («Deshacer»).
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

type ToastAction = { label: string; run: () => void };
type Toast = { id: number; message: string; action?: ToastAction; leaving?: boolean };

/** Duración del desvanecimiento al desaparecer (igual que en components.css). */
const FADE_MS = 400;
type Show = (message: string, action?: ToastAction) => void;

const ToastContext = createContext<Show>(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // Pasado el tiempo, el aviso se desvanece (opacidad) y después se quita.
  const show = useCallback<Show>((message, action) => {
    clearTimeout(timer.current);
    const t = { id: Date.now(), message, action };
    setToast(t);
    timer.current = setTimeout(() => {
      setToast((c) => (c?.id === t.id ? { ...c, leaving: true } : c));
      timer.current = setTimeout(() => setToast((c) => (c?.id === t.id ? null : c)), FADE_MS);
    }, action ? 5000 : 2600);
  }, []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      {toast && (
        <div className={`toast${toast.leaving ? ' is-leaving' : ''}`} role="status" key={toast.id}>
          <span className="toast-text">{toast.message}</span>
          {toast.action && (
            <button
              onClick={() => {
                toast.action!.run();
                setToast(null);
              }}
            >
              {toast.action.label}
            </button>
          )}
        </div>
      )}
    </ToastContext.Provider>
  );
}
