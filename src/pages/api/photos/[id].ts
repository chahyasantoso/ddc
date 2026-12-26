import { env } from 'cloudflare:workers';
import { cutFrom } from '../../../lib/admin/cutouts';
import { conflict, notFound } from '../../../lib/server/errors';
import { adminRoute, json } from '../../../lib/server/http';
import { readFields, toId, toPhotoChange } from '../../../lib/server/input';
import { deletePhoto, editPhoto, findPhoto } from '../../../lib/server/journal';
import { getStorageProvider } from '../../../lib/storage';

/** Sample photos from db/seed.sql are not in storage. */
const isSample = (url: string) => url.includes('/seed/');

export const PATCH = adminRoute(async ({ request, params }) => {
  const photo = await editPhoto(toId(params.id), toPhotoChange(await readFields(request)));
  if (!photo) throw notFound('Foto');
  return json(photo);
});

export const DELETE = adminRoute(async ({ params }) => {
  const photo = await findPhoto(toId(params.id));
  if (!photo) throw notFound('Foto');
  const needed = cutFrom(photo.id);
  if (needed) throw conflict(needed);
  if (!isSample(photo.photo_url)) await getStorageProvider(env).deletePhoto(photo.photo_url);
  await deletePhoto(photo.id);
  return json({ success: true });
});
