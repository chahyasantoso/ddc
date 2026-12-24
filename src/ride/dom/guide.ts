/** The controls: the ride's profile along the bottom with its stops, and the buttons above it. */
import { lerp } from "../curves";
import { onRoute, plateAt } from "../geo";
import type { Relief } from "../load";
import type { Pilot } from "../pilot";
import type { Island } from "../scenes/island";
import type { World } from "../world";
import { h, svg, put } from "./html";
import type { Viewer } from "./viewer";

const HIGH = 46;

export function createGuide(world: World, ui: HTMLElement, pilot: Pilot, island: Island, relief: Relief, viewer: Viewer): void {
  const { stage, score, stops, route } = world;
  const { engine, ride } = stage;
  const share = (t: number) => t / score.length;

  // The ground's height along the scroll: it climbs while the bike rides and lies flat at the stops.
  const metres = (t: number) => {
    const p = onRoute(route, island.kmAt(t));
    return relief.metres(p.x, p.z);
  };
  const N = 480;
  const raw = Array.from({ length: N + 1 }, (_, i) => metres((i / N) * score.length));
  const top = Math.max(300, ...raw);
  const heights = raw.map((_, i) => (raw[Math.max(0, i - 1)]! + raw[i]! + raw[Math.min(N, i + 1)]!) / 3 / top);
  const lift = (u: number) => {
    const f = Math.min(N - 1e-6, Math.max(0, u * N));
    const i = Math.floor(f);
    return lerp(heights[i]!, heights[i + 1]!, f - i) * HIGH;
  };
  const line = heights.map((y, i) => `${i ? "L" : "M"}${((i / N) * 1000).toFixed(2)} ${(HIGH + 4 - y * HIGH).toFixed(2)}`).join("");
  const draw = (cls: string) =>
    svg("svg", { class: cls, viewBox: `0 0 1000 ${HIGH + 8}`, preserveAspectRatio: "none", "aria-hidden": "true" }, svg("path", { d: `${line}L1000 ${HIGH + 8}L0 ${HIGH + 8}Z`, class: "ridge" }), svg("path", { d: line, class: "trail", "vector-effect": "non-scaling-stroke" }));
  const done = h("div", "guide-done", {}, draw("profile"));
  const marker = h("div", "guide-bike", { "aria-hidden": "true" });
  put(
    marker,
    svg(
      "svg",
      { viewBox: "0 0 40 26", width: 40, height: 26 },
      svg("circle", { cx: 7.5, cy: 19.5, r: 5, class: "tyre" }),
      svg("circle", { cx: 32.5, cy: 19.5, r: 5, class: "tyre" }),
      svg("path", { d: "M3 13.5 5 9h13l2.2 6.2h4.6L28.6 4H26V1.6h5.4L33 5.5l1.6 7.8-3.2 1.2L28 21H12.5C12 16.500 9.500 14 3 13.500Z", class: "frame" }),
      svg("path", { d: "M4.500 9.200 6 6.500h11l1 2.700Z", class: "seat" }),
    ),
  );
  const list = h("ol", "guide-stops");
  const buttons = stops.map((stop, k) => {
    const b = h("button", "", { type: "button" }, h("span", "plate", {}, plateAt(stop)), h("span", "name", {}, stop.name));
    const at = score.stopAt[k]!;
    b.addEventListener("click", () => {
      history.replaceState(null, "", `#${stop.slug}`);
      pilot.stop(k);
    });
    const li = h("li", "", { style: `left:${(share(at) * 100).toFixed(2)}%` }, b);
    put(list, li);
    return b;
  });
  const nav = h("nav", "guide", { "aria-label": "Perhentian" }, h("div", "guide-base", { "aria-hidden": "true" }, draw("profile")), done, list, marker);
  put(ui, nav);
  nav.addEventListener("click", (e) => {
    if ((e.target as HTMLElement).closest("button")) return;
    const r = nav.getBoundingClientRect();
    pilot.to(((e.clientX - r.left) / r.width) * score.length);
  });

  // A stop too close to the next one shows its letters alone. The stop you are at always has its name, and covers who is under it.
  let here = -1;
  const need = (k: number) => 34 + stops[k]!.name.length * 9;
  const settle = () => {
    const at = stops.map((_, k) => share(score.stopAt[k]!) * nav.clientWidth);
    buttons.forEach((b, k) => {
      b.classList.toggle("tight", (at[k + 1] ?? nav.clientWidth + 30) - at[k]! < need(k));
      b.classList.toggle("under", here >= 0 && k > here && at[k]! - at[here]! < need(here));
      b.style.translate = "";
    });
    // The last name stays inside a narrow screen.
    const mine = buttons[here];
    if (!mine) return;
    const back = Math.min(0, nav.clientWidth - at[here]! - mine.offsetWidth);
    mine.style.translate = `${back}px 0`;
    if (back < 0) buttons.forEach((b, k) => k < here && at[k]! + 20 > at[here]! + back && b.classList.add("under"));
  };
  stage.onResize(settle);

  const past = engine.element(done, { done: 0 });
  past.run((t) => ({ done: share(t) }), {}, { time: ride });
  const wide = engine.value(nav.clientWidth);
  const box = engine.element(nav, { width: nav.clientWidth });
  box.run((n) => ({ width: n }), {}, { time: wide });
  stage.onResize(() => wide.set(nav.clientWidth));
  // The bike's place along the bar is worked out from how far it is and how wide the bar is.
  engine.derive(marker, [past, box], (p, b) => {
    const u = p["done"]!;
    const slope = (lift(Math.min(1, u + 0.006)) - lift(Math.max(0, u - 0.006))) / (0.012 * b["width"]!);
    // Kept whole at both ends of a narrow screen.
    const x = Math.min(b["width"]! - 8, Math.max(8, u * b["width"]!));
    return { x, y: -lift(u), rotate: (-Math.atan(slope) * 180) / Math.PI };
  });

  // Buttons.
  const mark = h("a", "home", { href: "#", "aria-label": "DDC, kembali ke awal" }, "DDC");
  mark.addEventListener("click", (e) => {
    e.preventDefault();
    history.replaceState(null, "", location.pathname + location.search);
    pilot.to(0);
  });
  const auto = h("button", "tool", { type: "button", title: "Jalan sendiri tanpa menggulir", "aria-pressed": "false", "data-auto": "" }, "Otomatis");
  auto.addEventListener("click", () => pilot.auto(auto.getAttribute("aria-pressed") !== "true"));
  pilot.onAuto((on) => {
    auto.setAttribute("aria-pressed", String(on));
    auto.textContent = on ? "Berhenti" : "Otomatis";
  });
  const look = h("button", "tool look", { type: "button" }, "Lihat foto");
  const seen = () => pilot.beats[pilot.current()]?.shot;
  look.addEventListener("click", () => {
    const shot = seen();
    if (shot) viewer.open(shot);
  });
  const motor = h("button", "tool", { type: "button", "aria-expanded": "false", "aria-controls": "mesin" }, "Mesin");
  put(ui, h("div", "top", {}, mark, h("div", "tools", {}, look, auto, motor)));

  let ahead: ReturnType<typeof seen>;
  let wait = 0;
  let where = -1;
  let photo = false;
  engine.watch(ride, (t) => {
    let k = 0;
    score.stopAt.forEach((at, i) => (t >= at - 0.05 ? (k = i) : 0));
    if (t < score.stopAt[0]! - 0.05) k = -1;
    if (k !== where) {
      buttons[where]?.removeAttribute("aria-current");
      buttons[k]?.setAttribute("aria-current", "location");
      where = here = k;
      settle();
    }
    const shot = seen();
    if (shot !== ahead) {
      ahead = shot;
      clearTimeout(wait);
      // Not for photos that only rush by.
      if (shot) wait = window.setTimeout(() => viewer.ready(shot), 150);
    }
    const now = shot !== undefined;
    if (now !== photo) look.classList.toggle("on", (photo = now));
    ui.classList.toggle("off", t < 0.25);
  });

  // The engine's own dials.
  const rows = [
    ["dom", "DOM", "teks, cetakan foto, panduan"],
    ["three", "Three.js", "motor, kamera, seluruh pulau"],
    ["canvas", "Canvas 2D", "hujan dan titik-titik foto"],
    ["frames", "Shader", "bingkai WebGL yang digambar"],
  ] as const;
  const dials = rows.map(([key, name, about]) => {
    const n = h("output", "", {}, "0");
    const bar = h("i", "");
    return { key, n, bar, row: h("li", "", {}, h("b", "", {}, name), n, h("span", "", {}, about), bar) };
  });
  const panel = h(
    "section",
    "motor",
    { id: "mesin", "aria-label": "Mesin", hidden: "" },
    h("p", "motor-title", {}, "Satu engine untuk semuanya"),
    h("p", "", {}, "Semua yang bergerak di sini dijalankan ", h("a", "", { href: "https://github.com/chahyasantoso/gerak", target: "_blank", rel: "noopener" }, "gerak"), ". Angka: tulisan per detik ke tiap keluaran."),
    h("ul", "", {}, ...dials.map((d) => d.row)),
  );
  put(ui, panel);
  let timer = 0;
  const show = (on: boolean) => {
    panel.hidden = !on;
    motor.setAttribute("aria-expanded", String(on));
    clearInterval(timer);
    if (!on) return;
    let was = { ...stage.tally };
    timer = window.setInterval(() => {
      const now = { ...stage.tally };
      for (const d of dials) {
        const rate = (now[d.key] - was[d.key]) * 2;
        d.n.textContent = rate.toLocaleString("id-ID");
        d.bar.style.setProperty("--n", Math.min(1, Math.log10(1 + rate) / 5).toFixed(3));
      }
      was = now;
    }, 500);
  };
  motor.addEventListener("click", () => show(panel.hidden));
  addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || panel.hidden || document.querySelector("dialog[open]")) return;
    if (panel.contains(document.activeElement)) motor.focus();
    show(false);
  });
}
