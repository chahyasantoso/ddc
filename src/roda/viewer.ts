/** A photo held up to be looked at: it flies out of its place in the scene, large and flat, and back again. */
import type { Element as Moved, Engine } from "gerak";
import { drag } from "gerak/dom";
import { clamp, createHand, easeTo, mix } from "gerak/moves";
import { EDGE } from "./cards";
import type { Pose } from "./score";

interface Options {
  engine: Engine<any>;
  parent: HTMLElement;
  photos: { url: string; caption: string; stop: string }[];
  /** Width over height of photo i. */
  shape: (i: number) => number;
  /** The address of photo i at a width. */
  url: (i: number, width: number) => string;
  /** Where photo i shows on the page now, or nothing if it does not. */
  from: (i: number) => Pose | undefined;
  /** Told which photo is up, so that its place can be left empty. -1 when none is. */
  lift: (i: number) => void;
}

export function createViewer({ engine, parent, photos, shape, url, from, lift }: Options) {
  const root = document.createElement("div");
  root.className = "viewer";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-label", "Foto");
  root.innerHTML = `<div class="dim"></div><div class="held"><img alt="" draggable="false"><img alt="" draggable="false" class="sharp"></div>
    <div class="note" aria-live="polite"><b></b><p></p></div>
    <button class="shut" aria-label="Tutup"></button><button class="prev" aria-label="Foto sebelumnya"></button><button class="next" aria-label="Foto berikutnya"></button>`;
  root.tabIndex = -1;
  root.hidden = true;
  parent.appendChild(root);
  const find = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const [dim, held, note] = [find(".dim"), find(".held"), find(".note")];
  const [soft, sharp] = held.querySelectorAll("img") as unknown as [HTMLImageElement, HTMLImageElement];

  const card: Moved<any> = engine.element(held, { x: 0, y: 0, scale: 1, rotate: 0, rotateX: 0, rotateY: 0, perspective: 1400 });
  const veil: Moved<any> = engine.element(dim, { opacity: 0 });
  const words: Moved<any> = engine.element(note, { opacity: 0, y: 16 });
  const hand = createHand(engine, card, { axis: "x" });

  let up = -1, wide = 1, at = { x: 0, y: 0 }, back: HTMLElement | null = null, stay = 0, turn = 0;
  const place = (i: number) => {
    const W = parent.clientWidth, H = document.querySelector("#probe")!.clientHeight, phone = W / H < 0.9, r = shape(i);
    const tall = 2 * EDGE + (1 - 2 * EDGE) / r; // a card's height for a width of 1
    const room = phone ? { w: W * 0.92, h: H * 0.57 } : { w: Math.min(W * 0.5, 980), h: H * 0.88 };
    wide = Math.min(room.w, room.h / tall);
    at = phone ? { x: W / 2, y: 74 + (H * 0.57) / 2 } : { x: W * 0.36, y: H / 2 };
    held.style.cssText += `;left:${at.x - wide / 2}px;top:${at.y - (wide * tall) / 2}px;width:${wide}px;height:${wide * tall}px;--edge:${wide * EDGE}px`;
    note.style.cssText += phone ? `;left:${W * 0.05}px;top:${at.y + (wide * tall) / 2 + 14}px;width:${W * 0.9}px` : `;left:${at.x + wide / 2 + W * 0.03}px;top:${H * 0.32}px;width:${Math.min(W * 0.3, W - at.x - wide / 2 - W * 0.09)}px`;
  };
  const fill = (i: number) => {
    const p = photos[i]!, mine = ++turn;
    soft.src = url(i, 480);
    soft.alt = p.caption;
    sharp.classList.remove("in");
    const big = new Image();
    big.src = url(i, Math.min(1600, Math.ceil(wide * Math.min(devicePixelRatio || 1, 2.5))));
    big.decode().then(() => { if (mine === turn) { sharp.src = big.src; sharp.classList.add("in"); } }, () => {});
    find("b").textContent = p.stop;
    find("p").textContent = p.caption;
  };
  /** The held card's pose when it lies exactly over its place in the scene. */
  const over = (i: number) => {
    const q = from(i);
    return q ? { x: q.x! - at.x, y: q.y! - at.y, scale: q.scale! / wide, rotate: q.rotate!, rotateX: clamp(q.rotateX!, -60, 60), rotateY: q.rotateY! } : { x: 0, y: parent.clientHeight, scale: 0.6, rotate: 12, rotateX: 0, rotateY: 0 };
  };
  const flat = { x: 0, y: 0, scale: 1, rotate: 0, rotateX: 0, rotateY: 0 };
  /** Lands in the hand from anywhere, a little past it first. */
  const land = (from: Record<string, number>) => card.run((t) => {
    if (t >= 900) return null;
    const s = t / 1000, left = Math.exp(-9 * s) * (Math.cos(9.5 * s) + 0.95 * Math.sin(9.5 * s));
    return Object.fromEntries(Object.entries(flat).map(([k, end]) => [k, end + (from[k]! - end) * left]));
  }, {});

  const open = (i: number) => {
    if (up >= 0) return;
    clearTimeout(stay);
    up = i;
    back = document.activeElement as HTMLElement | null;
    root.hidden = false;
    document.documentElement.classList.add("looking");
    place(i);
    fill(i);
    lift(i);
    card.release(hand.lane, { ms: 0 });
    land(over(i));
    veil.run(easeTo, { to: { opacity: 1 }, ms: 260 });
    words.run(easeTo, { to: { opacity: 1, y: 0 }, ms: 380 }, { at: engine.time().current + 180 });
    root.focus({ preventScroll: true });
  };
  const close = () => {
    if (up < 0) return;
    const i = up;
    up = -1;
    turn++;
    document.documentElement.classList.remove("looking");
    card.release(hand.lane, { ms: 160 });
    card.run(easeTo, { to: over(i), ms: 340 });
    veil.run(easeTo, { to: { opacity: 0 }, ms: 300 });
    words.run(easeTo, { to: { opacity: 0, y: 16 }, ms: 160 });
    stay = window.setTimeout(() => { lift(-1); root.hidden = true; }, engine.motionReduced() ? 0 : 345);
    back?.focus?.({ preventScroll: true });
  };
  /** The next photo comes in from the side that the last one left by. */
  const step = (way: number) => {
    if (up < 0) return;
    const i = (up + way + photos.length) % photos.length, W = parent.clientWidth, was = card.pose().x ?? 0;
    up = i;
    card.release(hand.lane, { ms: 0 });
    card.run((t) => (t >= 150 ? null : { x: mix(was, -way * W, (t / 150) ** 2), rotateY: way * 40 * (t / 150), rotate: -way * 5 * (t / 150) }), {});
    clearTimeout(stay);
    stay = window.setTimeout(() => {
      if (up !== i) return;
      place(i);
      fill(i);
      lift(i);
      land({ ...flat, x: way * W * 0.8, rotateY: -way * 46, rotate: way * 6 });
    }, engine.motionReduced() ? 0 : 155);
  };

  drag(held, {
    grab: () => hand.grab(),
    move: (dx: number) => hand.move(dx, 0),
    drop: () => {
      const far = card.pose().x ?? 0, speed = hand.speed?.x ?? 0;
      if (Math.abs(far + speed * 0.12) > parent.clientWidth * 0.2) { hand.drop(); step(far + speed * 0.12 < 0 ? 1 : -1); } else hand.drop();
    },
  } as never, { axis: "x" });
  find(".shut").addEventListener("click", close);
  find(".prev").addEventListener("click", () => step(-1));
  find(".next").addEventListener("click", () => step(1));
  dim.addEventListener("click", close);
  held.addEventListener("click", close);
  note.addEventListener("click", close);
  addEventListener("keydown", (e) => {
    if (up < 0) return;
    if (e.key === "Escape") close();
    else if (e.key === "ArrowRight" || e.key === "ArrowLeft") step(e.key === "ArrowRight" ? 1 : -1);
    else if (e.key === "Tab") {
      const all = [...root.querySelectorAll("button")], n = all.indexOf(document.activeElement as HTMLButtonElement);
      all[n < 0 ? 0 : (n + (e.shiftKey ? -1 : 1) + all.length) % all.length]!.focus();
      e.preventDefault();
    }
  });
  // Scrolling on is a way to close it, but a finger that only shakes is not.
  let mark = 0;
  addEventListener("scroll", () => { if (up >= 0 && Math.abs(scrollY - mark) > 60) close(); }, { passive: true });
  return {
    open(i: number) { mark = scrollY; open(i); },
    close,
    get up() { return up; },
    refit() { if (up >= 0) place(up); },
  };
}
