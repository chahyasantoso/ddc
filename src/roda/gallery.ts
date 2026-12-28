/** All photos: how each one is drawn, where it is, and which one lies under a finger. A scene only says where its photos go. */
import { sized } from "../lib/text";
import type { Act } from "./acts";
import { CARD_KEYS, photoCards } from "./cards";
import { eyeDistance, type Pose, RAD } from "./curves";
import { brushed, type Grip } from "./hold";
import { assertNever } from "../lib/assertNever";
import { put } from "./paper";
import type { Glimpse } from "./pictures";
import type { Ground } from "./theme";
import { isSmallScreen, type Photo, sceneCopy, sceneWidth } from "./story";
import { V } from "./timeline";
import { gust, type Turn } from "./turn";
import { Ghost } from "./movers";
import type { World } from "./world";

/** What a photo's place may depend on. */
export interface Moment {
  readonly v: number;
  /** Seconds in the food stall and on the water, for what sways and floats by itself. */
  readonly sway: number;
  readonly float: number;
  /** The wind, from -1 to 1. */
  readonly gust: number;
  /** How far the hand has turned the last wheel, in degrees. */
  readonly turned: number;
  /** Whether photo i, counted through the whole story, is wider than it is tall. */
  isWide(i: number): boolean;
}
/** How a scene's photos are made. */
export type Print =
  /** Flat prints that stand among the paper. `width` is the widest that photo k gets, so that none is drawn larger than it shows. */
  | { readonly kind: "paper"; readonly act: Act; width(k: number): number }
  /** Cards with a body that bend and catch the light, drawn beside the wheel in 3D. All of them together weigh less than as many flat ones. */
  | { readonly kind: "card" };
export interface PhotoScene {
  /** The photos by id, in the order in which next and previous go through them. */
  readonly ids: readonly number[];
  /** Where on the scroll it has them. */
  readonly from: number;
  readonly to: number;
  readonly print: Print;
  /** What its photos lie on when one of them is opened. */
  readonly ground: Ground;
  /** What a pull at one of its photos does. Without this they can only be tapped. */
  readonly grip?: Grip;
  /** The photos whose sharp pictures should come before they show large, from `from` on. */
  readonly soon?: { readonly from: number; readonly to: number; ids(): readonly number[] };
  at(k: number, m: Moment): Pose;
}

export const hidden: Pose = {
  x: 0,
  y: 0,
  z: 0,
  scale: 0.001,
  rotate: 0,
  rotateX: 0,
  rotateY: 0,
  perspective: 1200,
  opacity: 0,
  bend: 0,
  axis: 0,
  depth: 0,
  stands: 0,
};
/** A photo's place on the page: its middle, how wide it is in px, and for a card how far it bends, whether it stands on its own, and
 *  how far it comes out of the page, in px. */
export const pose = (x: number, y: number, w: number, more: Pose = {}): Pose => ({
  ...hidden,
  x,
  y,
  scale: w,
  opacity: 1,
  ...more,
});

const RETRY = 4000;
/** How large an empty node over a card is in the style sheet, in px. */
const PAD = 100;

export function createGallery(w: World, turn: Turn, scenes: readonly PhotoScene[]) {
  w.setCardKeys(CARD_KEYS);
  const {
    engine,
    plan,
    page,
    three,
    hold,
    story: { photos },
  } = w;
  const indexOf = (id: number) => photos.findIndex((p) => p.id === id);
  /** The scenes that photo i is in, and which of theirs it is. */
  const roles = photos.map(({ id }) =>
    scenes.flatMap((scene) => {
      const k = scene.ids.indexOf(id);
      return k < 0 ? [] : [{ scene, k }];
    }),
  );
  const roleOf = (i: number, v: number) => roles[i]!.find(({ scene }) => v > scene.from && v <= scene.to);
  /** Where its scene has photo i. */
  const placeOf = (i: number, m: Moment): Pose => {
    const role = roleOf(i, m.v);
    return role ? role.scene.at(role.k, m) : hidden;
  };
  /** The same with the visitor's hands in it: a photo comes along with one, or gives way to one that passes. */
  const handled = (i: number, m: Moment, pulls: readonly Pose[], presses: readonly Pose[]): Pose => {
    const q = placeOf(i, m),
      grip = roleOf(i, m.v)?.scene.grip;
    if (!q.opacity || grip?.kind !== "pull") return q;
    const h = pulls.find((p) => p.photo === i);
    if (!h) {
      const by = brushed(presses, q.x!, q.y!, plan.H * 0.16, 0.45);
      return { ...q, x: q.x! + by.x, y: q.y! + by.y, rotate: q.rotate! + by.rotate };
    }
    const away = h.on! > 0.05 || Math.hypot(h.x!, h.y!) > 1;
    return {
      ...q,
      x: q.x! + h.x!,
      y: q.y! + h.y!,
      z: away ? grip.over : q.z!,
      rotate: q.rotate! + h.lean! * 12,
      rotateY: q.rotateY! + h.lean! * 24,
      bend: q.bend! + h.lean! * 0.7,
    };
  };
  /** Of what a scene draws in one way only. */
  const drawnAs = (kind: Print["kind"], i: number, v: number) => roleOf(i, v)?.scene.print.kind === kind;

  /** The poses of the hands, as they come in at the end of a list of inputs. */
  const split = (hands: Pose[]): [Pose[], Pose[]] => [
    hands.slice(0, hold.pulls.length),
    hands.slice(hold.pulls.length),
  ];

  // --- What moves them ----------------------------------------------------------------------------------------------------
  const sway = w.awake(V.renteng, V.jungle + 60),
    float = w.awake(V.splash, V.shut + 6);
  /** The photo that is held up to be looked at. Its place in the scene is empty meanwhile. */
  const lifted = engine.value(-1);
  const up = engine.element(new Ghost("up"), { n: -1 });
  up.run((n) => ({ n }), {}, { time: lifted });
  /** Counts the pictures that came in: their shapes are known only then. */
  const arrivals = engine.value(0);
  const arrived = engine.element(new Ghost("arrived"), { n: 0 });
  arrived.run((n) => ({ n }), {}, { time: arrivals });

  // --- Cards ----------------------------------------------------------------------------------------------------------------
  const cards = photoCards({
    renderer: three.renderer,
    count: photos.length,
    url: (i, width) => sized(photos[i]!.url, width),
    sharp: { width: sceneWidth, most: isSmallScreen ? 13 : 16 },
    arrived: () => {
      arrivals.set(arrivals.current + 1);
      engine.draw();
    },
  });
  const { shape } = cards;
  const isWide = (i: number) => shape[i]! > 1;
  cards.cards.forEach((o) => three.put(o, "front"));
  const soon = () =>
    scenes
      .flatMap(({ soon }) => (soon && w.now() > soon.from && w.now() < soon.to ? soon.ids().map(indexOf) : []))
      .filter((i) => i >= 0);
  three.beforeEach(() => cards.tend(w.dpr(), soon()));
  // Fill the shared atlas in first card-scene order so early 3D photos appear crisp sooner.
  const seen = new Set<number>();
  const order: number[] = [];
  for (const scene of scenes) {
    if (scene.print.kind !== "card") continue;
    for (const id of scene.ids) {
      const i = indexOf(id);
      if (i >= 0 && !seen.has(i)) {
        seen.add(i);
        order.push(i);
      }
    }
  }
  for (let i = 0; i < photos.length; i++) {
    if (!seen.has(i)) order.push(i);
  }
  void cards.fill(order);
  engine.deriveAll(
    cards.cards,
    [page, float, turn.push, turn.late, turn.tug, up, arrived, hold.table, ...hold.pulls, ...hold.presses],
    (p, t, push, late, tug, l, _arrived, _table, ...hands) => {
      const m: Moment = {
        v: p.v!,
        sway: 0,
        float: t.t!,
        gust: gust(p.v!, late.v!, tug.a!),
        turned: turn.degrees(push.x!),
        isWide,
      };
      const large = p.v! < V.ring || p.v! > V.near ? 1 : 0;
      return photos.map((_, i) => {
        const q = l.n !== i && drawnAs("card", i, m.v) ? handled(i, m, ...split(hands)) : hidden;
        // What comes out of the page looks larger, so it is made that much smaller to show at its size.
        const far = 1 - q.depth! / eyeDistance(plan.H);
        return {
          x: (q.x! - plan.W / 2) * far,
          y: (plan.H / 2 - q.y!) * far,
          z: q.depth!,
          scale: q.scale! * far,
          rotate: -q.rotate!,
          rotateX: -q.rotateX!,
          rotateY: q.rotateY!,
          bend: q.bend!,
          axis: q.axis!,
          stands: q.stands!,
          shown: q.opacity!,
          level: q.z!,
          large,
        };
      });
    },
  );

  // --- Flat prints ------------------------------------------------------------------------------------------------------------
  interface Flat {
    i: number;
    photo: Photo;
    act: Act;
    node: HTMLElement;
    image: HTMLImageElement;
    width: number;
  }
  const flats = photos.flatMap((photo, i): Flat[] => {
    for (const {
      scene: { print },
      k,
    } of roles[i]!) {
      switch (print.kind) {
        case "paper": {
          const node = print.act.make("card", `<img alt="" draggable="false" decoding="async">`);
          const one: Flat = {
            i,
            photo,
            act: print.act,
            node,
            image: node.querySelector("img")!,
            width: 0,
          };
          w.fit(() => {
            one.width = Math.round(print.width(k));
            put(node, { "--w": one.width });
          });
          return [one];
        }
        case "card":
          break;
        default:
          assertNever(print);
      }
    }
    return [];
  });
  const load = ({ photo, node, image }: Flat) => {
    image.onload = () => {
      node.classList.toggle("wide", image.naturalWidth > image.naturalHeight);
      void image.decode().catch(() => {});
    };
    image.onerror = () => {
      image.removeAttribute("src");
      setTimeout(() => {
        image.src = sceneCopy(photo);
      }, RETRY);
    };
    image.src = sceneCopy(photo);
  };
  // Load each flat print when its act warms ahead of view instead of spiking at boot.
  flats.forEach((one) => one.act.onWarm(() => load(one)));
  engine.deriveAll(
    flats.map((f) => f.node),
    [page, sway, up, ...hold.pulls, ...hold.presses],
    (p, s, l, ...hands) => {
      const m: Moment = { v: p.v!, sway: s.t!, float: 0, gust: 0, turned: 0, isWide };
      return flats.map(({ i, width }) => {
        const {
          bend: _bend,
          axis: _axis,
          depth: _depth,
          stands: _stands,
          ...q
        } = l.n !== i && drawnAs("paper", i, m.v) ? handled(i, m, ...split(hands)) : hidden;
        return { ...q, scale: q.scale! / (q.opacity ? width : 1) };
      });
    },
  );

  // --- Where they are now -----------------------------------------------------------------------------------------------------
  const thisMoment = (): Moment => ({
    v: page.pose().v!,
    sway: sway.pose().t!,
    float: float.pose().t!,
    gust: 0,
    turned: turn.degrees(turn.push.pose().x!),
    isWide,
  });
  const ifShown = (q: Pose) => (q.opacity ? q : undefined);
  /** Where photo i shows now, whichever way it is drawn. */
  const whereIs = (i: number): Pose | undefined =>
    ifShown(
      handled(
        i,
        thisMoment(),
        hold.pulls.map((h) => h.pose()),
        hold.presses.map((h) => h.pose()),
      ),
    );

  // --- For the visitor's hand ---------------------------------------------------------------------------------------------------
  const take = (node: HTMLElement, i: number, grip: Grip) => {
    node.classList.add("handle");
    hold.attach(node, { photo: i, grip, place: () => ifShown(placeOf(i, thisMoment())) });
  };
  for (const { ids, from, to, print, grip } of scenes) {
    if (!grip) continue;
    const mine = ids.map(indexOf).filter((i) => i >= 0);
    switch (print.kind) {
      case "paper":
        flats
          .filter(({ i, act }) => act === print.act && mine.includes(i))
          .forEach(({ node, i }) => take(node, i, grip));
        break;
      case "card": {
        // The canvas has no nodes to take hold of, so each card gets an empty one that goes where it goes.
        const act = w.act(from, to),
          pads = mine.map(() => act.make("pad"));
        pads.forEach((node, k) => take(node, mine[k]!, grip));
        engine.deriveAll(pads, [w.between(from - 1, to + 1), float, hold.table, ...hold.pulls, ...hold.presses], () =>
          mine.map((i) => {
            const q = whereIs(i) ?? hidden;
            return {
              x: q.x!,
              y: q.y!,
              z: q.z!,
              rotate: q.rotate!,
              scaleX: (q.scale! / PAD) * Math.max(0.2, Math.cos(q.rotateY! * RAD)),
              scaleY: ((q.scale! * (isWide(i) ? 0.771 : 1.305)) / PAD) * Math.max(0.2, Math.cos(q.rotateX! * RAD)),
            };
          }),
        );
        break;
      }
      default:
        assertNever(print);
    }
  }

  // --- For whoever wants to look closer -----------------------------------------------------------------------------------------
  /** Whether a point is on a photo with the pose `q`, give or take a few px. */
  const isOn = (i: number, q: Pose, x: number, y: number) => {
    const a = -q.rotate! * RAD,
      dx = x - q.x!,
      dy = y - q.y!,
      tall = isWide(i) ? 0.771 : 1.305;
    const across = (dx * Math.cos(a) - dy * Math.sin(a)) / (q.scale! * Math.abs(Math.cos(q.rotateY! * RAD)) + 8);
    const down = (dx * Math.sin(a) + dy * Math.cos(a)) / (q.scale! * tall * Math.abs(Math.cos(q.rotateX! * RAD)) + 8);
    return Math.abs(across) < 0.5 && Math.abs(down) < 0.5;
  };
  return {
    whereIs,
    /** The photo under a point, the topmost one if there are more, or -1. */
    photoAt(x: number, y: number): number {
      let best = -1,
        high = -1;
      photos.forEach((_, i) => {
        const q = whereIs(i);
        if (q && q.scale! >= 40 && q.z! >= high && isOn(i, q, x, y)) [best, high] = [i, q.z!];
      });
      return best;
    },
    /** The photos that share the page with photo i now, and the ground they are on. Nothing if it is on no page. */
    among(i: number): { readonly row: readonly number[]; readonly ground: Ground } | undefined {
      const scene = roleOf(i, w.now())?.scene;
      return scene && { row: scene.ids.map(indexOf).filter((n) => n >= 0), ground: scene.ground };
    },
    /** The best picture of photo i that is loaded already. */
    glimpse(i: number): Glimpse {
      const image = flats.find((f) => f.i === i)?.image;
      return image?.complete && image.naturalWidth
        ? { image, x: 0, y: 0, w: image.naturalWidth, h: image.naturalHeight }
        : cards.glimpse(i);
    },
    /** Leaves the place of photo i empty; -1 leaves none. */
    lift: (i: number) => lifted.set(i),
    shape: (i: number) => shape[i]!,
  };
}
export type Gallery = ReturnType<typeof createGallery>;
