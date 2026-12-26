/** WONOSOBO. The wheel comes straight at you and unrolls a market. What lies in the Os hops out on the mat, beside the photos. */
import { mix } from "gerak/moves";
import { out, type Pose, RAD, seg, spring, turnFor, turnOf, wake } from "../curves";
import { hidden, type PhotoScene, pose } from "../gallery";
import { inWake, reach } from "../grounds";
import { createPaper, dodge, type Prop, say } from "../paper";
import type { Plan } from "../plan";
import type { Round } from "../round";
import { goodAt } from "../route";
import { SECTIONS } from "../sections";
import { COLOR } from "../theme";
import { V } from "../timeline";
import type { World } from "../world";

const section = SECTIONS.wonosobo,
  { props } = section;
/** Which of the four Os is the wheel. */
const WHEELS = 1;
const GONE = V.soto + 13;
/** Between the goods on the mat there is room for three photos. This is where, as shares of the page's width. */
const SPOTS = { phone: [0.2, 0.5, 0.8], wide: [0.47, 0.655, 0.84] };

const hills = ({ H, W, phone }: Plan): Prop[] =>
  phone
    ? [
        { src: props.mountains, x: W * 0.5, foot: H * 0.55, h: H * 0.235, z: 31, sway: -8 },
        { src: props.parasol, x: W * 0.12, foot: H * 0.69, h: H * 0.32, z: 32, sway: 6 },
        { src: props.parasol, x: W * 0.93, foot: H * 0.66, h: H * 0.27, z: 32, sway: 6 },
      ]
    : [
        { src: props.mountains, x: W * 0.66, foot: H * 0.665, h: H * 0.46, z: 31, sway: -12 },
        { src: props.parasol, x: W * 0.385, foot: H * 0.84, h: H * 0.46, z: 33, sway: 8 },
        { src: props.parasol, x: W * 0.965, foot: H * 0.84, h: H * 0.46, z: 33, sway: 12 },
      ];

export function wonosobo(w: World, { orb, serve }: Round): PhotoScene {
  const { plan, words, story } = w,
    act = w.act(V.market - 4, V.soto + 34),
    paper = createPaper(w, act);
  const clock = w.between(V.market, V.soto + 30),
    ids = story.shownIn("wonosobo"),
    beat = turnFor(ids.length, section.most, V.beat);
  const wakes = inWake(plan, "market");
  /** Paper falls back flat from the shock when the wheel lands for SOTO. */
  const fallen = (v: number) => 88 * seg(v, V.soto, GONE) ** 2;

  paper.sheet("market", section.ground.color, 30, `<div class="street"></div><div class="mat"></div>`);
  const letters = paper.letters(
    () => words.wonosobo,
    COLOR[section.wordColor],
    [clock, orb],
    (l, i, _n, p, o): Pose => {
      const v = p.v!,
        up = wake(wakes(v, l.x, l.y, i * 1.4, 15));
      const g = dodge(
        plan.H,
        l,
        o,
        plan.wonosobo[WHEELS]!,
        seg(v, V.marketIn - 22, V.marketIn - 12) * (1 - seg(v, V.goods, V.goods + 14)),
      );
      return {
        z: 32,
        perspective: plan.H * 1.4,
        ...g,
        rotateX: up.rotateX! + fallen(v),
        opacity: v > GONE ? 0 : up.opacity!,
      };
    },
  );
  w.when(V.marketIn, () => letters.jolt(plan.wonosobo[WHEELS]!, 0.8));

  section.rounds.forEach((name, k) => {
    paper.hole(
      "in-market",
      () => plan.wonosobo[k]!,
      clock,
      V.goods + k * 6,
      (v) => ({ z: 31, opacity: v > V.soto + 8 ? 0 : 1 }),
    );
    if (k === WHEELS) return;
    serve(name, [clock], (p) => {
      const v = p.v!,
        s = plan.wonosobo[k]!,
        u = wakes(v, s.x, s.y, 4 + k * 2, 16),
        g = goodAt(plan, v, k),
        f = seg(v, V.soto, V.soto + 26);
      return {
        ...g,
        r: g.r * spring(u, 1.4),
        turn: 200 * (1 - out(u)),
        y: g.y - Math.sin(Math.PI * Math.min(1, f * 1.6)) * plan.H * 0.12 + f * f * plan.H * 0.7,
        roll: g.roll + f * 160,
        o: u > 0 && f < 1 ? 1 : 0,
      };
    });
  });
  paper.props(
    () => hills(plan),
    clock,
    (v, q) => wakes(v, q.x, q.foot, q.late ?? 0, 18),
    (v) => ({ rotateX: fallen(v), opacity: v > GONE ? 0 : 1 }),
  );

  ids.forEach((id, i) =>
    say(
      w,
      "say-wsb",
      { title: section.place, text: story.caption(id) },
      V.stand + 8 + i * beat,
      i === ids.length - 1 ? V.marketEnd + 12 : V.stand - 4 + (i + 1) * beat,
      COLOR[section.textColor],
    ),
  );

  /** One photo lies in the middle, two lie at the sides. */
  const spotOf = (k: number) => (ids.length > 1 ? Math.round((k * 2) / (ids.length - 1)) : 1);
  /** How wide a photo is: lying, and when it is its turn. */
  const wide = () =>
    (plan.phone ? [plan.W * 0.27, plan.W * 0.43] : [plan.H * 0.25, plan.H * 0.325]) as [number, number];
  return {
    ids,
    from: V.market,
    to: V.soto + 14,
    ground: section.ground,
    print: { kind: "paper", act, width: () => wide()[1] },
    grip: { kind: "pull", over: 39 },
    /** Laid out on the mat like the goods beside it. Each stands up when it is its turn. */
    at(k, { v }) {
      const { W, H, phone } = plan,
        x = W * SPOTS[phone ? "phone" : "wide"][spotOf(k)]!,
        foot = H * (phone ? 0.7 : 0.885);
      if (v < reach(plan, "market", x, foot) + 4) return hidden;
      const from = V.stand + k * beat,
        a = turnOf(v, k, ids.length, V.stand, beat, 20) * seg(v, V.stand, V.stand + 14),
        size = mix(...wide(), a);
      const lean = 81 * (1 - spring(seg(v, from, from + 20), 1.7)) + fallen(v),
        tall = size * 1.305 * Math.cos(Math.min(89, Math.abs(lean)) * RAD);
      return pose(mix(x, mix(x, W / 2, phone ? 0.4 : 0), a), foot + a * H * 0.012 - tall / 2, size, {
        z: 35 + Math.round(a * 4),
        rotateX: lean,
        rotate: [-3, 2.5, -2][k]!,
        perspective: H * 1.6,
        opacity: v > GONE ? 0 : 1,
      });
    },
  };
}
