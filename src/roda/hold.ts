/** The visitor's hand on a photo in a scene. The photo comes along, and what it passes gives way. Let go, it flies back to its place. */
import type { Engine } from "gerak";
import { drag, type DragNode } from "gerak/dom";
import { clamp, createHand } from "gerak/moves";
import { giveWay, type Pose, RAD } from "./curves";
import { assertNever } from "../lib/assertNever";
import type { Plan } from "./plan";
import { Ghost, type Mover, type Thing } from "./movers";

/** What a pull at a scene's photos does. */
export type Grip =
  /** The photo comes along at level `over`. `trail` is called each time it has gone a little way. */
  | { readonly kind: "pull"; readonly over: number; trail?(x: number, y: number): void }
  /** The table that the photos stand on turns. */
  | { readonly kind: "turn" };

/** A photo that can be taken: what moves with it, and where it would be without the hand. */
interface Handle {
  readonly photo: number;
  readonly grip: Grip;
  place(): Pose | undefined;
}

/** One hand holds a photo while the one before is still on its way back. */
const HANDS = 2;
const NOWHERE: Pose = { x: 0, y: 0, r: 1, on: 0 };
/** Px of pull between two frames that lean a photo all the way over. */
const HARD = 26;
const LEAN = 1.2;

export type Hold = ReturnType<typeof createHold>;

export function createHold(engine: Engine<Thing>, page: Mover, plan: Plan) {
  const createOne = (n: number) => {
    const photo = engine.value(-1),
      tugged = engine.value(0),
      power = engine.value(0);
    const pull = engine.element(new Ghost(`pull${n}`), { photo: -1, x: 0, y: 0, lean: 0, on: 0 });
    pull.run((i) => ({ photo: i }), {}, { time: photo });
    pull.run((lean) => ({ lean }), {}, { time: engine.smooth(tugged, { stiffness: 150, damping: 11 }) });
    // Loose, so that whatever gave way swings past its place once when the hand lets go.
    pull.run((on) => ({ on }), {}, { time: engine.smooth(power, { stiffness: 190, damping: 11 }) });
    const hand = createHand(engine, pull);
    let place: Handle["place"] = () => undefined,
      last = { x: 0, y: 0 },
      gone = 0;
    const press = engine.derive(new Ghost(`press${n}`), [page, pull], (_, h) => {
      const q = h.on ? place() : undefined;
      return q ? { x: q.x! + h.x!, y: q.y! + h.y!, r: q.scale! * 0.5, on: h.on! } : NOWHERE;
    });
    return {
      pull,
      press,
      holds: (i: number) => photo.current === i,
      grab(handle: Handle) {
        if (photo.current !== handle.photo) pull.release(hand.lane, { ms: 0 });
        photo.set(handle.photo);
        place = handle.place;
        [last, gone] = [{ x: 0, y: 0 }, 0];
        power.set(1);
        hand.grab();
      },
      move(dx: number, dy: number, trail?: (x: number, y: number) => void) {
        tugged.set(clamp((dx - last.x) / HARD, -LEAN, LEAN));
        gone += Math.hypot(dx - last.x, dy - last.y);
        last = { x: dx, y: dy };
        hand.move(dx, dy);
        const { x, y, on } = press.pose();
        if (!trail || !on || gone < plan.H * 0.05) return;
        gone = 0;
        trail(x!, y!);
      },
      drop() {
        tugged.set(0);
        power.set(0);
        hand.drop();
      },
    };
  };
  const hands = Array.from({ length: HANDS }, (_, n) => createOne(n));
  let latest = 0;
  /** The hand that still has this photo, or the one that has rested longest. */
  const handFor = (photo: number) => {
    const has = hands.findIndex((h) => h.holds(photo));
    latest = has < 0 ? (latest + 1) % HANDS : has;
    return hands[latest]!;
  };

  const table = engine.element(new Ghost("table"), { x: 0 }),
    tableHand = createHand(engine, table, { axis: "x" });

  return {
    /** What each hand does to its photo: `photo`, `x` and `y` in px, `lean` from -1.2 to 1.2, and `on`. */
    pulls: hands.map((h) => h.pull),
    /** Where each hand's photo is on the page: its middle, `r`, and how much it pushes, as `on`. */
    presses: hands.map((h) => h.press),
    /** The hand's part in how far the table of NASGOR has turned. */
    table,
    tableTurn: (x: number) => x / plan.table.ring / RAD,
    /** Lets a mouse or a finger take a photo by its node. A finger has to start sideways, so that a swipe up still scrolls. */
    attach(node: DragNode, handle: Handle) {
      const { grip } = handle,
        how = { axis: "x", hold: Infinity } as const;
      switch (grip.kind) {
        case "pull": {
          let hand = hands[0]!;
          drag(
            node,
            {
              grab() {
                hand = handFor(handle.photo);
                hand.grab(handle);
              },
              move: (dx, dy) => hand.move(dx, dy, grip.trail),
              drop: () => hand.drop(),
            },
            how,
          );
          return;
        }
        case "turn": {
          // Behind the axis the table goes the other way, so that the photo stays with the finger there too.
          let way = 1;
          drag(
            node,
            {
              grab() {
                way = (handle.place()?.depth ?? 0) < 0 ? -1 : 1;
                tableHand.grab();
              },
              move: (dx) => tableHand.move(dx * way, 0),
              drop: () => tableHand.drop(),
            },
            how,
          );
          return;
        }
        default:
          assertNever(grip);
      }
    },
  };
}

/** How something at a place gives way to the photos in the visitor's hands. */
export function brushed(presses: readonly Pose[], x: number, y: number, reach: number, much = 1): Required<Pose> {
  const sum = { x: 0, y: 0, rotate: 0 };
  for (const h of presses) {
    if (!h.on) continue;
    const by = giveWay(x, y, h.x!, h.y!, h.r!, reach, h.on * much);
    sum.x += by.x;
    sum.y += by.y;
    sum.rotate += by.rotate;
  }
  return sum;
}
