/** Starts the ride: reads the story from the page, measures its photos, and builds the stage around it. */
import { Object3D } from "three";
import { lerp, smooth } from "./curves";
import { createDots } from "./canvas/dots";
import { createRain } from "./canvas/rain";
import { createEnd } from "./dom/end";
import { createGuide } from "./dom/guide";
import { createPrints } from "./dom/photos";
import { createViewer } from "./dom/viewer";
import { createTaps } from "./dom/taps";
import { createWords } from "./dom/words";
import { buildRoute } from "./geo";
import { loadRelief } from "./load";
import { DAY, air, setHour } from "./palette";
import { createPhotos, hasWater } from "./photos";
import { probe } from "./probe";
import { createPilot } from "./pilot";
import { createClouds } from "./scenes/clouds";
import { createIsland } from "./scenes/island";
import { createRoad } from "./scenes/road";
import { createSheet } from "./scenes/sheet";
import { type Ground, type Shot, type Stop, buildScore, hoursOf } from "./score";
import { createStage, setters } from "./stage";
import type { World } from "./world";

const $ = <E extends HTMLElement>(id: string) => document.getElementById(id) as E;
/** Viewport heights of scrolling in one screen of the score. */
const UNIT = 0.68;

export interface Told {
  id: number;
  slug: string;
  name: string;
  note: string;
  lat: number;
  lng: number;
  shots: { id: number; url: string; caption: string; backdrop: boolean }[];
}

async function build(): Promise<void> {
  const root = document.documentElement;
  const { stops: told } = JSON.parse($("ddc-data").textContent!) as { stops: Told[] };
  if (!told.length) return void root.classList.remove("ride");
  const bar = (share: number) => $("start").style.setProperty("--done", String(share));
  let done = 0;
  const step = (n: number) => bar((done += n));

  const urls = told.flatMap((s) => s.shots.map((p) => p.url));
  let seen = 0;
  const [looks] = await Promise.all([
    probe(urls, 5000, (n) => (step((n - seen) * 0.3), (seen = n))),
    document.fonts.load("900 40px 'Anybody Variable'"),
    document.fonts.load("600 17px 'Overpass Variable'"),
  ]);
  let i = 0;
  const stops: Stop[] = told.map((s) => ({
    ...s,
    shots: s.shots.map((p): Shot => {
      return { ...p, ...looks[i++]!, water: hasWater(p.url) };
    }),
  }));
  const score = buildScore(stops);
  const stage = createStage($("gl"), $("paper"));
  const world: World = { stage, score, stops, route: buildRoute(stops) };
  $("story").style.height = `calc(${(score.length * UNIT).toFixed(2)} * 100lvh + 100lvh)`;

  const photos = createPhotos(stage);
  const relief = loadRelief();
  const [road, island] = await Promise.all([
    createRoad(world, photos).then((r) => (step(0.3), r)),
    relief.then((r) => createIsland(world, r)).then((r) => (step(0.3), r)),
  ]);
  const sheet = createSheet(world, photos);
  const clouds = createClouds(world);

  await Promise.all([road.warm(), island.warm(), sheet.warm(), clouds.warm()]);

  const hours = hoursOf(score, stops.length, DAY);
  const day = stage.engine.element(setters(new Object3D(), { hour: setHour }), { hour: 0 });
  day.run(
    (t) => {
      let k = 0;
      while (k + 2 < hours.length && hours[k + 1]![0] < t) k++;
      const [a, x] = hours[k]!;
      const [b, y] = hours[k + 1]!;
      return { hour: lerp(x, y, smooth(a, b, t)) };
    },
    {},
    { time: stage.ride },
  );
  stage.engine.watch(stage.ambient, (ms) => {
    air.time.value = ms / 1000;
    stage.mark();
  });

  const groundAt = (t: number): Ground => score.swaps.reduce<Ground>((g, s) => (t >= s.at ? s.to : g), "road");
  stage.onFrame(() => {
    const covered = sheet.covers() || clouds.shut();
    if (!covered) (groundAt(stage.ride.current) === "road" ? road : island).draw();
    sheet.draw();
    clouds.draw();
  });

  const layer = $("layer");
  const ui = $("ui");
  ui.hidden = false;
  const viewer = createViewer(world);
  createRain(world);
  createDots(world);
  createPrints(world, layer, (shot, from) => viewer.open(shot, from));
  createWords(world, layer, road, island);
  const pilot = createPilot(world, clouds);
  const taps = createTaps(world, $("stage"), { road, sheet, shut: () => clouds.shut() }, pilot, viewer);
  createGuide(world, ui, pilot, island, await relief, viewer);
  createEnd(world, ui, pilot);

  // In the text for screen readers each photo is a link: it opens here instead of leaving the page.
  const shots = new Map(stops.flatMap((s) => s.shots.map((p) => [String(p.id), p] as const)));
  $("story").addEventListener("click", (e) => {
    const shot = shots.get((e.target as HTMLElement).closest<HTMLElement>("a[data-shot]")?.dataset["shot"] ?? "");
    if (!shot) return;
    e.preventDefault();
    viewer.open(shot);
  });
  // Tabbing through those links takes the ride along, so the focus is never on something out of sight.
  $("story").addEventListener("focusin", (e) => {
    const link = e.target as HTMLElement;
    const beat = pilot.beats.find((b) => String(b.shot.id) === link.dataset["shot"]);
    if (link.matches(":focus-visible")) pilot.to(beat ? beat.at + 0.12 : score.length);
  });

  bar(1);
  root.classList.add("running");
  if (import.meta.env.DEV) Object.assign(window, { ddc: { stage, score, world, island, road, pilot, where: (i: number) => taps.where(pilot.beats[i]!.shot) } });
}

export async function boot(): Promise<void> {
  const root = document.documentElement;
  if (!root.classList.contains("ride")) return;
  try {
    await build();
  } catch (e) {
    // The story itself is still in the page: show it plainly.
    console.error("The ride could not start:", e);
    root.classList.remove("ride", "running");
  }
}
