/** Draws a folded or a bent sheet of paper on a canvas: each piece of it with its part of the photo or the white of the back, lit by how
 *  it stands. */
import { clamp, mix } from "gerak/moves";
import { type Pose, RAD } from "../curves";
import { assertNever } from "../never";
import type { Streak } from "./flights";
import { type Facet, folded, type Folding, type Leaf, type Point, type Space } from "./folding";
import { blown, type Ridge, type Strip } from "./wind";

/** What can happen to a sheet on its way. */
export type Shape =
  | { readonly kind: "folds"; readonly folding: Folding }
  | { readonly kind: "blows"; readonly high: number };
/** A photo with its white edge, as a sheet that can fold or bend. */
export interface Sheet {
  readonly kind: "sheet";
  readonly name: string;
  readonly picture: HTMLCanvasElement;
  readonly shape: Shape;
}

/** How far the eye is from the sheet, in widths of it. */
const EYE = 3.4;
const BACK = [244, 236, 217] as const;
/** Where the light comes from: the left, above and in front. */
const LIGHT = { x: -0.36, y: 0.5, z: 0.79 };
const SHADOW = "rgba(20,12,4,.085)";
/** Px that a piece is drawn larger all round, so that no gap shows between two of them. */
const OVERLAP = 0.7;
/** Farther from its middle than any part of a sheet gets, in widths of it. */
const REACH = 3;

interface Seen {
  readonly x: number;
  readonly y: number;
}

/** Turns the sheet and looks at it. At 0 and 0 its picture faces the eye. */
function createView(tiltX: number, turnY: number, middle: Space) {
  const a = (180 + turnY) * RAD,
    b = tiltX * RAD;
  const [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
  const turn = ({ x, y, z }: Space): Space => {
    const along = z * ca - x * sa;
    return { x: x * ca + z * sa, y: y * cb - along * sb, z: y * sb + along * cb };
  };
  return {
    turn,
    place: ({ x, y, z }: Space) => turn({ x: x - middle.x, y: y - middle.y, z: z - middle.z }),
    /** Where a place shows, with y down as on the page. */
    see: ({ x, y, z }: Space): Seen => ({ x: (x * EYE) / (EYE - z), y: (-y * EYE) / (EYE - z) }),
  };
}

const minus = (a: Space, b: Space): Space => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
/** The way a flat piece faces, as a vector of length 1. */
function facing([a, b, c]: readonly Space[]): Space {
  const u = minus(b!, a!),
    v = minus(c!, a!);
  const n = { x: u.y * v.z - u.z * v.y, y: u.z * v.x - u.x * v.z, z: u.x * v.y - u.y * v.x },
    long = Math.hypot(n.x, n.y, n.z) || 1;
  return { x: n.x / long, y: n.y / long, z: n.z / long };
}
const average = (points: readonly Space[]): Space => {
  const n = points.length,
    sum = points.reduce((s, p) => ({ x: s.x + p.x, y: s.y + p.y, z: s.z + p.z }));
  return { x: sum.x / n, y: sum.y / n, z: sum.z / n };
};
/** The middle of the paper, wherever it is folded to: the sheet turns about it. */
function middleOf({ leaves, high }: Folding, done: number): Space {
  const sum = { x: 0, y: 0, z: 0 };
  for (const { corners, moves, area } of leaves.flatMap((l) => l.facets)) {
    const at = average(corners.map((c) => folded(c, moves, done))),
      share = area / high;
    sum.x += at.x * share;
    sum.y += at.y * share;
    sum.z += at.z * share;
  }
  return sum;
}

type Side = "picture" | "back";
/** How bright a piece is: 0 is as bright as the flat photo, below that it is darker. */
type Light =
  | { readonly kind: "even"; readonly light: number }
  /** From one place on the canvas to another. */
  | { readonly kind: "round"; readonly from: Seen; readonly to: Seen; readonly lights: readonly [number, number] };
/** A flat piece of the sheet as the eye sees it. */
interface Piece {
  /** Its corners on the flat sheet, and on the canvas. */
  readonly corners: readonly Point[];
  readonly at: readonly Seen[];
  readonly side: Side;
  readonly light: Light;
}
type View = ReturnType<typeof createView>;

/** Which side of a piece the eye sees, when its back faces along `n`. */
const sideOf = (n: Space, at: Space): Side => (n.z * EYE > n.x * at.x + n.y * at.y + n.z * at.z ? "back" : "picture");
/** The light on the side that the eye sees. */
function lightOn(side: Side, { x, y, z }: Space): number {
  const falls = (x * LIGHT.x + y * LIGHT.y + z * LIGHT.z) / LIGHT.z;
  return (side === "back" ? falls : -falls) - 1;
}

/** Which way round the corners run, as seen: positive is clockwise. */
const winding = (at: readonly Seen[]) =>
  at.reduce((sum, p, i) => {
    const q = at[(i + 1) % at.length]!;
    return sum + p.x * q.y - q.x * p.y;
  }, 0);

/** Draws the outline of a piece, `more` larger on every side. */
function trace(c: CanvasPath, at: readonly Seen[], more: number) {
  const out = winding(at) > 0 ? 1 : -1;
  /** The way out of the piece over the edge that starts at corner i. */
  const way = (i: number): Seen => {
    const [p, q] = [at[i % at.length]!, at[(i + 1) % at.length]!],
      long = Math.hypot(q.x - p.x, q.y - p.y) || 1;
    return { x: (out * (q.y - p.y)) / long, y: (out * (p.x - q.x)) / long };
  };
  at.forEach((p, i) => {
    const [a, b] = [way(i + at.length - 1), way(i)],
      k = more / Math.max(0.3, 1 + a.x * b.x + a.y * b.y);
    c[i ? "lineTo" : "moveTo"](p.x + (a.x + b.x) * k, p.y + (a.y + b.y) * k);
  });
  c.closePath();
}

/** Lays three corners of the picture over three places. */
function lay(c: CanvasRenderingContext2D, from: readonly Seen[], to: readonly Seen[]) {
  const [a, b, d] = from as [Seen, Seen, Seen],
    [p, q, r] = to as [Seen, Seen, Seen];
  const ux = b.x - a.x,
    uy = b.y - a.y,
    vx = d.x - a.x,
    vy = d.y - a.y,
    det = ux * vy - uy * vx;
  const xx = ((q.x - p.x) * vy - (r.x - p.x) * uy) / det,
    xy = ((r.x - p.x) * ux - (q.x - p.x) * vx) / det,
    yx = ((q.y - p.y) * vy - (r.y - p.y) * uy) / det,
    yy = ((r.y - p.y) * ux - (q.y - p.y) * vx) / det;
  c.transform(xx, yx, xy, yy, p.x - xx * a.x - xy * a.y, p.y - yx * a.x - yy * a.y);
}

/** Shade or a little shine, as a colour that is laid over the paper: red, green and blue, and how much of it. */
const veil = (light: number) =>
  light < 0
    ? { over: [23, 16, 6], much: clamp(-light * 0.42, 0, 0.5) }
    : { over: [255, 255, 255], much: clamp(light * 0.45, 0, 0.3) };
const onPicture = (light: number) => {
  const { over, much } = veil(light);
  return `rgba(${over.join()},${much.toFixed(3)})`;
};
const onBack = (light: number) => {
  const { over, much } = veil(light);
  return `rgb(${BACK.map((n, i) => Math.round(mix(n, over[i]!, much))).join()})`;
};
function fillFor(c: CanvasRenderingContext2D, light: Light, paint: (light: number) => string): string | CanvasGradient {
  switch (light.kind) {
    case "even":
      return paint(light.light);
    case "round": {
      const { from, to, lights } = light,
        fill = c.createLinearGradient(from.x, from.y, to.x, to.y);
      lights.forEach((one, i) => fill.addColorStop(i, paint(one)));
      return fill;
    }
    default:
      return assertNever(light);
  }
}

/** Light and paper go on in one go, so that no line shows where two pieces overlap. */
function drawPiece(c: CanvasRenderingContext2D, picture: HTMLCanvasElement, piece: Piece, px: number) {
  const { at, corners, side, light } = piece,
    more = OVERLAP * px,
    high = picture.height / picture.width;
  switch (side) {
    case "back":
      c.fillStyle = fillFor(c, light, onBack);
      c.beginPath();
      trace(c, at, more);
      c.fill();
      return;
    case "picture": {
      const shade = fillFor(c, light, onPicture);
      // The sheet's x runs to the left as seen from the picture's side.
      const from = corners.map(([x, y]) => ({ x: (0.5 - x) * picture.width, y: (0.5 - y / high) * picture.height }));
      for (let i = 1; i < at.length - 1; i++) {
        const three = [at[0]!, at[i]!, at[i + 1]!];
        if (Math.abs(winding(three)) < px * px) continue; // too narrow to see
        const outline = new Path2D();
        trace(outline, three, more);
        c.save();
        c.clip(outline);
        c.save();
        lay(c, [from[0]!, from[i]!, from[i + 1]!], three);
        c.drawImage(picture, 0, 0);
        c.restore();
        c.fillStyle = shade;
        c.fillRect(-REACH, -REACH, 2 * REACH, 2 * REACH);
        c.restore();
      }
      return;
    }
    default:
      assertNever(side);
  }
}

// --- A folded sheet -------------------------------------------------------------------------------------------------------------------

/** The pieces of a folded sheet, the farthest first. */
function foldedPieces(folding: Folding, pose: Pose): Piece[] {
  const { fold = 0, tiltX = 0, turnY = 0 } = pose,
    view = createView(tiltX, turnY, middleOf(folding, fold));
  const show = ({ corners, moves }: Facet): Piece => {
    const at = corners.map((corner) => view.place(folded(corner, moves, fold))),
      n = facing(at),
      side = sideOf(n, at[0]!);
    return { corners, at: at.map(view.see), side, light: { kind: "even", light: lightOn(side, n) } };
  };
  /** A leaf from its far side to its near one, and how near its middle is. */
  const stack = ({ moves, facets }: Leaf) => {
    const flat = (
      [
        [0, 0],
        [1, 0],
        [0, 1],
      ] as const
    ).map((p) => view.place(folded(p, moves, fold)));
    const up = sideOf(facing(flat), flat[0]!) === "back" ? 1 : -1,
      near = average(facets.flatMap((f) => f.corners.map((p) => view.place(folded(p, f.moves, fold))))).z;
    return { near, pieces: [...facets].sort((a, b) => up * (a.layer - b.layer)).map(show) };
  };
  return folding.leaves
    .map(stack)
    .sort((a, b) => a.near - b.near)
    .flatMap((s) => s.pieces);
}

// --- A sheet in the wind ----------------------------------------------------------------------------------------------------------------

/** The light across a strip, from the one ridge to the other. */
function lightAcross(view: View, side: Side, [a, b]: Strip["ridges"], along: Space): Light {
  const see = ({ at }: Ridge, by = 0) =>
    view.see(view.place({ x: at.x + along.x * by, y: at.y + along.y * by, z: at.z + along.z * by }));
  const lights = [a, b].map(({ normal }) => lightOn(side, view.turn(normal))) as [number, number];
  const [from, to, next] = [see(a), see(b), see(a, 0.2)],
    long = Math.hypot(next.x - from.x, next.y - from.y) || 1,
    across = { x: -(next.y - from.y) / long, y: (next.x - from.x) / long };
  // The light runs square to the ridges, also where the strip is seen at a slant.
  const wide = (to.x - from.x) * across.x + (to.y - from.y) * across.y;
  return Math.abs(wide) < 1e-4
    ? { kind: "even", light: (lights[0] + lights[1]) / 2 }
    : { kind: "round", from, to: { x: from.x + across.x * wide, y: from.y + across.y * wide }, lights };
}

/** The pieces of a sheet in the wind, the farthest first. */
function blownPieces(high: number, pose: Pose): Piece[] {
  const { bend = 0, wave = 0, curl = 0, axis = 0, tiltX = 0, turnY = 0 } = pose,
    { strips, middle, along } = blown(high, { bend, wave, curl, axis }),
    view = createView(tiltX, turnY, middle);
  return strips
    .map((strip) => {
      const at = strip.at.map(view.place),
        side = sideOf(facing(at), at[0]!);
      const near = average(strip.ridges.map((r) => view.place(r.at))).z;
      return {
        near,
        piece: {
          corners: strip.corners,
          at: at.map(view.see),
          side,
          light: lightAcross(view, side, strip.ridges, along),
        },
      };
    })
    .sort((a, b) => a.near - b.near)
    .map((s) => s.piece);
}

function piecesOf(shape: Shape, pose: Pose): Piece[] {
  switch (shape.kind) {
    case "folds":
      return foldedPieces(shape.folding, pose);
    case "blows":
      return blownPieces(shape.high, pose);
    default:
      return assertNever(shape);
  }
}

const STREAK = "rgba(255,250,240,.75)";
const STEPS = 20;
/** `tail` and `head` are where it starts and ends on its way. */
function drawStreak(c: CanvasRenderingContext2D, { way, beside, thick }: Streak, { head = 0, tail = 0 }: Pose) {
  if (head - tail < 0.004) return;
  c.strokeStyle = STREAK;
  c.lineWidth = thick;
  c.lineCap = "round";
  c.beginPath();
  for (let i = 0; i <= STEPS; i++) {
    const { x, y, heading } = way.sample(tail + ((head - tail) * i) / STEPS),
      a = heading * RAD;
    c[i ? "lineTo" : "moveTo"](x - Math.sin(a) * beside, y + Math.cos(a) * beside);
  }
  c.stroke();
}

/** Everything that the gallery's canvas shows. */
export function drawInAir(c: CanvasRenderingContext2D, thing: Sheet | Streak, pose: Pose) {
  switch (thing.kind) {
    case "sheet":
      return drawSheet(c, thing, pose);
    case "streak":
      return drawStreak(c, thing, pose);
    default:
      return assertNever(thing);
  }
}

/** `tiltX` and `turnY` turn the sheet in degrees, and `lift` is how far it is over the page. `fold` is how much of the folding is done; a
 *  sheet in the wind has the numbers of `Blow` instead. The writer has moved, turned and scaled the canvas already, so that the sheet is
 *  1 wide. */
function drawSheet(c: CanvasRenderingContext2D, { picture, shape }: Sheet, pose: Pose) {
  const { lift = 0, scale = 1, rotate = 0 } = pose,
    pieces = piecesOf(shape, pose),
    px = 1 / scale;
  // One soft shadow for the whole sheet: a few flat ones over each other.
  const down = -rotate * RAD,
    far = 0.02 + lift * 0.16;
  c.fillStyle = SHADOW;
  for (const wider of [1, 1.03, 1.065]) {
    c.save();
    c.translate(-Math.sin(down) * far, Math.cos(down) * far);
    c.scale(wider, wider);
    c.beginPath();
    for (const { at } of pieces) trace(c, winding(at) > 0 ? at : [...at].reverse(), px);
    c.fill();
    c.restore();
  }
  for (const piece of pieces) drawPiece(c, picture, piece, px);
}
