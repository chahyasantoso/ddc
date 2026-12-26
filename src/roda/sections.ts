/** What each section of the story is made of. The ride's scenes and the plain story both read it here, so a change shows in both. Where
 *  things stand and how they move is in `scenes/`, how the plain story is laid out in `roda-plain.css`. */
import type { Dish } from "./cuts";
import type { Picture } from "./props";
import type { Color, Ground } from "./theme";

/** What the wheel can be. */
export const KINDS = ["roda", "nasgor", "ban", "tomat", "soto", "baso", "tunggu"] as const;
export type Kind = (typeof KINDS)[number];

/** A word in paper letters, and the colours around it. */
export interface Look<Lies extends Kind | Dish = Kind | Dish> {
  /** The word as a phone shows it, line by line. */
  readonly rows: readonly string[];
  /** What lies in its Os, from left to right. */
  readonly rounds: readonly Lies[];
  readonly ground: Ground;
  readonly wordColor: Color;
  readonly textColor: Color;
}
/** A prop at the foot of the plain section. `tall` is its share of the strip that they stand in. */
export interface Standing<Prop extends string = string> {
  readonly prop: Prop;
  readonly tall: number;
  readonly flip?: boolean;
}
export interface Section<Prop extends string = string, Lies extends Kind | Dish = Kind | Dish> extends Look<Lies> {
  readonly place: string;
  /** Which letter of the word stands in the column of Os in the list of stops. */
  readonly column: number;
  /** Its paper props: what each is, and the picture of it. */
  readonly props: Readonly<Record<Prop, Picture>>;
  /** What of them the plain story shows, from left to right. The rider is no prop: Chahya is cut out of a photo. */
  readonly foot: readonly Standing<NoInfer<Prop> | "rider">[];
  /** Its photos by id, in the order in which they show. */
  readonly photos: readonly number[];
}
/** Lets the compiler check that `foot` names only props that the section has. */
const section = <Prop extends string, Lies extends Kind | Dish>(it: Section<Prop, Lies>) => it;

export const wordOf = ({ rows }: Look) => rows.join("");

/** The opening. */
export const TITLE: Look = {
  rows: ["RO", "DA"],
  rounds: ["roda"],
  ground: { color: "yellow", print: "dark" },
  wordColor: "ink",
  textColor: "ink",
};

/** In the order of the ride. */
export const SECTIONS = {
  surabaya: section({
    place: "Surabaya",
    rows: ["GAS", "POL"],
    column: 4,
    rounds: ["roda"],
    ground: { color: "coral", print: "dark" },
    wordColor: "cream",
    textColor: "ink",
    props: { cloud: "awan", obelisk: "tugu", houses: "rumah", bushes: "tanaman", palm: "kelapa" },
    foot: [
      { prop: "obelisk", tall: 0.96 },
      { prop: "rider", tall: 0.86 },
      { prop: "houses", tall: 0.44 },
      { prop: "palm", tall: 0.84, flip: true },
    ],
    photos: [9, 10],
  }),
  nganjuk: section({
    place: "Nganjuk",
    rows: ["NAS", "GOR"],
    column: 4,
    rounds: ["nasgor"],
    ground: { color: "night", print: "light" },
    wordColor: "yolk",
    textColor: "cream",
    props: { lamps: "lampu", tent: "tenda" },
    foot: [{ prop: "tent", tall: 0.94 }],
    photos: [11, 12, 13],
  }),
  wonosobo: section({
    place: "Wonosobo",
    rows: ["WONO", "SOBO"],
    column: 3,
    rounds: ["kol", "tomat", "rawit", "cabai"],
    ground: { color: "sky", print: "dark" },
    wordColor: "navy",
    textColor: "navy",
    props: { mountains: "gunung", parasol: "parasol" },
    foot: [
      { prop: "parasol", tall: 0.84 },
      { prop: "mountains", tall: 0.62 },
      { prop: "parasol", tall: 0.7, flip: true },
    ],
    photos: [16, 14, 15],
  }),
  purwokerto: section({
    place: "Purwokerto",
    rows: ["SOTO"],
    column: 1,
    rounds: ["soto", "soto"],
    ground: { color: "lime", print: "dark" },
    wordColor: "red",
    textColor: "ink",
    props: { tin: "kaleng", bottles: "botol" },
    foot: [
      { prop: "bottles", tall: 0.6 },
      { prop: "tin", tall: 0.76 },
    ],
    photos: [17, 18, 19, 20, 21, 22],
  }),
  gomblang: section({
    place: "Curug Gomblang",
    rows: ["GOM", "BLANG"],
    column: 1,
    rounds: ["ban"],
    ground: { color: "jungle", print: "light" },
    wordColor: "bamboo",
    textColor: "cream",
    props: {
      forest: "rimba",
      gate: "gapura",
      tallGate: "gapura-tinggi",
      banana: "pisang",
      palm: "kelapa",
      monstera: "monstera",
      fern: "pakis",
      youngFern: "pakis-muda",
    },
    foot: [
      { prop: "monstera", tall: 0.88 },
      { prop: "youngFern", tall: 0.5 },
      { prop: "fern", tall: 0.64 },
      { prop: "monstera", tall: 0.74, flip: true },
    ],
    photos: [24, 25, 31, 27, 32, 33, 26, 34, 35, 36, 37, 38],
  }),
  tasikmalaya: section({
    place: "Tasikmalaya",
    rows: ["BASO"],
    column: 3,
    rounds: ["baso"],
    ground: { color: "pink", print: "dark" },
    wordColor: "cream",
    textColor: "paper",
    props: { umbrella: "payung" },
    foot: [
      { prop: "umbrella", tall: 0.84 },
      { prop: "umbrella", tall: 1.1 },
      { prop: "umbrella", tall: 0.76 },
    ],
    photos: [40, 41, 42, 43, 39],
  }),
  bandung: section({
    place: "Bandung",
    rows: ["NGO", "DING"],
    column: 2,
    rounds: ["tunggu"],
    ground: { color: "blue", print: "light" },
    wordColor: "cream",
    textColor: "cream",
    props: {},
    foot: [], // the chairs are drawn by the style sheets
    photos: [44, 45, 46, 47, 48, 49, 50, 53, 52, 54, 55, 56, 57],
  }),
};
export type SectionName = keyof typeof SECTIONS;

/** The same as a list. */
export const STOPS: readonly Section[] = Object.values(SECTIONS);
