/** Sliders for how the scroll feels under a finger. They show only with `?atur` in the address, and only change the page that is open.
 *  The address keeps the numbers, so a reload or a copied link has them too. What feels right goes into `FEEL` in `pace.ts`. */
import "../styles/roda-tuning.css";
import { clamp } from "gerak/moves";
import { FEEL, type Feel } from "./pace";

const NAME = "atur";
const STEP = 0.1;
/** In the order that the address has them. */
const SLIDERS: readonly { key: keyof Feel; label: string; unit: string; min: number; max: number }[] = [
  { key: "finger", label: "Kecepatan saat jari geser", unit: "layar/detik", min: 0.5, max: 6 },
  { key: "flick", label: "Kecepatan setelah dilepas", unit: "layar/detik", min: 0.3, max: 6 },
  { key: "reach", label: "Jauh satu flick", unit: "layar", min: 0.2, max: 6 },
];

/** The numbers in the address, such as `?atur=2.2_1.5_1`. What is missing or no number stays as it is. */
function readAddress(feel: Feel) {
  const given = new URLSearchParams(location.search).get(NAME)?.split("_") ?? [];
  SLIDERS.forEach(({ key, min, max }, i) => {
    const n = parseFloat(given[i] ?? "");
    if (Number.isFinite(n)) feel[key] = clamp(n, min, max);
  });
}

function writeAddress(feel: Feel) {
  const url = new URL(location.href);
  url.searchParams.set(NAME, SLIDERS.map(({ key }) => feel[key]).join("_"));
  history.replaceState(history.state, "", url);
}

export function showTuning(feel: Feel) {
  readAddress(feel);
  const panel = document.createElement("details"),
    title = document.createElement("summary"),
    reset = document.createElement("button");
  panel.className = "tuning";
  panel.open = true;
  title.textContent = "Atur scroll";
  reset.type = "button";
  reset.textContent = "Kembali ke awal";

  const rows = SLIDERS.map(({ key, label, unit, min, max }) => {
    const row = document.createElement("label"),
      name = document.createElement("span"),
      shown = document.createElement("output"),
      slider = Object.assign(document.createElement("input"), { type: "range", min, max, step: STEP });
    name.textContent = label;
    const show = () => {
      slider.value = String(feel[key]);
      shown.textContent = `${feel[key].toLocaleString("id")} ${unit}`;
    };
    slider.addEventListener("input", () => {
      feel[key] = slider.valueAsNumber;
      show();
    });
    slider.addEventListener("change", () => writeAddress(feel));
    [name, shown, slider].forEach((node) => row.appendChild(node));
    return { row, show };
  });
  const showAll = () => rows.forEach(({ show }) => show());
  reset.addEventListener("click", () => {
    Object.assign(feel, FEEL);
    showAll();
    writeAddress(feel);
  });

  showAll();
  [title, ...rows.map(({ row }) => row), reset].forEach((node) => panel.appendChild(node));
  document.body.appendChild(panel);
}
