/** How fast the story goes by. A hard flick on a phone can throw the scroll through ten screens in a second. So while a finger moves
 *  the scroll, and while a flick runs on after it, the story has a top speed. The stage stands still on the screen, so nobody sees the
 *  scroll itself being held back. */
import type { Engine, Value } from "gerak";
import { scrollValue } from "gerak/dom";
import { clamp } from "gerak/moves";
import { assertNever } from "./never";
import { V } from "./timeline";

/** The top speed, in hundredths of a screen per second. */
export const TOP_SPEED = 220;
/** The longest time in ms that one step of the scroll counts for. After a rest the story starts softly. */
const LONGEST_STEP = 50;
/** A flick is over when the scroll has been quiet for this many ms. */
const QUIET = 300;

/** What moves the scroll. `page` is all that is not a finger: a mouse wheel, a key, the scroll bar, the browser itself. */
type Driver = "page" | "finger" | "flick";

/** The next place after a step of `by` that took `ms`. Places run from 0 to 1. */
export function paced(from: number, by: number, ms: number): number {
  const most = ((TOP_SPEED / V.end) * Math.min(ms, LONGEST_STEP)) / 1000;
  return clamp(from + clamp(by, -most, most), 0, 1);
}

export interface Pace {
  /** The place in the story, from 0 to 1. */
  readonly value: Value;
  /** Goes to a place at once. */
  jump(to: number): void;
}

export function createPace(engine: Pick<Engine<never>, "value" | "cross">): Pace {
  const scroll = scrollValue(engine);
  const value = engine.value(scroll.value.current);
  let driver: Driver = "page",
    scrolled = scroll.value.current, // where the scroll was at the last step
    stepped = 0, // when that was
    quiet = 0;

  const page = document.documentElement;
  const scrollPage = (to: number) => {
    scrollTo({ top: to * (page.scrollHeight - page.clientHeight), behavior: "instant" });
    scrolled = to;
  };
  /** Waits for the flick to end. Then the scroll stands where the story is, and is free again. */
  const waitForQuiet = () => {
    clearTimeout(quiet);
    quiet = window.setTimeout(() => {
      driver = "page";
      if (scrolled !== value.current) scrollPage(value.current);
    }, QUIET);
  };

  scroll.onChange((n) => {
    const now = performance.now(),
      next = paced(value.current, n - scrolled, now - stepped);
    stepped = now;
    scrolled = n;
    switch (driver) {
      case "page":
        value.set(n);
        break;
      case "finger": // Moving the scroll under a finger could break the swipe, so it only drifts from the story here.
        value.set(next);
        break;
      case "flick":
        value.set(next);
        if (next !== n) scrollPage(next);
        waitForQuiet();
        break;
      default:
        assertNever(driver);
    }
  });

  addEventListener(
    "touchstart",
    () => {
      clearTimeout(quiet);
      driver = "finger";
    },
    { passive: true },
  );
  const letGo = (e: TouchEvent) => {
    if (e.touches.length) return;
    driver = "flick";
    waitForQuiet();
  };
  addEventListener("touchend", letGo, { passive: true });
  addEventListener("touchcancel", letGo, { passive: true });

  return {
    value,
    jump(to) {
      scrollPage(to);
      value.set(to, { jump: true });
    },
  };
}
