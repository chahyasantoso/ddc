/** Adds the column that says where RODA shows a photo to a database that does not have it yet, so that a release needs no step by hand. */
import migration from '../../../db/migration_photo_sections.sql?raw';
import type { D1Database } from '../db-client';

const hasSections = async (db: D1Database): Promise<boolean> =>
  !!(await db.prepare("SELECT name FROM pragma_table_info('photos') WHERE name = 'section'").first());

/** The statements of an SQL file that has no semicolon in a text or a comment. */
const statementsOf = (sql: string) =>
  sql
    .split(';')
    .map((statement) => statement.trim())
    .filter(Boolean);

export async function addPhotoSections(db: D1Database): Promise<void> {
  if (await hasSections(db)) return;
  try {
    // All or nothing: a column without its values would never be filled.
    await db.batch(statementsOf(migration).map((statement) => db.prepare(statement)));
  } catch (err) {
    // Another request may have added it in the meantime.
    if (!(await hasSections(db))) throw err;
  }
}
