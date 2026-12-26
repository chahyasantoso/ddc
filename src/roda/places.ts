/** Which photos get a place in which section. The ride and the admin panel both ask here, so that they agree. */
import { SECTIONS, type SectionName } from "./sections.ts";

interface Assigned {
  /** The section that a photo is meant for. None if it shows only on the last wheel and in the gallery. */
  readonly section: SectionName | null;
}

/** The photos with a place in a section: the first ones meant for it, as many as it can hold. `photos` are in the order of the ride. */
export const placedIn = <P extends Assigned>(photos: readonly P[], name: SectionName): P[] =>
  photos.filter(({ section }) => section === name).slice(0, SECTIONS[name].most);
