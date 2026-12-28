/** What every scene is built from: the engine, its clocks, the places for this window, and the acts. */
import { createEngine, type Engine, type Signal } from "gerak";
import {
  createCanvasWriter,
  createDomWriter,
  createFrameClock,
  createFrameRecorder,
  isDomNode,
  obeyReducedMotion,
  pauseWhenHidden,
  routeWriters,
  showFrames,
} from "gerak/dom";
import { clamp } from "gerak/moves";
import { createThreeWriter } from "gerak/three";
import { Object3D } from "three";
import { type Act, createActs } from "./acts";
import type { Airborne } from "./album/sheet";
import type { Pose } from "./curves";
import { type Drop, drawDrop } from "./drops";
import { createHold, type Hold } from "./hold";
import type { Face } from "./lettering";
import { Ghost, type Mover, type Thing } from "./movers";
import { createPace, type Pace } from "./pace";
import { createPlan, type Plan, type Words } from "./plan";
import { createStage, type Stage } from "./stage";
import type { Story } from "./story";
import { V } from "./timeline";

/** The page's level of the wheel. Paper and photos with a lower one lie behind it. */
export const WHEEL_LEVEL = 100;

export type CardKey = "bend" | "axis" | "shown" | "large" | "stands" | "level";
export type CardKeys = Record<CardKey, (o: Object3D, a: number) => void>;
type DrawAirborne = (c: CanvasRenderingContext2D, thing: Airborne, pose: Pose) => void;

export interface World {
  /** Tells when the ride is called off, so that nothing goes on moving the page. */
  readonly off: AbortSignal;
  readonly stage: HTMLElement;
  readonly gl: HTMLCanvasElement;
  /** The canvas for what flies over the page while a photo opens. The gallery puts it up and sizes it. */
  readonly air: HTMLCanvasElement;
  readonly three: Stage;
  readonly story: Story;
  readonly face: Face;
  /** Every place, for the window as it is now. These two stay the same objects when it changes. */
  readonly plan: Plan;
  readonly words: Words;
  readonly touch: boolean;
  readonly engine: Engine<Thing>;
  /** The scroll as `v`, in hundredths of a screen. It follows the hand smoothly. */
  readonly page: Mover;
  readonly smooth: Signal;
  /** The place in the story that the scroll asks for, never faster than a finger may go. */
  readonly pace: Pace;
  /** Where the pointer is, from -0.5 to 0.5. It stays 0 on a touch screen. */
  readonly gaze: Mover;
  /** The visitor's hand on the photos, for whatever gives way to it. */
  readonly hold: Hold;
  /** `v` as of the last frame. */
  now(): number;
  /** A stretch of the scroll, and what shows only there. */
  act(from: number, to: number): Act;
  /** The scroll, held to one scene's own stretch: outside it the scene costs nothing. */
  between(a: number, b: number): Mover;
  /** Seconds that go by, as `t`, but only while the scroll is between a and b. */
  awake(a: number, b: number): Mover;
  /** Calls `fn` each time the scroll passes `at` on its way down. */
  when(at: number, fn: () => void): void;
  /** Runs `fn` now, and again for every new size of the window. */
  fit(fn: () => void): void;
  /** Works out every place again after the window changed. */
  refit(): void;
  /** Fits the canvases to the window. */
  resize(): void;
  /** Device pixel ratio capped for the current viewport. */
  dpr(): number;
  /** Installs the 3D card pose writers once the gallery module loads. */
  setCardKeys(keys: CardKeys): void;
  /** Installs the flying-sheet canvas drawer once the album module loads. */
  setAirborne(fn: DrawAirborne): void;
  /** Settles act visibility and warming for the current scroll position. */
  settle(): void;
}

const find = <T extends HTMLElement>(id: string) => document.querySelector<T>(`#${id}`)!;

export function createWorld(story: Story, face: Face, off: AbortSignal): World {
  const stage = find("stage"),
    probe = find("probe"),
    gl = find<HTMLCanvasElement>("gl"),
    wet = find<HTMLCanvasElement>("wet"),
    air = Object.assign(document.createElement("canvas"), { width: 0, height: 0 });
  const photos = { all: story.photos.length, onTable: story.shownIn("nganjuk").length };
  const lay = () => createPlan(face, stage.clientWidth, probe.clientHeight, stage.clientHeight, photos);
  const { plan, words } = lay();
  const three = createStage(gl);

  // --- One engine for paper, 3D, drops and ghosts ---------------------------------------------------------------------------
  const looking = new URLSearchParams(location.search).has("frames");
  let v = 0;
  const recorder = looking
    ? createFrameRecorder(createFrameClock(), { part: () => String(Math.floor(v / 100) * 100) })
    : undefined;
  // Register card keys and the airborne drawer upfront because gerak snapshots writer hooks at creation.
  let cardKeys: CardKeys | undefined;
  let drawAir: DrawAirborne = () => {};
  const dom = createDomWriter();
  const drops = createCanvasWriter<Drop>({ canvas: wet, draw: drawDrop }),
    flying = createCanvasWriter<Airborne>({ canvas: air, draw: (c, thing, pose) => drawAir(c, thing, pose) });
  const solid = createThreeWriter({
    render: three.render,
    view: { camera: three.camera, canvas: gl },
    custom: {
      bend: (o, v) => cardKeys?.bend(o, v),
      axis: (o, v) => cardKeys?.axis(o, v),
      shown: (o, v) => {
        if (cardKeys) cardKeys.shown(o, v);
        else o.visible = v > 0;
      },
      large: (o, v) => cardKeys?.large(o, v),
      stands: (o, v) => cardKeys?.stands(o, v),
      kind: (o, k) => {
        o.children[0]!.children.forEach((c, i) => (c.visible = i === k));
      },
      dark: (o, a) => three.darken(o, a),
      // A card behind the wheel is drawn before it, one in front after it.
      level: (o, z) => {
        cardKeys?.level(o, z);
        three.put(o, z > WHEEL_LEVEL ? "front" : "behind");
      },
    },
  });
  // Each writer knows its own kind of node only, and `routeWriters` hands it nothing else. The types cannot say that.
  const ghosts = { write() {}, detach() {} };
  const writer = routeWriters(
    (n: Thing): n is HTMLElement => isDomNode(n),
    dom as never,
    routeWriters(
      (n: Thing): n is Object3D => n instanceof Object3D,
      solid as never,
      routeWriters(
        (n: Thing): n is Ghost => n instanceof Ghost,
        ghosts as never,
        routeWriters((n: Thing): n is Airborne => "kind" in n, flying as never, drops as never) as never,
      ) as never,
    ) as never,
  );
  const engine = createEngine({
    clock: recorder?.clock ?? createFrameClock(),
    writer: writer as never,
  }) as unknown as Engine<Thing>;
  obeyReducedMotion(engine);
  if (recorder) showFrames(recorder);

  // --- What drives everything -------------------------------------------------------------------------------------------------
  const touch = matchMedia("(pointer: coarse)").matches;
  const pace = createPace(engine, off);
  if (import.meta.env.DEV || looking) Object.assign(window, { roda: { engine, V, pace } });
  const smooth = engine.smooth(pace.value, touch ? { stiffness: 260, damping: 32 } : { stiffness: 95, damping: 19.5 });
  const page = engine.element(new Ghost("page"), { v: 0 });
  page.run((n) => ({ v: n * V.end }), {}, { time: smooth });

  const acts = createActs(stage, dom);
  acts.act(V.splash - 10, V.serve + 60).hold(wet);
  engine.watch(smooth, (n) => {
    v = n * V.end;
    acts.settle(v);
  });

  const ambient = engine.pausableTime();
  pauseWhenHidden(ambient, stage);
  const breath = engine.element(new Ghost("breath"), { t: 0 });
  breath.run((t) => ({ t: t / 1000 }), {}, { time: ambient });

  const px = engine.value(0),
    py = engine.value(0);
  if (!touch)
    addEventListener(
      "pointermove",
      (e) => {
        px.set(e.clientX / innerWidth - 0.5);
        py.set(e.clientY / innerHeight - 0.5);
      },
      { passive: true },
    );
  const gaze = engine.element(new Ghost("gaze"), { x: 0, y: 0 });
  gaze.run((x) => ({ x }), {}, { time: engine.smooth(px, { stiffness: 70, damping: 15 }) });
  gaze.run((y) => ({ y }), {}, { time: engine.smooth(py, { stiffness: 70, damping: 15 }) });

  // --- The window -------------------------------------------------------------------------------------------------------------
  const fits: (() => void)[] = [];
  // Cap DPR lower on phones to reduce mobile fragment shading cost.
  const dpr = () => Math.min(devicePixelRatio || 1, plan.phone ? 1.5 : 2);
  const resize = () => {
    const ratio = dpr();
    three.resize(stage.clientWidth, stage.clientHeight, plan.H, ratio);
    wet.width = stage.clientWidth * ratio;
    wet.height = stage.clientHeight * ratio;
    drops.redraw?.();
  };
  resize();

  return {
    off,
    stage,
    gl,
    air,
    three,
    story,
    face,
    plan,
    words,
    touch,
    engine,
    page,
    smooth,
    pace,
    gaze,
    hold: createHold(engine, page, plan),
    resize,
    dpr,
    setCardKeys: (keys) => {
      cardKeys = keys;
    },
    setAirborne: (fn) => {
      drawAir = fn;
    },
    settle: () => acts.settle(v),
    now: () => v,
    act: acts.act,
    between: (a, b) => engine.derive(new Ghost(`v${a}`), [page], (p) => ({ v: clamp(p.v!, a, b) })),
    awake: (a, b) =>
      engine.derive(new Ghost(`t${a}`), [breath, page], (t, p) => ({ t: p.v! > a && p.v! < b ? t.t! : 0 })),
    when: (at, fn) => {
      engine.cross(smooth, at / V.end, (way) => way === "forward" && fn());
    },
    fit: (fn) => {
      fn();
      fits.push(fn);
    },
    refit() {
      const next = lay();
      Object.assign(plan, next.plan);
      Object.assign(words, next.words);
      resize();
      fits.forEach((fn) => fn());
    },
  };
}
