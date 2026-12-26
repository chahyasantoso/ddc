import assert from 'node:assert/strict';
import { test } from 'node:test';
import { placedIn } from '../src/roda/places.ts';
import type { SectionName } from '../src/roda/sections.ts';

const many = (count: number, section: SectionName | null, from = 0) => Array.from({ length: count }, (_, i) => ({ id: from + i, section }));

test('a section shows the first photos meant for it, up to its most', () => {
  const photos = [...many(3, 'surabaya'), ...many(2, null, 10), ...many(4, 'nganjuk', 20)];
  assert.deepEqual(placedIn(photos, 'surabaya').map((p) => p.id), [0, 1]);
  assert.deepEqual(placedIn(photos, 'nganjuk').map((p) => p.id), [20, 21, 22, 23]);
  assert.deepEqual(placedIn(photos, 'bandung'), []);
});
