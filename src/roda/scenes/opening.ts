/** RODA: the opening title. The wheel rolls in and sits in the O while the letters wake. */
import { clamp, mix } from "gerak/moves";
import { eyeDistance, giveWay, out, seg, wake } from "../curves";
import { Ghost, type Mover } from "../movers";
import { createPaper, put, say } from "../paper";
import { TITLE } from "../sections";
import { COLOR } from "../theme";
import { V } from "../timeline";
import { WHEEL_LEVEL, type World } from "../world";

/** How far the 3D wheel's tread stands in front of the page, in radii. */
const NEARER = 0.2;

export interface Opening {
  wake(): void;
  waitForArrival(): Promise<void>;
  retire(): void;
}

/** Returns controls for the opening title and optional pure-DOM stand-in wheel used in Stage 1. */
export function title(w: World, standin = false): Opening {
  const { engine, plan, words, orb } = w,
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

  let retired = false;
  let arrived = false;
  let onArrive: (() => void) | undefined;
  let wheelEl: HTMLElement | undefined;
  let wheelMoved: Mover | undefined;
  let imgMoved: Mover | undefined;

  if (standin) {
    wheelEl = act.make(
      "roda-standin",
      '<i class="roda-shadow"></i><img src="/roda/roda.webp" width="560" height="560" alt="" decoding="async" fetchpriority="high">',
    );
    const shadowEl = wheelEl.querySelector<HTMLElement>(".roda-shadow")!;
    const imgEl = wheelEl.querySelector<HTMLImageElement>("img")!;
    w.fit(() => {
      const r = plan.roda.r;
      put(wheelEl!, { left: -r, top: -r, width: r * 2, height: r * 2 });
    });
    wheelMoved = engine.derive(wheelEl, [orb], (o) => {
      // The 3D wheel stands a little nearer to the eye than the page, so the picture grows from the middle by as much.
      const eye = eyeDistance(plan.H),
        near = eye / (eye - o.r! * NEARER);
      return {
        x: plan.W / 2 + (o.x! - plan.W / 2) * near,
        y: plan.H / 2 + (o.y! - plan.H / 2) * near,
        scale: (o.r! / plan.roda.r) * near,
        z: WHEEL_LEVEL,
        opacity: retired ? 0 : o.o!,
      };
    });
    // In DOM +rotate is clockwise, matching Three.js -o.roll!.
    imgMoved = engine.derive(imgEl, [orb], (o) => ({ rotate: o.roll! }));
    engine.derive(shadowEl, [orb], (o) => {
      const l = o.lift!;
      const s = 1.17 + l * 0.2;
      return {
        x: plan.roda.r * (0.05 + l * 0.2),
        y: plan.roda.r * (0.1 + l * 0.5),
        scale: s,
        opacity: retired ? 0 : mix(0.42, 0.18, clamp(l, 0, 1)),
      };
    });
  }

  return {
    wake() {
      wakes.run((t) => (t > 1500 ? null : { u: t / 1300 }), {}, { at: engine.time().current + 20 });
      setTimeout(() => !w.off.aborted && !engine.motionReduced() && letters.jolt(plan.roda, 0.8), 1080);
      if (!standin || !wheelMoved || !imgMoved) return;
      if (engine.motionReduced()) {
        arrived = true;
        onArrive?.();
        return;
      }
      const rolls = (t: number) => clamp((t - 220) / 900, 0, 1);
      wheelMoved.lane("arrive", { mode: "add" });
      imgMoved.lane("arrive", { mode: "add" });
      wheelMoved.run(
        (t) => {
          const u = rolls(t);
          if (u >= 1) {
            arrived = true;
            onArrive?.();
            return null;
          }
          // DOM +y points down, so bouncing upward is negative.
          return {
            x: -(plan.roda.x + plan.roda.r * 2) * (1 - out(u)),
            y: -Math.abs(Math.cos(u * Math.PI * 2.5)) * plan.H * 0.16 * (1 - u),
          };
        },
        {},
        { lane: "arrive" },
      );
      imgMoved.run(
        (t) => {
          const u = rolls(t);
          return u >= 1 ? null : { rotate: -500 * (1 - out(u)) };
        },
        {},
        { lane: "arrive" },
      );
    },
    waitForArrival() {
      if (!standin || arrived || w.now() > 0 || engine.motionReduced()) return Promise.resolve();
      return new Promise<void>((resolve) => {
        let done = false;
        let stopWatch = () => {};
        const finish = () => {
          if (done) return;
          done = true;
          onArrive = undefined;
          stopWatch();
          clearTimeout(timer);
          w.off.removeEventListener("abort", finish);
          resolve();
        };
        onArrive = finish;
        stopWatch = engine.watch(w.smooth, (n) => {
          if (n * V.end > 0) finish();
        });
        w.off.addEventListener("abort", finish, { once: true });
        // Safety cap so Stage 2 handoff can never stall if the clock is paused.
        const timer = window.setTimeout(finish, 1300);
      });
    },
    retire() {
      retired = true;
      if (wheelEl) wheelEl.hidden = true;
    },
  };
}
