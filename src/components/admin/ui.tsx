import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal, flushSync } from 'react-dom';

/* ── Icons: 24 px line drawings ─────────────────────────────────────────── */

const PATHS = {
  route: 'M6 19a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Zm12-9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM8.5 16.5H15a3.25 3.25 0 0 0 0-6.5H9a3.25 3.25 0 0 1 0-6.5',
  photos: 'M4 7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5Zm.5 9.5 4.3-4.3a1.5 1.5 0 0 1 2.1 0L16 18m-2-3 1.3-1.3a1.5 1.5 0 0 1 2.1 0L20 16M15 9.3h.01',
  settings: 'M4 7h9m5 0h2M4 17h2m5 0h9M15.5 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Zm-7 10a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  plus: 'M12 5v14M5 12h14',
  back: 'M19 12H5m6-6-6 6 6 6',
  next: 'm9 5 7 7-7 7',
  prev: 'm15 5-7 7 7 7',
  close: 'M6 6l12 12M18 6 6 18',
  edit: 'M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17Zm10.5-12.5 3 3',
  sort: 'M8 5v14m0 0-3-3m3 3 3-3M16 19V5m0 0-3 3m3-3 3 3',
  spark: 'M12 4c.7 4.8 3.2 7.3 8 8-4.8.7-7.3 3.2-8 8-.7-4.8-3.2-7.3-8-8 4.8-.7 7.3-3.2 8-8Z',
  trash: 'M5 7h14M10 7V5h4v2m-7 0 .8 12h8.4L17 7M10.5 11v4.5m3-4.5v4.5',
  wide: 'M4 9V5h4m8 0h4v4m0 6v4h-4m-8 0H4v-4',
  pin: 'M12 21c4-4.3 6.5-7.7 6.5-11a6.5 6.5 0 1 0-13 0c0 3.3 2.5 6.7 6.5 11Zm0-8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  open: 'M13 5h6v6m0-6-9 9m-1-8H6a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1v-3',
  check: 'm5 12.5 4.5 4.5L19 7.5',
  eye: 'M3 12c2.3-4 5.3-6 9-6s6.7 2 9 6c-2.3 4-5.3 6-9 6s-6.7-2-9-6Zm9 2.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  retry: 'M19 12a7 7 0 1 1-2.1-5M19 4v4h-4',
} as const;
export type IconName = keyof typeof PATHS;

export const Icon = ({ name, size = 22 }: { name: IconName; size?: number }) => (
  <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d={PATHS[name]} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const Spinner = () => <span className="spinner" aria-hidden="true" />;

/* ── Motion ─────────────────────────────────────────────────────────────── */

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Makes a change with a view transition where the browser has them. */
export function morph(change: () => void): Promise<unknown> {
  if (!document.startViewTransition || calm()) {
    change();
    return Promise.resolve();
  }
  return document.startViewTransition(() => flushSync(change)).finished.catch(() => undefined);
}

/* ── Messages at the foot of the screen ─────────────────────────────────── */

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

/* ── Dialogs ────────────────────────────────────────────────────────────── */

interface SheetProps {
  title: string;
  onClose: () => void;
  /** False while something is running that closing would lose. */
  closable?: boolean;
  className?: string;
  footer?: ReactNode;
  children: ReactNode;
}

/** Slides up from the bottom on a phone and opens in the middle on a wide screen. Back, Escape and a tap outside close it. */
export function Sheet({ title, onClose, closable = true, className = '', footer, children }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const close = () => closable && onClose();
  return (
    <dialog
      ref={ref}
      className={`sheet ${className}`}
      aria-label={title}
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        close();
      }}
      // Chrome closes a dialog by itself on a second Back; keep React's idea of it in step.
      onClose={(e) => e.target === e.currentTarget && onClose()}
      onPointerDown={(e) => e.target === e.currentTarget && close()}
    >
      <div className="sheet-body">
        <header className="sheet-head">
          <h2>{title}</h2>
          <button type="button" className="round" onClick={close} disabled={!closable} aria-label="Tutup">
            <Icon name="close" />
          </button>
        </header>
        <div className="sheet-main">{children}</div>
        {footer && <footer className="sheet-foot">{footer}</footer>}
      </div>
    </dialog>
  );
}

interface ConfirmProps {
  title: string;
  text: string;
  action: string;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}

export function Confirm({ title, text, action, onConfirm, onClose }: ConfirmProps) {
  const [busy, setBusy] = useState(false);
  return (
    <Sheet
      title={title}
      className="confirm"
      onClose={onClose}
      closable={!busy}
      footer={
        <>
          <button type="button" className="btn quiet" onClick={onClose} disabled={busy} autoFocus>
            Batal
          </button>
          <button
            type="button"
            className="btn danger"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await onConfirm();
              setBusy(false);
            }}
          >
            {busy && <Spinner />}
            {action}
          </button>
        </>
      }
    >
      <p>{text}</p>
    </Sheet>
  );
}

/* ── Small parts ────────────────────────────────────────────────────────── */

export function Switch({ label, hint, on, onChange }: { label: string; hint?: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="switch">
      <span>
        {label}
        {hint && <small>{hint}</small>}
      </span>
      <input type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

export const Plate = ({ children }: { children: ReactNode }) => (
  <span className="plate" aria-hidden="true">
    {children}
  </span>
);
