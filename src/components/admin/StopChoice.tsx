import type { Stop } from './store';

interface StopChoiceProps {
  value: number;
  stops: readonly Stop[];
  disabled?: boolean;
  onChange: (id: number) => void;
}

/** At which stop a photo was taken. The site says it beside the photo. */
export function StopChoice({ value, stops, disabled, onChange }: StopChoiceProps) {
  return (
    <label className="field">
      <span>Diambil di</span>
      <select value={value} disabled={disabled} onChange={({ target }) => onChange(Number(target.value))}>
        {stops.map((s) => (
          <option key={s.id} value={s.id}>
            {s.location_name}
          </option>
        ))}
      </select>
    </label>
  );
}
