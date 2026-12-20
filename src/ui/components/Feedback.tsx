// Avisos breves en la parte inferior, con acción opcional («Deshacer»).
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

type ToastAction = { label: string; run: () => void };
type Toast = { id: number; message: string; action?: ToastAction };
type Show = (message: string, action?: ToastAction) => void;

const ToastContext = createContext<Show>(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const show = useCallback<Show>((message, action) => {
    clearTimeout(timer.current);
    const t = { id: Date.now(), message, action };
    setToast(t);
    timer.current = setTimeout(() => setToast((c) => (c?.id === t.id ? null : c)), action ? 5000 : 2200);
  }, []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      {toast && (
        <div className="toast" role="status" key={toast.id}>
          {toast.message}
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
