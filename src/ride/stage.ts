/** The one engine and its writers: DOM, Three.js and a 2D canvas, composed so that a frame is drawn once. */
import { type Clock, type Element, type Engine, type PausableTime, type Pose, type Signal, type Value, type Writer, createEngine } from "gerak";
import {
  type DomNode,
  type DomWriter,
  composeWriters,
  createCanvasWriter,
  createDomWriter,
  createFrameClock,
  isDomNode,
  reducedMotion,
  routeWriters,
} from "gerak/dom";
import { createThreeWriter, renderOnce } from "gerak/three";
import { Object3D, WebGLRenderer } from "three";

/** Something painted on the 2D canvas; it draws itself at the origin. */
export interface Speck {
  name?: string;
  draw(c: CanvasRenderingContext2D, pose: Pose): void;
}

/** Anything the engine moves. */
export type Thing = DomNode | Object3D | Speck;
export type Mover = Element<Thing>;

/** Poses written so far, by writer, and 3D frames drawn: the engine panel shows them. */
export interface Tally {
  dom: number;
  three: number;
  canvas: number;
  frames: number;
}

/** Numeric pose keys a 3D node takes itself: a uniform, the lens, what the camera looks at. */
export type Setters = Partial<Record<CustomKey, (value: number) => void>>;
const CUSTOM = ["hour", "lx", "ly", "lz", "fov", "roll", "show", "wet", "glow", "km", "mix", "dim", "speed", "slide", "beam", "cover", "from", "zoom", "lift"] as const;
export type CustomKey = (typeof CUSTOM)[number];

export function setters<N extends Object3D>(node: N, set: Setters): N {
  node.userData["set"] = set;
  return node;
}

export interface Stage {
  engine: Engine<Thing>;
  dom: DomWriter;
  clock: Clock;
  renderer: WebGLRenderer;
  /** Where the page is, in screens; and the same number after a spring, which everything on screen follows. */
  pos: Value;
  ride: Signal;
  /** For motion that goes on by itself. It stands still for visitors who ask for less motion. */
  ambient: PausableTime;
  calm: boolean;
  /** Draws the 3D frame at the end of this tick. */
  mark(): void;
  /** Asks for a 3D frame when nothing moved, such as after a photo has loaded. */
  redraw(): void;
  /** Runs in order inside each 3D frame. */
  onFrame(draw: () => void): void;
  size: { width: number; height: number; phone: boolean; wide: boolean };
  /** Runs at once and after every change of the stage's size. */
  onResize(fn: () => void): void;
  tally: Tally;
}

function counted<N>(writer: Writer<N>, tick: () => void): Writer<N> {
  return {
    ...writer,
    write: (node, pose) => {
      tick();
      writer.write(node, pose);
    },
  };
}

export function createStage(canvas: HTMLCanvasElement, paper: HTMLCanvasElement): Stage {
  const phone = matchMedia("(max-width: 760px), (pointer: coarse)").matches;
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance", stencil: false });
  renderer.autoClear = false;
  renderer.info.autoReset = false;
  const size = { width: 1, height: 1, phone, wide: true };
  const tally: Tally = { dom: 0, three: 0, canvas: 0, frames: 0 };
  const draws: (() => void)[] = [];
  const resizes: (() => void)[] = [];
  let ratio = Math.min(devicePixelRatio || 1, phone ? 1.6 : 1.75);

  const render = () => {
    tally.frames++;
    renderer.info.reset();
    renderer.setRenderTarget(null);
    renderer.clear();
    for (const draw of draws) draw();
  };
  const frame = renderOnce(render);
  const custom = Object.fromEntries(
    CUSTOM.map((key) => [key, (node: Object3D, value: number) => (node.userData["set"] as Setters | undefined)?.[key]?.(value)]),
  );
  const dom = createDomWriter();
  const specks = createCanvasWriter<Speck>({ canvas: paper, draw: (c, speck, pose) => speck.draw(c, pose) });
  const clock = createFrameClock();
  const solid = routeWriters<Object3D, Speck>(
    (node): node is Object3D => node instanceof Object3D,
    counted(createThreeWriter({ render: frame.mark, custom }), () => tally.three++),
    counted(specks, () => tally.canvas++),
  );
  const engine = createEngine<Thing>({
    clock,
    writer: composeWriters<Thing>(routeWriters<DomNode, Object3D | Speck>(isDomNode, counted(dom, () => tally.dom++), solid), frame),
  });
  const news = engine.value(0);
  engine.watch(news, frame.mark);
  const calm = reducedMotion();
  const pos = engine.value(0);
  const ride = calm ? pos : engine.smooth(pos, { stiffness: 90, damping: 19 });

  const fit = () => {
    // The stage is as tall as the largest viewport, so a phone's address bar moves nothing.
    size.width = canvas.clientWidth || innerWidth;
    size.height = canvas.clientHeight || innerHeight;
    size.wide = size.width > size.height;
    renderer.setPixelRatio(ratio);
    renderer.setSize(size.width, size.height, false);
    const sharp = Math.min(devicePixelRatio || 1, 2);
    paper.width = Math.round(size.width * sharp);
    paper.height = Math.round(size.height * sharp);
    specks.redraw();
    for (const fn of resizes) fn();
    render();
  };
  addEventListener("resize", () => {
    if (canvas.clientWidth !== size.width || canvas.clientHeight !== size.height) fit();
  });
  queueMicrotask(fit);

  // Slow frames in a row lower the drawing's resolution one step; it never goes back up, so it cannot swing.
  let slow = 0;
  let before = 0;
  draws.push(() => {
    const now = clock.now();
    const took = now - before;
    before = now;
    slow = took > 24 && took < 120 ? slow + 1 : Math.max(0, slow - 2);
    if (slow > 45 && ratio > 0.8) {
      slow = 0;
      ratio = Math.max(0.8, ratio * 0.8);
      renderer.setPixelRatio(ratio);
      renderer.setSize(size.width, size.height, false);
    }
  });

  return {
    engine,
    dom,
    clock,
    renderer,
    pos,
    ride,
    ambient: engine.pausableTime({ running: !calm }),
    calm,
    mark: frame.mark,
    redraw: () => news.set(news.current + 1),
    onFrame: (draw) => void draws.push(draw),
    size,
    onResize: (fn) => {
      resizes.push(fn);
      if (size.width > 1) fn();
    },
    tally,
  };
}
