/**
 * The score: which scene plays at which point of the scroll. One unit is one screen of scrolling.
 * It is worked out from the stops and photos alone, so a photo added in the admin panel finds its place by itself.
 */
import type { LatLng } from "./geo";
import { kmBetween } from "./geo";

export interface Shot {
  id: number;
  url: string;
  caption: string;
  backdrop: boolean;
  /** Width over height. */
  aspect: number;
  /** How much of it reads as leaves, 0 to 1. */
  green: number;
  /** Falling water in it: the sheet lets it flow. */
  water: boolean;
  /** Colours of a coarse grid over it, for the canvas dots. */
  dots: Uint8ClampedArray;
  /** The whole photo, tiny, to show until the sharp one is loaded. */
  tiny: HTMLCanvasElement;
}

export interface Stop extends LatLng {
  id: number;
  /** Its anchor in the page. */
  slug: string;
  name: string;
  note: string;
  shots: Shot[];
}

/** How a run of photos is shown; each one is drawn by a different writer. */
export type Mode = "sheet" | "dots" | "road" | "prints";
export type Place = "city" | "forest" | "open";

export interface Beat {
  shot: Shot;
  /** Fully there from `at` until `until`. */
  at: number;
  until: number;
}

interface Span {
  from: number;
  to: number;
}
export interface HeroPart extends Span {
  kind: "hero";
}
export interface PartsPart extends Span {
  kind: "parts";
}
export interface RidePart extends Span {
  kind: "ride";
  stop: number;
  /** The bike stands at the stop from here on, and its name shows. */
  arrive: number;
}
export interface RunPart extends Span {
  kind: "run";
  mode: Mode;
  stop: number;
  beats: Beat[];
  /** Hour of the day, 0 before dawn to 1 night: what the captions say, or else how far the ride has come. */
  hour: number;
  place: Place;
}
export interface EndPart extends Span {
  kind: "end";
}
export type Part = HeroPart | PartsPart | RidePart | RunPart | EndPart;

/** Which 3D scene lies under everything. */
export type Ground = "road" | "island";
export interface Swap {
  at: number;
  to: Ground;
  /** Clouds close over the swap; without them a photo already covers it. */
  clouds: boolean;
}

export interface Score {
  parts: Part[];
  swaps: Swap[];
  /** Screens of scrolling from top to bottom. */
  length: number;
  /** Where each stop begins. */
  stopAt: number[];
}

export const CLOUD = 0.55;

const reading = (s: Shot) => (s.caption ? 0.5 + Math.min(0.5, s.caption.length / 640) : 0.36);

const SAYS: readonly [RegExp, number][] = [
  [/\b(malam|gelap|gemerlap|menutup hari|ditutup)\b/gi, 0.96],
  [/\b(sore|senja|petang)\b/gi, 0.76],
  [/\b(siang|terik)\b/gi, 0.5],
  [/\b(pagi|sarapan|memulai hari|subuh)\b/gi, 0.26],
];

/** The hour a run of captions speaks of most, or `otherwise` when none does. */
export function hourOf(shots: readonly Shot[], otherwise: number): number {
  const text = shots.map((s) => s.caption).join(" ");
  let best = 0;
  let hour = otherwise;
  for (const [words, h] of SAYS) {
    const n = text.match(words)?.length ?? 0;
    if (n > best) [best, hour] = [n, h];
  }
  return hour;
}

/** The hour at a stop when nothing else says so: before dawn at the first, night at the last. */
export const stopHour = (k: number, count: number): number => (count < 2 ? 0.1 : 0.04 + (0.92 * k) / (count - 1));

function modeOf(shots: readonly Shot[], before: Mode | null, first: boolean): Mode {
  if (isSheet(shots[0]!)) return "sheet";
  if (first) return "dots";
  const cycle: Mode[] = ["dots", "road", "prints"];
  const fits: Record<Mode, boolean> = {
    sheet: false,
    dots: shots.length <= 4,
    road: shots.length <= 8,
    prints: true,
  };
  const start = before === null ? 0 : cycle.indexOf(before) + 1;
  for (let i = 0; i < 3; i++) {
    const m = cycle[(start + i) % 3]!;
    if (fits[m]) return m;
  }
  return "prints";
}

/** Fills the screen: a stop's backdrop, or any photo wider than it is tall. */
export const isSheet = (s: Shot): boolean => s.backdrop || s.aspect > 1.15;

/** Splits a stop's photos: those that fill the screen, and the runs of the others between them. */
export function runsOf(shots: readonly Shot[]): Shot[][] {
  const out: Shot[][] = [];
  shots.forEach((s, i) => {
    if (i > 0 && isSheet(s) === isSheet(shots[i - 1]!)) out.at(-1)!.push(s);
    else out.push([s]);
  });
  return out;
}

const LEAD: Record<Mode, number> = { sheet: 0.5, dots: 0.8, road: 0.8, prints: 0.6 };
const GAP: Record<Mode, number> = { sheet: 0.45, dots: 0.6, road: 0.55, prints: 0.34 };
const TAIL: Record<Mode, number> = { sheet: 0.45, dots: 0.55, road: 0.5, prints: 0.5 };

export function buildScore(stops: readonly Stop[]): Score {
  const parts: Part[] = [];
  const stopAt: number[] = [];
  let at = 0;
  const push = <P extends Part>(p: P): P => {
    parts.push(p);
    at = p.to;
    return p;
  };
  push({ kind: "hero", from: 0, to: 1.5 });
  push({ kind: "parts", from: at, to: at + 3.9 });
  let before: Mode | null = null;
  stops.forEach((stop, k) => {
    stopAt.push(at);
    if (k > 0) {
      const near = kmBetween(stops[k - 1]!, stop) < 12;
      const travel = near ? 0.8 : 1.8;
      push({ kind: "ride", stop: k, from: at, arrive: at + travel, to: at + travel + 1.05 });
    }
    runsOf(stop.shots).forEach((shots, r) => {
      const mode = modeOf(shots, before, k === 0 && r === 0);
      if (mode !== "sheet") before = mode;
      let t = at + LEAD[mode];
      const beats = shots.map((shot) => {
        const beat = { shot, at: t, until: t + reading(shot) };
        t = beat.until + GAP[mode];
        return beat;
      });
      const mean = (f: (s: Shot) => number) => shots.reduce((n, s) => n + f(s), 0) / shots.length;
      const leafy = mean((s) => s.green) > 0.24;
      const said = hourOf(shots, stopHour(k, stops.length));
      const hour = leafy && mode === "road" ? Math.min(0.62, Math.max(0.3, said)) : said;
      push({
        kind: "run",
        mode,
        stop: k,
        beats,
        hour,
        place: leafy ? "forest" : hour > 0.8 ? "city" : "open",
        from: at,
        to: t - GAP[mode] + TAIL[mode],
      });
    });
  });
  push({ kind: "end", from: at, to: at + 2.6 });

  const swaps: Swap[] = [];
  let ground: Ground = "road";
  parts.forEach((p, i) => {
    const wants: Ground | null =
      p.kind === "hero" || p.kind === "parts" ? "road"
      : p.kind === "ride" || p.kind === "end" ? "island"
      : p.mode === "sheet" ? null
      : p.mode === "road" ? "road"
      : p.stop === 0 ? ground
      : "island";
    if (wants === null || wants === ground) return;
    const prev = parts[i - 1]!;
    const hidden = prev.kind === "run" && prev.mode === "sheet";
    // Under a photo the swap waits for its last beat; otherwise the clouds close exactly on the seam.
    swaps.push({ at: hidden ? prev.beats.at(-1)!.until - 0.05 : p.from, to: wants, clouds: !hidden });
    ground = wants;
  });
  return { parts, swaps, length: at, stopAt };
}

/**
 * The hour along the scroll, as points to pass through: `[screen, hour]`. It never runs back: a morning after a
 * night is the next day's, `DAY` further on.
 */
export function hoursOf(score: Score, count: number, day: number): [number, number][] {
  const out: [number, number][] = [[0, 0]];
  const pass = (at: number, until: number, hour: number) => {
    let h = hour;
    while (h < out.at(-1)![1] - 0.12) h += day;
    out.push([at, h], [until, h]);
  };
  for (const p of score.parts) {
    if (p.kind === "hero") pass(p.to * 0.5, p.to, 0);
    else if (p.kind === "parts") pass(p.to - 0.2, p.to, 0.05);
    else if (p.kind === "run") pass(p.beats[0]!.at - 0.25, p.beats.at(-1)!.until, p.hour);
    else if (p.kind === "end") pass(p.from + 1, p.to, 1);
    else if (!score.parts.some((r) => r.kind === "run" && r.stop === p.stop)) pass(p.arrive, p.to, stopHour(p.stop, count));
  }
  return out;
}
