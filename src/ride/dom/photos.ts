/** The photos that are page elements: the sharp print over the dots, and a pile of prints to leaf through and throw. */
import { seeded, springTo } from "gerak/moves";
import { frameOf } from "../canvas/dots";
import { hold, lerp, smooth } from "../curves";
import type { Beat, RunPart, Shot } from "../score";
import { sized } from "../text";
import type { World } from "../world";
import { h, put } from "./html";
import type { Box } from "./viewer";

export function createPrints(world: World, layer: HTMLElement, open: (shot: Shot, from: Box) => void): void {
  const { stage, score } = world;
  const { engine, ride, size } = stage;
  const wide = size.phone ? 1080 : 1100;

  /** An image that is fetched once the ride comes near it. */
  const image = (beat: Beat): HTMLImageElement => {
    const img = h("img", "", { alt: "", decoding: "async", draggable: "false" });
    // The tiny copy stands in until the sharp one is there.
    img.style.background = `url(${beat.shot.tiny.toDataURL()}) center / cover`;
    let asked = false;
    engine.watch(ride, (t) => {
      if (asked || Math.abs(t - beat.at) > 5) return;
      asked = true;
      const small = sized(beat.shot.url, wide);
      img.onerror = () => {
        if (img.src !== beat.shot.url && small !== beat.shot.url) img.src = beat.shot.url;
        else img.removeAttribute("src");
      };
      img.src = small;
    });
    return img;
  };

  const place = (node: HTMLElement) => {
    const f = frameOf(size.width, document.documentElement.clientHeight || size.height);
    Object.assign(node.style, { left: `${f.x - f.width / 2}px`, top: `${f.y - f.height / 2}px`, width: `${f.width}px`, height: `${f.height}px` });
  };

  for (const run of score.parts) {
    if (run.kind !== "run") continue;
    if (run.mode === "dots")
      for (const beat of run.beats) {
        const card = h("figure", "sharp", {}, image(beat));
        put(layer, card);
        stage.onResize(() => place(card));
        const el = engine.element(card, { opacity: 0, scale: 1 });
        el.run((t) => ({ opacity: hold(beat.at - 0.16, beat.at + 0.03, beat.until - 0.03, beat.until + 0.12, t), scale: lerp(1.0, 1.035, smooth(beat.at, beat.until, t)) }), {}, { time: ride });
      }
    if (run.mode === "prints") pile(run);
  }

  function pile(run: RunPart): void {
    const random = seeded(run.beats[0]!.shot.id);
    const stack = h("div", "pile");
    put(layer, stack);
    const all = run.beats;
    all.forEach((beat, i) => {
      const card = h("figure", "print", {}, image(beat));
      put(stack, card);
      stage.onResize(() => place(card));
      const tilt = (i % 2 ? 1 : -1) * (1.6 + random() * 4.2);
      const side = (random() - 0.5) * 0.12;
      const next = all[i + 1];
      const el = engine.element(card, { x: 0, y: 2000, rotate: 0, scale: 1, opacity: 1, z: i });
      el.run(
        (t) => {
          const high = size.height;
          const come = smooth(beat.at - 0.36, beat.at, t);
          // A print slides back a little for each one laid on top of it.
          const under = next ? smooth(next.at - 0.3, next.at + 0.1, t) : 0;
          const gone = smooth(run.to - 0.42 - i * 0.012, run.to + 0.2 - i * 0.012, t);
          return {
            x: lerp((i % 2 ? 1 : -1) * size.width * 0.2, side * size.width * 0.35, come) - under * size.width * 0.018 - gone * size.width * (0.7 + 0.12 * (i % 3)),
            y: lerp(high * 1.05, 0, come) - gone * high * (0.35 - 0.24 * (i % 4)),
            rotate: lerp(tilt * -4.5, tilt, come) - gone * 34,
            scale: lerp(1.12, 1, come) - under * 0.05,
            opacity: 1,
            z: i,
          };
        },
        {},
        { time: ride },
      );
      engine.watch(ride, (t) => {
        card.style.display = t > beat.at - 0.5 && t < run.to + 0.3 ? "" : "none";
        card.classList.toggle("live", t > beat.at - 0.2 && t < (next?.at ?? run.to));
      });

      // Drag: the print follows the pointer on lanes of its own and springs home with the speed it is let go at.
      el.lane("hand", { mode: "add" });
      const dx = engine.value(0);
      const dy = engine.value(0);
      let start: { x: number; y: number; id: number; far: number } | null = null;
      let touched = false;
      card.addEventListener("pointerdown", (e) => {
        touched = e.pointerType === "touch";
        if (touched || e.button !== 0) return;
        start = { x: e.clientX, y: e.clientY, id: e.pointerId, far: 0 };
        card.setPointerCapture(e.pointerId);
        card.classList.add("held");
        dx.set(0, { jump: true });
        dy.set(0, { jump: true });
        el.run((n) => ({ x: n, rotate: n * 0.02 }), {}, { lane: "hand", time: dx });
        el.run((n) => ({ y: n }), {}, { lane: "hand", time: dy });
      });
      card.addEventListener("pointermove", (e) => {
        if (!start || e.pointerId !== start.id) return;
        start.far = Math.max(start.far, Math.hypot(e.clientX - start.x, e.clientY - start.y));
        dx.set(e.clientX - start.x);
        dy.set(e.clientY - start.y);
      });
      const release = (e: PointerEvent) => {
        if (!start || e.pointerId !== start.id) return;
        const tapped = start.far < 6;
        start = null;
        card.classList.remove("held");
        el.run(springTo, { to: { x: 0, y: 0, rotate: 0 }, stiffness: 120, damping: 13 }, { lane: "hand" });
        if (tapped) open(beat.shot, card.getBoundingClientRect());
      };
      card.addEventListener("pointerup", release);
      card.addEventListener("pointercancel", release);
      // A finger scrolls the page, so it only taps. (Not every browser says on the click itself what made it.)
      card.addEventListener("click", () => touched && open(beat.shot, card.getBoundingClientRect()));
    });
  }
}
