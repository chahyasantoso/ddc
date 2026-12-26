import { flushSync } from 'react-dom';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Makes a change with a view transition where the browser has them. */
export function morph(change: () => void): Promise<unknown> {
  if (!document.startViewTransition || calm()) {
    change();
    return Promise.resolve();
  }
  return document.startViewTransition(() => flushSync(change)).finished.catch(() => undefined);
}
