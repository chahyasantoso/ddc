/**
 * The admin's sign-in, kept in a cookie that page scripts can't read: "<expiry>.<HMAC of the expiry>".
 * The admin password is the key, so changing it signs every device out. Nothing is stored on the server.
 */
export const SESSION_COOKIE = 'ddc-admin';
export const SESSION_SECONDS = 14 * 24 * 60 * 60;

const bytes = (text: string) => new TextEncoder().encode(text);

const keyOf = (password: string) =>
  crypto.subtle.importKey('raw', bytes(password), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);

const toHex = (buffer: ArrayBuffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');
const fromHex = (hex: string) => Uint8Array.from(hex.match(/../g) ?? [], (pair) => parseInt(pair, 16));

/** Compares through HMACs, so the time it takes says nothing about how much of the password was right. */
export async function isPassword(attempt: string, password: string): Promise<boolean> {
  if (!attempt || !password) return false;
  const message = bytes('ddc-admin-login');
  const signed = await crypto.subtle.sign('HMAC', await keyOf(attempt), message);
  return crypto.subtle.verify('HMAC', await keyOf(password), signed, message);
}

export async function createSession(password: string, now = Date.now()): Promise<string> {
  const expiry = String(now + SESSION_SECONDS * 1000);
  return `${expiry}.${toHex(await crypto.subtle.sign('HMAC', await keyOf(password), bytes(expiry)))}`;
}

/** False for a missing, changed or expired session, and always when no password is configured. */
export async function isSession(session: string | undefined, password: string | undefined, now = Date.now()): Promise<boolean> {
  const [, expiry, signature] = /^(\d{13})\.([0-9a-f]{64})$/.exec(session ?? '') ?? [];
  if (!password || !expiry || !signature || Number(expiry) <= now) return false;
  return crypto.subtle.verify('HMAC', await keyOf(password), fromHex(signature), bytes(expiry));
}
