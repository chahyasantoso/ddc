/** Tapping a photo opens that photo. Three of the four styles are pixels and not elements, so the ride itself says what is under a finger. */
import { frameOf } from "../canvas/dots";
import type { Pilot } from "../pilot";
import type { Road } from "../scenes/road";
import type { Sheet } from "../scenes/sheet";
import type { RunPart, Shot } from "../score";
import type { World } from "../world";
import type { Box, Viewer } from "./viewer";

export interface Taps {
  /** Where a photo is on the stage right now, or null while it is not there. */
  where(shot: Shot): Box | null;
}

export function createTaps(world: World, root: HTMLElement, scenes: { road: Road; sheet: Sheet; shut(): boolean }, pilot: Pilot, viewer: Viewer): Taps {
  const { score, stage } = world;
  const { size, ride } = stage;
  const modes = new Map(score.parts.filter((p): p is RunPart => p.kind === "run").flatMap((p) => p.beats.map((b) => [b.shot, p.mode] as const)));

  const where = (shot: Shot): Box | null => {
    const mode = modes.get(shot);
    if (mode === "road") return scenes.road.board(shot);
    const beat = pilot.beats[pilot.current()];
    if (beat?.shot !== shot) return null;
    if (mode === "sheet") return scenes.sheet.box(beat, ride.current);
    const f = frameOf(size.width, document.documentElement.clientHeight || size.height);
    return { x: f.x - f.width / 2, y: f.y - f.height / 2, width: f.width, height: f.height };
  };
  const under = (x: number, y: number): Shot | null => {
    if (scenes.shut()) return null;
    const shot = pilot.beats[pilot.current()]?.shot;
    const mode = shot && modes.get(shot);
    // Prints are elements and take their own taps.
    if (mode === "prints") return null;
    if (shot && (mode === "sheet" || mode === "dots")) {
      const b = where(shot);
      return b && x >= b.x && x <= b.x + b.width && y >= b.y && y <= b.y + b.height ? shot : null;
    }
    return scenes.road.hit(x, y);
  };

  root.addEventListener("click", (e) => {
    const shot = under(e.clientX, e.clientY);
    if (shot) viewer.open(shot, where(shot));
  });
  root.addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse") root.style.cursor = under(e.clientX, e.clientY) ? "zoom-in" : "";
  });
  return { where };
}
