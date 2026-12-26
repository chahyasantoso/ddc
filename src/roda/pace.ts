/** How fast the story goes by. A hard flick on a phone can throw the scroll through ten screens in a second. So a finger has a top
 *  speed, and the flick after it dies away soon: it carries the story about one screen, however hard it was. The stage stands still on
 *  the screen, so nobody sees the scroll itself being held back. */
import type { Engine, Value } from "gerak";
import { scrollValue } from "gerak/dom";
import { clamp } from "gerak/moves";
import { assertNever } from "../lib/assertNever";
import { V } from "./timeline";

/** How the scroll feels under a finger, in screens. */
export interface Feel {
  /** The top speed while a finger moves the page, per second. */
  finger: number;
  /** The top speed of a flick as the finger lets go, per second. From there it dies away. */
  flick: number;
  /** How far a flick can carry the story. */
  reach: number;
}
export const FEEL: Readonly<Feel> = { finger: 2.2, flick: 1.5, reach: 1 };

/** The length of the story in screens. */
const STORY = V.end / 100;
/** The longest time in ms that one step of the scroll counts for. After a rest the story starts softly. */
const LONGEST_STEP = 50;
/** A flick is over when the scroll has been quiet for this many ms. */
const QUIET = 300;

/** What moves the scroll. `page` is all that is not a finger: a mouse wheel, a key, the scroll bar, the browser itself. */
type Driver = { by: "page" } | { by: "finger" } | { by: "flick"; since: number };

/** How fast the story may go at the time `now`, in screens per second. */
function topSpeed(driver: Driver, feel: Readonly<Feel>, now: number): number {
  switch (driver.by) {
    case "page":
      return Infinity;
    case "finger":
      return feel.finger;
    case "flick": // Fades so that the whole way adds up to `reach`.
      return feel.flick * Math.exp((((driver.since - now) / 1000) * feel.flick) / feel.reach);
    default:
      return assertNever(driver);
  }
}

/** The next place after a step of `by` that took `ms`. Places run from 0 to 1. */
function paced(from: number, by: number, ms: number, speed: number): number {
  const most = ((speed / STORY) * Math.min(ms, LONGEST_STEP)) / 1000;
  return clamp(from + clamp(by, -most, most), 0, 1);
}

export interface Pace {
  /** The place in the story, from 0 to 1. */
  readonly value: Value;
  /** May be changed at any time. */
  readonly feel: Feel;
  /** Goes to a place at once. */
  jump(to: number): void;
}

/** `off` gives the scroll back to the page, for when the ride can't go on. */
export function createPace(engine: Pick<Engine<never>, "value" | "cross">, off: AbortSignal): Pace {
  const scroll = scrollValue(engine);
  const value = engine.value(scroll.value.current);
  const feel: Feel = { ...FEEL };
  let driver: Driver = { by: "page" },
    scrolled = scroll.value.current, // where the scroll was at the last step
    stepped = 0, // when that was
    timer = 0,
    frame = 0;

  const page = document.documentElement;
  const scrollPage = (to: number) => {
    scrollTo({ top: to * (page.scrollHeight - page.clientHeight), behavior: "instant" });
    scrolled = to;
  };
  const stopWaiting = () => {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
  };
  /** Waits for the flick to end. Then the scroll stands where the story is, and is free again. A busy phone can be late with its scroll
   *  events. They come before the next frame is drawn, so that frame decides whether it was really quiet. */
  const waitForQuiet = () => {
    stopWaiting();
    timer = window.setTimeout(() => {
      frame = requestAnimationFrame(() => {
        driver = { by: "page" };
        if (scrolled !== value.current) scrollPage(value.current);
      });
    }, QUIET);
  };

  scroll.onChange((n) => {
    const now = performance.now(),
      next = paced(value.current, n - scrolled, now - stepped, topSpeed(driver, feel, now));
    stepped = now;
    scrolled = n;
    switch (driver.by) {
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

  const touch = () => {
    stopWaiting();
    driver = { by: "finger" };
  };
  const letGo = (e: TouchEvent) => {
    if (e.touches.length) return;
    driver = { by: "flick", since: performance.now() };
    waitForQuiet();
  };
  const listening = { passive: true, signal: off };
  addEventListener("touchstart", touch, listening);
  addEventListener("touchend", letGo, listening);
  addEventListener("touchcancel", letGo, listening);

  return {
    value,
    feel,
    jump(to) {
      scrollPage(to);
      value.set(to, { jump: true });
    },
  };
}
