import { assertNever } from "../lib/assertNever";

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
  if (!isLoading()) return;
  dataset.showing = next satisfies Showing;
  switch (next) {
    case "moving": {
      const start = document.getElementById("start");
      if (!start) break;
      // Keep keyboard focus and assistive tech out while #start fades, then stop painting it.
      start.inert = true;
      let done = false;
      const onEnd = (e: TransitionEvent) => {
        if (e.target === start) hide();
      };
      const hide = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        start.removeEventListener("transitionend", onEnd);
        start.hidden = true;
      };
      const timer = setTimeout(hide, 350);
      start.addEventListener("transitionend", onEnd);
      break;
    }
    case "stuck":
      break;
    default:
      assertNever(next);
  }
}
export const isLoading = () => document.documentElement.dataset.showing === ("loading" satisfies Showing);
