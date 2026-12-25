/** Draws a folded sheet of paper on a canvas: each facet with its piece of the photo or the white of the back, lit by how it stands. */
import { clamp } from "gerak/moves";
import { type Pose, RAD } from "../curves";
import { type Facet, folded, type Folding, type Leaf, type Space } from "./folding";

/** A photo with its white edge, as a sheet that can fold. */
export interface Sheet {
  readonly name: string;
  readonly picture: HTMLCanvasElement;
  readonly folding: Folding;
}

/** How far the eye is from the sheet, in widths of it. */
const EYE = 3.4;
const BACK = "#f4ecd9";
/** Where the light comes from: the left, above and in front. */
const LIGHT = { x: -0.36, y: 0.5, z: 0.79 };
const SHADOW = "rgba(20,12,4,.085)";
/** Px that a facet is drawn larger all round, so that no gap shows between two of them. */
const OVERLAP = 0.7;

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

interface Shown {
  readonly facet: Facet;
  readonly at: readonly Seen[];
  /** The way it faces, turned towards the eye, and which side the eye sees. */
  readonly normal: Space;
  readonly side: "picture" | "back";
}

/** Which way round the corners run, as seen: positive is clockwise. */
const winding = (at: readonly Seen[]) =>
  at.reduce((sum, p, i) => {
    const q = at[(i + 1) % at.length]!;
    return sum + p.x * q.y - q.x * p.y;
  }, 0);

function trace(c: CanvasRenderingContext2D, at: readonly Seen[], more: number) {
  const mx = at.reduce((s, p) => s + p.x, 0) / at.length,
    my = at.reduce((s, p) => s + p.y, 0) / at.length;
  at.forEach((p, i) => {
    const far = Math.hypot(p.x - mx, p.y - my) || 1,
      k = 1 + more / far;
    c[i ? "lineTo" : "moveTo"](mx + (p.x - mx) * k, my + (p.y - my) * k);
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

function drawFacet(c: CanvasRenderingContext2D, { picture, folding }: Sheet, shown: Shown, px: number) {
  const { at, facet, normal, side } = shown,
    more = OVERLAP * px;
  switch (side) {
    case "back":
      c.fillStyle = BACK;
      c.beginPath();
      trace(c, at, more);
      c.fill();
      break;
    case "picture": {
      // The sheet's x runs to the left as seen from the picture's side.
      const from = facet.corners.map(([x, y]) => ({
        x: (0.5 - x) * picture.width,
        y: (0.5 - y / folding.high) * picture.height,
      }));
      for (let i = 1; i < at.length - 1; i++) {
        const three = [at[0]!, at[i]!, at[i + 1]!];
        c.save();
        c.beginPath();
        trace(c, three, more);
        c.clip();
        lay(c, [from[0]!, from[i]!, from[i + 1]!], three);
        c.drawImage(picture, 0, 0);
        c.restore();
      }
      break;
    }
  }
  // Light falls on it as on the flat photo when it faces the eye; less than that darkens it, and more brightens it a little.
  const light = (normal.x * LIGHT.x + normal.y * LIGHT.y + normal.z * LIGHT.z) / LIGHT.z - 1;
  c.fillStyle =
    light < 0 ? `rgba(23,16,6,${clamp(-light * 0.42, 0, 0.5)})` : `rgba(255,255,255,${clamp(light * 0.45, 0, 0.3)})`;
  c.beginPath();
  trace(c, at, more);
  c.fill();
}

/** `fold` is how much of the folding is done, `tiltX` and `turnY` turn the sheet in degrees, `lift` is how far it is over the page. The
 *  writer has moved, turned and scaled the canvas already, so that the sheet is 1 wide. */
export function drawSheet(c: CanvasRenderingContext2D, sheet: Sheet, pose: Pose) {
  const { fold = 0, tiltX = 0, turnY = 0, lift = 0, scale = 1, rotate = 0 } = pose,
    { folding } = sheet,
    px = 1 / scale;
  const view = createView(tiltX, turnY, middleOf(folding, fold));
  const show = (facet: Facet): Shown => {
    const at = facet.corners.map((corner) => view.place(folded(corner, facet.moves, fold))),
      n = facing(at); // out of the back's side
    const back = n.z * EYE > n.x * at[0]!.x + n.y * at[0]!.y + n.z * at[0]!.z;
    return {
      facet,
      at: at.map(view.see),
      normal: back ? n : { x: -n.x, y: -n.y, z: -n.z },
      side: back ? "back" : "picture",
    };
  };
  /** A leaf from its far side to its near one, and how near its middle is. */
  const stack = ({ moves, facets }: Leaf) => {
    const flat: Space[] = (
        [
          [0, 0],
          [1, 0],
          [0, 1],
        ] as const
      ).map((p) => view.place(folded(p, moves, fold))),
      n = facing(flat),
      up = n.x * -flat[0]!.x + n.y * -flat[0]!.y + n.z * (EYE - flat[0]!.z) > 0 ? 1 : -1;
    const near = average(facets.flatMap((f) => f.corners.map((p) => view.place(folded(p, f.moves, fold))))).z;
    return { near, facets: [...facets].sort((a, b) => up * (a.layer - b.layer)).map(show) };
  };
  const shown = folding.leaves
    .map(stack)
    .sort((a, b) => a.near - b.near)
    .flatMap((s) => s.facets);

  // One soft shadow for the whole sheet: a few flat ones over each other.
  const down = -rotate * RAD,
    far = 0.02 + lift * 0.16;
  c.fillStyle = SHADOW;
  for (const blur of [0, 0.02, 0.045]) {
    c.save();
    c.translate(-Math.sin(down) * far, Math.cos(down) * far);
    c.beginPath();
    for (const { at } of shown) trace(c, winding(at) > 0 ? at : [...at].reverse(), blur * (0.4 + lift));
    c.fill();
    c.restore();
  }
  for (const one of shown) drawFacet(c, sheet, one, px);
}
