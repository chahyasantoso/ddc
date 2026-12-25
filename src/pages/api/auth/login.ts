import { env } from 'cloudflare:workers';
import { HttpError } from '../../../lib/server/errors';
import { json, publicRoute } from '../../../lib/server/http';
import { readFields } from '../../../lib/server/input';
import { SESSION_COOKIE, SESSION_SECONDS, createSession, isPassword } from '../../../lib/server/session';

/** Makes guessing slower. */
const WRONG_PASSWORD_DELAY = 500;

export const POST = publicRoute(async ({ request, cookies, url }) => {
  const { password } = await readFields(request);
  const expected = env.ADMIN_PASSWORD;
  if (!expected) throw new Error('ADMIN_PASSWORD is not set');
  if (typeof password !== 'string' || !(await isPassword(password, expected))) {
    await new Promise((done) => setTimeout(done, WRONG_PASSWORD_DELAY));
    throw new HttpError(401, 'Password salah');
  }
  cookies.set(SESSION_COOKIE, await createSession(expected), {
    path: '/',
    httpOnly: true,
    // Only a local server runs without HTTPS.
    secure: url.protocol === 'https:',
    sameSite: 'lax',
    maxAge: SESSION_SECONDS,
  });
  return json({ success: true });
});
