/** The round things: the wheel that is the O of every word, and the dishes and baskets that lie in the other Os. */
import { clamp, mix } from "gerak/moves";
import { Group, type Mesh, type MeshStandardMaterial, type Object3D } from "three";
import { sized } from "../lib/text";
import { out, type Pose, RAD } from "./curves";
import { type Cut, CUTS, type Dish } from "./cuts";
import { Ghost, type Mover } from "./movers";
import { orbAt } from "./route";
import { type Kind, KINDS } from "./sections";
import { sceneWidth } from "./story";
import { V } from "./timeline";
import type { Turn } from "./turn";
import { wheel } from "./wheel";
import type { World } from "./world";

export interface Round {
  /** The wheel's place and turn in the page's px: x, y, r, roll, tiltX, turn, kind, lift, floor and o. */
  readonly orb: Mover;
  /** Loads dishes, inner tube, and spinner lazily for Stage 2 without delaying Stage 1. */
  loadRest(waitForTextures?: boolean): Promise<void>;
  /** A copy of anything round, for a place of its own. */
  copy(kind: Kind | Dish): Object3D;
  /** A dish with its shadow. `at` says where it is, in the terms of `orb`. */
  serve(name: Dish, inputs: Mover[], at: (...p: Pose[]) => Pose): void;
  /** The wheel rolls in from the left and drops into its place. */
  arrive(delay?: number): void;
  /** Builds the shaders before the first frame, so the first move is not late. */
  warm(): Promise<void>;
}

/** The shadow under a round thing at (x, y): wider and paler the higher it is lifted. `flat` is how much of it the tilt leaves. */
const shadowAt = (r: number, lift: number, wide: number, flat: number) => ({
  scaleX: r * (1.17 + lift * 0.2) * wide,
  scaleY: r * (1.17 + lift * 0.2) * flat,
});
const darkness = (lift: number) => mix(0.42, 0.18, clamp(lift, 0, 1));

export function createRound(w: World, turn: Turn): Round {
  const { engine, plan, three, gaze, page, hold, story } = w;
  const wheelMesh = wheel();
  // Keep 7 direct children aligned with KINDS so `world.ts`'s `kind` writer works identically across Stage 1 and 2.
  const slots = KINDS.map((k) => {
    const slot = k === "roda" ? wheelMesh : new Group();
    slot.visible = k === "roda";
    return slot;
  });

  const body = new Group(),
    spin = new Group(),
    shade = three.shadow();
  spin.add(...slots);
  body.add(spin);
  three.scene.add(shade, body);

  let makeSpinner: ((from?: number, to?: number) => Group) | undefined;
  let dishes: Record<Dish, Group> | undefined;
  let things: Record<Kind, Object3D> | undefined;
  let restPromise: Promise<void> | undefined;
  let texturePromise: Promise<void> | undefined;
  // Track every front mesh (template and clones) because gerak clones materials when animating opacity.
  const dishFronts = new Map<Dish, Mesh[]>();
  const trackDish = (name: Dish, group: Group) => {
    const front = group.children[0] as Mesh;
    const list = dishFronts.get(name);
    if (list) list.push(front);
    else dishFronts.set(name, [front]);
    return group;
  };
  const cloneDish = (name: Dish) => trackDish(name, dishes![name].clone());

  const loadRest = (waitForTextures = false): Promise<void> => {
    if (!restPromise) {
      restPromise = (async () => {
        const { dish, spinner, tube } = await import("./things");
        makeSpinner = spinner;
        const placeholder = three.blank();
        dishes = Object.fromEntries(
          (Object.entries(CUTS) as [Dish, Cut][]).map(([name, cut]) => [name, trackDish(name, dish(cut, placeholder))]),
        ) as Record<Dish, Group>;
        things = {
          roda: wheelMesh,
          nasgor: cloneDish("nasgor"),
          ban: tube(),
          tomat: cloneDish("tomat"),
          soto: cloneDish("soto"),
          baso: cloneDish("baso"),
          tunggu: spinner(0xffffff, 0x5a6bff),
        };
        KINDS.forEach((k, i) => {
          if (k !== "roda") slots[i]!.add(things![k]);
        });
        // Load dish photos in the background using the shared scene width so Cloudinary hits its existing cache.
        const fetches = (Object.entries(CUTS) as [Dish, Cut][]).map(([name, cut]) => {
          const url = story.photo(cut.photo)?.url ?? "";
          if (!url) return Promise.resolve();
          return three
            .picture(sized(url, sceneWidth))
            .then((tex) => {
              for (const mesh of dishFronts.get(name) ?? []) {
                const mat = mesh.material as MeshStandardMaterial;
                mat.map = tex;
                mat.emissiveMap = tex;
                mat.needsUpdate = true;
              }
              engine.draw();
            })
            .catch(() => {});
        });
        texturePromise = Promise.all(fetches).then(() => {});
      })().catch((e) => {
        restPromise = undefined;
        texturePromise = undefined;
        throw e;
      });
    }
    return waitForTextures ? restPromise.then(() => texturePromise) : restPromise;
  };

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
    let one: Object3D;
    if (kind === "roda") one = wheelMesh.clone();
    else if (kind === "tunggu" && makeSpinner) one = makeSpinner();
    else if (dishes && kind in dishes) one = cloneDish(kind as Dish);
    else if (things && kind in things) one = things[kind as Kind].clone();
    else one = new Group();
    one.visible = true; // a copy may be made while the wheel's own is hidden
    return one;
  };
  return {
    orb,
    loadRest,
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
    arrive(delay = 420) {
      const rolls = (t: number) => clamp((t - delay) / 900, 0, 1);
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
    warm: () => three.warm([shade, body]),
  };
}
