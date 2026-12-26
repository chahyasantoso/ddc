import { env } from 'cloudflare:workers';
import { assertNever } from '../../../lib/assertNever';
import { HttpError } from '../../../lib/server/errors';
import { json, publicRoute } from '../../../lib/server/http';
import { readFields } from '../../../lib/server/input';
import { login } from '../../../lib/server/login';
import { loginAttempts } from '../../../lib/server/loginAttempts';
import { SESSION_COOKIE, SESSION_SECONDS } from '../../../lib/server/session';

export const POST = publicRoute(async ({ request, cookies, url, clientAddress }) => {
  const { password } = await readFields(request);
  if (!env.ADMIN_PASSWORD) throw new Error('ADMIN_PASSWORD is not set');

  const result = await login({ password, address: clientAddress }, env.ADMIN_PASSWORD, loginAttempts);
  switch (result.kind) {
    case 'signed-in':
      cookies.set(SESSION_COOKIE, result.session, {
        path: '/',
        httpOnly: true,
        // Only a local server runs without HTTPS.
        secure: url.protocol === 'https:',
        sameSite: 'lax',
        maxAge: SESSION_SECONDS,
      });
      return json({ success: true });
    case 'wrong-password':
      throw new HttpError(401, 'Password salah');
    case 'too-many':
      throw new HttpError(429, `Terlalu banyak percobaan. Coba lagi dalam ${result.retryMinutes} menit.`);
    default:
      return assertNever(result);
  }
});
