import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SESSION_SECONDS, createSession, isPassword, isSession } from '../src/lib/server/session.ts';

const NOW = 1_800_000_000_000;

test('accepts only the exact password', async () => {
  assert.equal(await isPassword('rahasia', 'rahasia'), true);
  for (const wrong of ['', 'Rahasia', 'rahasia ', 'rahasi']) assert.equal(await isPassword(wrong, 'rahasia'), false);
  assert.equal(await isPassword('', ''), false);
});

test('a session holds until it expires', async () => {
  const session = await createSession('rahasia', NOW);
  assert.equal(await isSession(session, 'rahasia', NOW), true);
  assert.equal(await isSession(session, 'rahasia', NOW + SESSION_SECONDS * 1000 - 1), true);
  assert.equal(await isSession(session, 'rahasia', NOW + SESSION_SECONDS * 1000), false);
});

test('changing the password ends every session', async () => {
  assert.equal(await isSession(await createSession('lama', NOW), 'baru', NOW), false);
});

test('refuses a session with a later expiry written into it', async () => {
  const [expiry, signature] = (await createSession('rahasia', NOW)).split('.');
  assert.equal(await isSession(`${Number(expiry) + 1}.${signature}`, 'rahasia', NOW), false);
});

test('refuses everything when no password is configured', async () => {
  assert.equal(await isSession(await createSession('rahasia', NOW), undefined, NOW), false);
  for (const junk of [undefined, '', '.', 'a.b', `${NOW + 1}.`]) assert.equal(await isSession(junk, 'rahasia', NOW), false);
});
