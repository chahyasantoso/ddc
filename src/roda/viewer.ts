/** A photo held up to be looked at: it flies out of its place in the scene, large and flat, and back again. */
import type { Element as Moved, Engine, Move } from "gerak";
import { drag } from "gerak/dom";
import { clamp, createHand, easeTo, mix } from "gerak/moves";
import { EDGE } from "./cards";
import { assertNever } from "./never";
import { copyFor, createAhead, drawGlimpse, type Glimpse } from "./pictures";
import type { Pose } from "./curves";

interface Options {
  engine: Engine<any>;
  parent: HTMLElement;
  photos: readonly { url: string; caption: string; stop: string }[];
  /** Width over height of photo i. */
  shape: (i: number) => number;
  /** What the page has of photo i already. It shows until the large picture is there. */
  glimpse: (i: number) => Glimpse;
  /** Where photo i shows on the page now, or nothing if it does not. */
  from: (i: number) => Pose | undefined;
  /** Told which photo is up, so that its place can be left empty. -1 when none is. */
  lift: (i: number) => void;
}

/** The photo that is up, and the ones that next and previous go through. */
interface Shown {
  readonly photo: number;
  readonly row: readonly number[];
}
type State =
  | { readonly kind: "away" }
  | ({ readonly kind: "held" } & Shown)
  /** The last photo leaves by the side. `photo` comes in when the timer ends. */
  | ({ readonly kind: "passing"; readonly timer: number } & Shown)
  /** On its way back to its place in the scene. */
  | { readonly kind: "returning"; readonly timer: number };

const FLAT = { x: 0, y: 0, scale: 1, rotate: 0, rotateX: 0, rotateY: 0 };
const LEAVES = 150;
/** Out by the side it was pushed to, from wherever the hand or a button found it. */
const leave: Move<{ to: number; way: number }> = (t, start, { to, way }) => {
  if (t >= LEAVES) return null;
  const u = t / LEAVES;
  return { x: mix(start.pose.x!, to, u * u), rotateY: way * 40 * u, rotate: -way * 5 * u };
};
/** Lands flat in the hand from any pose, a little past it first. */
const land: Move<{ from: Pose }> = (t, _start, { from }) => {
  if (t >= 900) return null;
  const s = t / 1000,
    left = Math.exp(-9 * s) * (Math.cos(9.5 * s) + 0.95 * Math.sin(9.5 * s));
  return Object.fromEntries(Object.entries(FLAT).map(([key, end]) => [key, end + (from[key]! - end) * left]));
};

const MARKUP = `<div class="dim"></div><div class="held"><canvas aria-hidden="true"></canvas></div>
  <div class="note" aria-live="polite"><b></b><small></small><p></p></div>
  <button class="shut" aria-label="Tutup"></button><button class="prev" aria-label="Foto sebelumnya"></button><button class="next" aria-label="Foto berikutnya"></button>`;

export function createViewer({ engine, parent, photos, shape, glimpse, from, lift }: Options) {
  const root = Object.assign(document.createElement("div"), {
    className: "viewer",
    innerHTML: MARKUP,
    tabIndex: -1,
    hidden: true,
  });
  Object.entries({ role: "dialog", "aria-modal": "true", "aria-label": "Foto" }).forEach(([name, value]) =>
    root.setAttribute(name, value),
  );
  parent.appendChild(root);
  const find = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const [dim, held, note, early] = [find(".dim"), find(".held"), find(".note"), find<HTMLCanvasElement>("canvas")];

  const card: Moved<any> = engine.element(held, { ...FLAT, perspective: 1400 });
  const veil: Moved<any> = engine.element(dim, { opacity: 0 });
  const words: Moved<any> = engine.element(note, { opacity: 0, y: 16 });
  const hand = createHand(engine, card, { axis: "x" });

  let state: State = { kind: "away" };
  let focusBefore: HTMLElement | null = null,
    openedAt = 0;
  const shown = (): Shown | undefined => {
    switch (state.kind) {
      case "held":
      case "passing":
        return state;
      case "away":
      case "returning":
        return undefined;
      default:
        return assertNever(state);
    }
  };
  /** Goes to the next state, and calls off what the last one still had to do. */
  const become = (next: State) => {
    switch (state.kind) {
      case "passing":
      case "returning":
        clearTimeout(state.timer);
        break;
      case "away":
      case "held":
        break;
      default:
        assertNever(state);
    }
    state = next;
  };
  const after = (ms: number, fn: () => void) => window.setTimeout(fn, engine.motionReduced() ? 0 : ms);

  // --- Where it is held -------------------------------------------------------------------------------------------------
  /** Its middle and size on the page, for this window. */
  const fit = (i: number) => {
    const W = parent.clientWidth,
      H = document.querySelector("#probe")!.clientHeight,
      phone = W / H < 0.9;
    const tall = 2 * EDGE + (1 - 2 * EDGE) / shape(i); // a card's height for a width of 1
    const room = phone ? { w: W * 0.92, h: H * 0.57 } : { w: Math.min(W * 0.5, 980), h: H * 0.88 };
    const w = Math.min(room.w, room.h / tall);
    return { W, H, phone, w, h: w * tall, x: phone ? W / 2 : W * 0.36, y: phone ? 74 + room.h / 2 : H / 2 };
  };
  const place = (i: number) => {
    const { W, H, phone, w, h, x, y } = fit(i);
    held.style.cssText += `;left:${x - w / 2}px;top:${y - h / 2}px;width:${w}px;height:${h}px;--edge:${w * EDGE}px`;
    note.style.cssText += phone
      ? `;left:${W * 0.05}px;top:${y + h / 2 + 14}px;width:${W * 0.9}px`
      : `;left:${x + w / 2 + W * 0.03}px;top:${H * 0.32}px;width:${Math.min(W * 0.3, W - x - w / 2 - W * 0.09)}px`;
  };
  /** The held card's pose when it lies exactly over its place in the scene. */
  const over = (i: number) => {
    const at = fit(i),
      q = from(i);
    if (!q) return { ...FLAT, y: parent.clientHeight, scale: 0.6, rotate: 12 };
    return {
      x: q.x! - at.x,
      y: q.y! - at.y,
      scale: q.scale! / at.w,
      rotate: q.rotate!,
      rotateX: clamp(q.rotateX!, -60, 60),
      rotateY: q.rotateY!,
    };
  };

  // --- What it shows ----------------------------------------------------------------------------------------------------
  const large = createAhead((i) => copyFor(photos[i]!.url, fit(i).w, devicePixelRatio || 1));
  const beside = ({ photo, row }: Shown, way: number) => row[(row.indexOf(photo) + way + row.length) % row.length]!;
  /** Takes a photo into the hand: what the page has of it shows at once, and the large picture over that as soon as it is there. */
  const hold = (next: Shown) => {
    become({ kind: "held", ...next });
    const { photo, row } = next,
      { stop, caption } = photos[photo]!,
      picture = large.get(photo);
    held.querySelector("img")?.remove();
    drawGlimpse(early, glimpse(photo));
    picture.alt = caption;
    picture.draggable = false;
    picture.decode().then(
      () => {
        if (shown()?.photo !== photo) return;
        held.appendChild(picture);
        large.keep([photo, beside(next, 1), beside(next, -1)]);
      },
      () => {},
    ); // without it the glimpse stays
    find("b").textContent = stop;
    find("small").textContent = `${row.indexOf(photo) + 1} / ${row.length}`;
    find("p").textContent = caption;
    place(photo);
    lift(photo);
  };

  const open = (next: Shown) => {
    if (shown()) return;
    openedAt = scrollY;
    focusBefore = document.activeElement as HTMLElement | null;
    root.hidden = false;
    document.documentElement.classList.add("looking");
    hold(next);
    card.release(hand.lane, { ms: 0 });
    card.run(land, { from: over(next.photo) });
    veil.run(easeTo, { to: { opacity: 1 }, ms: 260 });
    words.run(easeTo, { to: { opacity: 1, y: 0 }, ms: 380 }, { at: engine.time().current + 180 });
    root.focus({ preventScroll: true });
  };
  const close = () => {
    const last = shown();
    if (!last) return;
    become({
      kind: "returning",
      timer: after(345, () => {
        become({ kind: "away" });
        lift(-1);
        root.hidden = true;
      }),
    });
    document.documentElement.classList.remove("looking");
    card.release(hand.lane, { ms: 160 });
    card.run(easeTo, { to: over(last.photo), ms: 340 });
    veil.run(easeTo, { to: { opacity: 0 }, ms: 300 });
    words.run(easeTo, { to: { opacity: 0, y: 16 }, ms: 160 });
    focusBefore?.focus?.({ preventScroll: true });
  };
  /** The next photo of the row comes in from the side that the last one left by. */
  const step = (way: number) => {
    const last = shown();
    if (!last) return;
    const next = { photo: beside(last, way), row: last.row },
      W = parent.clientWidth;
    // Never a glide here: it would read the jump to the other side as speed, and carry the card off the page.
    hand.drop(leave, { to: -way * W, way });
    become({
      kind: "passing",
      ...next,
      timer: after(LEAVES + 5, () => {
        hold(next);
        card.release(hand.lane, { ms: 0 });
        card.run(land, { from: { ...FLAT, x: way * W * 0.8, rotateY: -way * 46, rotate: way * 6 } });
      }),
    });
  };

  // --- Hands ------------------------------------------------------------------------------------------------------------
  drag(
    held,
    {
      grab: () => hand.grab(),
      move: (dx: number) => hand.move(dx, 0),
      drop: () => {
        if (!hand.held) return;
        const goes = (card.pose().x ?? 0) + hand.speed.x * 0.12;
        if (Math.abs(goes) > parent.clientWidth * 0.2) step(goes < 0 ? 1 : -1);
        else hand.drop();
      },
    },
    { axis: "x" },
  );
  [find(".shut"), dim, held, note].forEach((node) => node.addEventListener("click", close));
  find(".prev").addEventListener("click", () => step(-1));
  find(".next").addEventListener("click", () => step(1));
  const keepFocus = (e: KeyboardEvent) => {
    const all = [...root.querySelectorAll("button")],
      n = all.indexOf(document.activeElement as HTMLButtonElement);
    all[n < 0 ? 0 : (n + (e.shiftKey ? -1 : 1) + all.length) % all.length]!.focus();
    e.preventDefault();
  };
  const keys: Record<string, (e: KeyboardEvent) => void> = {
    Escape: close,
    ArrowRight: () => step(1),
    ArrowLeft: () => step(-1),
    Tab: keepFocus,
  };
  addEventListener("keydown", (e) => {
    if (shown()) keys[e.key]?.(e);
  });
  // Scrolling on is a way to close it, but a finger that only shakes is not.
  addEventListener(
    "scroll",
    () => {
      if (Math.abs(scrollY - openedAt) > 60) close();
    },
    { passive: true },
  );

  return {
    /** Takes photo i up. `row` are the photos that next and previous go through. */
    open(photo: number, row: readonly number[]) {
      open({ photo, row });
    },
    /** Photo i will probably be taken up in a moment. */
    expect(photo: number) {
      if (!shown()) large.keep([photo]);
    },
    close,
    get isOpen() {
      return shown() !== undefined;
    },
    refit() {
      const now = shown();
      if (now) place(now.photo);
    },
  };
}
