/** Getting about: from the scroll to the ride and back, to a stop or a photo, and riding by itself. */
import type { Clouds } from "./scenes/clouds";
import type { Beat } from "./score";
import type { World } from "./world";

export interface Pilot {
  /** Goes to a point of the score: straight on when it is near, through the clouds when it is far. */
  to(at: number): void;
  /** Goes to a stop, once its name is there. */
  stop(k: number): void;
  /** Every photo in order. */
  beats: readonly Beat[];
  /** The photo on screen, or -1. */
  current(): number;
  step(by: 1 | -1): void;
  auto(on: boolean): void;
  onAuto(fn: (on: boolean) => void): void;
}

export function createPilot(world: World, clouds: Clouds): Pilot {
  const { stage, score } = world;
  const { engine, pos, ride } = stage;
  const root = document.documentElement;
  const range = () => Math.max(1, root.scrollHeight - innerHeight);
  const read = () => (scrollY / range()) * score.length;
  const beats = score.parts.flatMap((p) => (p.kind === "run" ? p.beats : []));
  const feed = () => pos.set(read());
  addEventListener("scroll", feed, { passive: true });
  addEventListener("resize", feed);
  feed();

  const jump = (at: number) => {
    scrollTo(0, (at / score.length) * range());
    pos.set(read(), { jump: true });
  };
  const to = (at: number) => {
    const goal = Math.min(score.length, Math.max(0, at));
    if (Math.abs(goal - pos.current) < 3.2) scrollTo(0, (goal / score.length) * range());
    else clouds.cut(() => jump(goal));
  };
  // Between two photos the one that covers more of the screen counts.
  const spans = score.parts.flatMap((p) =>
    p.kind === "run"
      ? p.beats.map((b, i) => {
          const before = p.beats[i - 1];
          const after = p.beats[i + 1];
          return [Math.max(b.at - 0.45, before ? (before.until + b.at) / 2 : 0), Math.min(b.until + 0.3, after ? (b.until + after.at) / 2 : Infinity)] as const;
        })
      : [],
  );
  const current = () => spans.findIndex(([from, to]) => ride.current >= from && ride.current < to);

  // Riding by itself: quick on the road, slow while there is something to read.
  let running = false;
  let listen: ((on: boolean) => void)[] = [];
  let halt: (() => void) | null = null;
  let far = 0;
  let before = 0;
  const auto = (on: boolean) => {
    if (on === running) return;
    running = on;
    for (const fn of listen) fn(on);
    halt?.();
    halt = null;
    if (!on) return;
    if (pos.current >= score.length - 0.05) jump(0);
    far = pos.current;
    before = engine.time().current;
    halt = engine.watch(engine.time(), (ms) => {
      const dt = Math.min(64, ms - before) / 1000;
      before = ms;
      const reading = beats.some((b) => far > b.at - 0.02 && far < b.until);
      const words = reading ? 0.11 : 0.62;
      far += words * dt;
      scrollTo(0, (far / score.length) * range());
      if (far >= score.length) auto(false);
    });
  };
  for (const type of ["wheel", "touchstart", "keydown"] as const)
    addEventListener(type, (e) => !(e.target as HTMLElement | null)?.closest?.("[data-auto]") && auto(false), { passive: true });

  const step = (by: 1 | -1) => {
    const t = pos.current;
    const goal = by > 0 ? beats.find((b) => b.at > t + 0.1) : [...beats].reverse().find((b) => b.at < t - 0.35);
    to(goal ? goal.at + 0.12 : by > 0 ? score.length : 0);
  };
  addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || document.querySelector("dialog[open]")) return;
    if (e.key === "ArrowRight") step(1);
    else if (e.key === "ArrowLeft") step(-1);
  });

  // Links to a stop, and links in the text for readers, all land on the stage.
  const story = document.getElementById("story")!;
  const stopOf = (hash: string) => story.querySelector<HTMLElement>(`#${CSS.escape(decodeURIComponent(hash.slice(1)))}[data-stop]`)?.dataset["stop"];
  const follow = (soon: boolean) => {
    if (!location.hash) return;
    const k = stopOf(location.hash);
    const at = location.hash === "#akhir" ? score.length : k === undefined ? null : landing(Number(k));
    if (at !== null) (soon ? jump : to)(at);
  };
  const landing = (k: number) => {
    const ridePart = score.parts.find((p) => p.kind === "ride" && p.stop === k);
    return ridePart && ridePart.kind === "ride" ? ridePart.arrive + 0.6 : score.stopAt[k]! + 0.9;
  };
  addEventListener("hashchange", () => follow(false));
  follow(true);

  return { to, stop: (k) => to(landing(k)), beats, current, step, auto, onAuto: (fn) => void listen.push(fn) };
}
