/** The plain story: the ride as still sections, for whoever can't have the moving one. Which photos go into each, and how it looks. */
import { CUTS, type Dish, dishIn, RIDER, riderIn } from "../cuts";
import { letterWidth } from "../lettering";
import { STOPS } from "../plan";
import type { Picture } from "../props";
import type { Kind } from "../route";
import { SECTIONS } from "../sections";
import type { Shot, Stop } from "../story";
import type { COLOR } from "../theme";

export type Section = keyof typeof SECTIONS;
type Color = keyof typeof COLOR;

/** A paper prop at the foot of a section. `tall` is its share of the strip that they stand in. */
export interface Standing {
  readonly src: Picture | "rider";
  readonly tall: number;
  readonly flip?: boolean;
}
export interface Look {
  readonly ground: Color;
  readonly word: Color;
  readonly text: Color;
  /** The word as a phone shows it, line by line. */
  readonly rows: readonly string[];
  readonly standing: readonly Standing[];
}
/** The same colours and props as in the scenes. */
export const LOOKS: Record<Section, Look> = {
  surabaya: {
    ground: "coral",
    word: "cream",
    text: "ink",
    rows: ["GAS", "POL"],
    standing: [
      { src: "tugu", tall: 0.96 },
      { src: "rider", tall: 0.86 },
      { src: "rumah", tall: 0.44 },
      { src: "kelapa", tall: 0.84, flip: true },
    ],
  },
  nganjuk: {
    ground: "night",
    word: "yolk",
    text: "cream",
    rows: ["NAS", "GOR"],
    standing: [{ src: "tenda", tall: 0.94 }],
  },
  wonosobo: {
    ground: "sky",
    word: "navy",
    text: "navy",
    rows: ["WONO", "SOBO"],
    standing: [
      { src: "parasol", tall: 0.84 },
      { src: "gunung", tall: 0.62 },
      { src: "parasol", tall: 0.7, flip: true },
    ],
  },
  purwokerto: {
    ground: "lime",
    word: "red",
    text: "ink",
    rows: ["SOTO"],
    standing: [
      { src: "botol", tall: 0.6 },
      { src: "kaleng", tall: 0.76 },
    ],
  },
  gomblang: {
    ground: "jungle",
    word: "bamboo",
    text: "cream",
    rows: ["GOM", "BLANG"],
    standing: [
      { src: "monstera", tall: 0.88 },
      { src: "pakis-muda", tall: 0.5 },
      { src: "pakis", tall: 0.64 },
      { src: "monstera", tall: 0.74, flip: true },
    ],
  },
  tasikmalaya: {
    ground: "pink",
    word: "cream",
    text: "paper",
    rows: ["BASO"],
    standing: [
      { src: "payung", tall: 0.84 },
      { src: "payung", tall: 1.1 },
      { src: "payung", tall: 0.76 },
    ],
  },
  bandung: { ground: "blue", word: "cream", text: "cream", rows: ["NGO", "DING"], standing: [] },
};

/** A part of the plain story. A stop that has no scene, such as a new one from the admin panel, has no section either. */
export interface Chapter {
  readonly section: Section | undefined;
  readonly place: string;
  readonly shots: Shot[];
}

const sectionOf = (id: number) =>
  (Object.keys(SECTIONS) as Section[]).find((name) => (SECTIONS[name] as readonly number[]).includes(id));
export const stopOf = (section: Section) => STOPS.find((stop) => stop.section === section)!;

/** Every photo, in the order of the ride. One that no scene has goes with the next one of its stop, or with the last. */
export function chaptersOf(stops: readonly Stop[]): Chapter[] {
  const chapters: Chapter[] = [];
  for (const { name, shots } of stops) {
    const known = shots.map(({ id }) => sectionOf(id));
    for (const [i, shot] of shots.entries()) {
      const section = [...known.slice(i), ...known.slice(0, i).reverse()].find((found) => found);
      const place = section ? stopOf(section).place : name;
      let chapter = chapters.find((c) => c.section === section && c.place === place);
      if (!chapter) chapters.push((chapter = { section, place, shots: [] }));
      chapter.shots.push(shot);
    }
  }
  return chapters;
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
const WIDE: Record<string, number> = {
  R: 0.762,
  D: 0.805,
  A: 0.8,
  G: 0.821,
  S: 0.725,
  P: 0.746,
  L: 0.618,
  N: 0.843,
  W: 1.04,
  B: 0.767,
  M: 1.071,
  I: 0.411,
  T: 0.644,
};
const BOWLBY = { cap: 0.75, drop: 0.328, advance: (char: string) => WIDE[char]! };
/** How wide a row of letters is, for a font size of 1. The style sheet makes it fit from edge to edge. */
export const rowWidth = (row: string) => [...row].reduce((sum, char) => sum + letterWidth(BOWLBY, char), 0);
