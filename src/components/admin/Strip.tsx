import type { Photo } from '../../lib/db';
import { sized } from '../../lib/text';

const SHOWN = 4;

/** The first few photos of a group, and how many more there are. */
export function Strip({ photos }: { photos: Photo[] }) {
  const more = photos.length - SHOWN;
  return (
    <span className="strip">
      {photos.slice(0, SHOWN).map((p, i) => (
        <span key={p.id}>
          <img src={sized(p.photo_url, 240)} alt="" loading="lazy" />
          {i === SHOWN - 1 && more > 0 && <b>+{more + 1}</b>}
        </span>
      ))}
    </span>
  );
}
