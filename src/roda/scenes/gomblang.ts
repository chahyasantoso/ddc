/** GOMBLANG, the waterfall. The jungle opens in layers, near ones fast and far ones slow, and the wheel goes over the falls. */
import { clamp, seeded } from "gerak/moves";
import { io, seg, turnFor, wake } from "../curves";
import { hidden, type PhotoScene, pose } from "../gallery";
import { inWake } from "../grounds";
import { brushed } from "../hold";
import { createPaper, type Prop, put, say } from "../paper";
import type { Plan } from "../plan";
import { heightFor, type Picture } from "../props";
import type { Round } from "../round";
import { SECTIONS } from "../sections";
import { COLOR } from "../theme";
import { spray } from "../splash";
import { V } from "../timeline";
import { WHEEL_LEVEL, type World } from "../world";

/** Screens from the gate down to the pool, and how far off the gate stands. */
const DEEP = 4.4,
  GATE = 0.78;
/** How far the camera has gone down, in px. */
const camera = (p: Plan, v: number) => p.H * DEEP * seg(v, V.fall + 4, V.splash) ** 1.35;

const section = SECTIONS.gomblang,
  { props } = section;

interface Plant extends Prop {
  /** How far it goes for each px that the camera goes down: below 1 it is far off, above 1 it is close by. */
  depth: number;
  /** How far it slides out to its own side when the jungle opens, as a share of the page's width. */
  aside?: number;
}
const jungle = ({ H, W, phone }: Plan): Plant[] =>
  phone
    ? [
        { src: props.forest, x: W / 2, foot: H * 1.02, h: H * 0.46, z: 51, depth: 0.25 },
        { src: props.tallGate, x: W / 2, foot: H * 0.95, h: heightFor(props.tallGate, W * 0.98), z: 55, depth: GATE },
        { src: props.banana, x: W * 0.02, foot: H * 0.72, h: H * 0.4, z: 52, sway: 8, depth: 0.5, aside: 0.12 },
        { src: props.banana, x: W, foot: H * 0.66, h: H * 0.36, z: 52, sway: 8, flip: true, depth: 0.5, aside: 0.12 },
        { src: props.monstera, x: W * 0.94, foot: H * 1.02, h: H * 0.3, z: 120, sway: 22, depth: 1.25, aside: 0.5 },
        { src: props.fern, x: W * 0.1, foot: H * 1.02, h: H * 0.25, z: 120, sway: 20, depth: 1.3, aside: 0.55 },
        { src: props.youngFern, x: W * 0.55, foot: H * 1.04, h: H * 0.16, z: 121, sway: 30, depth: 1.5, aside: 0.7 },
        {
          src: props.banana,
          x: W * 0.2,
          foot: H * 2,
          h: H * 0.56,
          z: 122,
          sway: 40,
          depth: 2.3,
          aside: 0.62,
          dim: true,
        },
        {
          src: props.monstera,
          x: W * 0.86,
          foot: H * 2.25,
          h: H * 0.5,
          z: 122,
          sway: 40,
          depth: 2.3,
          aside: 0.5,
          dim: true,
        },
      ]
    : [
        { src: props.forest, x: W / 2, foot: H * 0.98, h: Math.max(H * 0.72, W * 0.42), z: 51, depth: 0.25 },
        { src: props.gate, x: W / 2, foot: H * 0.95, h: H * 0.93, z: 55, depth: GATE },
        { src: props.banana, x: W * 0.09, foot: H * 0.98, h: H * 0.86, z: 52, sway: 8, depth: 0.55, aside: 0.1 },
        {
          src: props.banana,
          x: W * 0.92,
          foot: H * 0.96,
          h: H * 0.8,
          z: 52,
          sway: 8,
          flip: true,
          depth: 0.55,
          aside: 0.1,
        },
        { src: props.palm, x: W * 0.2, foot: H * 0.95, h: H * 0.8, z: 51, sway: 5, depth: 0.4, aside: 0.05 },
        {
          src: props.palm,
          x: W * 0.8,
          foot: H * 0.95,
          h: H * 0.7,
          z: 51,
          sway: 5,
          flip: true,
          depth: 0.4,
          aside: 0.05,
        },
        { src: props.monstera, x: W * 0.9, foot: H * 1.05, h: H * 0.52, z: 120, sway: 26, depth: 1.25, aside: 0.3 },
        { src: props.fern, x: W * 0.08, foot: H * 1.05, h: H * 0.42, z: 120, sway: 24, depth: 1.3, aside: 0.3 },
        { src: props.youngFern, x: W * 0.27, foot: H * 1.06, h: H * 0.28, z: 121, sway: 34, depth: 1.5, aside: 0.45 },
        {
          src: props.youngFern,
          x: W * 0.72,
          foot: H * 1.07,
          h: H * 0.26,
          z: 121,
          sway: 36,
          flip: true,
          depth: 1.5,
          aside: 0.45,
        },
        {
          src: props.banana,
          x: W * 0.22,
          foot: H * 2.1,
          h: H * 0.98,
          z: 122,
          sway: 60,
          depth: 2.3,
          aside: 0.42,
          dim: true,
        },
        {
          src: props.monstera,
          x: W * 0.84,
          foot: H * 2.3,
          h: H * 0.95,
          z: 122,
          sway: 60,
          depth: 2.3,
          aside: 0.36,
          dim: true,
        },
      ];

/** Streams of the falls: the picture, its place across them, and its speed in px a second. */
const STREAMS = [
  ["air-3", 0.2, 330],
  ["air-3", 0.8, 370],
  ["air-2", 0.33, 470],
  ["air-2", 0.67, 520],
  ["air-1", 0.5, 700],
] as const;
/** Plants on the way down: where across the page, how many screens down, and which. */
const LEDGE: readonly (readonly [number, number, Picture])[] = [
  [0.1, 0.7, props.youngFern],
  [0.91, 1.15, props.monstera],
  [0.06, 1.75, props.banana],
  [0.94, 2.3, props.fern],
  [0.1, 2.9, props.monstera],
  [0.92, 3.35, props.youngFern],
  [0.05, 3.8, props.fern],
];

export function gomblang(w: World, { orb }: Round): PhotoScene {
  const { engine, plan, words, gaze, hold, story } = w,
    act = w.act(V.jungle - 4, V.pool + 12),
    paper = createPaper(w, act),
    ids = story.shownIn("gomblang"),
    apart = turnFor(ids.length, section.most, 15);
  const clock = w.between(V.jungle, V.pool + 6),
    time = w.awake(V.fall, V.pool + 10),
    wakes = inWake(plan, "jungle");
  const gone = (v: number) => camera(plan, v),
    chance = seeded(7);

  paper.sheet("jungle", section.ground.color, 50);
  const letters = paper.letters(
    () => words.gomblang,
    COLOR[section.wordColor],
    [clock, orb],
    (l, i, _n, p) => {
      const v = p.v!,
        up = wake(wakes(v, l.x, l.y, 5 + i, 15));
      const hang = Math.sin(seg(v, V.loose, V.fall + 20) * 9 + i) * 3 * seg(v, V.loose, V.loose + 8);
      return {
        z: 56,
        perspective: plan.H * 1.4,
        y: -gone(v) * GATE,
        rotate: hang,
        rotateX: up.rotateX!,
        opacity: v > V.fall + 130 ? 0 : up.opacity!,
      };
    },
  );
  w.when(V.jungleIn, () => letters.jolt(plan.gomblang, 0.5));
  // The camera goes down past the plants. The near ones rush by and slide apart, the far ones hardly stir.
  paper.props(
    () => jungle(plan),
    clock,
    (v, q) => wakes(v, q.x, q.foot, q.late ?? 0, 18),
    (v, q) => ({
      x: Math.sign(q.x - plan.W / 2) * (q.aside ?? 0) * plan.W * io(seg(v, V.fall - 10, V.fall + 66)),
      y: -gone(v) * q.depth,
      opacity: v > V.fall + 150 ? 0 : 1,
    }),
  );

  // --- The falls ----------------------------------------------------------------------------------------------------------
  const falling = (v: number) => (v > V.fall && v < V.pool + 4 ? 1 : 0);
  const falls = act.make(
    "falls",
    STREAMS.map(
      ([src, x]) => `<i class="${src}" style="--hx:${x};background-image:url('/roda/${src}.webp')"></i>`,
    ).join(""),
  );
  engine.derive(falls, [clock], (p) => ({ z: 58, y: Math.max(0, plan.H - gone(p.v!)), opacity: falling(p.v!) }));
  STREAMS.forEach(([, , speed], i) =>
    engine.derive(falls.children[i] as HTMLElement, [time, clock], (t, p) => {
      const tile = 900 * (plan.phone ? 0.6 : 1); // where the picture repeats
      return { y: ((((t.t! * speed - gone(p.v!) * 0.25) % tile) + tile) % tile) - tile };
    }),
  );
  const brow = act.make("brow");
  engine.derive(brow, [clock], (p) => ({
    z: 63,
    y: plan.H - gone(p.v!),
    opacity: p.v! < V.fall + 150 ? falling(p.v!) : 0,
  }));
  for (const side of ["cliff", "cliff cliff-r"]) {
    const tile = 1400;
    engine.derive(act.make(side), [clock, gaze], (p, g) => {
      const c = gone(p.v!);
      return {
        z: 60,
        x: g.x! * 20,
        y: c < plan.H ? plan.H - c : -((c - plan.H) % (tile * (plan.phone ? 0.5 : 1))),
        opacity: falling(p.v!),
      };
    });
  }
  // Every other plant grows on this side of the falls, and goes by faster.
  LEDGE.forEach(([x, screens, src], i) => {
    const near = i % 2,
      side = x < 0.5 ? -1 : 1,
      node = act.make("paper", `<img src="/roda/${src}.webp" alt="" decoding="sync">`);
    w.fit(() => {
      const h = plan.H * (plan.phone ? 0.2 : 0.4),
        wide = h / heightFor(src, 1);
      put(node, { left: plan.W * x - wide / 2, top: plan.H - h, width: wide, height: h });
    });
    engine.derive(node, [clock, gaze, ...hold.presses], (p, g, ...presses) => {
      const foot = (plan.H * screens - gone(p.v!)) * (near ? 1.45 : 1); // how far its foot still is below the screen's
      const up = wake(clamp(-foot / (plan.H * 0.3), 0, 1)),
        by = near * side * plan.W * 0.14 * clamp(-foot / plan.H - 0.45, 0, 1);
      return {
        z: near ? 121 : 61,
        perspective: 1200,
        x: g.x! * (near ? 44 : 20) + by,
        y: foot,
        rotate: -side * 16 + brushed(presses, plan.W * x + by, plan.H * 0.85 + foot, plan.H * 0.3).rotate,
        rotateX: up.rotateX!,
        opacity: foot < -plan.H * 1.6 ? 0 : up.opacity!,
      };
    });
  });

  say(
    w,
    "say-gom",
    { title: "Purwokerto", text: "Masuk hutan dulu. Ada yang goyang di papan nama itu." },
    V.jungleIn + 6,
    V.fall - 4,
    COLOR[section.textColor],
  );

  return {
    ids,
    from: V.fall,
    to: V.pool - 6,
    ground: section.ground,
    print: { kind: "card" },
    grip: { kind: "pull", over: WHEEL_LEVEL + 30, trail: (x, y) => spray(w, chance, x, y) },
    soon: { from: V.jungle, to: V.shut, ids: () => ids },
    /** Down the falls after the wheel, blown about. Every third one falls on this side of the wheel. */
    at(k, { v, gust }) {
      const { W, H, phone } = plan,
        u = (v - (V.fall + 26.5 + (k + 0.5) * apart)) / 92;
      if (u <= 0 || u >= 1) return hidden;
      const lanes = phone ? [0.3, 0.72, 0.42, 0.66] : [0.27, 0.72, 0.38, 0.63, 0.2, 0.8],
        close = k % 3 === 0;
      return pose(
        W * lanes[k % lanes.length]! + Math.sin(u * 7 + k * 2.1) * W * (phone ? 0.07 : 0.045),
        H * (-0.32 + 1.66 * u),
        (phone ? W * 0.42 : H * 0.34) * (close ? 1.12 : 0.94),
        {
          z: close ? WHEEL_LEVEL + 17 : 64,
          rotate: Math.sin(u * 6 + k) * 17,
          rotateX: Math.cos(u * 8 + k) * 30,
          rotateY: Math.sin(u * 7 + k * 1.3) * 38,
          bend: Math.sin(u * 11 + k * 1.7) * 0.75 + (k % 2 ? 0.35 : -0.35) + gust * 0.7,
          axis: 0.5 + k * 0.7 + u * 1.6,
        },
      );
    },
  };
}
