/** What the page shows, as `data-showing` on <html>. Without it that is the plain story: scripts are off, or the browser can't draw the
 *  ride. The first lines of `index.astro` set "loading" and see to files that never arrive, `roda.css` does the rest. */
type Showing =
  /** The loading screen, over an empty stage. */
  | "loading"
  /** The ride. */
  | "moving"
  /** The plain story with a way to try again: the ride failed, or the visitor didn't want to wait for it. */
  | "stuck";

/** Ends the loading. Whichever way that went, it stays so until the page is opened again. */
export function show(next: Exclude<Showing, "loading">) {
  const { dataset } = document.documentElement;
  if (isLoading()) dataset.showing = next satisfies Showing;
}
export const isLoading = () => document.documentElement.dataset.showing === ("loading" satisfies Showing);
