import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_ATTEMPTS, WINDOW_MS, login, networkOf, type AttemptStore, type Attempts } from '../src/lib/server/login.ts';
import { isSession } from '../src/lib/server/session.ts';

const NOW = 1_800_000_000_000;
const HOME = '203.0.113.7';

function memoryStore(): AttemptStore & { rows: Map<string, Attempts> } {
  const rows = new Map<string, Attempts>();
  return {
    rows,
    async add(caller, now, staleBefore) {
      for (const [key, row] of rows) if (row.since <= staleBefore) rows.delete(key);
      const row = rows.get(caller) ?? { count: 0, since: now };
      rows.set(caller, { ...row, count: row.count + 1 });
      return rows.get(caller)!;
    },
    async clear(caller) {
      rows.delete(caller);
    },
  };
}

const guess = (store: AttemptStore, password: unknown, now = NOW, address = HOME) => login({ password, address }, 'rahasia', store, now);

async function useUp(store: AttemptStore) {
  for (let i = 0; i < MAX_ATTEMPTS; i++) assert.equal((await guess(store, 'salah')).kind, 'wrong-password');
}

test('the right password signs in and forgets earlier mistakes', async () => {
  const store = memoryStore();
  await guess(store, 'salah');
  const result = await guess(store, 'rahasia');
  assert.ok(result.kind === 'signed-in' && (await isSession(result.session, 'rahasia', NOW)));
  assert.equal(store.rows.size, 0);
});

test('too many guesses block even the right password, until the window has passed', async () => {
  const store = memoryStore();
  await useUp(store);
  assert.deepEqual(await guess(store, 'rahasia', NOW + 60_000), { kind: 'too-many', retryMinutes: 14 });
  assert.equal((await guess(store, 'rahasia', NOW + WINDOW_MS)).kind, 'signed-in');
});

test('one blocked caller does not block another', async () => {
  const store = memoryStore();
  await useUp(store);
  assert.equal((await guess(store, 'rahasia', NOW, '198.51.100.1')).kind, 'signed-in');
});

test('something other than text is a wrong password', async () => {
  for (const junk of [undefined, null, 1, ['rahasia']]) assert.equal((await guess(memoryStore(), junk)).kind, 'wrong-password');
});

test('stores no addresses', async () => {
  const store = memoryStore();
  await guess(store, 'salah');
  assert.match([...store.rows.keys()].join(), /^[0-9a-f]{64}$/);
});

test('takes the addresses of one IPv6 network together', () => {
  assert.equal(networkOf(HOME), HOME);
  assert.equal(networkOf('2001:db8:1:2:3:4:5:6'), '2001:db8:1:2');
  assert.equal(networkOf('2001:db8:1:2::9'), '2001:db8:1:2');
  assert.equal(networkOf('2001:db8::9'), '2001:db8:0:0');
  assert.equal(networkOf('::1'), '0:0:0:0');
});
