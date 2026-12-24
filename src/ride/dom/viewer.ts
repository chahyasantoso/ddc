/** One photo, whole and still: opened from the stage, closed with Escape, leafed through with the arrows. */
import type { Pose, Start } from "gerak";
import { ease } from "gerak/moves";
import type { Shot } from "../score";
import { rich, sized } from "../text";
import type { World } from "../world";
import { h, put } from "./html";

/** A place on the screen, in CSS px. */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Viewer {
  /** Opens a photo, out of the place where it was picked up when that is known. */
  open(shot: Shot, from?: Box | null): void;
}

type From = { x: number; y: number; scale: number };
/** From where the photo was picked up to its place, whatever it was doing before. */
const settle = (t: number, _: Start, { from, ms }: { from: From; ms: number }): Pose | null => {
  if (t > ms) return null;
  const u = 1 - ease.expoOut(t / ms);
  return { x: from.x * u, y: from.y * u, scale: 1 + (from.scale - 1) * u };
};

export function createViewer(world: World): Viewer {
  const { stage, stops } = world;
  const all = stops.flatMap((s) => s.shots.map((shot) => ({ shot, stop: s })));
  const image = h("img", "viewer-photo", { alt: "", draggable: "false" });
  const words = h("p", "viewer-words", { id: "viewer-words" });
  const where = h("p", "viewer-where");
  const full = h("a", "viewer-full", { target: "_blank", rel: "noopener" }, "Buka ukuran penuh");
  const shut = h("button", "viewer-shut", { type: "button", "aria-label": "Tutup foto" }, "Tutup");
  const back = h("button", "viewer-back", { type: "button", "aria-label": "Foto sebelumnya" }, "←");
  const next = h("button", "viewer-next", { type: "button", "aria-label": "Foto berikutnya" }, "→");
  const box = h("dialog", "viewer", { "aria-labelledby": "viewer-words" }, h("div", "viewer-hold", {}, image), h("div", "viewer-side", {}, where, words, full, h("div", "viewer-turn", {}, back, next)), shut);
  put(document.body, box);
  const el = stage.engine.element(image, { x: 0, y: 0, scale: 1 });
  let at = 0;

  const show = (i: number, r?: Box | null, turn = 0) => {
    at = (i + all.length) % all.length;
    const { shot, stop } = all[at]!;
    image.src = sized(shot.url, 1600);
    image.onerror = () => {
      if (image.src !== shot.url) image.src = shot.url;
    };
    image.style.aspectRatio = String(shot.aspect);
    words.innerHTML = rich(shot.caption) || `Foto di ${stop.name}`;
    where.textContent = `${stop.name}, foto ${stop.shots.indexOf(shot) + 1} dari ${stop.shots.length}`;
    full.href = shot.url;
    if (stage.calm) return;
    const to = image.getBoundingClientRect();
    const start: From = r && r.width > 0 && to.width > 0 ? { x: r.x + r.width / 2 - to.x - to.width / 2, y: r.y + r.height / 2 - to.y - to.height / 2, scale: r.height / to.height } : { x: turn * 90, y: turn ? 0 : 60, scale: 0.97 };
    el.run(settle, { from: start, ms: r ? 720 : 480 });
  };
  const close = () => box.close();
  shut.addEventListener("click", close);
  back.addEventListener("click", () => show(at - 1, null, -1));
  next.addEventListener("click", () => show(at + 1, null, 1));
  box.addEventListener("click", (e) => e.target === box && close());
  box.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") show(at + 1, null, 1);
    if (e.key === "ArrowLeft") show(at - 1, null, -1);
  });
  box.addEventListener("close", () => {
    if (!stage.calm) stage.ambient.resume();
    document.documentElement.classList.remove("viewing");
  });
  return {
    open(shot, from) {
      const i = all.findIndex((a) => a.shot.id === shot.id);
      if (i < 0) return;
      // Under the photo nothing needs to move.
      stage.ambient.pause();
      document.documentElement.classList.add("viewing");
      if (!box.open) box.showModal();
      show(i, from);
    },
  };
}
