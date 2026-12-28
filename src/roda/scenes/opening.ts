/** RODA: the opening title. The wheel rolls in and sits in the O while the letters wake. */
import { giveWay, seg, wake } from "../curves";
import { Ghost } from "../movers";
import { createPaper, say } from "../paper";
import type { Round } from "../round";
import { TITLE } from "../sections";
import { COLOR } from "../theme";
import { V } from "../timeline";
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
