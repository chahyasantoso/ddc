/** BYUR! has no O: the wheel is still at the bottom. The photos float in a ring until the plug is pulled. */
import { mix, seeded } from "gerak/moves";
import { splash, spray } from "../splash";
import { io, out, type Pose, seg, spring, TAU } from "../curves";
import { hidden, type PhotoScene, pose } from "../gallery";
import { createPaper, put, say } from "../paper";
import { heightFor } from "../props";
import { drained } from "../route";
import { SECTIONS } from "../sections";
import { COLOR } from "../theme";
import { V } from "../timeline";
import { WHEEL_LEVEL, type World } from "../world";

const RIPPLES = 5;
const WAVES = [
  { cls: "back", z: 118, k: 0 },
  { cls: "front", z: 122, k: 1 },
] as const;

export function byur(w: World): PhotoScene {
  const { engine, plan, words } = w,
    act = w.act(V.splash - 44, V.shut + 10),
    paper = createPaper(w, act);
  const clock = w.between(V.splash - 40, V.shut + 6),
    time = w.awake(V.splash, V.shut + 6),
    swell = w.awake(V.fall, V.pool + 10);
  const surface = 0.76; // where the wheel goes under, as a share of the height

  WAVES.forEach(({ cls, z, k }) => {
    engine.derive(act.make(`wave wave-${cls}`, "<i></i>"), [clock, swell], (p, t) => {
      const v = p.v!,
        rises = mix(1.16, 0.62 + k * 0.1, io(seg(v, V.splash - 34, V.splash - 2)));
      const y = mix(rises, -0.02 - 120 / plan.H, io(seg(v, V.splash + 6 + (1 - k) * 4, V.pool - 2)));
      return {
        z,
        y: plan.H * y + Math.sin(t.t! * 2 + k * 2) * 6,
        x: Math.sin(t.t! * (0.9 + k * 0.3) + k) * 26,
        opacity: v > V.splash - 36 && v < V.shut + 4 ? 1 : 0,
      };
    });
  });
  const crown = act.make("paper", `<img src="/roda/cipratan.webp" alt="">`);
  w.fit(() => {
    const wide = plan.phone ? plan.W * 0.96 : plan.H * 0.95,
      h = heightFor("cipratan", wide);
    put(crown, { left: plan.W / 2 - wide / 2, top: plan.H * surface - h, width: wide, height: h });
  });
  engine.derive(crown, [clock], (p) => {
    const u = seg(p.v!, V.splash - 3, V.splash + 12),
      d = seg(p.v!, V.splash + 14, V.splash + 34);
    return {
      z: 121,
      scaleY: u <= 0 ? 0.001 : spring(u, 1.6) * (1 - d * 0.7),
      scaleX: 0.6 + 0.4 * out(u) + d * 0.3,
      y: d * plan.H * 0.4,
      opacity: u > 0 && d < 1 ? 1 : 0,
    };
  });

  // The letters jump out of the water, float, and go down the drain.
  paper.letters(
    () => words.byur,
    COLOR.foam,
    [clock, time],
    (l, i, _n, p, t) => {
      const u = seg(p.v!, V.splash + 1 + i * 2.4, V.splash + 30 + i * 2.4),
        middle = l.y - l.h / 2,
        from = plan.H * surface - middle;
      const s = -0.75 + 1.75 * u; // up past its place, then down into it
      const y = u <= 0 ? from : from * (1 - u) - plan.H * 0.34 * (1 - s * s) * (1 - u * u);
      const down = drained(plan, p.v!, l.x, middle, i * 2),
        bob = u * (1 - down.u);
      return {
        z: 124,
        x: (plan.W / 2 - l.x) * (1 - out(u)) + down.x - l.x,
        y: y + Math.sin(t.t! * 1.5 + i * 0.9) * plan.H * 0.013 * bob + down.y - middle,
        rotate: (1 - out(u)) * (i - 2) * 70 + Math.sin(t.t! * 1.1 + i * 1.7) * 3.4 * bob + down.turn,
        scale: (0.3 + 0.7 * out(u)) * down.k,
        opacity: u > 0 && down.u < 1 ? 1 : 0,
      };
    },
  );
  // Rings that go out from where the wheel went under.
  for (let i = 0; i < RIPPLES; i++) {
    engine.derive(act.make("ripple"), [clock, time], (p, t) => {
      const u = (t.t! * 0.16 + i / RIPPLES) % 1,
        on = seg(p.v!, V.splash + 24, V.pool + 10) * (1 - seg(p.v!, V.drain, V.drain + 30));
      return {
        z: 123,
        x: plan.pool.x - 500,
        y: plan.pool.y - 500,
        scale: 0.12 + u * (plan.phone ? 0.75 : 1.5),
        opacity: on * (1 - u) * 0.75,
      };
    });
  }
  const chance = seeded(48);
  w.when(V.splash, () =>
    splash(w, chance, {
      liquid: "water",
      count: 150,
      x: plan.W / 2,
      y: plan.H * surface,
      wide: plan.W * 0.2,
      r: [3, plan.phone ? 14 : 20],
      fan: 2.1,
      power: [plan.H * 0.7, plan.H * 2.2],
      spread: 0.8,
      ms: 1500,
      gravity: plan.H * 2.6,
    }),
  );
  say(w, "say-byur", { text: "Lho, huruf O-nya mana?\nMasih di dasar. Tunggu." }, V.pool - 4, V.tube - 8, COLOR.ink);

  /** In a ring on the water, bobbing and slowly going round. */
  const floating = (k: number, v: number, t: number): Pose => {
    const { W, H, phone, pool: c } = plan,
      from = V.pool - 6 + k * 3.4,
      u = seg(v, from, from + 24);
    if (u <= 0) return hidden;
    const a = (k / SECTIONS.gomblang.photos.length) * TAU + v * 0.0052 + t * 0.03;
    const x = c.x + Math.cos(a) * W * (phone ? 0.375 : 0.35),
      y = c.y + Math.sin(a) * H * (phone ? 0.265 : 0.215);
    return pose(
      x + Math.sin(t * 0.9 + k) * 5,
      y + Math.cos(t * 1.1 + k * 2) * 6,
      (phone ? W * 0.215 : H * 0.185) * Math.max(0.001, spring(u, 1.4)),
      {
        z: 125,
        rotate: Math.sin(t * 0.7 + k * 1.9) * 5 + Math.cos(a) * 9,
        rotateX: 12 * Math.sin(t * 1.3 + k),
        bend: 0.42 * Math.sin(t * 1.15 + k * 1.4),
        axis: k * 0.9 + t * 0.12,
      },
    );
  };
  return {
    ids: SECTIONS.gomblang.photos,
    from: V.pool - 6,
    to: V.shut,
    ground: { color: "water", print: "dark" },
    print: { kind: "card" },
    grip: { kind: "pull", over: WHEEL_LEVEL + 30, trail: (x, y) => spray(w, chance, x, y) },
    at(k, { v, float }) {
      const q = floating(k, v, float),
        d = drained(plan, v, q.x!, q.y!, k * 1.2);
      if (d.u >= 1) return hidden;
      // The drain is under the tube, so what goes down it goes under the tube too.
      return {
        ...q,
        z: d.u > 0 ? WHEEL_LEVEL - 1 : q.z!,
        x: d.x,
        y: d.y,
        scale: q.scale! * d.k,
        rotate: q.rotate! + d.turn,
        bend: mix(q.bend!, 2.4, d.u),
      };
    },
  };
}
