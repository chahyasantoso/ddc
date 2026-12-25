/** Signing in, with a limit on how often one connection may guess. */
import { signHex } from './hmac.ts';
import { createSession, isPassword } from './session.ts';

export const MAX_ATTEMPTS = 10;
export const WINDOW_MS = 15 * 60 * 1000;

/** The attempts one caller made since a moment in time (milliseconds). */
export interface Attempts {
  count: number;
  since: number;
}

export interface AttemptStore {
  /** Forgets attempts that began at `staleBefore` or earlier, then counts this one and gives the total. */
  add(caller: string, now: number, staleBefore: number): Promise<Attempts>;
  clear(caller: string): Promise<void>;
}

export type LoginResult =
  | { kind: 'signed-in'; session: string }
  | { kind: 'wrong-password' }
  | { kind: 'too-many'; retryMinutes: number };

/** One home or phone connection owns a whole IPv6 /64, so its first half stands for all of its addresses. */
export function networkOf(address: string): string {
  if (!address.includes(':')) return address;
  const [left = [], right] = address.split('::').map((side) => side.split(':').filter(Boolean));
  const zeros = right ? Array<string>(Math.max(0, 8 - left.length - right.length)).fill('0') : [];
  return [...left, ...zeros, ...(right ?? [])].slice(0, 4).join(':');
}

/** Counts the attempt before looking at the password, so guesses sent all at once are limited too. */
export async function login(
  attempt: { password: unknown; address: string },
  expected: string,
  store: AttemptStore,
  now = Date.now(),
): Promise<LoginResult> {
  // Signed, so that the database holds no addresses.
  const caller = await signHex(expected, `login:${networkOf(attempt.address)}`);
  const { count, since } = await store.add(caller, now, now - WINDOW_MS);
  if (count > MAX_ATTEMPTS) return { kind: 'too-many', retryMinutes: Math.max(1, Math.ceil((since + WINDOW_MS - now) / 60_000)) };
  if (typeof attempt.password !== 'string' || !(await isPassword(attempt.password, expected))) return { kind: 'wrong-password' };
  await store.clear(caller);
  return { kind: 'signed-in', session: await createSession(expected, now) };
}
