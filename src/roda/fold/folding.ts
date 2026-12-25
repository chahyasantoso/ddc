/** How a sheet of paper folds. Pure numbers.
 *
 *  A sheet is 1 wide and `high` high, with its middle at 0, x to the right and y up as seen from its back. Folds go towards the back, so the
 *  picture stays outside. */
import { RAD, seg } from "../curves";

export type Point = readonly [x: number, y: number];
export interface Space {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** What lies on one side of a straight crease turns about it. */
export interface Fold {
  /** A point on the crease, and the way it runs, as a vector of length 1. */
  readonly through: Point;
  readonly runs: Point;
  /** Which side moves: 1 is the one to the right of the way it runs. */
  readonly side: 1 | -1;
  /** How far it turns, in degrees: 180 ends flat on the rest of the sheet, and below 0 it turns towards the picture. */
  readonly turn: number;
  /** When it turns, as shares of the whole folding. A fold may start before the last one ends only if neither crosses the other. */
  readonly from: number;
  readonly to: number;
}

/** A piece of the sheet that stays flat while the sheet folds. */
export interface Facet {
  /** Its corners on the flat sheet. */
  readonly corners: readonly Point[];
  /** The folds that move it, in order. */
  readonly moves: readonly Fold[];
  /** What lies on what in a stack of facets: the higher, the further on the back's side. */
  readonly layer: number;
  readonly area: number;
}
/** The facets that lie flat on each other once all flat folds are done: a wing, say. */
export interface Leaf {
  readonly moves: readonly Fold[];
  readonly facets: readonly Facet[];
}
export interface Folding {
  readonly high: number;
  readonly leaves: readonly Leaf[];
}

const isFlat = (f: Fold) => f.turn === 180;
/** How far a point lies on the side of a crease that moves. */
const beyond = ({ through: [x0, y0], runs: [dx, dy], side }: Fold, [x, y]: Point) =>
  side * ((x - x0) * dy - (y - y0) * dx);
const mirrored = (f: Fold, p: Point): Point => {
  const far = 2 * beyond(f, p) * f.side;
  return [p[0] - far * f.runs[1], p[1] + far * f.runs[0]];
};
const between = (a: Point, b: Point, u: number): Point => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
const areaOf = (corners: readonly Point[]) =>
  Math.abs(
    corners.reduce((sum, [x, y], i) => {
      const [nx, ny] = corners[(i + 1) % corners.length]!;
      return sum + x * ny - nx * y;
    }, 0),
  ) / 2;

/** A facet in the making: `now` is where its corners lie once the folds so far are done. */
interface Piece {
  readonly corners: readonly Point[];
  readonly now: readonly Point[];
  readonly moves: readonly Fold[];
  readonly layer: number;
}
const TINY = 1e-6;

/** The part of a piece on one side of a crease, if there is any. */
function part(piece: Piece, fold: Fold, way: 1 | -1): Piece | undefined {
  const corners: Point[] = [],
    now: Point[] = [];
  piece.now.forEach((a, i) => {
    const j = (i + 1) % piece.now.length,
      b = piece.now[j]!,
      da = way * beyond(fold, a),
      db = way * beyond(fold, b);
    if (da >= -TINY) {
      corners.push(piece.corners[i]!);
      now.push(a);
    }
    if ((da > TINY && db < -TINY) || (da < -TINY && db > TINY)) {
      const u = da / (da - db);
      corners.push(between(piece.corners[i]!, piece.corners[j]!, u));
      now.push(between(a, b, u));
    }
  });
  return areaOf(corners) > TINY ? { ...piece, corners, now } : undefined;
}

/** Cuts the sheet into the facets that these folds make of it. */
export function createFolding(high: number, folds: readonly Fold[]): Folding {
  const x = 0.5,
    y = high / 2;
  const sheet: Point[] = [
    [-x, -y],
    [x, -y],
    [x, y],
    [-x, y],
  ];
  let pieces: Piece[] = [{ corners: sheet, now: sheet, moves: [], layer: 0 }];
  for (const fold of folds) {
    const rest = pieces.flatMap((p) => part(p, fold, -1) ?? []),
      moved = pieces.flatMap((p) => part(p, fold, 1) ?? []);
    const top = Math.max(...pieces.map((p) => p.layer)) + 1,
      highest = Math.max(...moved.map((p) => p.layer));
    pieces = [
      ...rest,
      ...moved.map((p) => ({
        ...p,
        moves: [...p.moves, fold],
        // What is folded over ends on top, upside down.
        ...(isFlat(fold) ? { now: p.now.map((q) => mirrored(fold, q)), layer: top + highest - p.layer } : {}),
      })),
    ];
  }
  const leaves = new Map<string, { moves: readonly Fold[]; facets: Facet[] }>();
  for (const { corners, moves, layer } of pieces) {
    const raised = moves.filter((f) => !isFlat(f)),
      key = raised.map((f) => folds.indexOf(f)).join();
    const leaf = leaves.get(key) ?? { moves: raised, facets: [] };
    leaf.facets.push({ corners, moves, layer, area: areaOf(corners) });
    leaves.set(key, leaf);
  }
  return { high, leaves: [...leaves.values()] };
}

/** Where a point of the sheet is when `done` of the folding is done, 0 to 1. */
export function folded(point: Point, moves: readonly Fold[], done: number): Space {
  let [x, y] = point,
    z = 0;
  for (const fold of moves) {
    const angle = fold.turn * seg(done, fold.from, fold.to) * RAD,
      out = beyond(fold, [x, y]);
    const next = out * Math.cos(angle) - z * Math.sin(angle);
    z = out * Math.sin(angle) + z * Math.cos(angle);
    const by = (next - out) * fold.side;
    x += by * fold.runs[1];
    y -= by * fold.runs[0];
  }
  return { x, y, z };
}

// --- The two ways to fold a photo ---------------------------------------------------------------------------------------------------

const towards = (degrees: number): Point => [Math.sin(degrees * RAD), -Math.cos(degrees * RAD)];
/** Both halves of a fold that is the same left and right of the middle. `degrees` is how far each crease runs from it. */
const pair = (nose: Point, degrees: number, turn: number, from: number, to: number): Fold[] =>
  ([1, -1] as const).map((s) => ({ through: nose, runs: towards(s * degrees), side: -s as 1 | -1, turn, from, to }));

/** A quarter turn, from the top of the sheet to what is its right side as seen from the picture. */
const aside = ([x, y]: Point): Point => [-y, x];

/** A paper plane. Its nose is at the top of the sheet, or at the right of one that is wider than it is high. The keel hangs on the
 *  back's side, so the picture is on the wings. */
export function paperPlane(high: number): Folding {
  const nose: Point = [0, Math.max(1, high) / 2];
  const folds = [
    ...pair(nose, 45, 180, 0, 0.36),
    ...pair(nose, 22.5, 180, 0.36, 0.7),
    ...pair(nose, 7, 74, 0.7, 1),
    ...pair(nose, 0, -80, 0.7, 1),
  ];
  return createFolding(
    high,
    high < 1 ? folds.map((f) => ({ ...f, through: aside(f.through), runs: aside(f.runs) })) : folds,
  );
}

/** A letter: the sides fold in, one over the other, and then the top comes down. */
export function letter(high: number): Folding {
  const third = 1 / 6;
  return createFolding(high, [
    { through: [third, 0], runs: [0, 1], side: 1, turn: 180, from: 0, to: 0.42 },
    { through: [-third, 0], runs: [0, 1], side: -1, turn: 180, from: 0.2, to: 0.62 },
    { through: [0, 0], runs: [1, 0], side: -1, turn: 180, from: 0.62, to: 1 },
  ]);
}
