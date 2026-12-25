/** Which copy of a photo the page asks for, and what it can show of a photo at once. */
import { sized } from "../ride/text";

/** The only widths the page asks for, in px. The photo host makes a copy when it is first asked for one, which takes most of a
 *  second, so every place on the page and every visitor shares these few. */
export const WIDTHS = [216, 480, 720, 1080, 1600] as const;
/** More of a screen's px than this per CSS px costs download and shows no difference in a photo. */
const DENSITY = 2.5;

/** The address of the smallest copy that is sharp at `width` CSS px. */
export function copyFor(url: string, width: number, dpr: number): string {
  const px = width * Math.min(dpr, DENSITY);
  return sized(url, WIDTHS.find((w) => w >= px) ?? WIDTHS.at(-1)!);
}

/** A part of a picture that is loaded already, in the picture's own px. */
export interface Glimpse {
  image: CanvasImageSource;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Draws a glimpse over the whole canvas, at the glimpse's own size. */
export function drawGlimpse(canvas: HTMLCanvasElement, { image, x, y, w, h }: Glimpse): void {
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")!.drawImage(image, x, y, w, h, 0, 0, w, h);
}

/** Loads photos a little before they are looked at, and keeps only those that may come next. */
export function createAhead(url: (i: number) => string) {
  const kept = new Map<number, HTMLImageElement>();
  /** The picture of photo i, which may still be on its way. */
  const get = (i: number): HTMLImageElement => {
    const had = kept.get(i);
    if (had) return had;
    const image = new Image();
    image.fetchPriority = "high";
    image.src = url(i);
    // One that failed is asked for again the next time.
    image.addEventListener("error", () => kept.delete(i), { once: true });
    kept.set(i, image);
    return image;
  };
  return {
    get,
    /** Lets go of every picture but these, and asks for the ones it does not have. */
    keep(only: readonly number[]) {
      [...kept.keys()].filter((i) => !only.includes(i)).forEach((i) => kept.delete(i));
      only.forEach(get);
    },
  };
}
