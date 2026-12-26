/** Takes what only the first version of the site used out of the live database, once. The file can go when that has happened. */
import migration from '../../../db/migration_only_roda.sql?raw';
import type { D1Database } from '../db-client';

const isTidy = async (db: D1Database): Promise<boolean> =>
  !(await db.prepare("SELECT name FROM pragma_table_info('checkpoints') WHERE name = 'lat'").first());

/** The statements of an SQL file that has no semicolon in a text or a comment. */
const statementsOf = (sql: string) =>
  sql
    .split(';')
    .map((statement) => statement.trim())
    .filter(Boolean);

async function tidy(db: D1Database): Promise<void> {
  if (await isTidy(db)) return;
  try {
    // All or nothing.
    await db.batch(statementsOf(migration).map((statement) => db.prepare(statement)));
  } catch (err) {
    // Another request may have done it in the meantime. If not, the site works with the old tables too.
    if (!(await isTidy(db))) console.error('Failed to tidy the database:', err);
  }
}

let done = false;
/** Only the live site's own build does this: a preview reads the same database while the older site still needs all of it. */
export async function tidyOnce(db: D1Database): Promise<void> {
  if (!__LIVE_BUILD__ || done) return;
  await tidy(db);
  done = true;
}
