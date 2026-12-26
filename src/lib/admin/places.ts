/** Where RODA shows a photo, in words for the admin panel. */
import { placedIn } from '../../roda/places';
import { type Section, SECTIONS, type SectionName, wordOf } from '../../roda/sections';
import { assertNever } from '../assertNever';
import type { CheckpointWithPhotos, Photo } from '../db';

export const SECTION_NAMES = Object.keys(SECTIONS) as SectionName[];
export const wordFor = (name: SectionName): string => wordOf(SECTIONS[name]);
export const LAST_WHEEL = 'Hanya roda terakhir';

/** `waiting` is a photo whose section is full. Every photo shows on the last wheel and in the gallery as well. */
export type Place = { state: 'placed'; section: SectionName } | { state: 'waiting'; section: SectionName } | { state: 'wheel' };

/** `photos` are all photos, in the order of the ride. */
export function placeOf(photos: readonly Photo[], { id, section }: Photo): Place {
  if (!section) return { state: 'wheel' };
  return { state: placedIn(photos, section).some((p) => p.id === id) ? 'placed' : 'waiting', section };
}

export function explain(place: Place): string {
  switch (place.state) {
    case 'placed':
      return `Tampil di ${wordFor(place.section)}, di roda terakhir, dan di galeri.`;
    case 'waiting':
      return `${wordFor(place.section)} penuh, muat ${SECTIONS[place.section].most} foto. Geser foto ini ke depan di "Urutkan" supaya dapat tempat.`;
    case 'wheel':
      return 'Tampil di roda terakhir dan di galeri.';
    default:
      return assertNever(place);
  }
}

/** What happens to new photos that are meant for a section. */
export function roomIn(photos: readonly Photo[], section: SectionName | null): string {
  if (!section) return 'Tampil di roda terakhir dan di galeri.';
  const free = SECTIONS[section].most - placedIn(photos, section).length;
  return free > 0
    ? `Masih ada ${free} tempat di ${wordFor(section)}. Sisanya tampil di roda terakhir dan galeri.`
    : `${wordFor(section)} sudah penuh. Foto baru tampil di roda terakhir dan galeri, sampai kamu geser ke depan di "Urutkan".`;
}

/** The section that a stop's next photo is most likely for: that of its latest one, or the one named after the stop. */
export function likelySection({ location_name, photos }: CheckpointWithPhotos): SectionName | null {
  const latest = photos.findLast((p) => p.section)?.section;
  const sameName = SECTION_NAMES.find((name) => (SECTIONS[name] as Section).place.toLowerCase() === location_name.trim().toLowerCase());
  return latest ?? sameName ?? null;
}

/** How full the sections are that a stop's photos are meant for. */
export function filling(photos: readonly Photo[], stop: CheckpointWithPhotos): string {
  return SECTION_NAMES.filter((name) => stop.photos.some((p) => p.section === name))
    .map((name) => `${wordFor(name)} ${placedIn(photos, name).length} dari ${SECTIONS[name].most}`)
    .join(', ');
}
