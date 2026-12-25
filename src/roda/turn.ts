/** The visitor's hand on the wheel of all photos, and the wind that a fast scroll or a hard pull makes. */
import { clamp, createHand, snapTo, springTo } from "gerak/moves";
import { RAD } from "./curves";
import { RIM, spinAt } from "./route";
import { V } from "./timeline";
import { Ghost, type Mover } from "./movers";
import type { World } from "./world";

export interface Turn {
  /** What the hand adds to the wheel, as `x` in px along its rim. */
  readonly push: Mover;
  /** The same in degrees. */
  degrees(x: number): number;
  /** The scroll some time ago, as `v`, and the pull of the hand, as `a`. */
  readonly late: Mover;
  readonly tug: Mover;
  readonly held: boolean;
  grab(): void;
  move(dx: number): void;
  drop(): void;
  /** Turns the wheel on by `n` photos. */
  by(n: number): void;
}

/** How hard the wind blows, from -1 to 1. */
export const gust = (v: number, late: number, tug: number) => clamp((v - late) / 46, -1, 1) + tug;

export function createTurn(w: World): Turn {
  const { engine, plan, scroll } = w;
  const count = w.story.photos.length,
    pitch = 360 / count;
  const push = engine.element(new Ghost("push"), { x: 0 });
  const hand = createHand(engine, push, { axis: "x" });
  const late = engine.element(new Ghost("late"), { v: 0 });
  late.run((n) => ({ v: n * V.end }), {}, { time: engine.smooth(scroll.value, { stiffness: 46, damping: 11 }) });
  const pull = engine.value(0);
  const tug = engine.element(new Ghost("tug"), { a: 0 });
  tug.run((a) => ({ a }), {}, { time: engine.smooth(pull, { stiffness: 150, damping: 11 }) });

  const rim = () => plan.hub.r * plan.near * RIM;
  /** Every place where a photo stands exactly in the middle. */
  const stops = () => {
    const one = pitch * RAD * rim(),
      off = -spinAt(w.now()) * RAD * rim();
    return { one, x: Array.from({ length: count * 8 }, (_, i) => off + (i - count * 4) * one) };
  };
  let pulled = 0;
  return {
    push,
    late,
    tug,
    degrees: (x) => x / rim() / RAD,
    get held() {
      return hand.held;
    },
    grab() {
      pulled = 0;
      hand.grab();
    },
    move(dx) {
      pull.set(clamp((pulled - dx) / 26, -1.2, 1.2));
      pulled = dx;
      hand.move(dx, 0);
    },
    drop() {
      pull.set(0);
      hand.drop(snapTo, { stops: { x: stops().x }, slowing: 420 });
    },
    by(n) {
      const { one, x } = stops(),
        aim = (push.pose().x ?? 0) - n * one;
      const goal = x.reduce((a, b) => (Math.abs(b - aim) < Math.abs(a - aim) ? b : a));
      push.run(springTo, { to: { x: goal }, stiffness: 120, damping: 16 }, { lane: hand.lane });
      pull.set(Math.sign(n) * 0.8);
      setTimeout(() => pull.set(0), 150);
    },
  };
}
