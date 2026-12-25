/** The turning table of NASGOR: the plate in the middle, and the photos in a ring around it. All of it shares one axis and one point of
 *  view, so each photo is bent exactly as far as the ring it stands on. Pure numbers. */
import { clamp } from "gerak/moves";
import { eyeDistance, io, RAD, seg } from "./curves";
import { SECTIONS } from "./sections";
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
}

/** How far down the eye looks on it, in degrees. */
export const LOOK = 26;
/** What a circle that lies on the table keeps of its height on the page. */
export const LYING = Math.sin(LOOK * RAD);
const UPRIGHT = Math.cos(LOOK * RAD);
/** Where the photo to look at stands, in turns from the front: behind the plate, so that nothing hides either of them. */
export const BEHIND = 0.5;
const PHOTOS = SECTIONS.nganjuk.length;

/** How far the table has turned, in degrees. It rests a while with each photo behind the plate, and ends with the
 *  last one there. */
export function turnedAt(v: number): number {
  const steps = seg(v, V.tableIn, V.tableEnd - 6) * PHOTOS,
    whole = Math.floor(steps);
  return (Math.min(PHOTOS - 1, whole + io(clamp((steps - whole - 0.45) / 0.55, 0, 1))) / PHOTOS) * 360;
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
export function createTable(W: number, H: number, phone: boolean): Table {
  if (!phone)
    return {
      x: W * 0.6,
      y: H * 0.815,
      cloth: H * 0.38,
      ring: H * 0.3,
      card: H * 0.285,
      plate: H * 0.205,
    };
  const w = Math.min(W, H * 0.5);
  return {
    x: W / 2,
    y: H * 0.7,
    cloth: w * 0.45,
    ring: w * 0.35,
    card: w * 0.36,
    plate: w * 0.235,
  };
}
