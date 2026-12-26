import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import Database from 'better-sqlite3';
import { placedIn } from '../src/roda/places.ts';
import { isSectionName, SECTIONS, type SectionName } from '../src/roda/sections.ts';

const many = (count: number, section: SectionName | null, from = 0) => Array.from({ length: count }, (_, i) => ({ id: from + i, section }));

test('a section shows the first photos meant for it, up to its most', () => {
  const photos = [...many(3, 'surabaya'), ...many(2, null, 10), ...many(4, 'nganjuk', 20)];
  assert.deepEqual(placedIn(photos, 'surabaya').map((p) => p.id), [0, 1]);
  assert.deepEqual(placedIn(photos, 'nganjuk').map((p) => p.id), [20, 21, 22, 23]);
  assert.deepEqual(placedIn(photos, 'bandung'), []);
});

test('the migration gives the photos of the ride a section that exists and has room, and leaves the rest alone', () => {
  const db = new Database(':memory:');
  db.exec('CREATE TABLE photos (id INTEGER PRIMARY KEY, caption TEXT)');
  for (let id = 1; id <= 60; id++) db.prepare('INSERT INTO photos VALUES (?, ?)').run(id, `Foto ${id}`);
  db.exec(readFileSync(new URL('../db/migration_photo_sections.sql', import.meta.url), 'utf8'));
  const rows = db.prepare('SELECT * FROM photos ORDER BY id').all() as { id: number; caption: string; section: SectionName | null }[];

  assert.ok(rows.every(({ section }) => section === null || isSectionName(section)));
  for (const name of Object.keys(SECTIONS) as SectionName[]) {
    const meant = rows.filter(({ section }) => section === name);
    assert.ok(meant.length > 0 && meant.length <= SECTIONS[name].most, name);
  }
  assert.deepEqual(rows.filter(({ id, section }) => id >= 9 && id <= 57 && !section).map(({ id }) => id), [23, 28, 29, 30, 51]);
  assert.ok(rows.every(({ id, caption }) => caption === `Foto ${id}`));
});
