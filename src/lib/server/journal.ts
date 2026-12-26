/** The ride in the database: stops, photos and the AI settings. All SQL is here. */
import { env } from 'cloudflare:workers';
import { isSectionName } from '../../roda/sections';
import type { AiSettings } from '../ai/types';
import type { AiChange, PhotoChange, StopInput } from '../changes';
import type { Checkpoint, CheckpointWithPhotos, Photo } from '../db';
import { getDB, type D1PreparedStatement } from '../db-client';
import type { NewPhoto } from './input';
import { tidyOnce } from './tidy';

const query = async (sql: string, ...values: unknown[]): Promise<D1PreparedStatement> => (await getDB(env)).prepare(sql).bind(...values);
const all = async <T>(sql: string): Promise<T[]> => (await (await getDB(env)).prepare(sql).all<T>()).results;
const first = async <T>(sql: string, ...values: unknown[]): Promise<T | null> => (await query(sql, ...values)).first<T>();

/** `"a" = ?, "b" = ?` for the fields that have a value. The names come from our own types, never from a request. */
function assignments(change: object): { sql: string; values: unknown[] } {
  const entries = Object.entries(change).filter(([, value]) => value !== undefined);
  return { sql: entries.map(([name]) => `"${name}" = ?`).join(', '), values: entries.map(([, value]) => value) };
}

const STOP = 'id, location_name';
const PHOTO = 'id, checkpoint_id, photo_url, caption, "order", section';

/** A section that the site no longer has counts as none. */
const known = (photo: Photo): Photo => ({ ...photo, section: isSectionName(photo.section) ? photo.section : null });

/** The stops in the order of the ride, each with its photos in their order. */
export async function listStops(): Promise<CheckpointWithPhotos[]> {
  await tidyOnce(await getDB(env));
  const [stops, photos] = await Promise.all([
    all<Checkpoint>(`SELECT ${STOP} FROM checkpoints ORDER BY id`),
    all<Photo>(`SELECT ${PHOTO} FROM photos ORDER BY checkpoint_id, "order", id`),
  ]);
  return stops.map((stop) => ({ ...stop, photos: photos.filter((p) => p.checkpoint_id === stop.id).map(known) }));
}

export const hasStop = async (id: number): Promise<boolean> => !!(await first('SELECT id FROM checkpoints WHERE id = ?', id));

export const addStop = ({ location_name }: StopInput) =>
  first<Checkpoint>(`INSERT INTO checkpoints (location_name) VALUES (?) RETURNING ${STOP}`, location_name);

export const editStop = (id: number, { location_name }: StopInput) =>
  first<Checkpoint>(`UPDATE checkpoints SET location_name = ? WHERE id = ? RETURNING ${STOP}`, location_name, id);

export const photoIdsOf = async (stopId: number): Promise<number[]> =>
  (await (await query('SELECT id FROM photos WHERE checkpoint_id = ?', stopId)).all<{ id: number }>()).results.map(({ id }) => id);

/** Its photos go with it, by the foreign key. Gives null when there was no such stop. */
export const deleteStop = (id: number) => first<{ id: number }>('DELETE FROM checkpoints WHERE id = ? RETURNING id', id);

export const findPhoto = (id: number) => first<Photo>(`SELECT ${PHOTO} FROM photos WHERE id = ?`, id);

export const hasPhotoAt = async (url: string): Promise<boolean> => !!(await first('SELECT id FROM photos WHERE photo_url = ?', url));

export const addPhoto = (stopId: number, url: string, p: Omit<NewPhoto, 'file'>) =>
  first<Photo>(
    `INSERT INTO photos (checkpoint_id, photo_url, caption, "order", section) VALUES (?, ?, ?, ?, ?) RETURNING ${PHOTO}`,
    stopId,
    url,
    p.caption,
    p.order,
    p.section,
  );

export async function editPhoto(id: number, change: PhotoChange): Promise<Photo | null> {
  const { sql, values } = assignments(change);
  return sql ? first<Photo>(`UPDATE photos SET ${sql} WHERE id = ? RETURNING ${PHOTO}`, ...values, id) : findPhoto(id);
}

export const deletePhoto = (id: number) => first<{ id: number }>('DELETE FROM photos WHERE id = ? RETURNING id', id);

export const getAiSettings = () => first<AiSettings>('SELECT * FROM ai_settings WHERE id = ?', 1);

export async function editAiSettings(change: AiChange): Promise<void> {
  const { sql, values } = assignments(change);
  if (sql) await (await query(`UPDATE ai_settings SET ${sql}, updated_at = CURRENT_TIMESTAMP WHERE id = 1`, ...values)).run();
}
