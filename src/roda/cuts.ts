/** What is cut out of the ride's own photos: the dishes and baskets that lie in the Os, and the rider. Only where they are in a photo is
 *  kept here. The pictures come from the photo host like every other. */

/** Where a round thing lies in a photo: its middle, half axes and turn, in the photo's own pixels. */
export interface Cut {
  photo: number;
  of: [number, number];
  at: [number, number, number, number, number];
  shape: "plate" | "bowl" | "basket" | "ball";
  back: number;
  glow?: number;
}

/** Each dish and basket, by photo id. */
export const CUTS = {
  nasgor: { photo: 12, of: [810, 1080], at: [629, 774, 174, 88, 8], shape: "plate", back: 0xf4f1ea },
  soto: { photo: 21, of: [810, 1080], at: [405, 651, 402, 396, 0], shape: "plate", back: 0xc8202f, glow: 1.5 },
  baso: { photo: 43, of: [810, 1080], at: [423, 675, 372, 290, 3], shape: "bowl", back: 0xf4f6f4, glow: 1.1 },
  tomat: { photo: 16, of: [810, 1080], at: [606, 593, 87, 49, 8], shape: "basket", back: 0x8d5a3a },
  cabai: { photo: 16, of: [810, 1080], at: [636, 536, 74, 36, 10], shape: "basket", back: 0x8d5a3a },
  rawit: { photo: 16, of: [810, 1080], at: [491, 521, 66, 35, 6], shape: "basket", back: 0x8d5a3a },
  kol: { photo: 16, of: [810, 1080], at: [222, 700, 58, 50, 0], shape: "ball", back: 0xdfe9c0 },
} satisfies Record<string, Cut>;
export type Dish = keyof typeof CUTS;

/** Chahya on the scooter: the photo, the part of it that the outline in `public/roda` fits, and how wide that is for its height. */
export const RIDER = { photo: 10, crop: "c_crop,x_214,y_461,w_452,h_511", shape: 452 / 511 };

/** The photos that a picture is cut out of. Without them it's gone from the story, so they can't be deleted. */
export const CUT_PHOTOS: ReadonlySet<number> = new Set([RIDER, ...Object.values(CUTS)].map(({ photo }) => photo));

/** The address of a part of a photo, `how` in the photo host's own words. Another host has no such parts. */
const partOf = (url: string, how: string): string | undefined =>
  url.startsWith("https://res.cloudinary.com/") ? url.replace("/upload/", `/upload/${how}/f_auto,q_auto/`) : undefined;
export const riderIn = (url: string) => partOf(url, RIDER.crop);
/** A dish seen from right above, as a round picture. */
export function dishIn(url: string, { at: [x, y, rx, ry] }: Cut, size: number): string | undefined {
  return partOf(url, `c_crop,x_${x - rx},y_${y - ry},w_${2 * rx},h_${2 * ry}/c_scale,w_${size},h_${size}/r_max`);
}
