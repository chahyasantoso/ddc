import type { ReactNode } from 'react';

export const Spinner = () => <span className="spinner" aria-hidden="true" />;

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
