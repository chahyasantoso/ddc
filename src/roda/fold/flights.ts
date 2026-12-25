/** How a photo gets from its small place on the page to the large one, and back: folded or bent on the way. */
import type { Move } from "gerak";
import { clamp, mix, type Path, path } from "gerak/moves";
import { io, out, type Pose, seg } from "../curves";
import { assertNever } from "../never";
import { letter, paperPlane } from "./folding";
import type { Shape } from "./sheet";

export const FLIGHTS = ["plane", "letter", "wind"] as const;
export type Flight = (typeof FLIGHTS)[number];

/** A place for a photo: its middle, its width in px, and how it lies there. */
export interface Place {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly rotate: number;
}
export interface Trip {
  readonly flight: Flight;
  readonly from: Place;
  readonly to: Place;
  /** Whether the photo is wider than it is tall. */
  readonly wide: boolean;
  /** The window, in px. */
  readonly W: number;
  readonly H: number;
}

/** How long each takes from the page to the large place, in ms. The way back is shorter: by then you have seen it. */
const LONG: Record<Flight, number> = { plane: 1500, letter: 950, wind: 1650 };
const BACK = 0.62;

/** What happens to a sheet `high` times as high as it is wide. */
export function shapeFor(flight: Flight, high: number): Shape {
  switch (flight) {
    case "plane":
      return { kind: "folds", folding: paperPlane(high) };
    case "letter":
      return { kind: "folds", folding: letter(high) };
    case "wind":
      return { kind: "blows", high };
    default:
      return assertNever(flight);
  }
}

/** The short way round from one angle to another. */
const near = (from: number, to: number) => to + 360 * Math.round((from - to) / 360);
const grow = (a: number, b: number, u: number) => a * (b / a) ** u;

/** Over the page in a loop, and up into its place from below. */
function loop({ from, to, W, H }: Trip): Path {
  const side = from.x < W / 2 ? 1 : -1,
    far = W / 2 + side * W * 0.3,
    top = Math.min(from.y, to.y) - H * 0.16;
  const high = clamp(top, H * 0.08, H * 0.3),
    low = Math.min(to.y + H * 0.34, H * 0.94);
  return path([
    {
      x0: from.x,
      y0: from.y,
      x1: from.x,
      y1: from.y - H * 0.2,
      x2: far - side * W * 0.34,
      y2: high,
      x3: far,
      y3: high + H * 0.1,
    },
    {
      x0: far,
      y0: high + H * 0.1,
      x1: far + side * W * 0.2,
      y1: high + H * 0.26,
      x2: to.x + side * W * 0.1,
      y2: low + H * 0.12,
      x3: to.x,
      y3: low,
    },
    {
      x0: to.x,
      y0: low,
      x1: to.x - side * W * 0.03,
      y1: low - H * 0.05,
      x2: to.x,
      y2: to.y + H * 0.12,
      x3: to.x,
      y3: to.y,
    },
  ]);
}

/** The photo turns over and folds into a plane, flies a loop, and opens where it lands. */
function planeAt(trip: Trip): (u: number) => Pose {
  const { from, to, wide } = trip,
    way = loop(trip),
    ahead = wide ? 0 : 90; // a plane that is not turned points right, or up
  return (u) => {
    const folds = seg(u, 0.04, 0.34),
      flies = io(seg(u, 0.24, 0.86)),
      opens = seg(u, 0.7, 0.98),
      air = io(seg(u, 0.24, 0.4)) * (1 - io(seg(u, 0.68, 0.9)));
    const at = way.sample(flies),
      nose = at.heading + ahead,
      bends = way.sample(Math.min(1, flies + 0.05)).heading - at.heading;
    return {
      x: at.x,
      y: at.y,
      scale: grow(from.w * mix(1, 1.25, out(folds)), to.w, io(seg(u, 0.3, 0.95))),
      rotate: mix(mix(from.rotate, nose, io(seg(u, 0.2, 0.36))), near(nose, to.rotate), io(seg(u, 0.84, 1))),
      // Its back shows while it folds, its picture while it flies.
      turnY: 180 * io(seg(u, 0, 0.14)) + 180 * io(seg(u, 0.3, 0.46)) + clamp(bends * 1.6, -42, 42) * air,
      tiltX: -34 * Math.sin(Math.PI * seg(u, 0.02, 0.4)) - 46 * air + 26 * Math.sin(Math.PI * seg(u, 0.72, 1)),
      fold: opens > 0 ? 1 - io(opens) : folds,
      lift: Math.sin(Math.PI * seg(u, 0, 1)) ** 0.7,
    };
  };
}

/** The photo folds up like a letter, tumbles over in one arc, and opens. */
function letterAt({ from, to, H }: Trip): (u: number) => Pose {
  const side = from.x < to.x ? 1 : -1;
  return (u) => {
    const flies = io(seg(u, 0.12, 0.72)),
      opens = seg(u, 0.44, 0.96);
    return {
      x: mix(from.x, to.x, flies),
      y: mix(from.y, to.y, flies) - Math.sin(Math.PI * flies) * H * 0.12,
      scale: grow(from.w, to.w, io(seg(u, 0.2, 0.9))),
      rotate: mix(from.rotate, to.rotate, io(seg(u, 0.1, 0.9))) + side * 24 * Math.sin(Math.PI * seg(u, 0, 0.85)),
      turnY: side * 360 * io(seg(u, 0.02, 0.7)),
      tiltX: 32 * Math.sin(Math.PI * seg(u, 0.1, 1)),
      fold: opens > 0 ? 1 - io(opens) : io(seg(u, 0, 0.4)),
      lift: Math.sin(Math.PI * seg(u, 0, 1)) ** 0.7,
    };
  };
}

/** The radius of the swirl, in px. */
const swirlOf = ({ W, H }: Trip) => Math.min(W * 0.25, H * 0.22);
/** Where a swirl begins: over the page to `side`, and round from its top, -1, or its bottom, 1, whichever is nearer. */
const swirlFrom = ({ from, W, H }: Trip) => ({ side: from.x < W / 2 ? 1 : -1, end: from.y < H * 0.37 ? -1 : 1 });
/** Across the page, round in one swirl, and into its place. */
function swirl(trip: Trip): Path {
  const { from, to, W, H } = trip,
    { side, end } = swirlFrom(trip),
    r = swirlOf(trip),
    x = W / 2 + side * W * 0.03,
    y = H * 0.37;
  const k = r * 0.5523; // a quarter of a circle as one curve
  const [near, far] = [y + end * r, y - end * r];
  return path([
    { x0: from.x, y0: from.y, x1: mix(from.x, x, 0.35), y1: from.y, x2: x - k * 1.3 * side, y2: near, x3: x, y3: near },
    { x0: x, y0: near, x1: x + k * side, y1: near, x2: x + r * side, y2: y + k * end, x3: x + r * side, y3: y },
    { x0: x + r * side, y0: y, x1: x + r * side, y1: y - k * end, x2: x + k * side, y2: far, x3: x, y3: far },
    { x0: x, y0: far, x1: x - k * 2.2 * side, y1: far, x2: to.x - side * W * 0.24, y2: to.y, x3: to.x, y3: to.y },
  ]);
}

/** A gust lifts the photo by its corner and swirls it round. Then it sinks into its place and smooths out. */
function windAt(trip: Trip): (u: number) => Pose {
  const { from, to, W } = trip,
    { side, end } = swirlFrom(trip),
    way = swirl(trip);
  return (u) => {
    const at = way.sample(mix(seg(u, 0.06, 0.94), io(seg(u, 0.06, 0.94)), 0.75)),
      blows = io(seg(u, 0, 0.16)) * (1 - io(seg(u, 0.7, 1))),
      sinks = Math.sin(Math.PI * 2 * seg(u, 0.66, 1)) * (1 - seg(u, 0.66, 1));
    return {
      x: at.x + side * sinks * W * 0.05,
      y: at.y,
      scale: grow(from.w, to.w, io(seg(u, 0.22, 0.96))),
      // It turns the same way round as it swirls.
      rotate: mix(from.rotate, to.rotate - side * end * 360, io(seg(u, 0.06, 0.94))),
      turnY: side * (360 * io(seg(u, 0.1, 0.78)) + 16 * sinks),
      tiltX: 34 * Math.sin(Math.PI * 2 * seg(u, 0.08, 0.9)) * blows,
      bend: 1.05 * blows + 0.42 * Math.sin(Math.PI * seg(u, 0.62, 1)),
      wave: u * 23,
      curl: 2.3 * Math.sin(Math.PI * seg(u, 0, 0.5)) - 1.3 * Math.sin(Math.PI * seg(u, 0.42, 0.95)),
      axis: 48 + 210 * io(seg(u, 0.1, 0.95)),
      lift: Math.sin(Math.PI * u) ** 0.7,
    };
  };
}

function flightOf(trip: Trip): (u: number) => Pose {
  switch (trip.flight) {
    case "plane":
      return planeAt(trip);
    case "letter":
      return letterAt(trip);
    case "wind":
      return windAt(trip);
    default:
      return assertNever(trip.flight);
  }
}

/** A line that the wind draws in the air, along the way of the photo. */
export interface Streak {
  readonly kind: "streak";
  readonly name: string;
  readonly way: Path;
  /** How far beside the way it runs, and how thick it is, in px. */
  readonly beside: number;
  readonly thick: number;
  /** Where on the way it starts and ends at a share of the flight, as `tail` and `head`. */
  readonly at: (u: number) => Pose;
}
/** How far beside the photo each one runs, as a share of the swirl's radius, and how far behind it. */
const STREAKS = [
  [-0.62, 0.02],
  [-0.24, 0.1],
  [0.2, 0.05],
  [0.52, 0.13],
] as const;
function streaks(trip: Trip): Streak[] {
  const way = swirl(trip);
  return STREAKS.map(([beside, late]) => ({
    kind: "streak",
    name: "streak",
    way,
    beside: beside * swirlOf(trip),
    thick: Math.max(2, trip.to.w * 0.009),
    at: (u) => ({
      z: -1,
      head: mix(0.08, 0.94, io(seg(u, 0.02 + late, 0.8 + late))),
      tail: mix(0.08, 0.94, io(seg(u, 0.12 + late, 0.86 + late))),
    }),
  }));
}
/** What flies along with the photo. */
export function company(trip: Trip): readonly Streak[] {
  switch (trip.flight) {
    case "plane":
    case "letter":
      return [];
    case "wind":
      return streaks(trip);
    default:
      return assertNever(trip.flight);
  }
}

export interface Fly {
  readonly at: (u: number) => Pose;
  readonly ms: number;
  readonly way: "out" | "home";
}
/** What one trip needs. `slow` makes it that many times longer. */
export const flyOut = (trip: Trip, slow = 1): Fly => ({ at: flightOf(trip), ms: LONG[trip.flight] * slow, way: "out" });
export const flyHome = (trip: Trip, slow = 1): Fly => ({
  at: flightOf(trip),
  ms: LONG[trip.flight] * BACK * slow,
  way: "home",
});

/** Moves a sheet along its trip. The way home is the same one, backwards. */
export const fly: Move<Fly> = (t, _start, { at, ms, way }) => {
  if (t > ms) return null;
  const u = t / ms;
  switch (way) {
    case "out":
      return at(u);
    case "home":
      return at(1 - u);
    default:
      return assertNever(way);
  }
};
