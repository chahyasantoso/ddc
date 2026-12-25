/** How a photo gets from its small place on the page to the large one, and back: a gust takes it round the page. */
import type { Move } from "gerak";
import { mix, type Path, path } from "gerak/moves";
import { io, type Pose, seg } from "../curves";
import type { Streak } from "./sheet";

/** A place for a photo: its middle, its width in px, and how it stands there, in degrees. */
export interface Place {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly rotate: number;
  readonly tiltX: number;
  readonly turnY: number;
}
export interface Trip {
  readonly from: Place;
  readonly to: Place;
  /** The window, in px. */
  readonly W: number;
  readonly H: number;
}

/** How long it takes from the page to the large place, and back, in ms. By the way back you have seen it. */
export const OUT = 1650;
export const HOME = 1020;

const grow = (a: number, b: number, u: number) => a * (b / a) ** u;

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
export function blownAlong(trip: Trip): (u: number) => Pose {
  const { from, to, W } = trip,
    { side, end } = swirlFrom(trip),
    way = swirl(trip);
  return (u) => {
    const at = way.sample(mix(seg(u, 0.06, 0.94), io(seg(u, 0.06, 0.94)), 0.75)),
      blows = io(seg(u, 0, 0.16)) * (1 - io(seg(u, 0.7, 1))),
      sinks = Math.sin(Math.PI * 2 * seg(u, 0.66, 1)) * (1 - seg(u, 0.66, 1)),
      stands = 1 - io(seg(u, 0, 0.24)); // as it did on the page
    return {
      x: at.x + side * sinks * W * 0.05,
      y: at.y,
      scale: grow(from.w, to.w, io(seg(u, 0.22, 0.96))),
      // It turns the same way round as it swirls.
      rotate: mix(from.rotate, to.rotate - side * end * 360, io(seg(u, 0.06, 0.94))),
      turnY: from.turnY * stands + side * (360 * io(seg(u, 0.1, 0.78)) + 16 * sinks),
      tiltX: from.tiltX * stands + 34 * Math.sin(Math.PI * 2 * seg(u, 0.08, 0.9)) * blows,
      bend: 1.05 * blows + 0.42 * Math.sin(Math.PI * seg(u, 0.62, 1)),
      wave: u * 23,
      curl: 2.3 * Math.sin(Math.PI * seg(u, 0, 0.5)) - 1.3 * Math.sin(Math.PI * seg(u, 0.42, 0.95)),
      axis: 48 + 210 * io(seg(u, 0.1, 0.95)),
      lift: Math.sin(Math.PI * u) ** 0.7,
    };
  };
}

/** How far beside the photo each line of the wind runs, as a share of the swirl's radius, and how far behind it. */
const STREAKS = [
  [-0.62, 0.02],
  [-0.24, 0.1],
  [0.2, 0.05],
  [0.52, 0.13],
] as const;
/** The lines that go along with the photo, and the pose of each at a share of the flight. */
export const streaks = (trip: Trip): { readonly streak: Streak; readonly at: (u: number) => Pose }[] => {
  const way = swirl(trip);
  return STREAKS.map(([beside, late]) => ({
    streak: {
      kind: "streak",
      name: "streak",
      way,
      beside: beside * swirlOf(trip),
      thick: Math.max(2, trip.to.w * 0.009),
    },
    at: (u) => ({
      z: -1,
      head: mix(0.08, 0.94, io(seg(u, 0.02 + late, 0.8 + late))),
      tail: mix(0.08, 0.94, io(seg(u, 0.12 + late, 0.86 + late))),
    }),
  }));
};

export interface Fly {
  /** The pose at a share of the flight: 0 is on the page, 1 is the large place. */
  readonly at: (u: number) => Pose;
  readonly from: number;
  readonly to: number;
  readonly ms: number;
}
export const fly: Move<Fly> = (t, _start, { at, from, to, ms }) => (t > ms ? null : at(mix(from, to, t / ms)));
