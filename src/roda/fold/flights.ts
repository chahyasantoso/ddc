/** How a photo gets from its small place on the page to the large one, and back: folded on the way. */
import type { Move } from "gerak";
import { clamp, mix, type Path, path } from "gerak/moves";
import { io, out, type Pose, seg } from "../curves";
import { assertNever } from "../never";
import { type Folding, letter, paperPlane } from "./folding";

export type Flight = "plane" | "letter";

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
const LONG: Record<Flight, number> = { plane: 1500, letter: 950 };
const BACK = 0.62;

export function foldingFor(flight: Flight, high: number): Folding {
  switch (flight) {
    case "plane":
      return paperPlane(high);
    case "letter":
      return letter(high);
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

function flightOf(trip: Trip): (u: number) => Pose {
  switch (trip.flight) {
    case "plane":
      return planeAt(trip);
    case "letter":
      return letterAt(trip);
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
