/** The stops as the ride needs them, read on the server. */
import { approvedCaption } from "../lib/approvedCaptions";
import { listStops } from "../lib/server/journal";
import type { Stop } from "./story";

/** The stops in the order of the ride. None if the database can't be read: the page then says so itself. */
export async function loadStops(): Promise<Stop[]> {
  try {
    return (await listStops()).map((stop) => ({
      name: stop.location_name,
      shots: stop.photos.map(({ id, photo_url, caption, section }) => ({
        id,
        url: photo_url,
        caption: approvedCaption(id, caption) ?? (caption ?? "").trim(),
        section,
      })),
    }));
  } catch (e) {
    console.error("Failed to load data from database:", e);
    return [];
  }
}
