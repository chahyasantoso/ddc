/** The plain story: the ride as still sections, for whoever can't have the moving one. Which photos go into each, and the pictures that are
 *  cut from them. What a section looks like is in `sections.ts`. */
import { CUTS, type Dish, dishIn, RIDER, riderIn } from "../cuts";
import { letterWidth } from "../lettering";
import { type Kind, SECTIONS, type SectionName } from "../sections";
import type { Shot, Stop } from "../story";

/** A part of the plain story. A stop that has no scene, such as a new one from the admin panel, has no section either. */
export interface Chapter {
  readonly section: SectionName | undefined;
  readonly place: string;
  readonly shots: Shot[];
}

const RIDE = Object.keys(SECTIONS);
const byRide = (a: Chapter, b: Chapter) => RIDE.indexOf(a.section!) - RIDE.indexOf(b.section!);

/** Every photo, in the order of the ride. One that is meant for no section goes with the next one of its stop, or with the last. */
export function chaptersOf(stops: readonly Stop[]): Chapter[] {
  const chapters: Chapter[] = [];
  for (const { name, shots } of stops) {
    const meant = shots.map(({ section }) => section);
    for (const [i, shot] of shots.entries()) {
      const section = [...meant.slice(i), ...meant.slice(0, i).reverse()].find((found) => found) ?? undefined;
      const place = section ? SECTIONS[section].place : name;
      let chapter = chapters.find((c) => c.section === section && c.place === place);
      if (!chapter) chapters.push((chapter = { section, place, shots: [] }));
      chapter.shots.push(shot);
    }
  }
  // A photo may be meant for the section of another stop. The sections still come in their own order.
  const sections = chapters.filter(({ section }) => section).sort(byRide);
  return chapters.map((chapter) => (chapter.section ? sections.shift()! : chapter));
}

/** Finds the pictures that are cut from photos. */
export function createCutter(stops: readonly Stop[]) {
  const urls = new Map(stops.flatMap(({ shots }) => shots.map(({ id, url }) => [id, url] as const)));
  const isDish = (name: Kind | Dish): name is Dish => name in CUTS;
  const STILLS = { roda: "/roda/roda.webp", ban: "/roda/ban.webp", tunggu: "/roda/tunggu.webp" } as const;
  return {
    /** What lies in an O. The wheel fits all of them, so it stands in for a dish whose photo is gone. */
    round(name: Kind | Dish): string {
      if (!isDish(name)) return STILLS[name];
      const url = urls.get(CUTS[name].photo);
      return (url && dishIn(url, CUTS[name], 300)) ?? STILLS.roda;
    },
    rider(): string | undefined {
      const url = urls.get(RIDER.photo);
      return url && riderIn(url);
    },
  };
}

/** How wide the letters of Bowlby One are, for a font size of 1. Measured with `measureText`, as `loadFace` in `main.ts` does. */
// prettier-ignore
const WIDE: Record<string, number> = {
  A: 0.8, B: 0.767, C: 0.76, D: 0.805, E: 0.638, F: 0.618, G: 0.821, H: 0.808, I: 0.411, J: 0.675, K: 0.804, L: 0.618, M: 1.071,
  N: 0.843, P: 0.746, Q: 0.802, R: 0.762, S: 0.725, T: 0.644, U: 0.789, V: 0.759, W: 1.04, X: 0.781, Y: 0.744, Z: 0.681,
};
const BOWLBY = { cap: 0.75, drop: 0.328, advance: (char: string) => WIDE[char]! };
/** How wide a row of letters is, for a font size of 1. The style sheet makes it fit from edge to edge. */
export const rowWidth = (row: string) => [...row].reduce((sum, char) => sum + letterWidth(BOWLBY, char), 0);
