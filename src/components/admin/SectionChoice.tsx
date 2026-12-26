import { LAST_WHEEL, SECTION_NAMES, wordFor } from '../../lib/admin/places';
import { isSectionName, SECTIONS, type SectionName } from '../../roda/sections';

interface SectionChoiceProps {
  value: SectionName | null;
  /** What the choice means for the photo. */
  hint: string;
  disabled?: boolean;
  onChange: (section: SectionName | null) => void;
}

/** In which section of the main page a photo shows. */
export function SectionChoice({ value, hint, disabled, onChange }: SectionChoiceProps) {
  return (
    <label className="field section-choice">
      <span>Tampil di</span>
      <select value={value ?? ''} disabled={disabled} onChange={({ target }) => onChange(isSectionName(target.value) ? target.value : null)}>
        {SECTION_NAMES.map((name) => (
          <option key={name} value={name}>
            {wordFor(name)}, {SECTIONS[name].place}
          </option>
        ))}
        <option value="">{LAST_WHEEL}</option>
      </select>
      <small>{hint}</small>
    </label>
  );
}
