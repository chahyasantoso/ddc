import type { SectionName } from "./sections";

/** The whole ride on one scroll, scene by scene, in hundredths of a screen height. */
export const V = {
  rev: 24,
  hop: 78,
  gone: 112,
  list: 116,
  drop: 142,
  row: 26,
  listEnd: 372,
  // GASPOL, Surabaya: the wheel rolls the ground in from the left.
  coral: 402,
  coralIn: 478,
  coralEnd: 640,
  // NASGOR, Nganjuk: and back from the right.
  night: 668,
  nightIn: 780,
  table: 806,
  tableIn: 850,
  tableEnd: 1030,
  // WONOSOBO: it comes straight at you and rolls a market mat down the page.
  market: 1072,
  marketIn: 1180,
  goods: 1206,
  stand: 1226,
  beat: 46,
  marketEnd: 1392,
  // SOTO, Purwokerto: it drops, and the whole backdrop stands up from the shock.
  soto: 1424,
  sotoIn: 1492,
  renteng: 1502,
  tell: 1556,
  turn: 32,
  sotoEnd: 1752,
  // GOMBLANG and BYUR!: rolled in from the left, then a long way down.
  jungle: 1804,
  jungleIn: 1898,
  loose: 1948,
  fall: 1972,
  splash: 2222,
  pool: 2262,
  tube: 2322,
  poolEnd: 2424,
  // BASO, Tasikmalaya: the pool drains into the bowl.
  drain: 2424,
  shut: 2494,
  basoIn: 2552,
  bowl: 2560,
  payung: 2566,
  pop: 2596,
  out: 14,
  serve: 2656,
  each: 27.5,
  basoEnd: 2826,
  // NGODING, Bandung: the wheel stamps the page, and the page turns over tile by tile.
  code: 2862,
  codeIn: 2924,
  type: 2912,
  win: 2954,
  sit: 2950,
  show: 3022,
  slide: 44,
  codeEnd: 3244,
  // Every photo on one wheel.
  ring: 3258,
  ringIn: 3328,
  near: 3378,
  nearIn: 3458,
  end: 4088,
} as const;

/** Where an address with a scene in it, such as `/#nganjuk`, begins: its word stands, and its first photo is there or comes next. */
export const ARRIVALS: Readonly<Record<SectionName | "roda", number>> = {
  surabaya: V.coralIn + 60,
  nganjuk: V.tableIn + 17,
  wonosobo: V.stand + V.beat / 2,
  purwokerto: V.tell + 16,
  gomblang: V.loose - 14,
  tasikmalaya: V.serve + V.each / 2,
  bandung: V.show + 20,
  roda: V.nearIn + 10,
};
export const arrivalOf = (name: string): number | undefined =>
  Object.hasOwn(ARRIVALS, name) ? ARRIVALS[name as keyof typeof ARRIVALS] : undefined;
