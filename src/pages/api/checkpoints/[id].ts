import { notFound } from '../../../lib/server/errors';
import { adminRoute, json } from '../../../lib/server/http';
import { readFields, toId, toStop } from '../../../lib/server/input';
import { deleteStop, editStop } from '../../../lib/server/journal';

export const PATCH = adminRoute(async ({ request, params }) => {
  const stop = await editStop(toId(params.id), toStop(await readFields(request)));
  if (!stop) throw notFound('Perhentian');
  return json(stop);
});

export const DELETE = adminRoute(async ({ params }) => {
  if (!(await deleteStop(toId(params.id)))) throw notFound('Perhentian');
  return json({ success: true });
});
