/** Stage 2 of RODA: initializes Three.js, mounts all stops across animation frames, and sets up the gallery. */
import { createThreeWriter } from "gerak/three";
import { CARD_KEYS } from "./cards";
import { createGallery } from "./gallery";
import { createLook } from "./look";
import { createRound, type Round } from "./round";
import { baso } from "./scenes/baso";
import { byur } from "./scenes/byur";
import { gaspol } from "./scenes/gaspol";
import { gomblang } from "./scenes/gomblang";
import { list } from "./scenes/list";
import { nasgor } from "./scenes/nasgor";
import { ngoding } from "./scenes/ngoding";
import { ring } from "./scenes/ring";
import { soto } from "./scenes/soto";
import { wonosobo } from "./scenes/wonosobo";
import { createStage } from "./stage";
import type { Turn } from "./turn";
import { WHEEL_LEVEL, type World } from "./world";

export interface RideOptions {
  waitForTextures?: boolean;
  /** For normal `/` handoff from the DOM stand-in wheel: waits until it is clean to swap, then hides the stand-in. */
  handoff?: { waitForArrival(): Promise<void>; retire(): void };
}

// Yield between scene groups so setup stays split into main-thread tasks under 50ms.
const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

export async function startRide(world: World, turn: Turn, options: RideOptions = {}): Promise<Round | undefined> {
  // Warm up Cloudinary only once Stage 2 actually begins fetching photos.
  const cloudinary = "https://res.cloudinary.com";
  if (!document.head.querySelector(`link[rel="preconnect"][href="${cloudinary}"]`)) {
    const link = document.createElement("link");
    link.rel = "preconnect";
    link.href = cloudinary;
    link.crossOrigin = "anonymous";
    document.head.appendChild(link);
  }

  const three = createStage(world.gl);
  if (options.handoff) three.setPaused(true);
  const solid = createThreeWriter({
    render: three.render,
    view: { camera: three.camera, canvas: world.gl },
    custom: {
      ...CARD_KEYS,
      kind: (o, k) => {
        o.children[0]!.children.forEach((c, i) => (c.visible = i === k));
      },
      dark: (o, a) => three.darken(o, a),
      // A card behind the wheel is drawn before it, one in front after it.
      level: (o, z) => {
        CARD_KEYS.level(o, z);
        three.put(o, z > WHEEL_LEVEL ? "front" : "behind");
      },
    },
  });
  world.attachThree(three, solid);

  // The context, the room and the wheel each get a frame, so they do not add up to one long freeze.
  await nextFrame();
  if (world.off.aborted) return;
  three.addRoom();
  await nextFrame();
  if (world.off.aborted) return;
  const round = createRound(world, turn);

  if (options.handoff) {
    await nextFrame();
    if (world.off.aborted) return;
    await round.warm();
    if (world.off.aborted) return;
    await options.handoff.waitForArrival();
    if (world.off.aborted) return;
    options.handoff.retire();
    three.setPaused(false);
    world.engine.draw();
    // Force an immediate paint in case body/shade were already written while #gl was paused.
    three.render();
  }

  await nextFrame();
  if (world.off.aborted) return;
  await round.loadRest(options.waitForTextures ?? false);
  if (world.off.aborted) return;
  list(world, round);

  await nextFrame();
  if (world.off.aborted) return;
  const early = [gaspol, nasgor, wonosobo].map((scene) => scene(world, round));

  await nextFrame();
  if (world.off.aborted) return;
  const middle = [soto, gomblang, byur].map((scene) => scene(world, round));

  await nextFrame();
  if (world.off.aborted) return;
  const late = [baso(world, round)];
  const last = ngoding(world, round);
  const end = ring(world, turn, last);

  await nextFrame();
  if (world.off.aborted) return;
  createLook(world, turn, createGallery(world, turn, [...early, ...middle, ...late, last, end]), end.middle);

  // Settle newly mounted acts for the current scroll position (deep links or early scrolling).
  world.settle();
  world.engine.draw();
  if (!options.handoff) {
    await round.warm();
    if (world.off.aborted) return;
  }
  return round;
}
