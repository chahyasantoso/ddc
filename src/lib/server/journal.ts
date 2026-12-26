/** The ride in the database: stops, photos and the AI settings. All SQL is here. */
import { env } from 'cloudflare:workers';
import { isSectionName } from '../../roda/sections';
import type { AiSettings } from '../ai/types';
import type { AiChange, PhotoChange, StopInput } from '../changes';
import type { Checkpoint, CheckpointWithPhotos, Photo } from '../db';
import { getDB, type D1PreparedStatement } from '../db-client';
import type { NewPhoto } from './input';
import { addPhotoSections } from './photoSections';

const query = async (sql: string, ...values: unknown[]): Promise<D1PreparedStatement> => (await getDB(env)).prepare(sql).bind(...values);
const all = async <T>(sql: string): Promise<T[]> => (await (await getDB(env)).prepare(sql).all<T>()).results;
const first = async <T>(sql: string, ...values: unknown[]): Promise<T | null> => (await query(sql, ...values)).first<T>();

/** `"a" = ?, "b" = ?` for the fields that have a value. The names come from our own types, never from a request. */
function assignments(change: object): { sql: string; values: unknown[] } {
  const entries = Object.entries(change).filter(([, value]) => value !== undefined);
  return { sql: entries.map(([name]) => `"${name}" = ?`).join(', '), values: entries.map(([, value]) => value) };
}

/** Every photo, in its order within its stop. */
async function listPhotos(): Promise<Photo[]> {
  const read = () => all<Photo>('SELECT * FROM photos ORDER BY checkpoint_id, "order", id');
  let photos = await read();
  if (!photos[0] || !('section' in photos[0])) {
    try {
      await addPhotoSections(await getDB(env));
      photos = await read();
    } catch (err) {
      // The photos still show on the last wheel and in the gallery.
      console.error('Failed to add the sections of the photos:', err);
    }
  }
  return photos.map((photo) => ({ ...photo, section: isSectionName(photo.section) ? photo.section : null }));
}

export async function listStops(): Promise<CheckpointWithPhotos[]> {
  const [stops, photos] = await Promise.all([all<Checkpoint>('SELECT * FROM checkpoints ORDER BY created_at, id'), listPhotos()]);
  return stops.map((stop) => ({ ...stop, photos: photos.filter((p) => p.checkpoint_id === stop.id) }));
}

export const findStop = (id: number) => first<Checkpoint>('SELECT * FROM checkpoints WHERE id = ?', id);

export const addStop = (s: StopInput) =>
  first<Checkpoint>(
    'INSERT INTO checkpoints (location_name, lat, lng, description) VALUES (?, ?, ?, ?) RETURNING *',
    s.location_name,
    s.lat,
    s.lng,
    s.description,
  );

export const editStop = (id: number, s: StopInput) =>
  first<Checkpoint>(
    'UPDATE checkpoints SET location_name = ?, lat = ?, lng = ?, description = ? WHERE id = ? RETURNING *',
    s.location_name,
    s.lat,
    s.lng,
    s.description,
    id,
  );

/** Its photos go with it, by the foreign key. Gives null when there was no such stop. */
export const deleteStop = (id: number) => first<{ id: number }>('DELETE FROM checkpoints WHERE id = ? RETURNING id', id);

export const findPhoto = (id: number) => first<Photo>('SELECT * FROM photos WHERE id = ?', id);

export const hasPhotoAt = async (url: string): Promise<boolean> => !!(await first('SELECT id FROM photos WHERE photo_url = ?', url));

export const addPhoto = (stopId: number, url: string, p: Omit<NewPhoto, 'file'>) =>
  first<Photo>(
    'INSERT INTO photos (checkpoint_id, photo_url, caption, "order", is_backdrop, section) VALUES (?, ?, ?, ?, ?, ?) RETURNING *',
    stopId,
    url,
    p.caption,
    p.order,
    p.is_backdrop,
    p.section,
  );

export async function editPhoto(id: number, change: PhotoChange): Promise<Photo | null> {
  const { sql, values } = assignments(change);
  return sql ? first<Photo>(`UPDATE photos SET ${sql} WHERE id = ? RETURNING *`, ...values, id) : findPhoto(id);
}

export const deletePhoto = (id: number) => first<{ id: number }>('DELETE FROM photos WHERE id = ? RETURNING id', id);

export const getAiSettings = () => first<AiSettings>('SELECT * FROM ai_settings WHERE id = ?', 1);

export async function editAiSettings(change: AiChange): Promise<void> {
  const { sql, values } = assignments(change);
  if (sql) await (await query(`UPDATE ai_settings SET ${sql}, updated_at = CURRENT_TIMESTAMP WHERE id = 1`, ...values)).run();
}
