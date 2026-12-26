import { assertNever } from '../../lib/assertNever';
import type { Photo } from '../../lib/db';
import { type Place, wordFor } from '../../lib/admin/places';
import { plain, sized } from '../../ride/text';
import { bare, draftFor } from './store';
import { Icon } from './ui';

export const THUMB = 480;

interface PhotoTileProps {
  photo: Photo;
  label: string;
  /** Where the site shows it. Without this the tile doesn't say. */
  place?: Place;
  onOpen?: () => void;
}

function shortly(place: Place): string {
  switch (place.state) {
    case 'placed':
      return wordFor(place.section);
    case 'waiting':
      return `${wordFor(place.section)}: antre`;
    case 'wheel':
      return 'Roda terakhir';
    default:
      return assertNever(place);
  }
}

/** A square photo with its marks. Without `onOpen` it is only a picture. */
export function PhotoTile({ photo, label, place, onOpen }: PhotoTileProps) {
  const inside = (
    <>
      <img src={sized(photo.photo_url, THUMB)} alt={plain(photo.caption ?? '')} loading="lazy" draggable={false} />
      {photo.is_backdrop === 1 && (
        <span className="tile-wide">
          <Icon name="wide" size={16} />
        </span>
      )}
      {place && (
        <span className="tile-place" data-state={place.state}>
          {shortly(place)}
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
    <button type="button" className="tile" onClick={onOpen} aria-label={`${label}${place ? `, ${shortly(place)}` : ''}: ${bare(photo) ? 'tanpa caption' : plain(photo.caption)}`}>
      {inside}
    </button>
  ) : (
    <span className="tile">{inside}</span>
  );
}
