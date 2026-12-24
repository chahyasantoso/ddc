import type { Photo } from '../../lib/db';
import { plain, sized } from '../../ride/text';
import { draftFor } from './drafts';
import { bare } from './store';
import { Icon } from './ui';

export const THUMB = 480;

/** A square photo with its marks. Without `onOpen` it is only a picture. */
export function PhotoTile({ photo, label, onOpen }: { photo: Photo; label: string; onOpen?: () => void }) {
  const inside = (
    <>
      <img src={sized(photo.photo_url, THUMB)} alt={plain(photo.caption ?? '')} loading="lazy" draggable={false} />
      {photo.is_backdrop === 1 && (
        <span className="tile-wide">
          <Icon name="wide" size={16} />
        </span>
      )}
      {draftFor(photo) ? (
        <span className="tile-bare">Draf caption</span>
      ) : (
        bare(photo) && <span className="tile-bare">Tanpa caption</span>
      )}
    </>
  );
  return onOpen ? (
    <button type="button" className="tile" onClick={onOpen} aria-label={`${label}: ${bare(photo) ? 'tanpa caption' : plain(photo.caption)}`}>
      {inside}
    </button>
  ) : (
    <span className="tile">{inside}</span>
  );
}
