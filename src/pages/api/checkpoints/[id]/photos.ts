import { env } from 'cloudflare:workers';
import { badRequest, notFound } from '../../../../lib/server/errors';
import { adminRoute, json } from '../../../../lib/server/http';
import { toId, toNewPhoto } from '../../../../lib/server/input';
import { addPhoto, findStop } from '../../../../lib/server/journal';
import { getStorageProvider } from '../../../../lib/storage';

export const POST = adminRoute(async ({ params, request }) => {
  const stopId = toId(params.id);
  const form = await request.formData().catch(() => {
    throw badRequest('Isi permintaan tidak terbaca.');
  });
  const { file, ...photo } = toNewPhoto(form);
  if (!(await findStop(stopId))) throw notFound('Perhentian');
  const url = await getStorageProvider(env).uploadPhoto(file, String(stopId));
  return json(await addPhoto(stopId, url, photo), 201);
});
