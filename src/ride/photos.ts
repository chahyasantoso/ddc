/** Photos as textures: loaded shortly before they are needed and let go once the ride is far past them. */
import { CanvasTexture, LinearMipmapLinearFilter, SRGBColorSpace, type Texture } from "three";
import { picture } from "./load";
import type { Shot } from "./score";
import type { Stage } from "./stage";
import { sized } from "./text";

/** Photos with a mask of their water in public/ride/water, by the last part of their address. */
const WATER = new Set([
  "ddc_6_1777037652719",
  "ddc_6_1777037711824",
  "ddc_6_1777037723727",
  "ddc_6_1777037735978",
  "ddc_6_1777037750425",
  "ddc_6_1777037773087",
]);
const keyOf = (url: string) => url.split("/").at(-1)!.replace(/\.\w+$/, "");
export const hasWater = (url: string): boolean => WATER.has(keyOf(url));

interface Held {
  at: number;
  until: number;
  texture: Texture | null;
  asked: boolean;
  tiny: Texture | null;
  put: (t: Texture | null) => void;
}

export interface Photos {
  /**
   * Calls `put` with the photo when the ride comes near `at` and again when it lets it go: first with a tiny copy
   * that is always at hand, then with the sharp one. A picture given by address has no tiny copy, so it puts null.
   */
  hold(what: Shot | string, at: number, until: number, put: (t: Texture | null) => void): void;
}

export function createPhotos(stage: Stage): Photos {
  const held: (Held & { urls: string[] })[] = [];
  const width = stage.size.phone ? 1080 : 1600;
  const load = async (urls: string[]) => {
    for (const url of urls) {
      try {
        const t = await picture(url);
        t.colorSpace = SRGBColorSpace;
        t.minFilter = LinearMipmapLinearFilter;
        t.anisotropy = 4;
        return t;
      } catch {
        // The next address may still have it: the original, when a smaller copy cannot be made.
      }
    }
    return null;
  };
  const look = (t: number) => {
    for (const h of held) {
      const away = Math.max(h.at - t, t - h.until);
      if (away < 5 && !h.asked) {
        h.asked = true;
        void load(h.urls).then((texture) => {
          if (!h.asked) return texture?.dispose();
          h.texture = texture;
          h.put(texture ?? h.tiny);
          if (texture) stage.renderer.initTexture(texture);
          stage.redraw();
        });
      } else if (away > 11 && h.asked) {
        h.asked = false;
        h.put(h.tiny);
        h.texture?.dispose();
        h.texture = null;
      }
    }
  };
  stage.engine.watch(stage.ride, look);
  return {
    hold(what, at, until, put) {
      let tiny: Texture | null = null;
      if (typeof what !== "string") {
        tiny = new CanvasTexture(what.tiny);
        tiny.colorSpace = SRGBColorSpace;
        tiny.minFilter = LinearMipmapLinearFilter;
        put(tiny);
      }
      const urls = typeof what === "string" ? [what] : [...new Set([sized(what.url, width), what.url])];
      held.push({ urls, at, until, put, tiny, texture: null, asked: false });
    },
  };
}
export const waterMask = (url: string): string => `/ride/water/${keyOf(url)}.webp`;
