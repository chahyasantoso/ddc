/** The ride's data as the page gets it: the stops, their photos, and which section shows which. */
import { sized } from "../ride/text";
import { WIDTHS } from "./pictures";
import { placedIn } from "./places";
import type { SectionName } from "./sections";

export interface Photo {
  readonly id: number;
  readonly url: string;
  readonly caption: string;
  readonly stop: string;
  readonly section: SectionName | null;
}
export interface Shot {
  id: number;
  url: string;
  caption: string;
  section: SectionName | null;
}
export interface Stop {
  name: string;
  shots: Shot[];
}

export interface Story {
  readonly photos: readonly Photo[];
  photo(id: number): Photo | undefined;
  /** The photos that a section shows, by id and in their order. There may be none. */
  shownIn(section: SectionName): number[];
  /** The caption of a photo, or nothing where the database has lost the photo. */
  caption(id: number): string;
}

/** An address that a picture may come from, or nothing. One bad address costs one photo, not the ride. */
function pictureAddress(url: string): string {
  try {
    const { protocol, href } = new URL(url, location.href);
    return protocol === "https:" || protocol === "http:" ? href : "";
  } catch {
    return "";
  }
}

export function readStory(json: string): Story {
  const { stops } = JSON.parse(json) as { stops: Stop[] };
  const photos = stops.flatMap(({ name, shots }) =>
    shots.map(({ id, url, caption, section }) => ({
      id,
      url: pictureAddress(url),
      caption: caption.replace(/\*/g, ""),
      stop: name,
      section,
    })),
  );
  const byId = new Map(photos.map((p) => [p.id, p]));
  return {
    photos,
    photo: (id) => byId.get(id),
    shownIn: (section) => placedIn(photos, section).map(({ id }) => id),
    caption: (id) => byId.get(id)?.caption ?? "",
  };
}

/** How wide the photos of the scenes are asked for: a phone has no room for more. */
export const sceneWidth = Math.min(screen.width, screen.height) < 600 ? WIDTHS[1] : WIDTHS[2];
export const isSmallScreen = sceneWidth === WIDTHS[1];
export const sceneCopy = (photo: Photo) => sized(photo.url, sceneWidth);
