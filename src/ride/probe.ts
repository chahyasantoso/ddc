/** Measures photos from tiny copies: their shape, how green they are, and the colours the canvas dots take. */
import { sized } from "./text";

export const DOTS = { across: 34, down: 45 } as const;

export interface Look {
  aspect: number;
  green: number;
  /** Colours of a DOTS.across by DOTS.down grid, row by row, four bytes each; the photo is cut to 3:4. */
  dots: Uint8ClampedArray;
  /** The whole photo, tiny: what the shaders show until the sharp one is there. */
  tiny: HTMLCanvasElement;
}

function paper(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  return [c, c.getContext("2d", { willReadFrequently: true })!];
}

const blank = (): Look => ({ aspect: 0.75, green: 0, dots: new Uint8ClampedArray(DOTS.across * DOTS.down * 4).fill(120), tiny: paper(3, 4)[0] });

function image(url: string): Promise<HTMLImageElement> {
  return new Promise((done, fail) => {
    const i = new Image();
    i.crossOrigin = "anonymous";
    i.decoding = "async";
    i.onload = () => done(i);
    i.onerror = fail;
    i.src = url;
  });
}

async function look(url: string): Promise<Look> {
  const small = sized(url, 96);
  const i = await image(small).catch(() => (small === url ? Promise.reject(new Error(url)) : image(url)));
  const [c, g] = paper(DOTS.across, DOTS.down);
  g.imageSmoothingQuality = "high";
  const w = i.naturalWidth;
  const h = i.naturalHeight;
  const cut = DOTS.across / DOTS.down;
  const sw = Math.min(w, h * cut);
  const sh = Math.min(h, w / cut);
  g.drawImage(i, (w - sw) / 2, (h - sh) / 2, sw, sh, 0, 0, c.width, c.height);
  const dots = g.getImageData(0, 0, c.width, c.height).data;
  let green = 0;
  for (let p = 0; p < dots.length; p += 4) if (dots[p + 1]! > dots[p]! * 1.06 && dots[p + 1]! > dots[p + 2]! * 1.12) green++;
  const [tiny, t] = paper(64, Math.max(1, Math.round((64 * h) / w)));
  t.imageSmoothingQuality = "high";
  t.drawImage(i, 0, 0, tiny.width, tiny.height);
  return { aspect: w / h, green: green / (dots.length / 4), dots, tiny };
}

/** Looks at every photo at once; one that fails or takes longer than `ms` counts as an upright one. */
export async function probe(urls: readonly string[], ms: number, step: (done: number) => void): Promise<Look[]> {
  let done = 0;
  const late = new Promise<null>((end) => setTimeout(end, ms, null));
  return Promise.all(
    urls.map(async (url) => {
      const seen = await Promise.race([look(url).catch(() => null), late]);
      step(++done / urls.length);
      return seen ?? blank();
    }),
  );
}
