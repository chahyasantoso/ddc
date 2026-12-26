/** The login attempts in the database. */
import { env } from 'cloudflare:workers';
import { getDB } from '../db-client';
import type { AttemptStore, Attempts } from './login';

/** Same as db/migration_login_attempts.sql. Made on the first login, so that a release needs no step by hand. */
const CREATE_TABLE = 'CREATE TABLE IF NOT EXISTS login_attempts (caller TEXT PRIMARY KEY, count INTEGER NOT NULL, since INTEGER NOT NULL)';

export const loginAttempts: AttemptStore = {
  async add(caller, now, staleBefore) {
    const db = await getDB(env);
    await db.prepare(CREATE_TABLE).run();
    await db.prepare('DELETE FROM login_attempts WHERE since <= ?').bind(staleBefore).run();
    const attempts = await db
      .prepare(
        'INSERT INTO login_attempts (caller, count, since) VALUES (?, 1, ?) ON CONFLICT (caller) DO UPDATE SET count = count + 1 RETURNING count, since',
      )
      .bind(caller, now)
      .first<Attempts>();
    if (!attempts) throw new Error('The login attempt was not counted');
    return attempts;
  },
  async clear(caller) {
    const db = await getDB(env);
    await db.prepare('DELETE FROM login_attempts WHERE caller = ?').bind(caller).run();
  },
};
