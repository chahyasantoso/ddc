/** RODA, and the list of stops. The wheel drops through the column of Os and leaves in each what that stop will put there. */
import { clamp } from "gerak/moves";
import { Group } from "three";
import { giveWay, out, type Pose, seg, spring, wake } from "../curves";
import { thrown } from "../grounds";
import { createPaper, put, say } from "../paper";
import type { Round } from "../round";
import { STOPS, TITLE, wordOf } from "../sections";
import { COLOR } from "../theme";
import { V } from "../timeline";
import { Ghost } from "../movers";
import type { World } from "../world";

/** Returns what the title does when the page opens. */
export function title(w: World, { orb }: Round) {
  const { engine, plan, words } = w,
    act = w.act(-1, V.gone + 60);
  const wakes = engine.element(new Ghost("title"), { u: 0 });
  const letters = createPaper(w, act).letters(
    () => words.roda,
    COLOR[TITLE.wordColor],
    [w.between(0, V.gone + 40), orb, wakes],
    (l, i, _n, p, o, s) => {
      const v = p.v!;
      const g = giveWay(
        l.x,
        l.y - l.h / 2,
        o.x!,
        o.y!,
        o.r!,
        plan.H * 0.22,
        seg(v, V.hop - 4, V.hop + 10) * (1 - seg(v, V.gone - 8, V.gone)),
      );
      const fell = seg(v, V.hop + 16 + i * 5, V.hop + 34 + i * 5),
        up = wake(seg(s.u!, i * 0.14, 0.62 + i * 0.14));
      // The letters buzz while the wheel spins up beside them.
      const buzz = seg(v, V.rev + 10, V.hop) * (1 - seg(v, V.hop, V.hop + 8));
      return {
        z: 2,
        perspective: plan.H * 1.4,
        x: g.x + Math.sin(v * 3.1 + i * 2) * 3 * buzz,
        y: g.y,
        rotate: g.rotate + Math.sin(v * 2.3 + i) * 1.2 * buzz,
        rotateX: up.rotateX! - 92 * fell * fell,
        opacity: up.opacity! * (fell >= 1 ? 0 : 1),
      };
    },
  );
  say(
    w,
    "say-open",
    {
      text: `Cerita naik Vario dari Surabaya ke Bandung. ${w.story.photos.length} foto, satu roda.`,
      hint: "Gulir, nanti rodanya jalan.",
    },
    -1,
    V.rev + 20,
    COLOR[TITLE.textColor],
  );
  return () => {
    wakes.run((t) => (t > 1500 ? null : { u: t / 1300 }), {}, { at: engine.time().current + 120 });
    setTimeout(() => !engine.motionReduced() && letters.jolt(plan.roda, 0.8), 1180);
  };
}

const rowTime = (r: number) => V.drop + r * V.row;

export function list(w: World, { orb, copy }: Round) {
  const { engine, plan, words, gaze, three } = w,
    act = w.act(V.list - 8, V.coral + 84),
    paper = createPaper(w, act);
  const clock = w.between(V.list - 4, V.coral + 80);
  STOPS.forEach((stop, r) => {
    const word = () => words.list[r]!;
    const letters = paper.letters(word, COLOR[TITLE.wordColor], [clock, orb], (l, i, _n, p, o) => {
      const v = p.v!,
        c = plan.column[r]!,
        side = Math.sign(l.x - c.x);
      const up = wake(seg(v, V.list + r * 5 + i * 1.6, V.list + r * 5 + i * 1.6 + 16));
      // The wheel squeezes through the row.
      const near = clamp(1 - Math.abs(l.y - l.h / 2 - o.y!) / (l.h * 1.1), 0, 1) * (v < V.listEnd ? 1 : 0);
      const nudge = near * near * clamp(1 - Math.abs(l.x - c.x) / (plan.W * 0.3), 0, 1);
      const hit = thrown(plan, "coral", l.x, l.y, v, i + r * 3);
      return {
        z: v >= V.coral ? 14 : 2,
        perspective: 900,
        x: hit.x! + side * nudge * l.h * 0.36,
        y: hit.y!,
        rotate: hit.rotate! + side * nudge * 9,
        rotateX: up.rotateX!,
        opacity: up.opacity!,
      };
    });
    w.when(rowTime(r) + 2, () => letters.jolt(plan.column[r]!, 0.34));

    const place = act.make("place", stop.place);
    engine.derive(place, [clock], (p) => {
      const u = seg(p.v!, rowTime(r) - 4, rowTime(r) + 10) * (1 - seg(p.v!, V.coral, V.coral + 10));
      return { z: 3, opacity: u, x: -14 * (1 - out(u)) };
    });
    w.fit(() => {
      const first = word().letters[0]!;
      put(place, {
        right: plan.W - (first.x - first.w / 2) + 18,
        top: first.y - first.h / 2 - 11,
        display: plan.phone ? "none" : "block",
      });
    });

    // What stays in each O once the wheel has been through it.
    const own = wordOf(stop).slice(0, stop.column).split("O").length - 1; // the O that the wheel falls through
    stop.rounds.forEach((name, k) => {
      const holder = new Group(),
        inner = copy(name);
      if (name === "soto" && k === 1) inner.rotation.z = 2.4; // the second bowl is not the same as the first
      holder.add(inner);
      three.scene.add(holder);
      const comes = rowTime(r) + 13 + Math.abs(k - own) * 4;
      const turns = (v: number) => {
        switch (name) {
          case "tunggu":
            return Math.floor(v / 3) * 36; // in steps, like every spinner
          case "roda":
          case "ban":
            return v * 3;
          default:
            return 0;
        }
      };
      engine.derive(holder, [clock, gaze], (p, g): Pose => {
        const s = word().slots[k]!,
          v = p.v!,
          u = seg(v, comes, comes + 15),
          hit = thrown(plan, "coral", s.x, s.y, v, k + r * 5);
        return {
          x: s.x - plan.W / 2 + hit.x!,
          y: plan.H / 2 - s.y - hit.y!,
          scale: s.r * Math.max(0.0001, spring(u, 1.4)),
          rotate: -hit.rotate! - turns(v),
          rotateX: g.y! * 30,
          rotateY: 200 * (1 - out(u)) + g.x! * 40,
          opacity: u > 0 && v < V.coral + 78 ? 1 : 0,
        };
      });
    });
  });
}
