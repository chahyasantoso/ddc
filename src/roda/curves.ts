/** The curves and throws that everything on the page moves by. Pure numbers. */
import { clamp, ease, mix } from "gerak/moves";

export interface Pose {
  [key: string]: number;
}

export const TAU = Math.PI * 2;
export const RAD = Math.PI / 180;
/** How wide the 3D camera sees, in degrees, and how far in front of a page `H` px high it stands, so that 1 px is 1 unit there. */
export const VIEW = 22;
export const eyeDistance = (H: number) => H / 2 / Math.tan((VIEW / 2) * RAD);
/** How far `v` is on its way from a to b, held to 0 and 1. */
export const seg = (v: number, a: number, b: number) => clamp((v - a) / (b - a), 0, 1);
export const io = ease.cubicInOut;
export const out = ease.cubicOut;
/** From 0 to 1 and a little past it first; more `amount` goes further past. */
export const spring = (u: number, amount: number) =>
  u <= 0 ? 0 : 1 + (amount + 1) * (u - 1) ** 3 + amount * (u - 1) ** 2;

/** Lying flat at 0, standing at 1, a little too far in between: how paper wakes. */
export const wake = (u: number): Pose => ({
  rotateX: u <= 0 ? 88 : 88 * (1 - spring(u, 1.9)),
  opacity: u <= 0 ? 0 : 1,
});

/** A letter the wheel has hit: up, over and out below. `dir` is the way the wheel was going. */
export function knocked(u: number, dir: number, H: number, i: number): Pose {
  if (u <= 0) return { x: 0, y: 0, rotate: 0 };
  return {
    x: dir * u * (H * 0.34 + 40 * ((i * 7) % 5)),
    y: -H * 0.62 * u + H * 2.1 * u * u,
    rotate: dir * u * (120 + 46 * ((i * 5) % 4)),
  };
}

/** How something at (x, y) gives way to a round thing at (px, py) with radius r. `loose` 0 to 1 says how readily. */
export function giveWay(x: number, y: number, px: number, py: number, r: number, reach: number, loose: number) {
  const dx = x - px,
    dy = y - py;
  const u = clamp(1 - (Math.hypot(dx, dy) - r) / reach, 0, 1);
  const push = u * u * (3 - 2 * u) * loose;
  const side = dx / (Math.abs(dx) + r * 0.6);
  return {
    x: side * push * reach * 0.8,
    y: (dy / (Math.abs(dy) + r * 0.6)) * push * reach * 0.7,
    rotate: side * push * 26,
  };
}

/** A throw from a to b in one u: x runs evenly, y goes over a top `up` above the higher of the two. */
export const hop = (u: number, ax: number, ay: number, bx: number, by: number, up: number) => {
  const top = Math.min(ay, by) - up;
  const [ra, rb] = [Math.sqrt(ay - top), Math.sqrt(by - top)];
  const s = -ra + (ra + rb) * u;
  return { x: mix(ax, bx, u), y: top + s * s };
};

/** How long each of n things has its turn, when a scene has time for `most` turns of `long`. Fewer things rest longer, so that no part of
 *  the scroll stays empty. */
export const turnFor = (n: number, most: number, long: number) => (long * most) / Math.max(1, n);
/** Which of n things in a row has its turn, and how much, when each turn lasts `long` from `from` on. */
export const turnOf = (v: number, k: number, n: number, from: number, long: number, blend = 12) =>
  io(k === 0 ? 1 : seg(v, from + k * long - blend / 2, from + k * long + blend / 2)) *
  (1 - io(k === n - 1 ? 0 : seg(v, from + (k + 1) * long - blend / 2, from + (k + 1) * long + blend / 2)));
