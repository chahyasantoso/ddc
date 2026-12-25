/** How a sheet of paper bends in the wind. Pure numbers.
 *
 *  Paper bends but does not stretch. So it always bends about straight lines that run side by side, and here those lines lie at any angle
 *  across the sheet. Cut along them, the sheet is a row of narrow strips that are as good as flat.
 *
 *  A sheet is 1 wide and `high` high, with its middle at 0, x to the right and y up as seen from its back. */
import { RAD } from "../curves";

export type Point = readonly [x: number, y: number];
export interface Space {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** What the wind does to the sheet at one moment. */
export interface Blow {
  /** How steep the waves in the sheet are, in radians. */
  readonly bend: number;
  /** How far the waves have travelled through it, in radians. */
  readonly wave: number;
  /** How far its loose end is rolled up, in radians. */
  readonly curl: number;
  /** The way the waves run, in degrees from the x axis. */
  readonly axis: number;
}
/** One of the lines that the sheet bends about: a point of it, and the way the back of the paper faces there. */
export interface Ridge {
  readonly at: Space;
  readonly normal: Space;
}
export interface Strip {
  /** Its corners on the flat sheet, and where they are now. */
  readonly corners: readonly Point[];
  readonly at: readonly Space[];
  readonly ridges: readonly [Ridge, Ridge];
}
export interface Blown {
  readonly strips: readonly Strip[];
  readonly middle: Space;
  /** The way the ridges run, as a vector of length 1. */
  readonly along: Space;
}

const STRIPS = 22;
/** How many waves there are over a length of 1. */
const WAVES = 0.85;
const TINY = 1e-6;

interface Spot {
  readonly point: Point;
  readonly s: number;
}

/** The sheet's outline, with a corner wherever a ridge crosses it. */
function outline(high: number, far: (p: Point) => number, ridges: readonly number[]): Spot[] {
  const x = 0.5,
    y = high / 2;
  const corners: Point[] = [
    [-x, -y],
    [x, -y],
    [x, y],
    [-x, y],
  ];
  return corners.flatMap((a, i) => {
    const b = corners[(i + 1) % corners.length]!,
      [from, to] = [far(a), far(b)];
    const crossings = ridges
      .map((s) => (s - from) / (to - from || TINY))
      .filter((u) => u > TINY && u < 1 - TINY)
      .sort((p, q) => p - q)
      .map((u): Point => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]);
    return [a, ...crossings].map((point) => ({ point, s: far(point) }));
  });
}

export function blown(high: number, { bend, wave, curl, axis }: Blow): Blown {
  const [dx, dy] = [Math.cos(axis * RAD), Math.sin(axis * RAD)],
    long = Math.abs(dx) + high * Math.abs(dy),
    step = long / STRIPS;
  const far = ([x, y]: Point) => x * dx + y * dy;
  /** How steep the sheet is at a share of its length. Its loose end moves more than the one the wind has hold of. */
  const steep = (share: number) =>
    bend * (0.5 + 0.7 * share) * Math.sin(share * long * WAVES * Math.PI * 2 - wave) + curl * share * share;

  // The sheet from the side: `along` and `z` of each ridge.
  const side = [{ along: -long / 2, z: 0 }];
  for (let i = 0; i < STRIPS; i++) {
    const angle = steep((i + 0.5) / STRIPS),
      last = side[i]!;
    side.push({ along: last.along + Math.cos(angle) * step, z: last.z + Math.sin(angle) * step });
  }
  const ridges = side.map((q, i): Ridge => {
    const angle = steep(i / STRIPS);
    return {
      at: { x: q.along * dx, y: q.along * dy, z: q.z },
      normal: { x: -Math.sin(angle) * dx, y: -Math.sin(angle) * dy, z: Math.cos(angle) },
    };
  });
  const lines = side.map((_, i) => -long / 2 + i * step),
    rim = outline(high, far, lines);
  const strips = lines.slice(0, -1).flatMap((from, i): Strip[] => {
    const mine = rim.filter(({ s }) => s > from - TINY && s < from + step + TINY);
    if (mine.length < 3) return [];
    const [a, b] = [side[i]!, side[i + 1]!];
    const at = mine.map(({ point, s }): Space => {
      const u = (s - from) / step,
        moved = a.along + (b.along - a.along) * u - s;
      return { x: point[0] + moved * dx, y: point[1] + moved * dy, z: a.z + (b.z - a.z) * u };
    });
    return [{ corners: mine.map((m) => m.point), at, ridges: [ridges[i]!, ridges[i + 1]!] }];
  });
  const mean = (key: keyof Space) => ridges.reduce((sum, r) => sum + r.at[key], 0) / ridges.length;
  return { strips, middle: { x: mean("x"), y: mean("y"), z: mean("z") }, along: { x: -dy, y: dx, z: 0 } };
}
