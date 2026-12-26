import type { Grouping } from './usePage';

const CHOICES: { by: Grouping; label: string }[] = [
  { by: 'scene', label: 'Scene' },
  { by: 'stop', label: 'Perhentian' },
];

/** Switches a page between scenes and stops. `hrefs` are the addresses of the two. */
export function GroupChoice({ by, hrefs }: { by: Grouping; hrefs: Record<Grouping, string> }) {
  return (
    <nav className="choice" aria-label="Kelompokkan menurut">
      {CHOICES.map((c) => (
        <a key={c.by} href={hrefs[c.by]} aria-current={c.by === by ? 'true' : undefined}>
          {c.label}
        </a>
      ))}
    </nav>
  );
}
