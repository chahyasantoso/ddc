/** RODA: one wheel rolls from Surabaya to Bandung and is the O of every word on the way. Moved by gerak.
 *
 *  This file only puts the parts together. Where to find what: README.md beside it. How it should look and move: DESIGN.md. */
import { ready } from "gerak/dom";
import { createFrame } from "./frame";
import type { Face } from "./lettering";
import type { RideOptions } from "./ride";
import type { Round } from "./round";
import { title } from "./scenes/opening";
import { isLoading, show } from "./showing";
import { readStory } from "./story";
import { arrivalOf, V } from "./timeline";
import { createTurn } from "./turn";
import { createWorld } from "./world";

/** Loads the two typefaces, and measures the one that the words are set in. */
async function loadFace(): Promise<Face> {
  await Promise.all([
    document.fonts.load('400 40px "Bowlby One"', "RODASGPLNGMBYUR!"),
    document.fonts.load('500 20px "Gabarito Variable"'),
  ]);
  const context = document.createElement("canvas").getContext("2d")!;
  context.font = '400 1000px "Bowlby One"';
  const box = context.measureText("H");
  return {
    cap: box.actualBoundingBoxAscent / 1000,
    drop: (box.fontBoundingBoxAscent - box.fontBoundingBoxDescent) / 2000,
    advance: (char) => context.measureText(char).width / 1000,
  };
}

async function start(off: AbortSignal) {
  const story = readStory(document.querySelector("#data")!.textContent!);
  if (!story.photos.length) throw new Error("There are no photos to ride with.");
  const world = createWorld(story, await loadFace(), off);
  const turn = createTurn(world);
  createFrame(world);

  let riding: Promise<Round | undefined> | undefined;
  const loadRide = (options?: RideOptions) =>
    (riding ??= import("./ride")
      .then(({ startRide }) => startRide(world, turn, options))
      .catch((e) => {
        riding = undefined;
        throw e;
      }));

  const arrival = arrivalOf(location.hash.slice(1));
  const tuning = new URLSearchParams(location.search).has("atur");
  const scrolled = scrollY > 0;

  if (arrival !== undefined || scrolled || tuning) {
    const opening = title(world, false);
    if (tuning) (await import("./tuning")).showTuning(world.pace.feel);
    if (arrival !== undefined) world.pace.jump(arrival / V.end);
    const round = await loadRide({ waitForTextures: arrival !== undefined });
    if (off.aborted) return;
    if (!isLoading()) throw new Error("The plain story shows already.");
    show("moving");
    if (arrival === undefined && !scrolled && round) {
      round.arrive();
      opening.wake();
    }
    return;
  }

  // Stage 1 stays pure DOM with `roda.webp` so Three.js loads only once the visitor interacts.
  const opening = title(world, true);
  if (!isLoading()) throw new Error("The plain story shows already.");
  show("moving");
  opening.wake();

  const trigger = new AbortController();
  if (off.aborted) return;
  off.addEventListener("abort", () => trigger.abort(), { once: true });
  const wakeRide = (event: Event) => {
    trigger.abort();
    const dest = event.type === "hashchange" ? arrivalOf(location.hash.slice(1)) : undefined;
    void loadRide({ handoff: opening })
      .then(() => {
        if (dest !== undefined && !off.aborted) world.pace.jump(dest / V.end);
      })
      .catch((e) => console.error(e));
  };
  const events = ["scroll", "wheel", "touchstart", "pointerdown", "keydown", "hashchange"] as const;
  for (const name of world.touch ? events : [...events, "pointermove" as const]) {
    addEventListener(name, wakeRide, { passive: true, signal: trigger.signal });
  }
}

const off = new AbortController();
ready(
  start(off.signal).catch((e) => {
    console.error(e);
    off.abort();
    show("stuck");
  }),
);
