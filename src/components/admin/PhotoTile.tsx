import { assertNever } from '../../lib/assertNever';
import type { Photo } from '../../lib/db';
import { type Place, wordFor } from '../../lib/admin/places';
import type { SceneId } from '../../lib/admin/scenes';
import { plain, sized } from '../../lib/text';
import { bare } from './store';
import { sceneStyle } from './SceneWord';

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

function PlaceMark({ place }: { place: Place }) {
  const scene = sceneAt(place);
  return (
    <span className="tile-place" data-state={place.state} style={scene && sceneStyle(scene)}>
      {shortly(place)}
    </span>
  );
}

/** Whose colours a place's mark wears. A photo that waits has none yet. */
function sceneAt(place: Place): SceneId | undefined {
  switch (place.state) {
    case 'placed':
      return place.section;
    case 'waiting':
      return undefined;
    case 'wheel':
      return 'roda';
    default:
      return assertNever(place);
  }
}

/** A square photo with its marks. Without `onOpen` it is only a picture. */
export function PhotoTile({ photo, label, place, onOpen }: PhotoTileProps) {
  const inside = (
    <>
      <img src={sized(photo.photo_url, THUMB)} alt={plain(photo.caption ?? '')} loading="lazy" draggable={false} />
      {place && <PlaceMark place={place} />}
      {bare(photo) && <span className="tile-bare">Tanpa caption</span>}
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
