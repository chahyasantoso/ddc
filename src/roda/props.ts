/** The paper props in `public/roda`, as `assets-src/roda/props.mjs` drew them. */

/** Exact pixel dimensions `[width, height]` of each prop picture in `public/roda`. */
export const SIZE = {
  tanaman: [928, 428],
  kelapa: [438, 598],
  rumah: [648, 364],
  tugu: [268, 628],
  awan: [358, 178],
  tenda: [1228, 788],
  lampu: [1228, 218],
  pakis: [548, 448],
  "pakis-muda": [548, 448],
  pisang: [1108, 688],
  monstera: [648, 628],
  rimba: [1428, 548],
  gapura: [1228, 928],
  "gapura-tinggi": [828, 1348],
  cipratan: [828, 528],
  gunung: [1228, 548],
  parasol: [548, 748],
  kaleng: [388, 508],
  botol: [248, 368],
  uap: [348, 488],
  payung: [1028, 1028],
} as const satisfies Record<string, readonly [number, number]>;
export type Picture = keyof typeof SIZE;

/** How large each prop's picture is, width over height. */
export const RATIO = Object.fromEntries(Object.entries(SIZE).map(([key, [w, h]]) => [key, w / h])) as Record<
  Picture,
  number
>;
export const heightFor = (src: Picture, width: number) => width / RATIO[src];
/** Markup for a prop image that waits for its act to warm before fetching. */
export function propImage(src: Picture): string {
  const [w, h] = SIZE[src];
  return `<img data-src="/roda/${src}.webp" width="${w}" height="${h}" alt="" decoding="async">`;
}
