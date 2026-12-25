import { json, publicRoute } from '../../../lib/server/http';
import { SESSION_COOKIE } from '../../../lib/server/session';

export const POST = publicRoute(async ({ cookies }) => {
  cookies.delete(SESSION_COOKIE, { path: '/' });
  return json({ success: true });
});
