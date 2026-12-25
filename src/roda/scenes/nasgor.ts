/** NASGOR, Nganjuk. The wheel pulls the night in like a curtain, flips over into a plate, and is served on a turning table. */
import { mix } from "gerak/moves";
import { Group } from "three";
import { LOOK, LYING, onBarrel, plateOn, turnedAt } from "../barrel";
import { out, RAD, seg, spring, TAU, wake } from "../curves";
import { hidden, type PhotoScene, pose } from "../gallery";
import { inWake, swept, thrown } from "../grounds";
import { createPaper, dodge, plus, type Prop, put, say } from "../paper";
import type { Plan } from "../plan";
import type { Round } from "../round";
import { SECTIONS } from "../sections";
import { COLOR } from "../theme";
import { barrel } from "../things";
import { V } from "../timeline";
import { WHEEL_LEVEL, type World } from "../world";

/** How far the underside of the plate is from its middle, for a radius of 1. */
const PLATE_FOOT = 0.16;

const stall = ({ H, W, phone, barrel }: Plan): Prop[] =>
  phone
    ? [
        { src: "lampu", x: W * 0.62, foot: W * 0.16, h: W * 0.17, z: 21 },
        { src: "tenda", x: W * 0.5, foot: H * 0.775, h: H * 0.27, z: 22 },
      ]
    : [
        { src: "lampu", x: W * 0.36, foot: W * 0.08, h: W * 0.09, z: 21 },
        { src: "lampu", x: W * 0.86, foot: W * 0.08, h: W * 0.09, z: 21, flip: true },
        { src: "tenda", x: barrel.x, foot: H * 0.95, h: H * 0.54, z: 22 },
      ];

export function nasgor(w: World, { orb }: Round): PhotoScene {
  const { engine, plan, words, story } = w,
    act = w.act(V.night - 4, V.market + 100),
    paper = createPaper(w, act);
  const clock = w.between(V.night, V.market + 90),
    ids = SECTIONS.nganjuk;
  const wakes = inWake(plan, "night");

  paper.sheet("night", 20, `<div class="pave"></div>`);
  const letters = paper.letters(
    () => words.nasgor,
    COLOR.yolk,
    [clock, orb],
    (l, i, _n, p, o) => {
      const v = p.v!,
        up = wake(wakes(v, l.x, l.y, i, 15));
      const g = dodge(
        plan.H,
        l,
        o,
        plan.nasgor,
        seg(v, V.nightIn - 20, V.nightIn - 10) * (1 - seg(v, V.table + 20, V.tableIn)),
      );
      return {
        z: v >= V.market ? 34 : 22,
        perspective: plan.H * 1.4,
        ...plus(g, thrown(plan, "market", l.x, l.y, v, i)),
        rotateX: up.rotateX!,
        opacity: up.opacity!,
      };
    },
  );
  w.when(V.nightIn, () => letters.jolt(plan.nasgor, 1));
  paper.hole(
    "in-night",
    () => plan.nasgor,
    clock,
    V.table,
    (v, c) => swept(plan, "market", 34, v, c.x, c.y, 4),
  );
  paper.props(
    () => stall(plan),
    clock,
    (v, q) => wakes(v, q.x, q.foot, q.late ?? 0, 18),
    (v, q, i) => swept(plan, "market", 33, v, q.x, plan.H * 0.7, i),
  );

  // The round cloth goes round with the table. It lies down by its height only, so its pattern can turn inside it.
  const cloth = act.make("cloth", `<div class="lying"><i></i></div>`);
  w.fit(() => {
    const { x, y, cloth: r } = plan.barrel;
    put(cloth, { left: x - r, top: y - r * LYING, width: r * 2, height: r * 2 * LYING, "--lying": String(LYING) });
  });
  const leaving = (v: number, level: number, i: number) =>
    swept(plan, "market", level, v, plan.barrel.x, plan.barrel.y, i);
  engine.derive(cloth, [clock], (p) => {
    const u = seg(p.v!, V.table - 14, V.table + 16);
    return {
      z: 24,
      x: 0,
      y: 0,
      rotate: 0,
      ...leaving(p.v!, 33, 1),
      scale: spring(u, 1.2) || 0.001,
      opacity: u > 0 ? 1 : 0,
    };
  });
  engine.derive(cloth.querySelector("i")!, [clock], (p) => ({ rotate: turnedAt(p.v!) }));

  // The barrel comes up out of the cloth, and the plate lands on it.
  const wood = barrel(plan.barrel.high / plan.barrel.r),
    leaning = new Group().add(wood);
  w.three.scene.add(leaning);
  engine.derive(leaning, [clock], (p) => {
    const v = p.v!,
      up = spring(seg(v, V.table, V.tableIn - 10), 1.1),
      { barrel: b, W, H } = plan,
      plate = plateOn(b, W, H),
      under = PLATE_FOOT * plate.r,
      top = onBarrel(b, W, H, 0, 0, b.high * up),
      { x = 0, y = 0, rotate = 0 } = leaving(v, 33, 2);
    return {
      x: top.x + x - W / 2,
      y: H / 2 - top.y - under - y,
      z: under * 0.5,
      scale: b.r * top.near,
      scaleZ: Math.max(0.001, up),
      rotateX: -plate.tiltX,
      rotate: -rotate,
      opacity: up > 0 && v < V.marketIn ? 1 : 0,
    };
  });
  engine.derive(wood, [clock], (p) => ({ rotate: -turnedAt(p.v!) }));

  const span = (V.tableEnd - 6 - V.tableIn) / ids.length;
  ids.forEach((id, i) => {
    const from = V.tableIn + (i - 0.18) * span,
      stays = i === ids.length - 1 ? 0.98 : 0.72;
    say(w, "say-nas", { title: "Nganjuk", text: story.caption(id) }, from, from + span * stays, COLOR.cream);
  });

  return {
    ids,
    from: V.table,
    to: V.market + 90,
    print: { kind: "card" },
    soon: { from: V.night, to: V.market, ids: () => ids },
    /** Around the plate like labels around a barrel: each stands on the ring, faces away from the middle and is bent just as far as the
     *  ring is round. They fly in on a spiral. */
    at(k, { v, isWide }) {
      const { W, H, barrel: b } = plan,
        e = out(seg(v, V.table + 22 + k * 7, V.table + 58 + k * 7));
      if (e <= 0) return hidden;
      const angle = (k / ids.length + (1 - e) * 0.9) * TAU - turnedAt(v) * RAD,
        ring = b.ring * mix(1.6, 1, e),
        tall = b.card * (isWide(w.story.photos.findIndex((p) => p.id === ids[k])) ? 0.771 : 1.305);
      const at = onBarrel(b, W, H, angle, ring, tall / 2 + (1 - e) * H * 0.5),
        front = Math.cos(angle),
        bye = leaving(v, 34, k + 1);
      // One that has gone past the side shows its other face. That is the same card turned half round and bent the other way.
      const side = front > 0 ? 1 : -1;
      return pose(at.x + (bye.x ?? 0), at.y + (bye.y ?? 0), b.card * at.near, {
        z: (front > 0 ? WHEEL_LEVEL + 10 : 25) + Math.round(front * 4 + 4),
        rotate: bye.rotate ?? 0,
        rotateX: -LOOK,
        rotateY: Math.asin(Math.sin(angle) * side) / RAD,
        bend: (side * b.card) / ring,
        depth: at.depth,
        stands: 1,
      });
    },
  };
}
