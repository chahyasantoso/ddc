import { useState, type ReactNode } from 'react';
import { Icon } from './Icon';
import { Modal } from './Modal';
import { Spinner } from './parts';

interface SheetProps {
  title: string;
  onClose: () => void;
  closable?: boolean;
  className?: string;
  footer?: ReactNode;
  children: ReactNode;
}

/** Slides up from the bottom on a phone and opens in the middle on a wide screen. */
export function Sheet({ title, onClose, closable = true, className = '', footer, children }: SheetProps) {
  return (
    <Modal label={title} className={`sheet ${className}`} onClose={onClose} closable={closable} dismissable>
      <div className="sheet-body">
        <header className="sheet-head">
          <h2>{title}</h2>
          <button type="button" className="round" onClick={onClose} disabled={!closable} aria-label="Tutup">
            <Icon name="close" />
          </button>
        </header>
        <div className="sheet-main">{children}</div>
        {footer && <footer className="sheet-foot">{footer}</footer>}
      </div>
    </Modal>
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
