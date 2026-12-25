import { adminRoute, json, publicRoute } from '../../lib/server/http';
import { readFields, toStop } from '../../lib/server/input';
import { addStop, listStops } from '../../lib/server/journal';

export const GET = publicRoute(async () => json(await listStops()));

export const POST = adminRoute(async ({ request }) => json(await addStop(toStop(await readFields(request))), 201));
