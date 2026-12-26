/** Short messages at the top of the screen. */
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

interface Toast {
  id: number;
  text: string;
  bad: boolean;
  action?: { label: string; run: () => void };
}
type Say = (text: string, more?: { bad?: boolean; action?: Toast['action'] }) => void;

const ToastContext = createContext<Say>(() => undefined);
export const useToast = () => useContext(ToastContext);

/** The dialog on top, if any. Nothing outside an open dialog can be tapped, so messages have to live in it. */
const topDialog = () => [...document.querySelectorAll<HTMLElement>('dialog:modal')].at(-1) ?? null;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const say = useCallback<Say>((text, { bad = false, action } = {}) => {
    setHost(topDialog());
    setToast({ id: Date.now() + Math.random(), text, bad, action });
  }, []);

  // When the dialog goes away, the message moves out of it.
  useEffect(() => {
    if (!host || !toast) return;
    const watch = new MutationObserver(() => host.isConnected || setHost(topDialog()));
    watch.observe(document.body, { childList: true, subtree: true });
    return () => watch.disconnect();
  }, [host, toast]);

  useEffect(() => {
    const el = box.current;
    if (!el || !toast) return;
    // The dialog can close in the same moment as the message is sent.
    if (!el.isConnected) return setHost(topDialog());
    if (el.matches(':popover-open')) el.hidePopover();
    el.showPopover();
  }, [toast, host]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), toast.bad || toast.action ? 7000 : 2800);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext value={say}>
      {children}
      {toast &&
        createPortal(
          <div ref={box} popover="manual" className="toast" data-bad={toast.bad || undefined} role="status">
            <span>{toast.text}</span>
            {toast.action && (
              <button
                type="button"
                onClick={() => {
                  toast.action!.run();
                  setToast(null);
                }}
              >
                {toast.action.label}
              </button>
            )}
          </div>,
          host ?? document.body,
        )}
    </ToastContext>
  );
}
