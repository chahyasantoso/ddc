/** GASPOL, Surabaya. The wheel rolls the street in, and the rider stands up out of a photo. */
import { mix } from "gerak/moves";
import { out, seg, wake } from "../curves";
import { RIDER, riderIn } from "../cuts";
import type { PhotoScene } from "../gallery";
import { hidden, pose } from "../gallery";
import { inWake, swept, thrown } from "../grounds";
import { brushed } from "../hold";
import { createPaper, dodge, plus, type Prop, put, say } from "../paper";
import type { Plan } from "../plan";
import type { Round } from "../round";
import { SECTIONS } from "../sections";
import { COLOR } from "../theme";
import { V } from "../timeline";
import type { World } from "../world";

const section = SECTIONS.surabaya,
  { props } = section;

const street = ({ H, W, phone, ground }: Plan): Prop[] => {
  const f = ground - H * 0.035;
  return phone
    ? [
        { src: props.cloud, x: W * 0.8, foot: H * 0.09, h: H * 0.06, z: 11 },
        { src: props.obelisk, x: W * 0.12, foot: f, h: H * 0.34, z: 11 },
        { src: props.houses, x: W * 0.76, foot: f, h: H * 0.16, z: 11 },
        { src: props.bushes, x: W * 0.36, foot: f + 4, h: H * 0.13, z: 13 },
        { src: props.palm, x: W * 0.97, foot: f + 6, h: H * 0.4, z: 13, sway: 14 },
      ]
    : [
        { src: props.cloud, x: W * 0.2, foot: H * 0.13, h: H * 0.13, z: 11, sway: -10 },
        { src: props.cloud, x: W * 0.62, foot: H * 0.1, h: H * 0.09, z: 11, sway: -16, flip: true },
        { src: props.obelisk, x: W * 0.265, foot: f, h: H * 0.58, z: 11 },
        { src: props.houses, x: W * 0.11, foot: f, h: H * 0.3, z: 12 },
        { src: props.bushes, x: W * 0.46, foot: f + 4, h: H * 0.27, z: 12 },
        { src: props.houses, x: W * 0.83, foot: f, h: H * 0.27, z: 12, flip: true },
        { src: props.palm, x: W * 0.62, foot: f + 6, h: H * 0.5, z: 11, sway: 10 },
        { src: props.palm, x: W * 0.985, foot: f + 8, h: H * 0.5, z: 13, sway: 22, flip: true },
      ];
};

export function gaspol(w: World, { orb }: Round): PhotoScene {
  const { engine, plan, words, gaze, hold, story } = w,
    act = w.act(V.coral - 4, V.night + 100),
    paper = createPaper(w, act),
    ids = story.shownIn("surabaya");
  const clock = w.between(V.coral, V.night + 96);
  const wakes = inWake(plan, "coral");

  paper.sheet("coral", section.ground.color, 10, `<div class="road"></div>`);
  const letters = paper.letters(
    () => words.gaspol,
    COLOR[section.wordColor],
    [clock, orb],
    (l, i, _n, p, o) => {
      const v = p.v!,
        up = wake(wakes(v, l.x, l.y, i, 15));
      const g = dodge(plan.H, l, o, plan.gaspol, seg(v, V.coralIn - 26, V.coralIn - 14));
      return {
        z: v >= V.night ? 24 : 12,
        perspective: plan.H * 1.4,
        ...plus(g, thrown(plan, "night", l.x, l.y, v, i)),
        rotateX: up.rotateX!,
        opacity: up.opacity!,
      };
    },
  );
  w.when(V.coralIn, () => letters.jolt(plan.gaspol, 1.15));
  paper.props(
    () => street(plan),
    clock,
    (v, q) => wakes(v, q.x, q.foot, q.late ?? 0, 18),
    (v, q, i) => swept(plan, "night", 23, v, q.x, plan.H * 0.7, i),
  );

  // Chahya, cut out of the photo by an outline. The photo itself comes from its host like every other.
  const rider = story.photo(RIDER.photo),
    doll = act.make("doll", rider ? `<i class="edge"></i><i class="me"></i>` : "");
  if (rider)
    act.onWarm(() => {
      doll.querySelector<HTMLElement>(".me")!.style.backgroundImage =
        `url(${JSON.stringify(riderIn(rider.url) ?? rider.url)})`;
    });
  const dollX = () => plan.W * (plan.phone ? 0.37 : 0.455);
  w.fit(() => {
    const h = plan.H * (plan.phone ? 0.37 : 0.56),
      wide = h * RIDER.shape;
    put(doll, { left: dollX() - wide / 2, top: plan.ground + plan.H * 0.03 - h, width: wide, height: h });
  });
  engine.derive(doll, [clock, gaze, ...hold.presses], (p, g, ...presses) => {
    const up = wake(seg(p.v!, V.coralIn + 6, V.coralIn + 26)),
      bye = swept(plan, "night", 25, p.v!, dollX(), plan.H * 0.7, 2),
      lean = brushed(presses, dollX(), plan.ground - plan.H * 0.2, plan.H * 0.26, 0.5).rotate;
    return {
      z: bye.z ?? 15,
      perspective: plan.H * 1.6,
      x: (bye.x ?? 0) + g.x! * 18,
      y: bye.y ?? 0,
      rotate: (bye.rotate ?? 0) + lean,
      rotateX: up.rotateX!,
      rotateY: g.x! * 9,
      opacity: up.opacity!,
    };
  });

  // The photo that Chahya stands up out of tells the story here. Without it the first one does.
  const told = rider?.id ?? ids[0] ?? 0;
  say(
    w,
    "say-gas",
    {
      title: section.place,
      text: story.caption(told),
      hint: `${w.touch ? "Ketuk" : "Klik"} foto: zoom. Geser: iseng.`,
    },
    V.coralIn + 30,
    V.coralEnd - 6,
    COLOR[section.textColor],
  );

  const width = () => (plan.phone ? plan.W * 0.33 : plan.H * 0.27);
  return {
    ids,
    from: V.coralIn,
    to: V.night + 96,
    ground: section.ground,
    print: { kind: "paper", act, width },
    grip: { kind: "pull", over: 19 },
    /** Flung off the tyre, along the way it turns. */
    at(k, { v }) {
      const { W, H, phone, gaspol: s } = plan,
        u = seg(v, V.coralIn + 16 + k * 12, V.coralIn + 52 + k * 12),
        e = out(u);
      if (u <= 0) return hidden;
      const [toX, toY] = (
        phone
          ? [
              [0.79, 0.525],
              [0.77, 0.755],
            ]
          : [
              [0.735, 0.665],
              [0.885, 0.625],
            ]
      )[k] as [number, number];
      const x = mix(s.x, W * toX, e) + Math.sin(Math.PI * e) * W * (k ? 0.08 : -0.16),
        y = mix(s.y, H * toY, e) - Math.sin(Math.PI * e) * H * 0.26;
      const bye = swept(plan, "night", 26, v, W * toX, H * 0.7, k + 3);
      return pose(x + (bye.x ?? 0), y + (bye.y ?? 0), width() * mix(0.25, 1, e), {
        z: bye.z ?? (u < 0.45 ? 11 : 16),
        rotate: (1 - e) * -420 + (k ? 6 : -5) + (bye.rotate ?? 0),
        rotateY: (1 - e) * 120,
      });
    },
  };
}
