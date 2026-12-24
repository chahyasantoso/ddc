/** The colours of the hour: one ride goes from before dawn to night, and everything takes its light from here. */
import { Color } from "three";

type Tint = readonly [r: number, g: number, b: number];

interface Hues {
  /** Sky overhead and at the horizon. */
  zenith: Tint;
  horizon: Tint;
  sun: Tint;
  /** Sea far out and at the shore. */
  deep: Tint;
  shore: Tint;
  /** Land from the plains to the summits, then the wax line between the bands. */
  low: Tint;
  mid: Tint;
  high: Tint;
  line: Tint;
  /** How much the towns shine, and how strong the sun is. */
  lamps: number;
  power: number;
  /** Where the sun stands: degrees around (0 is east, 180 west) and up. */
  round: number;
  up: number;
}

const hex = (h: string): Tint => {
  const c = new Color(h); // linear working space
  return [c.r, c.g, c.b];
};

/** After night the day starts over: `DAY` past any hour is the same hour. */
export const DAY = 1.3;

const FIVE: readonly (readonly [number, Hues])[] = [
  [0, { zenith: hex("#0a1140"), horizon: hex("#e2607c"), sun: hex("#ff9c86"), deep: hex("#0a1450"), shore: hex("#3950b4"), low: hex("#16285e"), mid: hex("#4b3f86"), high: hex("#ff9d8c"), line: hex("#8fa0ff"), lamps: 0.75, power: 1.0, round: 12, up: 11 }],
  [0.24, { zenith: hex("#1d5fae"), horizon: hex("#ffc98a"), sun: hex("#ffd8a0"), deep: hex("#0b4a86"), shore: hex("#35a3bd"), low: hex("#0b5c56"), mid: hex("#3f8a55"), high: hex("#ffe0a0"), line: hex("#eafff0"), lamps: 0.12, power: 1.35, round: 28, up: 27 }],
  [0.5, { zenith: hex("#1273bd"), horizon: hex("#a9e2e4"), sun: hex("#fff6dc"), deep: hex("#045e86"), shore: hex("#21b0ae"), low: hex("#0a6650"), mid: hex("#5b9a45"), high: hex("#f1eec6"), line: hex("#f4ffe6"), lamps: 0, power: 1.55, round: 100, up: 54 }],
  [0.76, { zenith: hex("#3b2a86"), horizon: hex("#ff8436"), sun: hex("#ffb060"), deep: hex("#2a2a80"), shore: hex("#a4538e"), low: hex("#52306a"), mid: hex("#b34a44"), high: hex("#ffc25e"), line: hex("#ffe0a8"), lamps: 0.3, power: 1.35, round: 168, up: 14 }],
  [1, { zenith: hex("#040822"), horizon: hex("#232d7e"), sun: hex("#9db4ff"), deep: hex("#050b2e"), shore: hex("#1d3188"), low: hex("#0b1742"), mid: hex("#20306e"), high: hex("#7c93e8"), line: hex("#6f87ee"), lamps: 1, power: 0.55, round: 210, up: 38 }],
];
const HOURS = [...FIVE, [DAY, { ...FIVE[0]![1], round: FIVE[0]![1].round + 360 }] as const];

const keys = ["zenith", "horizon", "sun", "deep", "shore", "low", "mid", "high", "line"] as const;
type Key = (typeof keys)[number];

/** Uniforms every scene shares; `setHour` moves them all at once. */
export const air = {
  hour: { value: 0 },
  time: { value: 0 },
  lamps: { value: 0 },
  power: { value: 1 },
  sunAt: { value: { x: 1, y: 0.3, z: 0 } },
  ...(Object.fromEntries(keys.map((k) => [k, { value: new Color() }])) as Record<Key, { value: Color }>),
};

export function setHour(hour: number): void {
  const h = ((hour % DAY) + DAY) % DAY;
  let i = 0;
  while (i + 2 < HOURS.length && HOURS[i + 1]![0] < h) i++;
  const [h0, a] = HOURS[i]!;
  const [h1, b] = HOURS[i + 1]!;
  const t = (h - h0) / (h1 - h0);
  const u = t * t * (3 - 2 * t);
  const mix = (x: number, y: number) => x + (y - x) * u;
  for (const k of keys) air[k].value.setRGB(mix(a[k][0], b[k][0]), mix(a[k][1], b[k][1]), mix(a[k][2], b[k][2]));
  air.hour.value = h;
  air.lamps.value = mix(a.lamps, b.lamps);
  air.power.value = mix(a.power, b.power);
  const round = (mix(a.round, b.round) * Math.PI) / 180;
  const up = (mix(a.up, b.up) * Math.PI) / 180;
  air.sunAt.value = { x: Math.cos(up) * Math.cos(round), y: Math.sin(up), z: Math.cos(up) * Math.sin(round) * 0.8 };
}
setHour(0);
