/** BASO, Tasikmalaya. The last of the water closes in on the tube, and the tube is a bowl. The photos jump out of the soup into a fan. */
import { clamp, mix, seeded } from "gerak/moves";
import { hop, out, RAD, seg, spring, turnFor, turnOf, wake } from "../curves";
import { splash } from "../splash";
import { hidden, type PhotoScene, pose } from "../gallery";
import type { Slot } from "../lettering";
import { brushed } from "../hold";
import { createPaper, dodge, put, roundBox, say } from "../paper";
import type { Round } from "../round";
import { waterAt } from "../route";
import { SECTIONS } from "../sections";
import { COLOR, cssColor } from "../theme";
import { V } from "../timeline";
import type { World } from "../world";

const section = SECTIONS.tasikmalaya;

export function baso(w: World, { orb }: Round): PhotoScene {
  const { engine, plan, words, gaze, hold, story } = w,
    act = w.act(V.drain - 4, V.code + 66),
    paper = createPaper(w, act);
  const clock = w.between(V.drain, V.code + 60),
    ids = story.shownIn("tasikmalaya"),
    each = turnFor(ids.length, section.most, V.each);

  // The pink table shows outside the circle of water that is left.
  const table = act.make("iris");
  put(table, { "--ground": cssColor(section.ground.color) });
  engine.derive(table, [clock], (p) => ({
    z: 140,
    hx: plan.pool.x,
    hy: plan.pool.y,
    hr: waterAt(plan, p.v!),
    opacity: p.v! > V.drain + 12 ? 1 : 0,
  }));
  /** Paper wakes where the water has just gone. */
  const dry = (x: number, y: number, v: number, late: number) => {
    const bare = (Math.hypot(x - plan.pool.x, y - plan.pool.y) - waterAt(plan, v)) / (plan.H * 0.3) - late * 0.1;
    return Math.max(v > V.drain + 14 ? clamp(bare, 0, 1) : 0, seg(v, V.shut + late * 3, V.shut + 16 + late * 3));
  };
  const letters = paper.letters(
    () => words.baso,
    COLOR[section.wordColor],
    [clock, orb],
    (l, i, _n, p, o) => {
      const v = p.v!,
        up = wake(dry(l.x, l.y, v, i));
      const g = dodge(
        plan.H,
        l,
        o,
        plan.baso,
        seg(v, V.basoIn - 22, V.basoIn - 12) * (1 - seg(v, V.bowl, V.bowl + 10)),
        0.18,
      );
      return { z: 143, perspective: plan.H * 1.4, ...g, rotateX: up.rotateX!, opacity: up.opacity! };
    },
  );
  w.when(V.basoIn, () => letters.jolt(plan.baso, 0.9));
  // On a phone the bowl leaves the word to be served below it.
  paper.hole(
    "in-baso",
    () => (plan.phone ? plan.baso : { ...plan.baso, r: 0 }),
    clock,
    V.bowl,
    () => ({ z: 142 }),
  );

  /** Payung geulis, the painted paper umbrella of Tasikmalaya. The bowl lands and it springs open. A photo pulled past it spins it. */
  const umbrella = (at: () => Slot, late: number, way: number) => {
    const node = act.make("payung", `<img src="/roda/${section.props.umbrella}.webp" alt="" decoding="sync">`);
    w.fit(() => put(node, roundBox(at())));
    engine.derive(node, [clock, gaze, ...hold.presses], (p, g, ...presses) => {
      const u = seg(p.v!, V.payung + late, V.payung + 34 + late),
        { x, y, r } = at(),
        spun = brushed(presses, x, y, r * 1.4, 3).rotate;
      return {
        z: 141,
        x: g.x! * -14,
        scale: Math.max(0.001, spring(u, 1.7)),
        rotate: way * (-150 * (1 - out(u)) + 40 * seg(p.v!, V.payung, V.basoEnd)) + spun,
        opacity: u > 0 ? 1 : 0,
      };
    });
  };
  umbrella(
    () =>
      plan.phone
        ? { x: plan.W * 0.98, y: plan.H * 0.72, r: plan.H * 0.06 }
        : { x: plan.W * 0.985, y: plan.H * 0.1, r: plan.H * 0.15 },
    12,
    -1,
  );
  umbrella(
    () =>
      plan.phone
        ? { x: plan.W * 0.03, y: plan.H * 0.7, r: plan.H * 0.045 }
        : { x: plan.W * 0.345, y: plan.H * 0.06, r: plan.H * 0.11 },
    18,
    1,
  );
  umbrella(() => ({ x: plan.bowl.x, y: plan.bowl.y, r: plan.fan * (plan.phone ? 0.86 : 0.93) }), 0, 1);

  // A little soup with every photo that jumps out.
  const chance = seeded(5);
  ids.forEach((_, k) =>
    w.when(V.pop + k * V.out + 2, () =>
      splash(w, chance, {
        liquid: "soup",
        count: 16,
        x: plan.bowl.x,
        y: plan.bowl.y - plan.bowl.r * 0.2,
        wide: plan.bowl.r,
        r: [2.5, plan.phone ? 7.5 : 10.5],
        fan: 1.5,
        power: [plan.H * 0.4, plan.H],
        spread: 1,
        ms: 900,
        gravity: plan.H * 2.4,
      }),
    ),
  );
  ids.forEach((id, i) =>
    say(
      w,
      "say-tsm",
      { title: section.place, text: story.caption(id) },
      V.serve + i * each,
      V.serve - 10 + (i + 1) * each,
      COLOR[section.textColor],
    ),
  );

  /** Which way photo k stands in the fan, in degrees. The fan opens as far as it takes for all of them, but never leaves wide gaps. */
  const angleOf = (k: number) => {
    const [from, to] = plan.phone ? [-126, -54] : [-153, -23],
      apart = (to - from) / Math.max(4, ids.length - 1);
    return (from + to) / 2 + (k - (ids.length - 1) / 2) * apart;
  };
  /** How wide a photo is in the fan, and when it is its turn. */
  const wide = () => (plan.phone ? [plan.W * 0.27, plan.W * 0.4] : [plan.H * 0.215, plan.H * 0.27]) as [number, number];
  return {
    ids,
    from: V.pop,
    to: V.code + 50,
    ground: section.ground,
    print: { kind: "paper", act, width: () => wide()[1] },
    grip: { kind: "pull", over: 157 },
    /** Out of the soup like baso, and into a fan around the bowl. */
    at(k, { v }) {
      const { H, phone, bowl: c } = plan,
        from = V.pop + k * V.out,
        u = seg(v, from, from + 28),
        e = out(u);
      if (u <= 0) return hidden;
      const deg = angleOf(k);
      const a = turnOf(v, k, ids.length, V.serve, each, 14) * seg(v, V.serve - 10, V.serve + 6),
        far = plan.fan * (1 + (phone ? 0.05 : 0.03) * a);
      const at = hop(
        u,
        c.x,
        c.y - c.r * 0.1,
        c.x + Math.cos(deg * RAD) * far,
        c.y + Math.sin(deg * RAD) * far,
        H * 0.1,
      );
      return pose(at.x, at.y, mix(...wide(), a) * mix(0.16, 1, e), {
        z: 151 + k + (a > 0.5 ? 4 : 0),
        rotate: (deg + 90) * (phone ? 0.55 : 0.36) * (1 - a * 0.55) + (1 - e) * (k % 2 ? 300 : -300),
      });
    },
  };
}
