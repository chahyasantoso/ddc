/** The ride's data as the page gets it: the stops, their photos, and which section shows which. */
import { sized } from "../ride/text";
import { WIDTHS } from "./pictures";

export interface Photo {
  readonly id: number;
  readonly url: string;
  readonly caption: string;
  readonly stop: string;
}
interface Stop {
  name: string;
  shots: { id: number; url: string; caption: string }[];
}

/** The photos of each section by id, in the order in which they show. */
export const SECTIONS = {
  surabaya: [9, 10],
  nganjuk: [11, 12, 13],
  wonosobo: [16, 14, 15],
  purwokerto: [17, 18, 19, 20, 21, 22],
  gomblang: [24, 25, 31, 27, 32, 33, 26, 34, 35, 36, 37, 38],
  tasikmalaya: [40, 41, 42, 43, 39],
  bandung: [44, 45, 46, 47, 48, 49, 50, 53, 52, 54, 55, 56, 57],
} as const satisfies Record<string, readonly number[]>;

export interface Story {
  readonly photos: readonly Photo[];
  photo(id: number): Photo | undefined;
  /** The caption of a photo, or nothing where the database has lost the photo. */
  caption(id: number): string;
}

/** An address that a picture may come from. Whatever else the database holds is not asked for. */
function pictureAddress(url: string): string {
  const { protocol, href } = new URL(url, location.href);
  return protocol === "https:" || protocol === "http:" ? href : "";
}

export function readStory(json: string): Story {
  const { stops } = JSON.parse(json) as { stops: Stop[] };
  const photos = stops.flatMap(({ name, shots }) =>
    shots.map(({ id, url, caption }) => ({
      id,
      url: pictureAddress(url),
      caption: caption.replace(/\*/g, ""),
      stop: name,
    })),
  );
  const byId = new Map(photos.map((p) => [p.id, p]));
  return { photos, photo: (id) => byId.get(id), caption: (id) => byId.get(id)?.caption ?? "" };
}

/** How wide the photos of the scenes are asked for: a phone has no room for more. */
export const sceneWidth = Math.min(screen.width, screen.height) < 600 ? WIDTHS[1] : WIDTHS[2];
export const isSmallScreen = sceneWidth === WIDTHS[1];
export const sceneCopy = (photo: Photo) => sized(photo.url, sceneWidth);
