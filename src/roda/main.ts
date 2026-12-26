/** RODA: one wheel rolls from Surabaya to Bandung and is the O of every word on the way. Moved by gerak.
 *
 *  This file only puts the parts together. Where to find what: README.md beside it. How it should look and move: DESIGN.md. */
import { ready } from "gerak/dom";
import { createFrame } from "./frame";
import { createGallery } from "./gallery";
import type { Face } from "./lettering";
import { createLook } from "./look";
import { createRound } from "./round";
import { baso } from "./scenes/baso";
import { byur } from "./scenes/byur";
import { gaspol } from "./scenes/gaspol";
import { gomblang } from "./scenes/gomblang";
import { nasgor } from "./scenes/nasgor";
import { ngoding } from "./scenes/ngoding";
import { list, title } from "./scenes/opening";
import { ring } from "./scenes/ring";
import { soto } from "./scenes/soto";
import { wonosobo } from "./scenes/wonosobo";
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
  const round = await createRound(world, turn);

  const wakeTitle = title(world, round);
  list(world, round);
  const stops = [gaspol, nasgor, wonosobo, soto, gomblang, byur, baso].map((scene) => scene(world, round));
  const last = ngoding(world, round),
    end = ring(world, turn, last);
  createLook(world, turn, createGallery(world, turn, [...stops, last, end]), end.middle);
  createFrame(world);

  if (new URLSearchParams(location.search).has("atur")) (await import("./tuning")).showTuning(world.pace.feel);

  const arrival = arrivalOf(location.hash.slice(1));
  if (arrival !== undefined) world.pace.jump(arrival / V.end);

  await round.warm();
  if (!isLoading()) throw new Error("The plain story shows already.");
  show("moving");
  round.arrive();
  wakeTitle();
}

const off = new AbortController();
ready(
  start(off.signal).catch((e) => {
    console.error(e);
    off.abort();
    show("stuck");
  }),
);
