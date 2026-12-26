import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HttpError } from '../src/lib/server/errors.ts';
import { toAiChange, toCaptionRequest, toId, toNewPhoto, toPhotoChange, toStop } from '../src/lib/server/input.ts';

const refused = (work: () => unknown) => assert.throws(work, (err) => err instanceof HttpError && err.status === 400);

function form(file: File | null, fields: Record<string, string> = {}): FormData {
  const data = new FormData();
  if (file) data.append('photo', file);
  for (const [name, value] of Object.entries(fields)) data.append(name, value);
  return data;
}

test('ids are positive whole numbers', () => {
  assert.equal(toId('42'), 42);
  for (const bad of [undefined, '', '0', '-1', '1.5', '1e3', '1 OR 1=1']) refused(() => toId(bad));
});

test('a stop needs a name and a place on earth', () => {
  const stop = { location_name: ' Wonosobo ', lat: -7.36, lng: 109.9 };
  assert.deepEqual(toStop(stop), { location_name: 'Wonosobo', lat: -7.36, lng: 109.9, description: null });
  for (const bad of [{ location_name: ' ' }, { lat: 91 }, { lng: '109' }, { lat: NaN }, { description: 'x'.repeat(2001) }]) refused(() => toStop({ ...stop, ...bad }));
});

test('a photo change keeps known fields only', () => {
  assert.deepEqual({ ...toPhotoChange({ caption: '', id: 9, photo_url: 'x' }) }, { caption: '', order: undefined, is_backdrop: undefined, section: undefined });
  for (const bad of [{ caption: 5 }, { order: 1.5 }, { order: -1 }]) refused(() => toPhotoChange(bad));
});

test('a photo goes to a section that exists, or to none', () => {
  assert.equal(toPhotoChange({ section: 'gomblang' }).section, 'gomblang');
  assert.equal(toPhotoChange({ section: null }).section, null);
  for (const section of ['', 'Gomblang', 'toString', '__proto__', 7, ['gomblang']]) refused(() => toPhotoChange({ section }));
  const file = new File(['x'], 'a.webp', { type: 'image/webp' });
  assert.equal(toNewPhoto(form(file, { section: 'bandung' })).section, 'bandung');
  assert.equal(toNewPhoto(form(file, { section: '' })).section, null);
  assert.equal(toNewPhoto(form(file)).section, null);
  refused(() => toNewPhoto(form(file, { section: 'jakarta' })));
});

test('only pictures of a sensible size are taken', () => {
  const photo = toNewPhoto(form(new File(['x'], 'a.webp', { type: 'image/webp' }), { caption: 'Halo', order: '3', is_backdrop: '1' }));
  assert.deepEqual([photo.caption, photo.order, photo.is_backdrop], ['Halo', 3, 1]);
  refused(() => toNewPhoto(form(null)));
  refused(() => toNewPhoto(form(new File(['<svg/>'], 'a.svg', { type: 'image/svg+xml' }))));
  refused(() => toNewPhoto(form(new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'a.png', { type: 'image/png' }))));
});

test('AI settings and requests are checked', () => {
  assert.equal(toAiChange({ caption_tone: 'casual' }).caption_tone, 'casual');
  refused(() => toAiChange({ caption_tone: 'marah' }));
  refused(() => toCaptionRequest({ existingCaption: '' }));
  refused(() => toCaptionRequest({ photoBase64: 'AA', photoMimeType: 'text/html' }));
});
