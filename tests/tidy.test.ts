import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import Database from 'better-sqlite3';

const sql = (name: string) => readFileSync(new URL(`../db/${name}`, import.meta.url), 'utf8');

/** The tables as they were before `migration_only_roda.sql`. */
const BEFORE = `
CREATE TABLE checkpoints (id INTEGER PRIMARY KEY AUTOINCREMENT, location_name TEXT NOT NULL, lat REAL NOT NULL, lng REAL NOT NULL,
  description TEXT, scene_image TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE photos (id INTEGER PRIMARY KEY AUTOINCREMENT, checkpoint_id INTEGER NOT NULL, photo_url TEXT NOT NULL, caption TEXT DEFAULT '',
  "order" INTEGER DEFAULT 0, is_backdrop INTEGER NOT NULL DEFAULT 0, section TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (checkpoint_id) REFERENCES checkpoints(id) ON DELETE CASCADE);
CREATE INDEX idx_photos_checkpoint ON photos(checkpoint_id);
CREATE INDEX idx_checkpoints_created ON checkpoints(created_at);`;

function tidied(stops: [id: number, name: string][], photos: [id: number, stop: number, order: number][]) {
  const db = new Database(':memory:');
  db.exec(`PRAGMA foreign_keys = ON; ${BEFORE}`);
  for (const stop of stops) db.prepare('INSERT INTO checkpoints (id, location_name, lat, lng) VALUES (?, ?, 0, 0)').run(...stop);
  for (const photo of photos) db.prepare(`INSERT INTO photos (id, checkpoint_id, "order", photo_url, caption) VALUES (?, ?, ?, 'x', 'Halo')`).run(...photo);
  db.exec(sql('migration_only_roda.sql'));
  const rows = (query: string) => db.prepare(query).raw().all();
  return { rows, photos: rows('SELECT id, checkpoint_id FROM photos ORDER BY checkpoint_id, "order", id') };
}

test('the tidied database has the columns and the index of a new one', () => {
  const fresh = new Database(':memory:');
  fresh.exec(sql('schema.sql'));
  const { rows } = tidied([], []);
  for (const table of ['checkpoints', 'photos']) {
    const columns = `SELECT name FROM pragma_table_info('${table}') ORDER BY name`;
    assert.deepEqual(rows(columns), fresh.prepare(columns).raw().all());
  }
  assert.deepEqual(rows("SELECT name FROM sqlite_master WHERE type = 'index'"), [['idx_photos_place']]);
});

test('the second Bandung joins the first, behind its photos', () => {
  const { rows, photos } = tidied([[8, 'Tasikmalaya'], [9, 'Bandung'], [10, 'Bandung']], [[1, 8, 0], [2, 9, 0], [3, 9, 4], [4, 10, 1], [5, 10, 0]]);
  assert.deepEqual(rows('SELECT id FROM checkpoints'), [[8], [9]]);
  assert.deepEqual(photos, [[1, 8], [2, 9], [3, 9], [5, 9], [4, 9]]);
});

test('stops with other names stay as they are, with their photos', () => {
  const { rows, photos } = tidied([[9, 'Bandung'], [10, 'Lembang']], [[1, 9, 0], [2, 10, 0]]);
  assert.deepEqual(rows('SELECT id FROM checkpoints'), [[9], [10]]);
  assert.deepEqual(photos, [[1, 9], [2, 10]]);
});
