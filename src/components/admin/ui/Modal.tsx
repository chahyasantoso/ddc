import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';

interface ModalProps {
  label: string;
  className: string;
  /** Back, Escape and, where `dismissable`, a tap outside. */
  onClose: () => void;
  /** False while something is running that closing would lose. */
  closable?: boolean;
  dismissable?: boolean;
  onKeyDown?: (e: KeyboardEvent) => void;
  children: ReactNode;
}

/** A native dialog that is open for as long as it is on the page. */
export function Modal({ label, className, onClose, closable = true, dismissable = false, onKeyDown, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  // A dialog inside this one sends its events through here too, so each handler checks whose it is.
  return (
    <dialog
      ref={ref}
      className={className}
      aria-label={label}
      onKeyDown={onKeyDown}
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        if (closable) onClose();
      }}
      // Chrome closes a dialog by itself on a second Back; keep React's idea of it in step.
      onClose={(e) => e.target === e.currentTarget && onClose()}
      onPointerDown={(e) => dismissable && closable && e.target === e.currentTarget && onClose()}
    >
      {children}
    </dialog>
  );
}
