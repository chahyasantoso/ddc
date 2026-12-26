import { CUT_PHOTOS } from '../../../roda/cuts';
import { conflict, notFound } from '../../../lib/server/errors';
import { adminRoute, json } from '../../../lib/server/http';
import { readFields, toId, toStop } from '../../../lib/server/input';
import { deleteStop, editStop, photoIdsOf } from '../../../lib/server/journal';

export const PATCH = adminRoute(async ({ request, params }) => {
  const stop = await editStop(toId(params.id), toStop(await readFields(request)));
  if (!stop) throw notFound('Perhentian');
  return json(stop);
});

export const DELETE = adminRoute(async ({ params }) => {
  const id = toId(params.id);
  if ((await photoIdsOf(id)).some((photo) => CUT_PHOTOS.has(photo))) throw conflict('Ada gambar di RODA yang dipotong dari foto perhentian ini, jadi tidak bisa dihapus.');
  if (!(await deleteStop(id))) throw notFound('Perhentian');
  return json({ success: true });
});
