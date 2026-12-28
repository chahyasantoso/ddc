/** RODA: one wheel rolls from Surabaya to Bandung and is the O of every word on the way. Moved by gerak.
 *
 *  This file only puts the parts together. Where to find what: README.md beside it. How it should look and move: DESIGN.md. */
import { ready } from "gerak/dom";
import { createFrame } from "./frame";
import type { Face } from "./lettering";
import { createRound } from "./round";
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
  // Yield a frame between WebGL context setup and wheel geometry so they do not merge into one long task.
  await new Promise<void>((r) => requestAnimationFrame(() => r()));
  if (off.aborted) return;
  const turn = createTurn(world);
  const round = createRound(world, turn);
  const wakeTitle = title(world, round);
  createFrame(world);

  let riding: Promise<void> | undefined;
  const loadRide = (waitForTextures = false) =>
    (riding ??= import("./ride")
      .then(({ startRide }) => startRide(world, turn, round, waitForTextures))
      .catch((e) => {
        riding = undefined;
        throw e;
      }));

  const arrival = arrivalOf(location.hash.slice(1));
  const tuning = new URLSearchParams(location.search).has("atur");
  const scrolled = scrollY > 0;

  if (arrival !== undefined || scrolled || tuning) {
    if (tuning) (await import("./tuning")).showTuning(world.pace.feel);
    if (arrival !== undefined) world.pace.jump(arrival / V.end);
    await loadRide(arrival !== undefined);
    await round.warm();
    if (!isLoading()) throw new Error("The plain story shows already.");
    show("moving");
    if (arrival === undefined && !scrolled) {
      round.arrive();
      wakeTitle();
    }
    return;
  }

  if (!isLoading()) throw new Error("The plain story shows already.");
  // Hold #gl transparent until shaders compile so an unrolled wheel never flashes at the center of the O.
  world.three.setPaused(true);
  show("moving");
  wakeTitle();

  // Defer Stage 2 scenes, cards, and dish assets until the visitor interacts or navigates to a hash.
  const trigger = new AbortController();
  if (off.aborted) return;
  off.addEventListener("abort", () => trigger.abort(), { once: true });
  const wakeRide = (event: Event) => {
    trigger.abort();
    const dest = event.type === "hashchange" ? arrivalOf(location.hash.slice(1)) : undefined;
    void loadRide()
      .then(() => {
        if (dest !== undefined && !off.aborted) world.pace.jump(dest / V.end);
      })
      .catch((e) => console.error(e));
  };
  for (const name of ["scroll", "wheel", "touchstart", "pointerdown", "keydown", "hashchange"] as const) {
    addEventListener(name, wakeRide, { passive: true, signal: trigger.signal });
  }

  // Paint LCP and DOM letters before compiling shaders one object per frame.
  await new Promise<void>((r) => requestAnimationFrame(() => r()));
  if (off.aborted) return;
  await round.warm();
  if (off.aborted) return;
  if (world.now() <= 5) round.arrive(120);
  world.three.setPaused(false);
  world.engine.draw();
}

const off = new AbortController();
ready(
  start(off.signal).catch((e) => {
    console.error(e);
    off.abort();
    show("stuck");
  }),
);
