/** Reads the stops and their photos from the database, on the server. */
import type { Checkpoint, Photo } from "../lib/db";
import { getDB } from "../lib/db-client";
import { captionOf } from "./captions";
import type { Stop } from "./story";

/** The stops in the order of the ride. None if the database can't be read: the page then says so itself. */
export async function loadStops(env: unknown): Promise<Stop[]> {
  try {
    const db = await getDB(env);
    const [{ results: checkpoints }, { results: photos }] = await Promise.all([
      db.prepare(`SELECT * FROM checkpoints ORDER BY created_at ASC, id ASC`).all<Checkpoint>(),
      db.prepare(`SELECT * FROM photos ORDER BY checkpoint_id ASC, "order" ASC, id ASC`).all<Photo>(),
    ]);
    return checkpoints.map((c) => ({
      name: c.location_name,
      shots: photos
        .filter((p) => p.checkpoint_id === c.id)
        .map((p) => ({ id: p.id, url: p.photo_url, caption: captionOf(p.id, p.caption ?? "") })),
    }));
  } catch (e) {
    console.error("Failed to load data from database:", e);
    return [];
  }
}
