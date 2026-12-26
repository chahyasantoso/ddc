/** What goes round the story: how high the canvas stands, the colour of the mark, and the place in the story when the window turns. */
import { V } from "./timeline";
import { WHEEL_LEVEL, type World } from "./world";

/** The canvas with the wheel rises over the paper of the later scenes. The last one that has begun counts. */
const CANVAS_LEVELS = [
  { from: -Infinity, z: WHEEL_LEVEL },
  { from: V.splash + 10, z: 130 },
  { from: V.drain, z: 150 },
  { from: V.basoEnd, z: 170 },
  { from: V.ring - 14, z: 180 },
] as const;
/** Where the page is dark, so that the mark has to be light. */
const DARK = [
  { from: V.night + 50, to: V.market + 6 },
  { from: V.jungle + 14, to: V.ring + 26 },
] as const;

export function createFrame(w: World) {
  const { engine, page, smooth, pace, stage, plan, off } = w;
  engine.derive(w.gl, [page], (p) => ({ z: CANVAS_LEVELS.findLast(({ from }) => p.v! > from)!.z }));
  const mark = document.querySelector<HTMLElement>("#mark")!;
  engine.watch(smooth, (n) => {
    const v = n * V.end;
    mark.classList.toggle(
      "pale",
      DARK.some(({ from, to }) => v > from && v < to),
    );
  });

  // The browser moves the scroll by itself when the window turns, before anyone hears of it. So keep the last place at the old size.
  const probe = document.querySelector<HTMLElement>("#probe")!;
  const sameSize = () => stage.clientWidth === plan.W && Math.abs(probe.clientHeight - plan.H) < 2;
  let place = pace.value.current;
  addEventListener(
    "scroll",
    () => {
      if (sameSize()) place = pace.value.current;
    },
    { passive: true, signal: off },
  );
  const refit = () => {
    if (sameSize()) {
      w.resize();
    } else {
      w.refit();
      // Every place is read from the plan, so one nudge lays the page out again.
      pace.jump(place + 1e-6);
      pace.jump(place);
    }
    engine.draw();
  };
  addEventListener("resize", refit, { signal: off });
}
