/** What every API route shares: JSON answers, the sign-in check, and errors that don't give away how the server works. */
import type { APIContext, APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { HttpError } from './errors.ts';
import { SESSION_COOKIE, isSession } from './session.ts';

type Handler = (context: APIContext) => Promise<Response>;

export const json = (data: unknown, status = 200): Response =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  });

export const isSignedIn = ({ cookies }: Pick<APIContext, 'cookies'>): Promise<boolean> =>
  isSession(cookies.get(SESSION_COOKIE)?.value, env.ADMIN_PASSWORD);

/** A route that anyone may call. */
export const publicRoute =
  (handle: Handler): APIRoute =>
  async (context) => {
    try {
      return await handle(context);
    } catch (err) {
      if (err instanceof HttpError) return json({ error: err.message }, err.status);
      console.error(`[${context.request.method} ${context.routePattern}]`, err);
      return json({ error: 'Terjadi kesalahan di server. Coba lagi.' }, 500);
    }
  };

/** A route for the signed-in admin only. */
export const adminRoute = (handle: Handler): APIRoute =>
  publicRoute(async (context) => {
    if (!(await isSignedIn(context))) throw new HttpError(401, 'Masuk dulu untuk melanjutkan.');
    return handle(context);
  });
