/** The end of the ride: arrived, what it added up to, and where to go from here. */
import { splitText } from "gerak/dom";
import { lerp, smooth } from "../curves";
import type { Pilot } from "../pilot";
import type { World } from "../world";
import { h, put } from "./html";

export function createEnd(world: World, ui: HTMLElement, pilot: Pilot): void {
  const { stage, score, stops, route } = world;
  const { engine, ride } = stage;
  const end = score.parts.at(-1)!;
  const count = stops.reduce((n, s) => n + s.shots.length, 0);
  const title = h("h2", "end-title", {}, "Sampai.");
  const sum = h("p", "end-sum", {}, `${route.km > 1 ? `±${Math.round(route.km)} km, ` : ""}${stops.length} perhentian, ${count} foto. Terima kasih sudah ikut membonceng.`);
  const again = h("button", "end-again", { type: "button" }, "Ulangi dari awal");
  again.addEventListener("click", () => pilot.to(0));
  const link = (text: string, href: string) => h("a", "", { href, target: "_blank", rel: "noopener" }, text);
  const made = h("p", "end-made", {}, "Gerak oleh ", link("gerak", "https://github.com/chahyasantoso/gerak"), ". Tekstur aspal dan rumput dari ", link("Poly Haven", "https://polyhaven.com"), " (CC0), garis pantai dari ", link("Natural Earth", "https://www.naturalearthdata.com"), ". Jalur dan bentuk gunung adalah perkiraan.");
  const box = h("section", "end", { "aria-label": "Akhir perjalanan" }, title, sum, again, made);
  put(ui, box);
  const a = end.from + 1.15;
  splitText(title).forEach((letter, i) => {
    const el = engine.element(letter, { y: 0, opacity: 0, w: 50 });
    el.run((t) => ({ y: 130 * (1 - smooth(a + i * 0.04, a + 0.5 + i * 0.04, t)), opacity: smooth(a + i * 0.04, a + 0.2 + i * 0.04, t), w: lerp(50, 132, smooth(a + i * 0.04, a + 0.8 + i * 0.04, t)) }), {}, { time: ride });
  });
  [sum, again, made].forEach((node, i) => {
    const el = engine.element(node, { y: 0, opacity: 0 });
    const from = a + 0.45 + i * 0.12;
    el.run((t) => ({ y: 26 * (1 - smooth(from, from + 0.35, t)), opacity: smooth(from, from + 0.35, t) }), {}, { time: ride });
  });
  engine.watch(ride, (t) => (box.hidden = t < a - 0.1));
}
