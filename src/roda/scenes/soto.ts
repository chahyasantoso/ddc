/** SOTO, Purwokerto. The wheel lands, and the shock stands the food stall up. The photos hang from a rod, like sachets in a warung. */
import { mix } from "gerak/moves";
import { hop, io, out, RAD, seg, spring, turnFor, turnOf, wake } from "../curves";
import { hidden, type PhotoScene, pose } from "../gallery";
import { swept, thrown } from "../grounds";
import type { Slot } from "../lettering";
import { createPaper, dodge, plus, type Prop, put, say } from "../paper";
import type { Plan } from "../plan";
import { heightFor } from "../props";
import type { Round } from "../round";
import { SECTIONS } from "../sections";
import { COLOR, cssColor } from "../theme";
import { V } from "../timeline";
import type { World } from "../world";

const section = SECTIONS.purwokerto,
  { props } = section;
/** Taken on the way to Purwokerto, in Banjarnegara. */
const IN_BANJARNEGARA = 17;
/** How many strips the rod has room for, with two photos each. */
const STRIPS = 3;

const counter = ({ H, W, phone }: Plan): Prop[] =>
  phone
    ? [
        { src: props.tin, x: W * 0.86, foot: H * 0.95, h: H * 0.09, z: 45, late: 8 },
        { src: props.bottles, x: W * 0.71, foot: H * 0.95, h: H * 0.07, z: 45, late: 5 },
      ]
    : [
        { src: props.tin, x: W * 0.465, foot: H * 0.935, h: H * 0.23, z: 45, sway: 8, late: 4 },
        { src: props.bottles, x: W * 0.395, foot: H * 0.94, h: H * 0.18, z: 46, sway: 12, late: 2 },
      ];

/** Where a strip of photos hangs, and how large its photos are. `i` is its place on the rod, from 0 to 2. */
function strip({ W, H, phone }: Plan, i: number) {
  const w = phone ? W * 0.285 : H * 0.28;
  return {
    w,
    h: w * 1.305,
    x: phone ? W * (0.18 + i * 0.32) : W * 0.565 + i * Math.max(w * 1.09, W * 0.155),
    top: H * (phone ? 0.262 : 0.075),
  };
}

export function soto(w: World, { orb, serve }: Round): PhotoScene {
  const { engine, plan, words, story } = w,
    act = w.act(V.soto - 6, V.jungle + 100),
    paper = createPaper(w, act);
  const clock = w.between(V.soto - 2, V.jungle + 90),
    ids = story.shownIn("purwokerto"),
    long = turnFor(ids.length, section.most, V.turn),
    unused = STRIPS - Math.ceil(ids.length / 2);
  /** The shock of the landing goes out from the wheel, and wakes the paper that it passes. */
  const shock = (v: number, x: number, y: number, late: number, len: number) => {
    const t = V.soto + 12 + (Math.hypot(x - plan.W / 2, (y - plan.H) * 0.6) / plan.W) * 34 + late;
    return seg(v, t, t + len);
  };

  const backdrop = act.make("sheet soto", `<div class="still"><div class="counter"></div></div>`);
  put(backdrop, { "--ground": cssColor(section.ground.color) });
  engine.derive(backdrop, [clock], (p) => {
    const up = wake(seg(p.v!, V.soto, V.soto + 24));
    return { z: 40, perspective: plan.H * 1.6, rotateX: up.rotateX!, opacity: up.opacity! };
  });
  const letters = paper.letters(
    () => words.soto,
    COLOR[section.wordColor],
    [clock, orb],
    (l, i, _n, p, o) => {
      const v = p.v!,
        up = wake(shock(v, l.x, l.y, i, 15));
      const g = dodge(
        plan.H,
        l,
        o,
        plan.soto[0]!,
        seg(v, V.sotoIn - 22, V.sotoIn - 12) * (1 - seg(v, V.sotoIn + 10, V.sotoIn + 20)),
        0.18,
      );
      return {
        z: v >= V.jungle ? 54 : 43,
        perspective: plan.H * 1.4,
        ...plus(g, thrown(plan, "jungle", l.x, l.y, v, i)),
        rotateX: up.rotateX!,
        opacity: up.opacity!,
      };
    },
  );
  w.when(V.sotoIn, () => letters.jolt(plan.soto[0]!, 0.8));
  // The second O: another bowl slides out from under the first.
  serve("soto", [clock], (p) => {
    const v = p.v!,
      [a, b] = plan.soto as [Slot, Slot],
      u = seg(v, V.sotoIn + 2, V.sotoIn + 26),
      d = seg(v, V.sotoEnd + 4, V.jungle);
    const at =
      d > 0
        ? hop(d, b.x, b.y, -plan.roll * 1.5, plan.ground - plan.roll, plan.H * 0.16)
        : hop(u, a.x, a.y, b.x, b.y, plan.phone ? plan.H * 0.03 : 0);
    return {
      ...at,
      r: b.r,
      roll: 140 * io(u) + 26 * seg(v, V.sotoIn, V.sotoEnd) - 200 * d,
      turn: 360 * io(d),
      lift: 0.05 + Math.sin(Math.PI * u) * 0.5 + Math.sin(Math.PI * d) * 0.6,
      o: u > 0 && d < 1 ? 1 : 0,
    };
  });
  paper.props(
    () => counter(plan),
    clock,
    (v, q) => shock(v, q.x, q.foot, q.late ?? 0, 18),
    (v, q, i) => swept(plan, "jungle", 54, v, q.x, plan.H * 0.7, i),
  );

  // Steam over both bowls, two puffs each.
  const time = w.awake(V.sotoIn, V.jungle);
  for (let puff = 0; puff < 4; puff++) {
    const bowl = puff % 2,
      node = act.make("paper", `<img src="/roda/uap.webp" alt="">`);
    w.fit(() => {
      const c = plan.soto[bowl]!,
        h = c.r * (plan.phone ? 1.5 : 1.25),
        wide = h / heightFor("uap", 1);
      put(node, { left: c.x - wide / 2, top: c.y - c.r * 0.7 - h, width: wide, height: h });
    });
    engine.derive(node, [clock, time], (p, t) => {
      const u = (t.t! * 0.24 + (puff < 2 ? 0 : 0.5) + bowl * 0.23) % 1,
        r = plan.soto[bowl]!.r;
      const on =
        seg(p.v!, V.sotoIn + 8 + bowl * 18, V.sotoIn + 34 + bowl * 18) * (1 - seg(p.v!, V.sotoEnd - 8, V.sotoEnd + 6));
      return {
        z: 44,
        y: (0.5 - u) * r * 0.9,
        scaleX: 0.7 + u * 0.4,
        scaleY: 0.5 + 0.5 * out(Math.min(1, u * 2)),
        rotate: Math.sin(u * 5 + puff) * 7,
        opacity: on * Math.sin(Math.PI * u) ** 0.8 * 0.92,
      };
    });
  }

  // The bamboo that the photos hang from.
  const rod = act.make("rod");
  w.fit(() => {
    const a = strip(plan, 0),
      b = strip(plan, STRIPS - 1),
      over = a.w * 0.6;
    put(rod, { left: a.x - over, top: a.top - 14, width: b.x - a.x + over * 2 });
  });
  engine.derive(rod, [clock], (p) => {
    const v = p.v!,
      u = seg(v, V.renteng - 22, V.renteng),
      middle = strip(plan, 1),
      bye = thrown(plan, "jungle", middle.x, middle.top, v, 2);
    return {
      z: v >= V.jungle ? 54 : 47,
      x: bye.x!,
      y: -plan.H * 0.4 * (1 - out(u)) + bye.y!,
      rotate: (1 - out(u)) * 8 + bye.rotate! * 0.4,
      opacity: u > 0 ? 1 : 0,
    };
  });

  ids.forEach((id, i) =>
    say(
      w,
      "say-pwt",
      { title: id === IN_BANJARNEGARA ? "Banjarnegara" : section.place, text: story.caption(id) },
      V.tell + 2 + i * long,
      V.tell - 8 + (i + 1) * long,
      COLOR[section.textColor],
    ),
  );

  return {
    ids,
    from: V.renteng,
    to: V.jungle + 98,
    ground: section.ground,
    print: { kind: "paper", act, width: () => strip(plan, 0).w * (plan.phone ? 1.5 : 1.13) },
    grip: { kind: "pull", over: 49 },
    /** Two photos to a strip, folded up over each other. The strip drops open and swings. */
    at(k, { v, sway }) {
      const { W, H, phone } = plan,
        i = Math.floor(k / 2),
        low = k % 2,
        s = strip(plan, i + unused / 2),
        from = V.renteng + i * 7;
      const u1 = seg(v, from, from + 22),
        u2 = seg(v, from + 15, from + 40);
      if (u1 <= 0) return hidden;
      const fold1 = -88 * (1 - spring(u1, 1.7)),
        fold2 = -178 * (1 - spring(u2, 1.7));
      const down = low
        ? s.h * Math.cos(fold1 * RAD) + 5 + (s.h / 2) * Math.cos(fold2 * RAD)
        : (s.h / 2) * Math.cos(fold1 * RAD);
      const settling = seg(v, from, V.tell),
        swing = Math.sin(sway * 1.25 + i * 1.3) * 1.5 + 7 * Math.sin(settling * 9) * (1 - settling);
      const x = s.x - Math.sin(swing * RAD) * down,
        y = s.top + Math.cos(swing * RAD) * down;
      const a =
        turnOf(v, k, ids.length, V.tell, long, 14) *
        seg(v, V.tell - 12, V.tell + 6) *
        (1 - seg(v, V.sotoEnd - 6, V.sotoEnd + 8));
      const bye = swept(plan, "jungle", 54, v, s.x, y, k);
      return pose(
        mix(x, W / 2, phone ? a * 0.34 : 0) + (bye.x ?? 0),
        y + (phone ? a * H * 0.02 * (low ? -1 : 1) : 0) + (bye.y ?? 0),
        s.w * (1 + a * (phone ? 0.5 : 0.13)),
        {
          z: bye.z ?? (a > 0.02 ? 49 : low ? 47 : 48),
          rotateX: low ? fold2 : fold1,
          rotate: swing * (1 - a * 0.6) + (bye.rotate ?? 0),
          perspective: H * 1.4,
          opacity: low && u2 <= 0 ? 0 : 1,
        },
      );
    },
  };
}
