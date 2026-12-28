import {
  FocusEvent,
  ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

type ToastType = 'success' | 'error' | 'info';
type Notify = (type: ToastType, message: string) => void;

interface ToastMessage {
  type: ToastType;
  message: string;
}

const ToastContext = createContext<Notify | null>(null);

export function useToast(): Notify {
  const notify = useContext(ToastContext);
  if (!notify) throw new Error('useToast harus digunakan di dalam ToastProvider.');
  return notify;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [visible, setVisible] = useState(false);
  const [paused, setPaused] = useState(false);
  const [top, setTop] = useState(80);
  const removeTimerRef = useRef<number | null>(null);

  const hideToast = useCallback(() => {
    setVisible(false);
    if (removeTimerRef.current !== null) window.clearTimeout(removeTimerRef.current);
    removeTimerRef.current = window.setTimeout(() => setToast(null), 180);
  }, []);

  const notify = useCallback<Notify>((type, message) => {
    if (!message.trim()) return;
    if (removeTimerRef.current !== null) window.clearTimeout(removeTimerRef.current);
    setPaused(false);
    setVisible(false);
    setToast({ type, message });
    window.requestAnimationFrame(() => setVisible(true));
  }, []);

  useEffect(() => {
    if (!toast || paused) return undefined;
    const timer = window.setTimeout(hideToast, 5000);
    return () => window.clearTimeout(timer);
  }, [toast, paused, hideToast]);

  useEffect(() => {
    if (!toast) return undefined;
    const updateTop = () => {
      const nav = document.querySelector<HTMLElement>('.dashboard-topbar, .pub-header');
      setTop(nav ? Math.max(12, Math.ceil(nav.getBoundingClientRect().bottom + 10)) : 16);
    };
    updateTop();
    window.addEventListener('scroll', updateTop, { passive: true });
    window.addEventListener('resize', updateTop);
    return () => {
      window.removeEventListener('scroll', updateTop);
      window.removeEventListener('resize', updateTop);
    };
  }, [toast]);

  useEffect(() => () => {
    if (removeTimerRef.current !== null) window.clearTimeout(removeTimerRef.current);
  }, []);

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    const nextTarget = event.relatedTarget;
    if (!(nextTarget instanceof Node) || !event.currentTarget.contains(nextTarget)) setPaused(false);
  };

  const ToastIcon = toast?.type === 'success' ? CheckCircle2 : toast?.type === 'error' ? AlertCircle : Info;

  return (
    <ToastContext.Provider value={notify}>
      {children}
      {toast && (
        <div className="app-toast-viewport" style={{ top }}>
          <div
            className={`app-toast app-toast--${toast.type}${visible ? ' is-visible' : ''}`}
            role={toast.type === 'error' ? 'alert' : 'status'}
            aria-live={toast.type === 'error' ? 'assertive' : 'polite'}
            aria-atomic="true"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={handleBlur}
          >
            <ToastIcon size={19} aria-hidden="true" />
            <p>{toast.message}</p>
            <button type="button" aria-label="Tutup pemberitahuan" onClick={hideToast}>
              <X size={17} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </ToastContext.Provider>
  );
}
