/** Everything written on the stage: the opening line, labels on the parts, distances, names of places, captions. */
import { splitText } from "gerak/dom";
import { stagger } from "gerak/moves";
import { clamp01, hold, lerp, smooth } from "../curves";
import type { Island } from "../scenes/island";
import { LABELS, type Road } from "../scenes/road";
import type { RidePart } from "../score";
import type { Mover } from "../stage";
import { rich } from "../text";
import type { World } from "../world";
import { h, svg, put } from "./html";

/** Width of a name in px, set in the display face at 100 px and its widest here. */
function measure(name: string): number {
  const c = document.createElement("canvas").getContext("2d")!;
  c.font = "900 100px 'Anybody Variable'";
  c.fontStretch = "expanded";
  return c.measureText(name).width;
}

export function createWords(world: World, layer: HTMLElement, road: Road, island: Island): void {
  const { stage, score, stops, route } = world;
  const { engine, ride, size } = stage;
  const count = stops.reduce((n, s) => n + s.shots.length, 0);
  const total = Math.round(route.km);
  const [hero, parts] = [score.parts[0]!, score.parts[1]!];

  /** Shows a node only while the ride is between `a` and `b`, so that hidden ones cost nothing. */
  const during = (node: HTMLElement | SVGElement, a: number, b: number) => engine.watch(ride, (t) => (node.style.display = t > a && t < b ? "" : "none"));

  // The stage's own size, for poses worked out from others.
  const box: Mover = engine.element(layer, { width: 1, height: 1 });
  const width = engine.value(1);
  const height = engine.value(1);
  box.run((n) => ({ width: n }), {}, { time: width });
  box.run((n) => ({ height: n }), {}, { time: height });
  stage.onResize(() => (width.set(size.width), height.set(size.height)));

  // ── Opening ──
  const first = stops[0]?.name ?? "";
  const last = stops.at(-1)?.name ?? "";
  const lead = h("p", "lead", {}, first === last ? "Naik Vario." : `Dari ${first} ke ${last}, naik Vario.`);
  const sum = h("p", "lead-sum", {}, `Menuju Dicoding Developer Conference. ${stops.length} perhentian, ${count} foto${total ? `, ±${total} km` : ""}.`);
  const go = h("p", "go", {}, "Gulir untuk berangkat");
  const opening = h("div", "opening", {}, lead, sum);
  put(layer, opening, go);
  const spoken = lead.textContent!.split(" ").map((w) => h("span", "word", {}, w));
  lead.replaceChildren(...spoken.flatMap((w) => [w, " "]));
  spoken.forEach((w, i, all) => {
    const el = engine.element(w, { y: 0, opacity: 1 });
    if (!stage.calm) el.run((ms) => ({ y: 46 * (1 - smooth(0, 1, (ms - 900 - stagger(i, all.length, { each: 70 })) / 700)), opacity: smooth(0, 1, (ms - 900 - i * 70) / 500) }), {}, { lane: "entry" });
    el.run((t) => ({ y: -90 * smooth(0.25 + i * 0.02, 0.95, t), opacity: 1 - smooth(0.3 + i * 0.02, 0.8, t) }), {}, { time: ride });
  });
  for (const [node, from] of [[sum, 0.2], [go, 0.06]] as const) {
    const el = engine.element(node, { opacity: 1, y: 0 });
    el.run((t) => ({ opacity: 1 - smooth(from, from + 0.45, t), y: -30 * smooth(from, from + 0.6, t) }), {}, { time: ride });
  }
  during(opening, -1, hero.to);
  during(go, -1, hero.to);

  // ── The bike apart ──
  const title = h("p", "apart");
  put(title, h("span", "apart-big", {}, "Satu motor."), h("span", "apart-big", {}, "Semua bawaan."));
  put(layer, title);
  [...title.children].forEach((line, i) => {
    const el = engine.element(line as HTMLElement, { x: 0, opacity: 0, w: 60 });
    const a = parts.from + 0.5 + i * 0.16;
    const b = parts.to - 0.75 + i * 0.08;
    // The letters widen as the parts spread, and close with them.
    el.run((t) => ({ x: lerp(-60, 0, smooth(a, a + 0.6, t)) - 80 * smooth(b, b + 0.5, t), opacity: hold(a, a + 0.4, b, b + 0.4, t), w: 60 + 78 * hold(a, a + 1.0, b - 0.2, b + 0.4, t) }), {}, { time: ride });
  });
  during(title, parts.from, parts.to + 0.3);

  LABELS.forEach(({ part, text, from: [dx, dy], phone }, i) => {
    const mover = road.parts.get(part);
    if (!mover || (!size.wide && !phone)) return;
    // On a phone held sideways there is little height to spread the labels over.
    const near = size.height < 520 ? 0.5 : 1;
    const [x, y] = size.wide ? [dx * near, dy * near] : phone!;
    const side = x < 0 ? "left" : "right";
    const words = h("span", `tag-text ${side}`, {}, text);
    const line = svg("svg", { class: "tag-line", width: 1, height: 1 }, svg("line", { x1: 0, y1: 0, x2: x, y2: y }), svg("circle", { r: 3.5 }));
    const tag = h("div", "tag", {}, words);
    tag.insertBefore(line, tag.firstChild);
    words.style.transform = `translate(${x}px, ${y}px) translate(${x < 0 ? "-100%" : "0"}, -50%)`;
    put(layer, tag);
    // Each label is worked out from three poses of the same tick: the part, the camera and the stage.
    const el = engine.derive(tag, [mover, road.lens, box], (p, c, s) => road.spot(part, p, c, s));
    const a = parts.from + 1.25 + i * 0.06;
    const b = parts.to - 1.3;
    el.lane("show", { mode: "add" });
    el.run((t) => ({ opacity: hold(a, a + 0.22, b, b + 0.2, t), draw: smooth(a, a + 0.3, t) }), {}, { lane: "show", time: ride });
    during(tag, parts.from + 1, parts.to);
  });

  // ── On the way ──
  const gauge = h("div", "gauge");
  const digits = h("span", "gauge-km", {}, "0");
  const bound = h("span", "gauge-to", {}, "");
  put(gauge, h("span", "gauge-num", {}, digits, h("small", "", {}, "km")), bound);
  put(layer, gauge);
  const rides = score.parts.filter((p): p is RidePart => p.kind === "ride");
  const gaugeEl = engine.element(gauge, { opacity: 0, x: 0 });
  gaugeEl.run(
    (t) => {
      let show = 0;
      for (const p of rides) show = Math.max(show, hold(p.from + 0.12, p.from + 0.4, p.arrive - 0.2, p.arrive, t));
      return { opacity: show, x: -40 * (1 - show) };
    },
    {},
    { time: ride },
  );
  engine.watch(ride, (t) => {
    const p = rides.find((r) => t >= r.from && t <= r.to);
    gauge.style.display = p ? "" : "none";
    if (!p) return;
    digits.textContent = String(Math.round(island.kmAt(t)));
    const { name } = stops[p.stop]!;
    const to = `${stops[p.stop - 1]!.name === name ? "Masih di" : "Menuju"} ${name}`;
    if (bound.textContent !== to) bound.textContent = to;
  });

  for (const p of rides) {
    const stop = stops[p.stop]!;
    const name = h("p", "place", {}, stop.name);
    const under = h("p", "place-note", {}, stop.note);
    const wrap = h("div", "arrival", {}, name, under);
    put(layer, wrap);
    // Every name is as wide as the screen allows, whatever its length.
    const long = measure(stop.name);
    stage.onResize(() => (name.style.fontSize = `${Math.min(((size.width * 0.9) / long) * 100, size.height * 0.34).toFixed(1)}px`));
    const a = p.arrive - 0.3;
    const b = p.to - 0.3;
    splitText(name).forEach((letter, i, all) => {
      const el = engine.element(letter, { y: 0, opacity: 0, w: 50 });
      const late = stagger(i, all.length, { each: 0.2 / all.length });
      el.run(
        (t) => {
          const come = smooth(a + late, a + late + 0.42, t);
          const off = smooth(b + late * 0.6, b + late * 0.6 + 0.4, t);
          return { y: lerp(110, 0, come) - off * 120, opacity: Math.min(1, come * 2.5) * (1 - off), w: lerp(50, 118, smooth(a + late, a + late + 0.62, t)) - 60 * off };
        },
        {},
        { time: ride },
      );
    });
    const el = engine.element(under, { opacity: 0, y: 0 });
    el.run((t) => ({ opacity: hold(a + 0.4, a + 0.6, b, b + 0.2, t), y: 20 * (1 - smooth(a + 0.4, a + 0.65, t)) }), {}, { time: ride });
    during(wrap, a - 0.05, p.to + 0.45);
  }

  // Summits near the road, by name and height.
  island.summits.forEach((summit, i) => {
    const tag = h("div", "summit", {}, h("b", "", {}, summit.name), h("span", "", {}, `${summit.metres.toLocaleString("id-ID")} m`));
    put(layer, tag);
    const el = engine.derive(tag, [island.lens, box], (c, s) => island.summit(i, c, s));
    el.lane("show", { mode: "add" });
    el.run(
      (t) => {
        let show = 0;
        for (const p of rides) show = Math.max(show, hold(p.from + 0.2, p.from + 0.5, p.arrive - 0.5, p.arrive - 0.2, t));
        return { opacity: show };
      },
      {},
      { lane: "show", time: ride },
    );
    engine.watch(ride, (t) => (tag.style.display = rides.some((p) => t > p.from + 0.2 && t < p.arrive) ? "" : "none"));
  });

  // ── What is said about a photo ──
  for (const run of score.parts) {
    if (run.kind !== "run") continue;
    run.beats.forEach((beat, i) => {
      if (!beat.shot.caption) return;
      const text = h("p", "", {});
      text.innerHTML = rich(beat.shot.caption);
      const long = beat.shot.caption.length;
      // On the road the words stand where the photo does not.
      const right = run.mode === "road" && i % 2 === 1;
      const say = h("div", `say say-${run.mode}${long > 190 ? " long" : long < 60 ? " short" : ""}${right ? " right" : ""}`, {}, text);
      put(layer, say);
      const el = engine.element(say, { opacity: 0, y: 0, show: 0 });
      const a = beat.at - 0.14;
      const b = beat.until - 0.02;
      el.run((t) => ({ opacity: Math.min(1, smooth(a, a + 0.08, t)) * (1 - smooth(b, b + 0.16, t)), y: -34 * smooth(b, b + 0.2, t), show: clamp01((t - a) / 0.34) }), {}, { time: ride });
      during(say, a - 0.02, b + 0.22);
    });
  }
}
