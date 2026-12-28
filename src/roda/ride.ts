/** Stage 2 of RODA: loads the remaining round props, mounts all stops across animation frames, and sets up the gallery. */
import { createGallery } from "./gallery";
import { createLook } from "./look";
import type { Round } from "./round";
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
import type { Turn } from "./turn";
import type { World } from "./world";

// Yield between scene groups so setup stays split into main-thread tasks under 50ms.
const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

export async function startRide(world: World, turn: Turn, round: Round, waitForTextures = false): Promise<void> {
  // Warm up Cloudinary only once Stage 2 actually begins fetching photos.
  const cloudinary = "https://res.cloudinary.com";
  if (!document.head.querySelector(`link[rel="preconnect"][href="${cloudinary}"]`)) {
    const link = document.createElement("link");
    link.rel = "preconnect";
    link.href = cloudinary;
    link.crossOrigin = "anonymous";
    document.head.appendChild(link);
  }
  await round.loadRest(waitForTextures);
  if (world.off.aborted) return;
  world.three.enableEnv();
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
}
