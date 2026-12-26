/** The sheets of paper that the wheel rolls in, and what happens to things it runs into on the way. Pure numbers. */
import { knocked, type Pose, seg } from "./curves";
import { assertNever } from "../lib/assertNever";
import type { Plan } from "./plan";
import { V } from "./timeline";

/** The grounds that a wheel rolls in. */
export type Ground = "coral" | "night" | "market" | "jungle";
export type Way = "right" | "left" | "down";
/** The way the wheel goes, and how long it takes. */
export const ROLLS: Record<Ground, { way: Way; long: number }> = {
  coral: { way: "right", long: 52 },
  night: { way: "left", long: 56 },
  market: { way: "down", long: 52 },
  jungle: { way: "right", long: 58 },
};

/** Where the wheel, and with it the edge of the new sheet, is while the sheet rolls in: an x, or a y for the one that comes down. */
export function sheetAt(p: Plan, k: Ground, v: number): number {
  const { way, long } = ROLLS[k];
  const u = seg(v, V[k], V[k] + long),
    start = p.roll * 1.2,
    wide = p.W + p.roll * 2.4;
  switch (way) {
    case "right":
      return -start + wide * u;
    case "left":
      return p.W + start - wide * u;
    case "down":
      return -start + (p.tall + p.roll * 2.4) * u;
    default:
      return assertNever(way);
  }
}

/** How far sheet `k` is off its place. Its rolled edge ends up just outside the page. */
export function sheetOff(p: Plan, k: Ground, v: number): Pose {
  const { way } = ROLLS[k],
    at = sheetAt(p, k, v);
  switch (way) {
    case "right":
      return { x: Math.min(0, at - p.W - 40) };
    case "left":
      return { x: Math.max(0, at + 40) };
    case "down":
      return { y: Math.min(0, at - p.tall - 40) };
    default:
      return assertNever(way);
  }
}

/** When the wheel in front of sheet `k` reaches a place. */
export function reach(p: Plan, k: Ground, x: number, y: number): number {
  const { way, long } = ROLLS[k],
    r = p.roll * 1.2;
  const share = () => {
    switch (way) {
      case "right":
        return (x + r) / (p.W + 2 * r);
      case "left":
        return (p.W + r - x) / (p.W + 2 * r);
      case "down":
        return (y + r) / (p.tall + 2 * r);
      default:
        return assertNever(way);
    }
  };
  return V[k] + share() * long;
}

/** How far something at a place has woken in the wake of the wheel in front of sheet `k`, a little after it went by. */
export const inWake =
  (p: Plan, k: Ground) =>
  (v: number, x: number, y: number, late: number, len: number): number => {
    const from = reach(p, k, x, y) + 7 + late;
    return seg(v, from, from + len);
  };

/** Thrown by the wheel of sheet `k`: on along its way, or out to both sides when it comes down the page. */
export function thrown(p: Plan, k: Ground, x: number, y: number, v: number, i: number): Pose {
  const { way } = ROLLS[k];
  const side = () => {
    switch (way) {
      case "right":
        return 1;
      case "left":
        return -1;
      case "down":
        return x < p.W / 2 ? -1 : 1;
      default:
        return assertNever(way);
    }
  };
  const hit = reach(p, k, x, y) - ((p.roll * 0.7) / p.W) * 40;
  return knocked(v >= V[k] ? seg(v, hit, hit + 27) : 0, side(), p.H, i);
}

/** How paper leaves when sheet `k` rolls over its scene. It is level `over` from then on. */
export const swept = (p: Plan, k: Ground, over: number, v: number, x: number, y: number, i: number): Pose =>
  v < V[k] ? {} : { ...thrown(p, k, x, y, v, i), z: over };
