/** The end: every photo on one wheel. The visitor's hand turns it. */
import { drag } from "gerak/dom";
import { clamp, mix, seeded } from "gerak/moves";
import { CircleGeometry, Mesh, MeshBasicMaterial } from "three";
import { io, out, type Pose, RAD, seg, TAU } from "../curves";
import { hidden, type Moment, type PhotoScene, pose } from "../gallery";
import { say } from "../paper";
import { CARD, RIM, spinAt, zoomAt } from "../route";
import { COLOR } from "../theme";
import { V } from "../timeline";
import type { Turn } from "../turn";
import { Ghost } from "../movers";
import type { World } from "../world";

export interface Ring extends PhotoScene {
  /** The photo that stands in the middle now. */
  middle(): number;
}

/** `last` is the scene before, from whose seats some of the photos fly up. */
export function ring(w: World, turn: Turn, last: PhotoScene): Ring {
  const {
    engine,
    plan,
    page,
    three,
    story: { photos },
  } = w;
  const count = photos.length,
    pitch = 360 / count,
    chance = seeded(48);
  /** Where the photos that no one has seen last come from: anywhere outside the page. */
  const away = photos.map(() => ({ a: chance() * TAU, r: 0.9 + chance() * 0.5, turn: (chance() - 0.5) * 300 }));

  // The last sheet is round like the wheel. It is drawn behind the wheel in 3D: as paper it would be the largest drawing of the page.
  const disc = new Mesh(
    new CircleGeometry(1, 180),
    new MeshBasicMaterial({ color: COLOR.yellow, toneMapped: false, depthTest: false, depthWrite: false }),
  );
  disc.renderOrder = -1;
  three.put(disc, "behind");
  engine.derive(disc, [w.between(V.ring - 2, V.ringIn + 10)], (p) => {
    const u = io(seg(p.v!, V.ring, V.ring + 46));
    return {
      x: plan.ngoding.x - plan.W / 2,
      y: plan.H / 2 - plan.ngoding.y,
      scale: Math.max(0.0001, Math.hypot(plan.W, plan.tall * 1.05) * u),
      shown: u > 0 && p.v! < V.ringIn ? 1 : 0,
    };
  });

  // --- Words ------------------------------------------------------------------------------------------------------------------
  say(w, "say-turn", { text: "Semua foto naik ke satu roda." }, V.ringIn - 6, V.near + 14, COLOR.ink);
  const caption = say(w, "say-ring", { title: "", text: "" }, V.nearIn - 6, V.end + 40, COLOR.ink);
  let middle = 0;
  const describe = (i: number) => {
    middle = i;
    caption.querySelector("b")!.textContent = photos[i]?.stop ?? "";
    caption.querySelector("p")!.textContent = photos[i]?.caption ?? "";
  };
  engine.derive(new Ghost("caption"), [page, turn.push], (p, h) => {
    const i = ((Math.round(-(spinAt(p.v!) + turn.degrees(h.x!)) / pitch) % count) + count) % count;
    if (p.v! > V.near - 30 && i !== middle) describe(i);
    return { middle };
  });
  describe(0);

  // --- A hand on the wheel ------------------------------------------------------------------------------------------------------
  const act = w.act(V.near - 60, V.end + 1),
    grip = act.make("grip");
  engine.derive(grip, [page], (p) => (p.v! > V.nearIn - 10 ? { z: 188, y: 0 } : { z: 0, y: plan.H * 3 }));
  drag(grip, { grab: () => turn.grab(), move: (dx) => turn.move(dx), drop: () => turn.drop() }, { axis: "x" });
  const again = act.make("again", "Dari Surabaya lagi", "button");
  engine.derive(again, [w.between(V.end - 40, V.end)], (p) => {
    const u = seg(p.v!, V.end - 34, V.end - 16);
    return { z: u > 0 ? 195 : 0, opacity: u, y: 30 * (1 - out(u)), scale: 1 };
  });
  again.addEventListener("click", () => {
    scrollTo({ top: 0, behavior: "instant" });
    w.scroll.value.set(0, { jump: true });
  });

  const start = (i: number, m: Moment, x: number, y: number): Pose => {
    const seat = last.ids.indexOf(photos[i]!.id),
      { a, r, turn } = away[i]!;
    return seat >= 0
      ? last.at(seat, m)
      : pose(x + Math.cos(a) * plan.W * r, y + Math.sin(a) * plan.H * r, plan.phone ? 90 : 150, { rotate: turn });
  };
  const nearby = () => [0, 1, -1, 2, -2, 3].map((d) => photos[(middle + d + count) % count]!.id);
  return {
    ids: photos.map((p) => p.id),
    from: V.ring,
    to: V.end + 1,
    ground: { color: "yellow", print: "dark" },
    print: { kind: "card" },
    soon: { from: V.near - 30, to: V.end + 1, ids: nearby },
    middle: () => middle,
    /** On the rim. Near by they stand round the viewer like a drum: each a little turned away from the one in the middle, and curved with it. */
    at(i, m) {
      const { v, gust, turned } = m;
      const z = zoomAt(plan, v),
        deg = ((((i * pitch + spinAt(v) + (v > V.near ? turned : 0)) % 360) + 540) % 360) - 180;
      const a = (deg - 90) * RAD,
        far = RIM * plan.hub.r * z.k,
        wide = CARD * plan.hub.r * z.k,
        x = z.x + Math.cos(a) * far,
        y = z.y + Math.sin(a) * far;
      if (z.u > 0.4 && (x < -wide * 1.5 || x > plan.W + wide * 1.5 || y > plan.H + wide * 2)) return hidden;
      const face = pose(x, y, wide * (m.isWide(i) ? 1.06 : 1), {
        z: 184,
        rotate: deg,
        rotateY: clamp(deg / pitch, -3, 3) * 17 * z.u,
        bend: mix(0.3, 1.05, z.u) + gust * 0.75 * z.u,
      });
      const leaves = V.ring + (i / count) * 34,
        u = io(seg(v, leaves, leaves + 40));
      if (u >= 1) return face;
      // In along a spiral, not a straight line, and curled up by the speed.
      const from = start(i, m, z.x, z.y),
        fast = Math.sin(Math.PI * u),
        swirl = fast * 0.9,
        dx = mix(from.x!, x, u) - z.x,
        dy = mix(from.y!, y, u) - z.y;
      return {
        ...face,
        x: z.x + dx * Math.cos(swirl) - dy * Math.sin(swirl),
        y: z.y + dx * Math.sin(swirl) + dy * Math.cos(swirl),
        scale: mix(from.scale!, face.scale!, u),
        rotate: mix(from.rotate!, face.rotate!, u) + 180 * swirl * (1 - u),
        rotateX: fast * 34,
        bend: face.bend! * u + fast * 1.5,
        axis: fast * 0.8,
      };
    },
  };
}
