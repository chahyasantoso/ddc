/** The 48 photos: how each one is drawn, where it is, and which one lies under a finger. A scene only says where its photos go. */
import { sized } from "../ride/text";
import type { Act } from "./acts";
import { photoCards } from "./cards";
import { eyeDistance, type Pose, RAD } from "./curves";
import { assertNever } from "./never";
import { put } from "./paper";
import type { Glimpse } from "./pictures";
import { isSmallScreen, type Photo, sceneCopy, sceneWidth } from "./story";
import { V } from "./timeline";
import { gust, type Turn } from "./turn";
import { Ghost, type World } from "./world";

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
  /** Cards with a body that bend and catch the light, drawn beside the wheel in 3D. All 48 weigh less than as many flat ones. */
  | { readonly kind: "card" };
export interface PhotoScene {
  /** The photos by id, in the order in which next and previous go through them. */
  readonly ids: readonly number[];
  /** Where on the scroll it has them. */
  readonly from: number;
  readonly to: number;
  readonly print: Print;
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

const EARLY = V.soto; // the flat prints up to here are loaded before anything else
const RETRY = 4000;

export function createGallery(w: World, turn: Turn, scenes: readonly PhotoScene[]) {
  const {
    engine,
    plan,
    page,
    three,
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
  const placeOf = (i: number, m: Moment, kind?: Print["kind"]): Pose => {
    const role = roles[i]!.find(
      ({ scene }) => m.v > scene.from && m.v <= scene.to && (!kind || scene.print.kind === kind),
    );
    return role ? role.scene.at(role.k, m) : hidden;
  };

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
  three.beforeEach(() => cards.tend(Math.min(devicePixelRatio || 1, 2), soon()));
  void cards.fill(photos.map((_, i) => i));
  engine.deriveAll(
    cards.cards,
    [page, float, turn.push, turn.late, turn.tug, up, arrived],
    (p, t, push, late, tug, l) => {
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
        const q = l.n === i ? hidden : placeOf(i, m, "card");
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
    node: HTMLElement;
    image: HTMLImageElement;
    width: number;
    early: boolean;
  }
  const flats = photos.flatMap((photo, i): Flat[] => {
    for (const {
      scene: { print },
      k,
    } of roles[i]!) {
      switch (print.kind) {
        case "paper": {
          const node = print.act.make("card", `<img alt="" draggable="false" decoding="sync">`);
          const one: Flat = {
            i,
            photo,
            node,
            image: node.querySelector("img")!,
            width: 0,
            early: print.act.from < EARLY,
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
  flats.filter((f) => f.early).forEach(load);
  setTimeout(() => flats.filter((f) => !f.early).forEach(load), 1800);
  engine.deriveAll(
    flats.map((f) => f.node),
    [page, sway, up],
    (p, s, l) => {
      const m: Moment = { v: p.v!, sway: s.t!, float: 0, gust: 0, turned: 0, isWide };
      return flats.map(({ i, width }) => {
        const {
          bend: _bend,
          axis: _axis,
          depth: _depth,
          stands: _stands,
          ...q
        } = l.n === i ? hidden : placeOf(i, m, "paper");
        return { ...q, scale: q.scale! / (q.opacity ? width : 1) };
      });
    },
  );

  // --- For whoever wants to look closer -----------------------------------------------------------------------------------------
  /** Where photo i shows now, whichever way it is drawn. */
  const whereIs = (i: number): Pose | undefined => {
    const q = placeOf(i, {
      v: page.pose().v!,
      sway: sway.pose().t!,
      float: float.pose().t!,
      gust: 0,
      turned: turn.degrees(turn.push.pose().x!),
      isWide,
    });
    return q.opacity ? q : undefined;
  };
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
    /** The photos that share the page with photo i now. */
    among(i: number): readonly number[] {
      const role = roles[i]!.find(({ scene }) => w.now() > scene.from && w.now() <= scene.to);
      return role ? role.scene.ids.map(indexOf).filter((n) => n >= 0) : [i];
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
