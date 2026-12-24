/** Small pure curves the scenes share. */
export const clamp01 = (n: number): number => (n < 0 ? 0 : n > 1 ? 1 : n);
export const lerp = (a: number, b: number, u: number): number => a + (b - a) * u;
/** 0 at `a`, 1 at `b`, smooth at both ends. */
export const smooth = (a: number, b: number, t: number): number => {
  const u = clamp01((t - a) / (b - a));
  return u * u * (3 - 2 * u);
};
/** Rises over `a` to `b`, stays, and falls over `c` to `d`. */
export const hold = (a: number, b: number, c: number, d: number, t: number): number => smooth(a, b, t) * (1 - smooth(c, d, t));

/** A pose of plain numbers, part of the way to another with the same keys. */
export function blend<P extends Record<string, number>>(a: P, b: P, u: number): P {
  if (u <= 0) return a;
  if (u >= 1) return b;
  const out: Record<string, number> = {};
  for (const k in a) out[k] = lerp(a[k]!, b[k]!, u);
  return out as P;
}
