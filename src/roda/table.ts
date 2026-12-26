/** The turning table of NASGOR: the plate in the middle, and the photos in a ring around it. All of it shares one axis and one point of
 *  view, so each photo is bent exactly as far as the ring it stands on. Pure numbers. */
import { clamp } from "gerak/moves";
import { eyeDistance, io, RAD, seg } from "./curves";
import { V } from "./timeline";

/** Its place on the page and its sizes, in px. */
export interface Table {
  /** The middle of the round cloth that it stands on. */
  readonly x: number;
  readonly y: number;
  readonly cloth: number;
  /** How far from the axis the photos stand, and how wide each one is. */
  readonly ring: number;
  readonly card: number;
  /** The radius of the plate, which stands on the cloth. */
  readonly plate: number;
  /** How many photos stand around it. */
  readonly photos: number;
}

/** How far down the eye looks on it, in degrees. */
export const LOOK = 33;
/** What a circle that lies on the table keeps of its height on the page. */
export const LYING = Math.sin(LOOK * RAD);
const UPRIGHT = Math.cos(LOOK * RAD);

/** How far the table has turned, in degrees. It rests a while with each photo in front of the plate, and ends with the
 *  last one there. */
export function turnedAt({ photos }: Table, v: number): number {
  if (!photos) return 0;
  const steps = seg(v, V.tableIn, V.tableEnd - 6) * photos,
    whole = Math.floor(steps);
  return (Math.min(photos - 1, whole + io(clamp((steps - whole - 0.45) / 0.55, 0, 1))) / photos) * 360;
}

/** Where a point shows that is `away` px from the axis, `angle` radians from the front and `up` px above the cloth. `depth` is how far
 *  it comes out of the page, and `near` is how much larger that makes it. */
export function onTable(b: Table, W: number, H: number, angle: number, away: number, up: number) {
  const eye = eyeDistance(H),
    front = Math.cos(angle) * away,
    depth = front * UPRIGHT + up * LYING,
    near = eye / (eye - depth);
  const x = b.x + Math.sin(angle) * away,
    y = b.y + front * LYING - up * UPRIGHT;
  return { x: W / 2 + (x - W / 2) * near, y: H / 2 + (y - H / 2) * near, depth, near };
}

/** How high the middle of the plate is over the cloth, as a share of its radius. */
const STANDS = 0.12;
/** Where the plate stands, in the terms of the wheel's place. */
export function plateOn(b: Table, W: number, H: number) {
  const { x, y, near } = onTable(b, W, H, 0, 0, b.plate * STANDS);
  return { x, y, r: b.plate * near, tiltX: 90 - LOOK };
}

/** On a phone it stands between the word and the caption: as wide as the window allows, or as the room between them does. */
export function createTable(W: number, H: number, phone: boolean, photos: number): Table {
  if (!phone)
    return {
      x: W * 0.6,
      y: H * 0.752,
      cloth: H * 0.41,
      ring: H * 0.33,
      card: H * 0.27,
      plate: H * 0.265,
      photos,
    };
  const w = Math.min(W, H * 0.5);
  return {
    x: W / 2,
    y: H * 0.683,
    cloth: w * 0.47,
    ring: w * 0.38,
    card: w * 0.33,
    plate: w * 0.305,
    photos,
  };
}
