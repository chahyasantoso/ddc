/** The round things: the wheel that is the O of every word, and the dishes and baskets that lie in the other Os. */
import { clamp, mix } from "gerak/moves";
import { Group, type Object3D } from "three";
import { sized } from "../ride/text";
import { out, type Pose, RAD } from "./curves";
import { type Kind, KINDS, orbAt } from "./route";
import { type Cut, dish, spinner, tube, wheel } from "./things";
import { V } from "./timeline";
import type { Turn } from "./turn";
import { Ghost, type Mover } from "./movers";
import type { World } from "./world";

/** What is cut out of the ride's own photos, by photo id. */
const CUTS = {
  nasgor: { photo: 12, of: [810, 1080], at: [629, 774, 174, 88, 8], shape: "plate", back: 0xf4f1ea },
  soto: { photo: 21, of: [810, 1080], at: [405, 651, 402, 396, 0], shape: "plate", back: 0xc8202f, glow: 1.5 },
  baso: { photo: 43, of: [810, 1080], at: [423, 675, 372, 290, 3], shape: "bowl", back: 0xf4f6f4, glow: 1.1 },
  tomat: { photo: 16, of: [810, 1080], at: [606, 593, 87, 49, 8], shape: "basket", back: 0x8d5a3a },
  cabai: { photo: 16, of: [810, 1080], at: [636, 536, 74, 36, 10], shape: "basket", back: 0x8d5a3a },
  rawit: { photo: 16, of: [810, 1080], at: [491, 521, 66, 35, 6], shape: "basket", back: 0x8d5a3a },
  kol: { photo: 16, of: [810, 1080], at: [222, 700, 58, 50, 0], shape: "ball", back: 0xdfe9c0 },
} satisfies Record<string, Cut>;
export type Dish = keyof typeof CUTS;

export interface Round {
  /** The wheel's place and turn in the page's px: x, y, r, roll, tiltX, turn, kind, lift, floor and o. */
  readonly orb: Mover;
  /** A copy of anything round, for a place of its own. */
  copy(kind: Kind | Dish): Object3D;
  /** A dish with its shadow. `at` says where it is, in the terms of `orb`. */
  serve(name: Dish, inputs: Mover[], at: (...p: Pose[]) => Pose): void;
  /** The wheel rolls in from the left and drops into its place. */
  arrive(): void;
  /** Builds the shaders before the first frame, so the first move is not late. */
  warm(): Promise<void>;
}

/** The shadow under a round thing at (x, y): wider and paler the higher it is lifted. `flat` is how much of it the tilt leaves. */
const shadowAt = (r: number, lift: number, wide: number, flat: number) => ({
  scaleX: r * (1.17 + lift * 0.2) * wide,
  scaleY: r * (1.17 + lift * 0.2) * flat,
});
const darkness = (lift: number) => mix(0.42, 0.18, clamp(lift, 0, 1));

export async function createRound(w: World, turn: Turn): Promise<Round> {
  const { engine, plan, three, gaze, page, hold, story } = w;
  const cutOut = async (cut: Cut) =>
    dish(cut, await three.picture(sized(story.photo(cut.photo)?.url ?? "", cut.of[0])).catch(() => three.blank()));
  const dishes = Object.fromEntries(
    await Promise.all(Object.entries(CUTS).map(async ([name, cut]) => [name, await cutOut(cut)] as const)),
  ) as Record<Dish, Group>;
  const things: Record<Kind, Object3D> = {
    roda: wheel(),
    nasgor: dishes.nasgor.clone(),
    ban: tube(),
    tomat: dishes.tomat.clone(),
    soto: dishes.soto.clone(),
    baso: dishes.baso.clone(),
    tunggu: spinner(0xffffff, 0x5a6bff),
  };

  const body = new Group(),
    spin = new Group(),
    shade = three.shadow();
  spin.add(...KINDS.map((k) => things[k]));
  body.add(spin);
  three.scene.add(shade, body);

  const orb = engine.derive(new Ghost("orb"), [page], (p) => {
    const { kind, ...o } = orbAt(plan, p.v!);
    return { ...o, kind: KINDS.indexOf(kind) };
  });
  const waiting = KINDS.indexOf("tunggu");
  /** A very large wheel is drawn flat, or it would reach the eye. */
  const depth = (r: number) => Math.min(1, 300 / r);
  const bodyMoved = engine.derive(body, [orb, gaze], (o, g) => {
    const deep = depth(o.r!),
      look = (o.floor! > 0 ? 0.3 : 1) * o.loose! * deep;
    return {
      x: o.x! - plan.W / 2,
      y: plan.H / 2 - o.y!,
      z: o.r! * 0.18 * deep,
      scale: o.r!,
      scaleZ: deep,
      rotateX: -o.tiltX! + g.y! * 26 * look,
      rotateY: o.turn! + g.x! * 34 * look,
      kind: o.kind!,
      opacity: o.o!,
    };
  });
  const loading = w.awake(V.codeIn - 30, V.ring + 40); // the spinner turns by itself, in steps
  const spun = engine.derive(spin, [orb, turn.push, page, loading, hold.table], (o, h, p, t, table) => ({
    rotate:
      -o.roll! +
      hold.tableTurn(table.x!) -
      (p.v! > V.near ? turn.degrees(h.x!) : 0) -
      (o.kind === waiting ? Math.floor(t.t! * 11) * 36 : 0),
  }));
  engine.derive(shade, [orb], (o) => {
    const l = o.lift!,
      f = o.floor!,
      r = o.r!;
    const lying = shadowAt(r, l, Math.max(0.24, Math.abs(Math.cos(o.turn! * RAD))), Math.cos(o.tiltX! * RAD));
    // On the road it is a thin one under the tyre, in the air a round one behind it.
    return {
      x: o.x! - plan.W / 2 + r * 0.05 * (1 - f) + l * r * 0.2,
      y: plan.H / 2 - o.y! - r * mix(0.1 + l * 0.5, 0.97, f),
      scaleX: mix(lying.scaleX, r, f),
      scaleY: mix(lying.scaleY, r * 0.13, f),
      dark: o.o! * darkness(l) * (r > plan.H * 0.8 ? 0 : 1) * (o.kind === waiting ? 0.3 : 1),
    };
  });

  const copy = (kind: Kind | Dish) => {
    const one =
      kind === "tunggu" ? spinner() : kind in dishes ? dishes[kind as Dish].clone() : things[kind as Kind].clone();
    one.visible = true; // a copy may be made while the wheel's own is hidden
    return one;
  };
  return {
    orb,
    copy,
    serve(name, inputs, at) {
      const holder = new Group(),
        inner = copy(name),
        dark = three.shadow();
      holder.add(inner);
      three.scene.add(dark, holder);
      const is = engine.derive(new Ghost(name), inputs, (...p) => ({
        x: 0,
        y: 0,
        r: 1,
        roll: 0,
        tiltX: 0,
        turn: 0,
        lift: 0.05,
        o: 1,
        ...at(...(p as Pose[])),
      }));
      engine.derive(holder, [is, gaze], (o, g) => ({
        x: o.x! - plan.W / 2,
        y: plan.H / 2 - o.y!,
        z: o.r! * 0.18,
        scale: Math.max(0.0001, o.r!),
        rotateX: -o.tiltX! + g.y! * 26,
        rotateY: o.turn! + g.x! * 34,
        opacity: o.o!,
      }));
      engine.derive(inner, [is], (o) => ({ rotate: -o.roll! }));
      engine.derive(dark, [is], (o) => {
        const r = Math.max(0.0001, o.r!),
          l = o.lift!;
        return {
          x: o.x! - plan.W / 2 + l * r * 0.2,
          y: plan.H / 2 - o.y! - r * (0.1 + l * 0.5),
          ...shadowAt(r, l, 1, Math.cos(o.tiltX! * RAD)),
          dark: o.o! * darkness(l),
        };
      });
    },
    arrive() {
      const rolls = (t: number) => clamp((t - 420) / 900, 0, 1);
      bodyMoved.lane("arrive", { mode: "add" });
      bodyMoved.run(
        (t) => {
          const u = rolls(t);
          return u >= 1
            ? null
            : {
                x: -(plan.roda.x + plan.roda.r * 2) * (1 - out(u)),
                y: Math.abs(Math.cos(u * Math.PI * 2.5)) * plan.H * 0.16 * (1 - u),
              };
        },
        {},
        { lane: "arrive" },
      );
      spun.run(
        (t) => {
          const u = rolls(t);
          return u >= 1 ? null : { rotate: 500 * (1 - out(u)) };
        },
        {},
        { lane: "arrive" },
      );
    },
    warm: () => three.warm([body]),
  };
}
